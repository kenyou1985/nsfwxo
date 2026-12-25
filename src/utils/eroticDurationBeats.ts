/**
 * 情色视频时长分级 beat（1/2/3/4 分钟内容互不相同）
 *
 * 规则：时长越长，剧情节点 / 插入姿势 / 口交与 POV 镜头越多。
 *  - 单分镜 H3：15s=3 镜，30s=4 镜，60s=6 镜，120s=9 镜，180s=11 镜，240s=12 镜
 *  - R18 长提示词：15s=5 镜，30s=9 镜，60s=11 镜，120s=18 镜，180s=24 镜，240s=30 镜
 *    （与后端 backend/app/routes/prompt.py 的 DEFAULT_SHOT_COUNT_BY_DURATION / _H3_DURATION_SCALE 对齐）
 */

/** R18 长提示词在「前戏」与「高潮收尾」之间逐条累加的插入姿势 */
export const R18_DURATION_POSES = [
  'The position changes to missionary: she lies back, legs lifted and wrapped around him, and he pushes inside her in deep, steady strokes, her breasts bouncing.',
  'The position changes to cowgirl: she straddles his hips, sinks down onto him and rides, grinding her hips while bracing her hands on his chest.',
  'The position changes to doggy-style rear entry: she is on all fours, back arched, and he grips her hips and thrusts from behind.',
  'The position changes to reverse cowgirl: she faces away, leaning back against his chest, and bounces on him while he thrusts up.',
  'The position changes to standing rear entry: she bends forward, hands on the wall, and he holds her waist and drives into her from behind.',
  'The position changes to spooning: both lie on their sides, her back against his chest and one leg lifted as he pushes into her slow and deep.',
  'The position changes to prone-bone: she lies flat on her stomach, hips lifted, and he lies over her back, driving into her from above.',
  'The position changes to seated lotus: she sits in his lap facing him, legs wrapped around his waist, as he lifts her hips into each thrust.',
  'He lifts her off her feet, legs wrapped around his hips, and thrusts into her against the wall.',
  'The position changes back to missionary with her legs over his shoulders, folded and pinned down as he pounds into her harder.',
];

/** 单分镜 H3 提示词的镜头数：时长越长，剧情节点/插入姿势越多 */
export function computePanelShotCount(duration: number): number {
  const d = Number(duration) || 15;
  if (d <= 15) return 3;
  if (d <= 30) return 4;
  if (d <= 60) return 6;
  if (d <= 120) return 9;
  if (d <= 180) return 11;
  return 12;
}

/** 口交节的额外 beat（口交分镜随时长增加：深喉 → 舔弄 → 泪眼 → 再次含入） */
export const PANEL_ORAL_EXTRAS = [
  'Same oral action, deeper: he holds the back of her head and pushes his shaft deeper until she gags, her nose pressing toward his pelvis; she keeps her mouth open, tongue flat on the underside, drool stringing from her lips.',
  'He pulls out to the tip and she licks it, tongue swirling around the head, then takes it back into her mouth and bobs faster, her hand pumping the base at the same time.',
  'She tilts her head back, mouth open, and he shallow-thrusts across her tongue; spit drips onto her chest, tears smudging her cheeks, eyes locked up at him.',
  'He fucks her mouth in steady strokes, her jaw working, throat bulging around him, then she pulls off gasping and coughing, a thread of saliva breaking from her lip before she takes him back in.',
];

/** 插入节的额外 beat（按顺序换不同体位，时长越长姿势越多） */
export const PANEL_SEX_EXTRAS = [
  'The position changes to cowgirl: she straddles his hips and sinks down onto him, riding up and down, grinding her hips, hands braced on his chest while he watches her bounce.',
  'The position changes to missionary: she lies back with her hips at the edge, legs raised and hooked around him, as he pushes between her thighs in steady deep thrusts.',
  'The position changes to doggy-style: she turns onto all fours, back arched, and he grips her hips and drives into her from behind, her body rocking with each stroke.',
  'The position changes to reverse cowgirl: she faces away and sinks down onto him, leaning back against his chest, rolling her hips and bouncing as he thrusts up to meet her.',
  'The position changes to standing rear entry: she bends forward with her hands braced against the wall, and he holds her waist and pounds into her from behind.',
  'The position changes to spooning: they lie on their sides, her back pressed to his chest, one leg lifted, as he pushes into her slow and deep, one hand cupping her breast.',
  'The position changes to prone-bone: she lies flat on her stomach, hips lifted, and he lies over her back, pinning her down and driving into her from above.',
  'The position changes to seated lotus: she sits in his lap facing him, legs locked around his waist, as he lifts her hips and thrusts up into her.',
  'He lifts her off her feet, her legs wrapped around his hips and hands clutching his shoulders, and carries her against the wall, thrusting upward into her in mid-air.',
  'The position changes back to doggy-style: he bends her further down, spreads her cheeks and slams into her faster, her hands clawing at the surface beneath her.',
];

/**
 * 为单分镜 H3 生成额外 beat（位于 beat2 与 beat3 之间）。
 * sexOn=true 时口交与插入交替（双插/口交+插入场景）；口交独有场景只出口交 beat。
 */
export function buildPanelDurationExtras(sexOn: boolean, isOral: boolean, count: number): string[] {
  const extras: string[] = [];
  if (count <= 0) return extras;
  let sexIdx = 0;
  let oralIdx = 0;
  for (let i = 0; i < count; i++) {
    if (isOral && (!sexOn || i % 2 === 0)) {
      extras.push(PANEL_ORAL_EXTRAS[oralIdx++ % PANEL_ORAL_EXTRAS.length]);
    } else {
      extras.push(PANEL_SEX_EXTRAS[sexIdx++ % PANEL_SEX_EXTRAS.length]);
    }
  }
  return extras;
}
