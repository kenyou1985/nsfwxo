import type { GridPanel } from './storage';

const cleanPanelText = (value: unknown): string =>
  String(value || '')
    .replace(/\[ANCHOR:[^\]]*\]/gi, '')
    .replace(/cinematic storyboard grid[^.]*\.?/gi, '')
    .replace(/\b\d+\s*panels?[^.]*\.?/gi, '')
    .replace(/3\s*[x×]\s*3[^.]*\.?/gi, '')
    .replace(/\bvertical (?:full-body )?(?:front |rear )?(?:wide |medium )?shot[^.]*\.?/gi, '')
    .replace(/unique camera angle and pose[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

export const formatTime = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  const millis = Math.round((seconds - whole) * 1000);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
};

const penetrationPattern = /(插入|抽插|内射|交合|后入|骑乘|性交|penetrat|intercourse|creampie|fuck|sex|riding|cowgirl|missionary|doggy|rear entry|from behind|inside her)/i;
const oralPattern = /(口爆|口交|吹箫|oral|blowjob|fellatio|suck)/i;

const containsCjk = (value: string): boolean => /[\u3400-\u9fff]/.test(value);

const genericImagePrompt = /^SHOT\s+\d+\s+[—-]\s+(?:WIDE|MEDIUM|CLOSE FACE|CONTACT|REAR|OVER-THE-SHOULDER|SIDE|HIGH|LOW)[^.]*$/i;
const actionWords = /\b(?:kiss(?:es|ing)?|touch(?:es|ing)?|caress(?:es|ing)?|hold(?:s|ing)?|embrace|penetrat\w*|thrust\w*|oral|lick\w*|strip\w*|undress\w*|remove\w*|climb\w*|kneel\w*|sit\w*|ride|lying|stand\w*|look\w*|smile\w*|moan\w*|climax\w*|ejaculat\w*|foreplay|sex|intercourse)\b/i;

const panelAction = (panel: Partial<GridPanel>): string => {
  const scene = cleanPanelText(panel.scene_description);
  const image = cleanPanelText(panel.image_prompt);
  // The outline generator often returns a generic camera/pose line in image_prompt
  // while the real per-panel story is in scene_description.  Do not throw that
  // story away: H3 understands the resolved scene text, while a generic pose
  // alone produces empty, unrelated video.
  const imageIsGeneric = !image || genericImagePrompt.test(image) || !actionWords.test(image);
  const preferred = image && !imageIsGeneric && !containsCjk(image) ? image : (scene || image);
  return preferred.slice(0, 560) || 'explicit consensual adult scene with the same two participants';
};

const panelContext = (panel: Partial<GridPanel>): string => `${cleanPanelText(panel.scene_description)} ${cleanPanelText(panel.image_prompt)}`;

export const buildPanelBeats = (panel: Partial<GridPanel>, index: number, total: number): [string, string, string] => {
  const action = panelAction(panel);
  const context = panelContext(panel);
  const hasPenetration = penetrationPattern.test(context);
  const hasOral = oralPattern.test(context);
  const isLast = index === total - 1;

  const penetrationGuard = hasPenetration
    ? ' The point of penetration and the joined bodies must stay visible and uncovered; do not add clothing, underwear, bedding or foreground objects that hide or censor the action.'
    : '';
  const motionCue = hasPenetration
    ? 'continue immediately with visible body motion, rhythmic thrusting/contact and breathing'
    : hasOral
      ? 'continue immediately with the visible oral motion, breathing and natural reaction'
      : 'continue immediately with the panel\'s visible action, natural movement and breathing';
  const beat1 = `Start exactly on the first-frame pose, body contact, nudity level and clothing state. ${action}${penetrationGuard} The first frame is already in the middle of the action; ${motionCue}; no reset, no standing introduction, no static hold, no frozen still, no new setup.`;
  const beat2 = hasPenetration
    ? `${action} Cut to an explicit anatomical close-up of the point of penetration and the joined bodies: visible insertion, rhythmic thrusting and skin contact; preserve the same participants, position, clothing/nudity state and location; do not cover the junction with clothing or frame it away.`
    : hasOral
      ? `${action} Cut to a closer moving angle of the same oral action; preserve the same participants, pose, clothing/nudity state and continuous motion; do not introduce an unrelated action.`
      : `${action} Cut to a closer moving angle on the same action; keep the same pose, motion, clothing/nudity state and continuous movement or breathing; do not introduce an unrelated act or new setup.`;

  let beat3: string;
  if (isLast) {
    if (hasOral) {
      beat3 = `${action} Final explicit climax: he ejaculates into her open mouth (oral facial), visible semen and tongue/facial reaction in close-up; the motion continues directly from the previous shot.`;
    } else if (hasPenetration) {
      beat3 = `${action} Final explicit climax: internal ejaculation (creampie), visible semen at the point of penetration while he remains inside her; explicit close-up of the joined bodies and her reaction, no cutaway.`;
    } else {
      beat3 = `${action} Final beat: complete the panel's visible action with a clear reaction and continuous movement; do not introduce a different act, cutaway or forced sexual action.`;
    }
  } else {
    beat3 = `${action} Cut to a reaction close-up or intimate detail of the same action; keep motion continuous, no freeze frame, and let the movement lead into the next panel.`;
  }
  return [beat1, beat2, beat3];
};

/**
 * 九宫格总览：9 格 × 3 个连续动作 beat，最终收尾为明确高潮镜头。
 * 显示文案与实际单格生成共用同一个 buildPanelBeats，避免“展示的脚本”和“提交的脚本”不一致。
 */
export function buildGridH3VideoPrompt(panels: GridPanel[], title = '九宫格分镜'): string {
  const cells = (panels || []).filter(Boolean).slice(0, 9);
  const beats = cells.flatMap((panel, index) => buildPanelBeats(panel, index, cells.length));
  const shotLines = beats.map((text, index) => {
    const time = formatTime((index * 60) / Math.max(1, beats.length));
    return `[Shot ${index + 1}] At ${time}, ${text}`;
  });
  const plot = cells
    .map((cell) => {
      const scene = cleanPanelText(cell.scene_description);
      const image = cleanPanelText(cell.image_prompt);
      return !containsCjk(scene) && scene ? scene : (image || scene);
    })
    .filter(Boolean)
    .slice(0, 3)
    .join(' → ')
    .slice(0, 420);
  const titleText = cleanPanelText(title);
  const safeTitle = titleText && !containsCjk(titleText) ? titleText : 'the storyboard theme';

  return `subject_definitions:
<Subject 1> is @Woman <Picture 1> — preserve her exact face, hair and body proportions from <Picture 1>; preserve the visible clothing/nudity state shown in the first frame.
<Subject 2> is @Scene — ${safeTitle}; keep the same location, lighting and props in every shot.

summary:
[reference generation] A 60-second vertical cinematic sequence follows ${safeTitle}: ${plot || 'a coherent explicit adult encounter that progresses continuously from foreplay to climax'}. Every shot continues the previous action; the final shot is an explicit climax.

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hair and body proportions consistent with the first frame; never reset to a standing introduction or add clothing that is absent in the first frame.
<Subject 2> @Scene: fully_preserved — same location, lighting and props in all shots.

detailed_description:
${shotLines.join('\n')}
Each shot is ONE full-frame cinematic image. Do NOT show a storyboard sheet, 3x3 grid, borders, split screen, multiple images in one frame or written dialogue; cut in strict order with no repeated shot and no unrelated scene.

overall_soundscape: no speech, no dialogue, no narration and no gibberish; only room tone, fabric friction, skin contact, breathing and natural ambience. No invented words or unrelated voices.
speaker_mapping: {}
non_diegetic_music: None`;
}

/** 单格视频提示词：与九宫格总脚本共用同一组 3 个动作 beat。 */
export function buildGridCellH3Prompt(panel: Partial<GridPanel>, index: number, total = 9, duration = 15): string {
  const totalDuration = Math.max(5, Number(duration) || 15);
  const beats = buildPanelBeats(panel, index, total);
  const action = panelAction(panel);
  const times = [0, totalDuration / 3, (totalDuration * 2) / 3];
  const shotLines = beats.map((text, beatIndex) => `[Shot ${beatIndex + 1}] At ${formatTime(times[beatIndex])}, ${text}`);

  return `subject_definitions:
<Subject 1> is @Woman <Picture 1> — the East Asian woman in this storyboard cell; preserve her exact face, hair and body proportions from <Picture 1>, and preserve the visible clothing/nudity state of the first frame.
<Subject 2> is @Scene — ${(() => { const scene = cleanPanelText(panel.scene_description); return scene && !containsCjk(scene) ? scene : 'the same location, lighting and props as <Picture 1>'; })()}.

summary:
[reference generation] A ${totalDuration}-second vertical shot continuing storyboard cell ${index + 1} of ${total}. ${action}

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hair, body proportions and identity stay consistent; never add clothing or reset the pose shown in the first frame.

detailed_description:
${shotLines.join('\n')}
Do NOT show a storyboard sheet, 3x3 grid, borders, split screen, multiple images or written dialogue; no repeated shot, no frozen frame.

overall_soundscape: no speech, no dialogue, no narration and no gibberish; only room tone, fabric friction, skin contact, breathing and natural ambience. No invented words or unrelated voices.
speaker_mapping: {}
non_diegetic_music: None`;
}
