/**
 * Image-model prompts are English-only.
 *
 * The storyboard pipeline mixes Chinese scene text (scene_description, digital
 * human anchor directives, LLM echoes) into the English diffusion prompt. MOSS
 * and Krea2 both degrade on mixed-language input: the Chinese clause is often
 * the last thing the model reads, so it overrides the English tags and the
 * generated image stops matching the prompt.
 *
 * This helper keeps only the English part, line by line, so panel structure
 * (one panel per line) survives. It never touches video prompts, where
 * <d>[Chinese] dialogue</d> is intentional.
 */
const CJK_RUN_SOURCE = '[\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff\\uac00-\\ud7af]+';
const CJK_TEST = new RegExp(CJK_RUN_SOURCE);

export function hasChineseChars(text: string): boolean {
  return !!text && CJK_TEST.test(text);
}

export function stripChineseForImagePrompt(prompt: string): string {
  if (!prompt || !hasChineseChars(prompt)) return prompt;
  const cjkRun = new RegExp(CJK_RUN_SOURCE, 'g');
  const cleaned = prompt
    .split('\n')
    .map((line) => {
      // 整个带中文的括号片段一起删（【第1镜 · 场景】/（ID:AB12）），
      // 否则只删汉字会留下「【 】（），」这种空壳。
      const withoutBracketed = line
        .replace(/【[^】]*[\u3400-\u9fff][^】]*】/g, ' ')
        .replace(/（[^）]*[\u3400-\u9fff][^）]*）/g, ' ')
        .replace(/\([^)]*[\u3400-\u9fff][^)]*\)/g, ' ');
      const stripped = withoutBracketed.replace(/\[Chinese\]/gi, ' ').replace(cjkRun, ' ');
      return stripped
        .split(',')
        .map((segment) => segment
          .replace(/[【】（）《》「」『』、。；：！？…—～·]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim())
        // 只保留真正的英文描述：纯数字/ID/孤零零的介词没有描述价值
        // （「ID:AB12」「22」「in」都是删掉中文后留下的空壳）。
        .filter((segment) => segment.length >= 3 && /[a-z]{2,}/.test(segment))
        .join(', ');
    })
    .filter(Boolean)
    .join('\n')
    .replace(/,\s*,+/g, ', ')
    .trim();
  // Never submit an empty prompt: if the input was Chinese-only there is
  // nothing English to keep, so leave it untouched and let the caller decide.
  return cleaned || prompt;
}
