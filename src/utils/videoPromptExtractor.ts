/**
 * English video prompt extractor used by the AI prompt module.
 *
 * The output is always English. Only quoted spoken dialogue is preserved in
 * its original Chinese text; the surrounding action/camera/style text is English.
 */
interface VideoPromptInput {
  imagePrompt: string;
  sceneDescription?: string;
  r18Mode?: boolean;
}

const first = (text: string, pairs: Array<[RegExp, string]>): string | null => {
  for (const [re, label] of pairs) if (re.test(text)) return label;
  return null;
};

export function extractVideoPromptFromImagePrompt(
  imagePromptOrInput: string | VideoPromptInput,
  r18ModeArg: boolean = false,
): string {
  let imagePrompt = '';
  let sceneDescription = '';
  let r18Mode = false;
  if (typeof imagePromptOrInput === 'string') {
    imagePrompt = imagePromptOrInput;
    r18Mode = !!r18ModeArg;
  } else {
    imagePrompt = imagePromptOrInput.imagePrompt || '';
    sceneDescription = imagePromptOrInput.sceneDescription || '';
    r18Mode = !!imagePromptOrInput.r18Mode;
  }

  const combined = `${sceneDescription}\n${imagePrompt}`.toLowerCase();
  const parts: string[] = [];

  // Subject / identity.
  const identity =
    first(combined, [
      [/2girl|two.*girl|two.*woman|女同|两位女性/i, 'two adult women'],
      [/couple|lovers|情侣/i, 'an adult couple'],
      [/1boy|solo.*boy|one.*man|one.*boy|男性|男人|男子|男主|男孩/i, 'an adult man'],
      [/1girl|solo.*girl|one.*girl|one.*woman|女性|女人|女子|女主|女孩/i, 'an adult woman'],
      [/person|character|人物/i, 'an adult character'],
    ]) || 'an adult character';
  parts.push(identity);

  // Body / age styling, always adult.
  const age = first(combined, [
    [/middle.*aged|中年/i, 'middle-aged'],
    [/elderly|old.*man|old.*woman|老年/i, 'elderly'],
    [/20.*岁|二十|young.*woman|young.*girl/i, 'in her twenties'],
  ]);
  if (age) parts.push(age);

  const body = first(combined, [
    [/curvy|voluptuous|丰满|凹凸有致/i, 'with a curvy figure'],
    [/muscular|肌肉/i, 'with a toned athletic build'],
    [/slim|skinny|苗条|纤细/i, 'with a slender figure'],
  ]);
  if (body) parts.push(body);

  // Wardrobe (one coherent state, not a tag list).
  const outfit = first(combined, [
    [/naked|nude|全裸|赤裸/i, 'nude'],
    [/lingerie|蕾丝.*内|内.*蕾丝/i, 'wearing lingerie'],
    [/bikini|比基尼/i, 'wearing a bikini'],
    [/lingerie|underwear|内衣/i, 'wearing underwear'],
    [/white.*dress|白色连衣裙|白色裙子/i, 'wearing a white dress'],
    [/red.*dress|红色连衣裙|红色裙子/i, 'wearing a red dress'],
    [/black.*dress|黑色连衣裙|黑色裙子/i, 'wearing a black dress'],
    [/business.*suit|西装|ol/i, 'wearing a tailored business suit'],
    [/chef|厨师/i, 'wearing a white chef uniform'],
    [/nurse|护士/i, 'wearing a nurse uniform'],
    [/schoolgirl|校服/i, 'wearing a school uniform'],
    [/maid|女仆/i, 'wearing a maid outfit'],
    [/kimono|和服/i, 'wearing a kimono'],
    [/swimsuit|泳装/i, 'wearing a swimsuit'],
    [/dress|连衣裙|裙子/i, 'wearing a dress'],
    [/shirt|衬衫/i, 'wearing a shirt'],
  ]);
  if (outfit) parts.push(outfit);

  // Main action, with a small English vocabulary for the common themes.
  const actionPairs: Array<[RegExp, string]> = [
    [/doggystyle|doggy|后入|背后/i, 'moves into a rear-entry position'],
    [/missionary|传教士|正面/i, 'moves into a face-to-face position'],
    [/cowgirl|riding|女上位|骑乘/i, 'takes the top position'],
    [/reverse.*cowgirl|反向骑乘/i, 'turns into a reverse riding position'],
    [/bent.*over|弯腰|俯趴/i, 'bends forward'],
    [/all.*four|四肢着地|跪姿/i, 'kneels on all fours'],
    [/standing|站立/i, 'stands closely together'],
    [/blowjob|oral|口交|深喉|舔/i, 'performs oral intimacy'],
    [/kiss|吻/i, 'shares a close kiss'],
    [/foreplay|前戏|爱抚|抚摸/i, 'begins with slow foreplay'],
    [/undress|strip|脱衣|脱下/i, 'slowly undresses'],
    [/penetrate|insert|插入/i, 'moves into a close intimate position'],
    [/thrust|抽插|律动/i, 'moves with a steady rhythm'],
    [/grind|研磨|顶弄/i, 'moves hips in a slow grind'],
    [/climax|orgasm|高潮/i, 'reaches a peak of pleasure'],
    [/squirt|潮喷/i, 'experiences a sudden release'],
    [/moan|呻吟|娇喘/i, 'breathes heavily and vocalizes softly'],
    [/masturbat|自慰/i, 'touches themself intimately'],
    [/yoga|瑜伽/i, 'flows through yoga poses'],
    [/massage|按摩/i, 'gives a slow massage'],
    [/cook|chef|厨房|烹饪/i, 'prepares food at the counter'],
    [/type|打字/i, 'types on a keyboard'],
    [/walk|走进|走向/i, 'walks through the space'],
    [/turn|转头|转身/i, 'turns slowly'],
    [/smile|微笑/i, 'smiles softly'],
    [/hold|抱/i, 'holds close'],
  ];
  const actions: string[] = [];
  for (const [re, label] of actionPairs) {
    if (re.test(combined) && !actions.includes(label)) actions.push(label);
    if (actions.length >= (r18Mode ? 3 : 2)) break;
  }
  if (!actions.length) actions.push('moves naturally with subtle changes in posture and expression');
  parts.push(actions.join(', then '));

  // Environment / lighting.
  const env = first(combined, [
    [/office|办公室|写字楼/i, 'in a modern office'],
    [/bedroom|卧室/i, 'in a bedroom'],
    [/hotel|酒店/i, 'in a hotel room'],
    [/bathroom|浴室/i, 'in a bathroom'],
    [/pool|泳池/i, 'beside a pool'],
    [/beach|海滩/i, 'on a beach'],
    [/kitchen|厨房/i, 'in a kitchen'],
    [/gym|健身/i, 'in a gym'],
    [/elevator|电梯/i, 'inside an elevator'],
    [/car|车内|轿车/i, 'inside a car'],
    [/studio|摄影棚|直播间/i, 'in a studio'],
  ]);
  if (env) parts.push(env);
  const light = first(combined, [
    [/neon|霓虹/i, 'under neon light'],
    [/sunlight|阳光|日光/i, 'in soft daylight'],
    [/candle|candlelight|烛光/i, 'in warm candlelight'],
    [/moonlight|月光/i, 'in cool moonlight'],
    [/night|夜晚|夜/i, 'at night'],
    [/warm.*light|暖光|暖色/i, 'in warm practical light'],
  ]);
  if (light) parts.push(light);

  // Camera / style.
  const camera = first(combined, [
    [/close.*up|特写/i, 'close-up framing'],
    [/medium.*shot|中景/i, 'medium-shot framing'],
    [/long.*shot|wide.*shot|全景|远景/i, 'wide-shot framing'],
    [/pov|主观|第一视角/i, 'POV framing'],
    [/tracking|跟拍/i, 'tracking camera'],
    [/overhead|俯拍|俯视/i, 'overhead camera'],
    [/low.*angle|仰拍|仰视/i, 'low-angle camera'],
  ]);
  if (camera) parts.push(camera);
  parts.push(
    r18Mode
      ? 'live-action cinematic intimacy, realistic skin texture, natural body motion, 60fps, coherent anatomy, stable framing'
      : 'live-action cinematic style, natural motion, 60fps, coherent anatomy, stable framing',
  );
  parts.push('no deformation, no blur, no text, no subtitles, no watermark');

  // Preserve only explicitly quoted spoken dialogue in its original language.
  const dialogueLines = [...combined.matchAll(/[“"]([^”"\n]*[\u4e00-\u9fff][^”"\n]*)[”"]/g)]
    .map((m) => m[1].trim())
    .filter(Boolean);
  let result = parts.join(', ');
  if (dialogueLines.length) result += `, dialogue: "${dialogueLines.join(' / ')}"`;
  result = result.replace(/,{2,}/g, ',').replace(/\s+/g, ' ').trim();
  if (!/[.!?]$/.test(result)) result += '.';
  return result;
}
