import { buildLinearPanelBeats, cleanPanelText, detectLinearPanelAct, detectLinearSexPosition, detectWardrobe, formatTime, plotDialogueLine, wardrobeWord } from './themeVideoPrompt';
import { extractVideoPromptFromImagePrompt } from '../utils/videoPromptExtractor';
import { applyPovVisualUpgrade, durationPovRequirement } from '../utils/povVisualUpgrade';
import { R18_DURATION_POSES, computePanelShotCount, buildPanelDurationExtras } from '../utils/eroticDurationBeats';

/**
 * MiniMax-H3 提示词引擎（中文版）
 *
 * 官方文档: https://github.com/MiniMax-AI/MiniMax-H3
 * Ref2VA Skill: https://github.com/MiniMax-AI/MiniMax-H3/blob/main/skills/h3-prompt-writing/SKILL.md
 * Ref2VA 模板: https://github.com/MiniMax-AI/MiniMax-H3/blob/main/skills/h3-prompt-writing/references/ref-en.txt
 *
 * Ref2VA 六段式结构:
 *   subject_definitions / summary / retention_analysis /
 *   detailed_description / overall_soundscape / non_diegetic_music
 *
 * 分镜结构（6段式）:
 *   1. 出场 (Entrance) - 角色登场，自然入场
 *   2. 前戏 (Foreplay) - 调情、抚摸、接吻等前戏动作
 *   3. 剧情发展 (Plot Development) - 场景描写、情感互动
 *   4. 激情开始 (Passion Begins) - 亲密动作升级
 *   5. 高潮性爱 (Peak/Sex) - 各种姿势、多种体验（口交、自慰、颜射等）
 *   6. 收尾 (Conclusion) - 激情收尾、情感余韵
 */

// ─── Theme detection & fallback ─────────────────────────────────────────────────

/** 6段式分镜模板：出场 → 前戏 → 剧情 → 激情开始 → 高潮性爱 → 收尾
 *
 * R18 6段式详细结构：
 * 1. 出场 (Entrance) - 角色入场、衣物开始褪去，自然展示身体
 * 2. 前戏 (Foreplay) - 调情、抚摸、接吻、口交开始、自慰
 * 3. 剧情发展 (Plot Development) - 深入口交、颜射前戏、姿势变换
 * 4. 激情开始 (Passion Begins) - 多种姿势性爱、激情互动
 * 5. 高潮性爱 (Peak/Sex) - 颜射、多姿势高潮、极限体验
 * 6. 收尾 (Conclusion) - 激情收尾、颜射后表情、情感余韵
 */
const R18_SIX_SEGMENT_TEMPLATES = [
  { segment: 'entrance', description: 'A wide opening shot: the character enters with confident, alluring posture, wearing a refined outfit or partial lingerie, meets the camera with strong eye contact, and slowly removes the remaining outer layer as the camera holds steady.', framing: 'Wide establishing shot showing the full-body entrance and wardrobe.', audio: 'Soft ambient music, fabric rustle, and rising breath.' },
  { segment: 'foreplay', description: 'A medium shot: the character begins intimate foreplay with slow, deliberate hand movement, deepening breath and a focused expression; the camera stays close enough to catch each reaction.', framing: 'Medium shot capturing foreplay, hand placement, and facial reaction.', audio: 'Intimate skin-contact foley, deepening breath, and soft vocal response.' },
  { segment: 'plot', description: 'A close shot develops the intimate action with rhythmic movement and controlled pacing; the camera follows the character’s face and hands while maintaining a single clear action.', framing: 'Close-up on the key action and facial expression.', audio: 'Close wet foley, breath, and building tension.' },
  { segment: 'passion_begins', description: 'The action escalates through several positions or moments of intimacy, with smooth transitions and a changing camera angle that keeps the characters, wardrobe state, and room layout continuous.', framing: 'Dynamic medium-close shot following the position change.', audio: 'Rhythmic body contact, breath, and clear exertion.' },
  { segment: 'peak_sex', description: 'The scene reaches a clear climax with synchronized movement, breath, and expression; the camera holds on the peak reaction and avoids repeating the culminating action.', framing: 'Intimate close-up on the climax reaction.', audio: 'Peak breath, body contact, and a clear release.' },
  { segment: 'conclusion', description: 'The scene settles into a calm aftermath: the character rests in place, breath slowing, with a satisfied expression; the camera eases back into a stable final image.', framing: 'Medium shot of the resting aftermath.', audio: 'Deep tired breath, fading ambience, and a satisfied sigh.' },
];

/** Known theme keywords for detecting the user's original subject.
 *  Used as a safety net: if the LLM drifts off-theme (e.g., yoga input →
 *  adult content), we detect the mismatch and replace with theme-appropriate
 *  shot descriptions instead of propagating the drift downstream. */
const _THEME_KEYWORDS: Array<{ keywords: string[]; theme: string; safeSegments: string[] }> = [
  {
    keywords: ['yoga', '瑜伽', '瑜伽服', 'yoga mat', '瑜伽垫', 'downward dog', 'warrior', '瑜伽教室', 'yoga studio', '瑜伽动作', '瑜伽姿势'],
    theme: 'yoga',
    safeSegments: [
      'A woman in fitted yoga sportswear and black leggings stands in a sunlit yoga studio in front of a full-length mirror, moving slowly and smoothly from Downward-Facing Dog to Warrior II, arms extended, eyes forward.',
      'She flows into Warrior III, body extended horizontally, arms reaching forward and back, core engaged, one leg lifted parallel to the floor.',
      'She enters Tree Pose, balancing on one leg with the other foot against her inner thigh, arms raised overhead, fingers spread, spine lengthened, calm focused expression.',
      'After the sequence she lowers into Child\'s Pose, knees folded beneath her, forehead on the mat, arms reaching forward, exhaling deeply as her body fully relaxes.',
    ],
  },
  {
    keywords: ['massage', '按摩', 'spa', 'massage table', '按摩床', '按摩师', '按摩油', 'massage therapist', 'masseuse'],
    theme: 'massage',
    safeSegments: [
      'A massage therapist in a white uniform stands beside a wooden massage table covered with fresh white linen, applying warm oil to the client\'s bare back with long flowing strokes.',
      'The therapist\'s hands sink into the shoulder muscles, the thumbs press and rotate in circles, releasing tension in the trapezius and upper back under warm ambient light.',
      'The long strokes continue down the back, palms flat, pressure easing toward the lower back; the client breathes slowly and relaxes with spa music in the background.',
      'The session ends with gentle strokes across the back, a warm towel covering the client, the therapist\'s hands gliding over the fabric in one final relaxing movement.',
    ],
  },
  {
    keywords: ['chef', 'cooking', '厨房', '厨师', 'cook', 'baking', 'oven', '炉子', 'frying', '切菜'],
    theme: 'cooking',
    safeSegments: [
      'A chef in a white double-breasted jacket and tall hat stands at a stainless-steel kitchen counter, precisely rock-chopping fresh vegetables on a cutting board with a sharp chef\'s knife.',
      'The chef transfers the chopped vegetables into a hot pan, olive oil sizzling, while stirring a sauce in another pan; steam rises and garlic and herb aromas fill the kitchen.',
      'The chef plates the finished dish with confidence, arranging protein and vegetables on a white ceramic plate and finishing with sauce and fresh herbs.',
      'The chef wipes the counter, washes hands at the sink, and admires the plated dish under the warm kitchen light with a satisfied smile.',
    ],
  },
  {
    keywords: ['office', '办公室', 'desk', '电脑', 'computer', 'work', '打字', 'typing', '开会', 'meeting room', '写字楼'],
    theme: 'office',
    safeSegments: [
      'A woman in a tailored blazer and skirt sits at a modern glass-top desk, fingers typing quickly on a backlit keyboard, multiple monitors showing spreadsheets and documents, a steaming coffee nearby.',
      'She leans back in an ergonomic chair, scrolls with the mouse, glances briefly at her phone, and returns to the screen with a focused expression under bright office lighting.',
      'She stands, walks to a window overlooking the city skyline, stretches with both arms overhead, then returns to the desk for a video meeting, speaking clearly and professionally toward the camera with a professional smile.',
      'She takes a stack of papers from a drawer, clips them together, puts them in a leather briefcase, clicks it shut with satisfaction, turns off the monitor, and walks toward the office door.',
    ],
  },
];

/** Detect the theme from imagePrompt text. Returns the matched theme entry or null. */
function _detectTheme(imagePrompt: string): { keywords: string[]; theme: string; safeSegments: string[] } | null {
  if (!imagePrompt) return null;
  const lower = imagePrompt.toLowerCase();
  for (const entry of _THEME_KEYWORDS) {
    for (const kw of entry.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        return entry;
      }
    }
  }
  return null;
}

/** Check whether sceneDescription is plausibly consistent with the detected theme.
 *  Returns false if the LLM has drifted to unrelated content. */
function _isThemeConsistent(sceneDescription: string, themeEntry: { keywords: string[] } | null): boolean {
  if (!themeEntry || !sceneDescription) return true;
  const lower = sceneDescription.toLowerCase();
  const hasMatch = themeEntry.keywords.some(kw =>
    lower.includes(kw.toLowerCase())
  );
  return hasMatch;
}

export interface H3Shot {
  /** 镜头序号，从 1 开始 */
  index: number;
  /** 镜头时间戳，如 "00:00.000"，第一个镜头不写时间戳 */
  timestamp?: string;
  /** 镜头描述 */
  description: string;
}

export interface H3PromptOptions {
  /** 参考图片 URL（最多 9 张） */
  imageUrls?: string[];
  /** 参考图片对应的角色/主体描述，顺序对应 <Picture 1>..<Picture N> */
  subjectDescriptions?: string[];
  /** 视频总时长（秒），默认 15 */
  duration?: number;
  /** 指定镜头数（12 = 1 分钟 12 shot） */
  shotCount?: number;
  /** 是否 R18 内容 */
  r18?: boolean;
  /** 场景/剧情描述，用于生成 summary 和 detailed_description */
  sceneDescription?: string;
  /** 用户原始图片提示词 */
  imagePrompt?: string;
  /** 镜头列表（可选，不提供则自动生成分镜） */
  shots?: H3Shot[];
  /** 附加整体声音描述 */
  soundscape?: string;
  /** 附加背景音乐描述 */
  music?: string;
}

// ─── 工具函数 ────────────────────────────────────────────────────────────────

/** 计算分镜数量（基于时长和内容类型）
 * R18 内容按时长分级：视频越长，剧情节点/插入姿势/POV 越多
 * （15s→5, 30s→9, 60s→11, 120s→18, 180s→24, 240s→30，与后端 DEFAULT_SHOT_COUNT_BY_DURATION 对齐）
 * 普通内容根据时长决定
 */
function computeShotCount(duration: number, r18: boolean): number {
  if (r18) {
    if (duration <= 5) return 4;
    if (duration <= 8) return 5;
    if (duration <= 15) return 5;
    if (duration <= 30) return 9;
    if (duration <= 60) return 11;
    if (duration <= 120) return 18;
    if (duration <= 180) return 24;
    return 30;
  }
  // 普通内容
  if (duration <= 8) return 2;
  if (duration <= 15) return 3;
  if (duration <= 30) return 5;
  if (duration <= 60) return 8;
  return Math.max(2, Math.round(duration / 7));
}

/** 计算每个镜头的大致时间戳 */
function computeTimestamps(duration: number, shotCount: number): string[] {
  const interval = duration / shotCount;
  const timestamps: string[] = [];
  for (let i = 0; i < shotCount; i++) {
    const seconds = Math.round(i * interval * 1000) / 1000;
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3).padStart(6, '0');
    timestamps.push(`${String(mins).padStart(2, '0')}:${secs}`);
  }
  return timestamps;
}

/** 从图片提示词中提取主体描述。
 *  注意：不要在这里截断到 200 字符再追加 "..."——这会让最终提示词里
 *  出现明显的省略号标记。H3 模板需要完整的主体描述。 */
function extractSubjectFromPrompt(imagePrompt: string): string {
  if (!imagePrompt) return 'the subject';
  // 移除 @图1 等锚点标记和 [...] 噪声块，但保留完整主体描述
  const cleaned = imagePrompt
    .replace(/@图\d+/g, '')
    .replace(/@\d+/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned && !/[\u4e00-\u9fff]/.test(cleaned) ? cleaned : 'the subject';
}

/** 生成 subject_definitions 段落（精简版，避免与分镜描述重复）
 *
 * 设计目标：参考图本身就是角色/构图锚点，分镜（detailed_description 里的 [Shot N]）
 * 已经包含每个 Picture 对应的具体动作和外观，所以这里只需要简短锚定角色身份即可。
 *
 * 旧版本（过长、重复）：
 *   <Subject 1> 是 A beautiful East Asian woman in her 20s ...。全程完整保留其
 *   外貌特征、发型、妆容、身材比例、肤色和服装细节。
 *   <Picture 1> 是参考图，作为目标视频的角色和构图锚点。
 *
 * 精简后（仅保留锚点信息）：
 *   <Subject 1> = <Picture 1> 中锚定的角色。
 */
function buildSubjectDefinitions(
  imageUrls: string[],
  _subjectDescriptions: string[],
  _r18: boolean
): string {
  if (imageUrls.length === 0) {
    return 'subject_definitions:\n<Subject 1> is the lead character from the reference image.';
  }

  const lines: string[] = ['subject_definitions:'];
  for (let i = 0; i < imageUrls.length; i++) {
    const n = i + 1;
    // 精简：每个 Subject 直接指向对应的 Picture，不再重复"全程完整保留..."等冗余信息
    // 详细的特征保留信息已经在 retention_analysis 中给出（更简短）。
    lines.push(`<Subject ${n}> is the character anchored in <Picture ${n}>.`);
  }

  return lines.join('\n');
}

/** 生成 summary 段落（精简版）
 *
 * 注意：保留锚点的细节由 subject_definitions / retention_analysis 给出，
 * 这里不再重复"通过 <Picture 1> 参考图保持角色外观和身份"。
 */
function buildSummary(
  imageUrls: string[],
  r18: boolean,
  sceneDescription?: string
): string {
  const taskType = imageUrls.length > 0 ? '[reference generation]' : '[text generation]';
  const r18Prefix = r18 ? 'The video presents an intimate adult scene. ' : '';
  const scenePart = sceneDescription
    ? `The video shows ${sceneDescription}`
    : imageUrls.length > 0
    ? 'The video shows the reference character performing the described action in a natural setting.'
    : 'The video shows the described scene with natural motion and cinematic production quality.';
  return `summary:\n${taskType} ${r18Prefix}${scenePart}`;
}

/** 生成 retention_analysis 段落（精简版，避免与 subject_definitions / 锚点说明重复）
 *
 * 设计目标：分镜描述（[Shot N] 对应<Picture N>）已经把每个 Picture 的角色锁定下来，
 * 所以这里只需要简短声明"全程参考图锚点保持一致"，不需要逐项罗列
 * "面部特征 / 发型 / 妆容 / 身材比例 / 肤色 / 服装细节"——这些冗余字段每行重复 6+ 次。
 *
 * 旧版本（每行 ~50 字符、6 个分镜就 600+ 字符）：
 *   <Subject 1>（全程出现）：完全保留 - 面部特征、发型、妆容、身材比例、肤色和服装细节全程完全保留。
 *   <Picture 1>（全程参考）：完全保留 - 参考图提供角色锚点。
 *   <Subject 2>（全程出现）：完全保留 - 面部特征、发型、妆容、身材比例、肤色和服装细节全程完全保留。
 *   ... (×6)
 *
 * 精简后（一行总结所有 Picture）：
 *   所有 <Picture N> 全程作为角色和构图锚点，外观与身份完全保留。
 */
function buildRetentionAnalysis(imageUrls: string[], _r18: boolean): string {
  if (imageUrls.length === 0) {
    return 'retention_analysis:\n<Subject 1>: fully_preserved — the lead character is generated from text and stays consistent throughout.';
  }
  const refs = imageUrls.map((_, i) => `<Picture ${i + 1}>`).join(', ');
  return `retention_analysis:\nAll ${refs} remain character and composition anchors throughout; appearance and identity are fully preserved.`;
}

/**
 * 把 LLM 扩写出来的 sceneDescription 切成若干镜头，每个镜头描述
 * 一段具体的、带有明确身体动作/表情/镜头变化的画面。优先使用模型
 * 实际生成的内容（sceneDescription），只有当 sceneDescription 为空
 * 时才退回到通用模板。
 *
 * R18 内容使用 6 段式结构：出场 → 前戏 → 剧情 → 激情开始 → 高潮性爱 → 收尾
 */
function buildShotsFromImagePrompt(
  imagePrompt: string,
  duration: number,
  r18: boolean,
  sceneDescription?: string,
  requestedShotCount?: number
): H3Shot[] {
  const shotCount = requestedShotCount ?? computeShotCount(duration, r18);
  const timestamps = computeTimestamps(duration, shotCount);
  const subjectText = extractSubjectFromPrompt(imagePrompt);

  // ── Theme detection: prevent LLM drift from propagating downstream ──
  const themeEntry = _detectTheme(imagePrompt);
  const consistent = _isThemeConsistent(sceneDescription || '', themeEntry);

  // ── Build segments ──
  let segments: string[];

  // 优先使用 sceneDescription（由 expandVideoFromImage 模型生成的视频提示词）
  // 只有当 sceneDescription 为空或不一致时才使用预设模板
  if (sceneDescription && consistent) {
    // 有场景描述且与主题一致：使用场景描述
    segments = splitSceneIntoSegments(sceneDescription, shotCount);
    // R18 内容需要规范化：解决重复射精、冲突动作等问题
    if (r18) {
      segments = normalizeEroticSegments(segments, shotCount);
    }
  } else if (r18) {
    // R18 内容且无有效场景描述：按时长使用差异化预设模板
    if (shotCount <= R18_SIX_SEGMENT_TEMPLATES.length) {
      segments = R18_SIX_SEGMENT_TEMPLATES.slice(0, shotCount).map(t => t.description);
    } else {
      const head = R18_SIX_SEGMENT_TEMPLATES.slice(0, 2).map(t => t.description);   // 出场 + 前戏
      const tail = R18_SIX_SEGMENT_TEMPLATES.slice(4).map(t => t.description);      // 高潮 + 收尾
      const poseCount = Math.max(0, shotCount - head.length - tail.length);
      const poses: string[] = [];
      for (let i = 0; i < poseCount; i++) {
        const pose = R18_DURATION_POSES[i % R18_DURATION_POSES.length];
        const round = Math.floor(i / R18_DURATION_POSES.length);
        poses.push(round === 0 ? pose : `${pose} Same position continues, now faster and rougher, with a changed camera angle and deeper rhythm.`);
      }
      segments = [...head, ...poses, ...tail];
    }
  } else if (themeEntry) {
    // 主题检测到但 LLM 漂移 → 使用安全主题片段
    segments = themeEntry.safeSegments.slice(0, shotCount);
    while (segments.length < shotCount) {
      segments.push(themeEntry.safeSegments[themeEntry.safeSegments.length - 1]);
    }
  } else {
    // 无主题检测且无场景描述 → 通用回退
    segments = splitSceneIntoSegments(subjectText, shotCount);
  }

  const introCamera = r18
    ? 'Live-action, cinematic adult-film style, intimate mood lighting, shallow depth of field, natural film grain. '
    : 'Live-action, cinematic style, natural lighting, shallow depth of field, natural texture. ';

  const shots: H3Shot[] = [];

  for (let i = 0; i < shotCount; i++) {
    const timestamp = timestamps[i];
    const segment = segments[i];
    const framing = pickFraming(i, shotCount, r18);
    const cameraMovement = pickCameraMovement(i, shotCount, r18);
    const bodyDetail = pickBodyDetail(i, r18, shotCount);
    const audioCue = r18 ? pickR18AudioCue(i, shotCount) : pickAudioCue(i, r18);

    const description = i === 0
      ? `${introCamera}${framing}. ${segment}${bodyDetail}The camera holds steady as the character enters position. ${audioCue}.`
      : `${framing}. ${segment}${bodyDetail}${cameraMovement}, ${audioCue}.`;

    if (i === 0) {
      shots.push({ index: i + 1, description });
    } else {
      shots.push({ index: i + 1, timestamp: `At ${timestamp}`, description });
    }
  }

  return shots;
}

/** 把 sceneDescription 按镜头数切分成段。
 *  - 优先按 "[Shot N]" / "[镜头 N]" 标记分割（LLM 生成的完整分镜描述）
 *  - 回退：按句号 "。" / ". " 切分
 *  - 段数不足时，把末段复制给后面的镜头以保留完整动作链
 *  - 如果 sceneDescription 为空，返回 subjectText 作为兜底。 */
function splitSceneIntoSegments(sceneDescription: string, shotCount: number): string[] {
  const cleaned = sceneDescription.trim();
  if (!cleaned) return Array(shotCount).fill('The character performs the described intimate scene with fluid, continuous motion.');

  // 优先：按 [Shot N] / [镜头 N] 标记分割
  const shotPattern = /\[(?:Shot|镜头)\s*\d+\]/gi;
  const hasShotMarkers = shotPattern.test(cleaned);

  if (hasShotMarkers) {
    // 按 [Shot N] 标记分割
    const parts = cleaned.split(shotPattern).filter(s => s.trim().length > 0);
    if (parts.length >= shotCount) {
      // 有足够的分镜，取前 shotCount 个
      return parts.slice(0, shotCount);
    } else if (parts.length > 0) {
      // 分镜数不足，补齐
      const segments = [...parts];
      while (segments.length < shotCount) {
        segments.push(segments[segments.length - 1]);
      }
      return segments.slice(0, shotCount);
    }
  }

  // 回退：按句号拆分，保留完整句子
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (sentences.length === 0) return Array(shotCount).fill(cleaned);

  const segments: string[] = [];
  if (sentences.length >= shotCount) {
    const perShot = Math.ceil(sentences.length / shotCount);
    for (let i = 0; i < shotCount; i++) {
      const chunk = sentences.slice(i * perShot, (i + 1) * perShot).join(' ');
      segments.push(chunk || sentences[sentences.length - 1]);
    }
  } else {
    const base = [...sentences];
    for (let i = 0; i < shotCount; i++) {
      const idx = Math.min(i, sentences.length - 1);
      segments.push(base[idx]);
    }
  }
  return segments;
}

/**
 * 规范化 R18 分镜描述，解决逻辑冲突和重复问题：
 * 1. 射精只保留一次（在最后一个分镜）
 * 2. 移除冲突动作（如"射臀部"和"拥抱深吻"同时出现）
 * 3. 一个分镜中只保留一个主要的射精动作
 * 4. 避免多个连续性爱动作铆钉在同一分镜
 * 5. 口爆后的分镜不能再有其他射精
 *
 * @param segments 原始分镜描述数组
 * @param shotCount 分镜数量
 * @returns 规范化后的分镜描述数组
 */
function normalizeEroticSegments(segments: string[], shotCount: number): string[] {
  if (shotCount < 2 || segments.length < 2) return segments;

  // 检测射精类型的关键词（更全面的列表）
  const ejaculationKeywords = [
    '射精', '射入', '精液', '浓精', '射在', '射向', '口爆',
    '颜射', '内射', 'creampie', 'cum', '射臀部', '射大腿', '射胸部', '射乳房',
    '外射', '喷洒', '射出', '射满', '射嘴巴'
  ];

  // 需要移除或降级的冲突动作关键词
  const conflictingActions = ['拥抱', '深吻', '接吻', '回吻', '依偎'];
  // 射臀部/外射关键词
  const externalEjaculationKeywords = ['射臀部', '射大腿', '射胸部', '射乳房', '外射', '颜射'];
  // 口爆关键词
  const oralEjaculationKeywords = ['口爆', '射嘴巴', 'facial'];

  // 检测分镜中是否包含射精
  const hasEjaculation = (text: string): boolean => {
    return ejaculationKeywords.some(kw => text.includes(kw));
  };

  // 检测是否是外部射精（非体内射精）
  const hasExternalEjaculation = (text: string): boolean => {
    return externalEjaculationKeywords.some(kw => text.includes(kw));
  };

  // 检测是否有口爆
  const hasOralEjaculation = (text: string): boolean => {
    return oralEjaculationKeywords.some(kw => text.includes(kw)) ||
           (text.includes('口腔') && text.includes('精液')) ||
           (text.includes('嘴里') && hasEjaculation(text));
  };

  // 检测是否有冲突动作
  const hasConflictingAction = (text: string): boolean => {
    return conflictingActions.some(kw => text.includes(kw));
  };

  // 第一遍：找出所有包含射精的分镜索引
  const ejaculationShots: number[] = [];
  const externalEjaculationShots: number[] = [];
  const oralEjaculationShots: number[] = [];

  for (let i = 0; i < segments.length; i++) {
    if (hasEjaculation(segments[i])) {
      ejaculationShots.push(i);
      if (hasExternalEjaculation(segments[i])) {
        externalEjaculationShots.push(i);
      }
      if (hasOralEjaculation(segments[i])) {
        oralEjaculationShots.push(i);
      }
    }
  }

  // 找到最后一个射精分镜
  const lastEjacIdx = ejaculationShots.length > 0
    ? ejaculationShots[ejaculationShots.length - 1]
    : -1;

  // 找到最后一个口爆分镜
  const lastOralIdx = oralEjaculationShots.length > 0
    ? oralEjaculationShots[oralEjaculationShots.length - 1]
    : -1;

  // 遍历所有分镜，移除非最后分镜的射精描述
  for (let i = 0; i < segments.length; i++) {
    if (!hasEjaculation(segments[i])) continue;

    const isLast = i === lastEjacIdx;
    const isLastOral = i === lastOralIdx;

    if (isLast) {
      // 最后一个分镜：保留射精，但移除冲突动作
      if (hasExternalEjaculation(segments[i]) && hasConflictingAction(segments[i])) {
        segments[i] = segments[i]
          .replace(/，?两人?[^\n，。]*(?:拥抱|深吻|接吻|回吻|依偎)[^\n，。]*[，。]?/g, '，')
          .replace(/她?回头深吻[^\n，。]*[，。]?/g, '')
          .replace(/眼神餍足[^\n，。]*[，。]?/g, '表情满足');
      }
    } else {
      // 非最后分镜：完全移除射精相关描述
      // 移除体内射精
      segments[i] = segments[i]
        .replace(/在[^\n，。]*(?:阴道|体内|最深处)[^\n，。]*(?:射精|射入|喷出|形成体内射精)/g, '持续深入抽插')
        .replace(/形成体内射精creampie[^\n，。]*/g, '')
        .replace(/体内射精[^\n，。]*/g, '')
        // 移除外部射精动作
        .replace(/对准[^\n，。]*(?:臀部|腰窝|臀瓣|乳房|胸部|腹部|大腿|嘴巴|口腔|面部)[^\n，。]*(?:射出|喷洒|射满|留下|外射)/g, '持续深入抽插')
        .replace(/射出最后一股浓稠精液[^\n，。]*(?:覆盖|流淌|滴落|形成)/g, '持续深入抽插')
        .replace(/射出[^\n，。]*(?:精液|浓精|白浊|最后一股)[^\n，。]*/g, '持续深入抽插')
        .replace(/随即[^\n，。]*(?:抽出|对准)[^\n，。]*(?:外射|射出)/g, '持续抽插')
        .replace(/随后[^\n，。]*(?:将阴茎抽出|抽出阴茎)[^\n，。]*对准[^\n，。]*/g, '继续抽插')
        .replace(/外射[^\n，。]*(?:第二股|更多|浓稠)?[^\n，。]*(?:精液|浓精|白浊)?[^\n，。]*/g, '持续抽插')
        .replace(/外射[^\n，。]*/g, '')
        // 移除口爆相关
        .replace(/进行口爆射嘴巴[^\n，。]*/g, '继续含住阴茎')
        .replace(/射嘴巴[^\n，。]*/g, '继续口交')
        .replace(/射精口爆[^\n，。]*/g, '含住阴茎')
        .replace(/射满[^\n，。]*(?:口腔|嘴巴|面部|脸颊|下巴)/g, '含住龟头')
        .replace(/精液[^\n，。]*(?:充满|溢出|射满)[^\n，。]*/g, '含着龟头')
        .replace(/facial[^\n，。]*/g, '')
        .replace(/用舌尖[^\n，。]*(?:舔食|舔干净|舔舐)[^\n，。]*(?:精液|白浊|液体)/g, '继续舔舐龟头')
        .replace(/吞下[^\n，。]*(?:部分|大部分)?[^\n，。]*(?:精液|白浊)/g, '继续吮吸')
        // 移除精液流淌/滴落描述
        .replace(/精液[^\n，。]*(?:从[^\n，。]*)?(?:溢出|流淌|滴落|覆盖|溅落|顺着|沿着|射向)/g, '')
        .replace(/白浊精液[^\n，。]*(?:顺着|沿着|从|随)/g, '')
        .replace(/，精[液精][^\n，。]*/g, '，')
        .replace(/精[液精][^\n，。]*(?:在她|从嘴角|沿着|顺着|滴落|溅落)[^\n，。]*/g, '');
    }
  }

  // 清理可能残留的多余标点和空格
  for (let i = 0; i < segments.length; i++) {
    segments[i] = segments[i]
      .replace(/，+/g, '，')
      .replace(/，+$/g, '')
      .replace(/^，/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return segments;
}

/** 不同镜头使用不同景别，制造真实分镜的镜头变化
 * R18 6段式景别：出场(wide) → 前戏(medium) → 剧情(close) → 激情(mid-close) → 高潮(extreme close) → 收尾(medium)
 */
function pickFraming(shotIdx: number, totalShots: number, r18: boolean): string {
  if (totalShots <= 2) return shotIdx === 0 ? 'Medium establishing shot' : 'Close-up';
  if (r18 && totalShots >= 5) {
    const shots = [
      'Wide establishing shot showing the full body and wardrobe',
      'Medium shot capturing foreplay, facial expression, and rising intimacy',
      'Close-up on the intimate action and the character’s expression',
      'Medium-close shot following position changes and body movement',
      'Tight close-up on the climax and the character’s reaction',
      'Medium shot of the resting aftermath and satisfied expression',
    ];
    return shots[shotIdx % shots.length];
  }
  const ratio = shotIdx / Math.max(totalShots - 1, 1);
  if (ratio < 0.25) return 'Wide establishing shot';
  if (ratio < 0.5) return 'Medium shot';
  if (ratio < 0.75) return 'Close-up tracking the action';
  return r18 ? 'Tight intimate close-up' : 'Medium-close shot';
}

function pickCameraMovement(shotIdx: number, totalShots: number, r18?: boolean): string {
  if (r18 && totalShots >= 5) {
    const moves = [
      'The camera holds steady and observes',
      'The camera slowly pushes in toward the intimacy',
      'The camera tilts gently to follow the interaction',
      'The camera moves dynamically with the rhythm',
      'The camera holds steady at the peak',
      'The camera slowly pulls back to the aftermath',
    ];
    return moves[shotIdx % moves.length];
  }
  const ratio = shotIdx / Math.max(totalShots - 1, 1);
  if (ratio < 0.25) return 'The camera pushes in slowly';
  if (ratio < 0.5) return 'The camera holds steady with a slight handheld feel';
  if (ratio < 0.75) return 'The camera tilts gently to follow the action';
  return 'The camera settles on the final expression';
}

function pickBodyDetail(shotIdx: number, r18: boolean, totalShots?: number): string {
  if (!r18) {
    const details = [
      'Skin carries a light sheen, and the muscles visibly engage',
      'Breathing deepens and the shoulders roll with the movement',
      'The facial expression intensifies, with focus on the action',
      'The limbs extend smoothly through the full range, with controlled posture',
    ];
    return details[shotIdx % details.length];
  }
  const details = [
    'The character moves naturally through the full-body action with visible weight and balance',
    'Breathing, gaze, and hand placement stay coherent with the described action',
    'The expression and body tension build continuously without repeating an earlier beat',
    'The movement reaches its peak with a clear, single culminating action',
  ];
  return details[shotIdx % details.length];
}

function pickAudioCue(shotIdx: number, r18: boolean): string {
  if (!r18) {
    const cues = [
      'Audio: soft ambient room tone',
      'Audio: controlled breathing',
      'Audio: rhythmic movement and fabric contact',
      'Audio: a single sustained exhale as the action settles',
    ];
    return cues[shotIdx % cues.length];
  }
  const cues = [
    'Audio: soft breathing mixed with deepening respiration',
    'Audio: intimate body-contact foley with building breath',
    'Audio: sustained breathing and natural exertion',
    'Audio: a final sharp breath followed by a long exhale',
  ];
  return cues[shotIdx % cues.length];
}

function pickR18AudioCue(shotIdx: number, totalShots: number): string {
  const cues = [
    'Audio: alluring ambient music, fabric rustle, rising breath, and footsteps',
    'Audio: intimate skin contact, soft breathing, and rising vocal response',
    'Audio: wet close-contact foley, breathing, and building tension',
    'Audio: peak exertion, rhythmic body contact, and sharp breath',
    'Audio: climax release, intense breathing, and a clear final vocal response',
    'Audio: tired deep breathing, fading ambience, and a satisfied sigh',
  ].slice(0, Math.min(totalShots, 6));
  return cues[shotIdx % cues.length];
}

/** 生成 detailed_description 段落 */
function buildDetailedDescription(
  shots: H3Shot[],
  imageUrls: string[],
  duration: number,
  r18: boolean
): string {
  const lines: string[] = ['detailed_description:'];
  const styleIntro = r18
    ? 'Live-action cinematic adult-film style with intimate mood lighting, shallow depth of field, and natural sound.'
    : 'Live-action cinematic style with natural lighting, shallow depth of field, and ambient sound.';
  lines.push(styleIntro);
  for (const shot of shots) {
    if (shot.index === 1) lines.push(`[Shot 1] ${shot.description}`);
    else lines.push(`[Shot ${shot.index}] ${shot.timestamp || ''} ${shot.description}`);
  }
  return lines.join('\n');
}

/** 生成 overall_soundscape 段落 */
function buildSoundscape(r18: boolean): string {
  return r18
    ? 'overall_soundscape: Natural ambience, breathing, fabric movement, and intimate body-contact foley; all sounds stay in sync with the picture. Only the short lines inside <d>...</d> are spoken.'
    : 'overall_soundscape: Natural ambience for the setting, subtle movement sounds, and the short lines inside <d>...</d>.';
}

/** 生成 non_diegetic_music 段落 */
function buildMusic(): string {
  return 'non_diegetic_music: None';
}

// ─── 主导出函数 ──────────────────────────────────────────────────────────────

/**
 * 生成完整的 MiniMax-H3 Ref2VA 六段式提示词
 *
 * @param options 生成参数
 * @returns 完整的 H3 提示词字符串
 */
export function generateH3Prompt(options: H3PromptOptions = {}): string {
  const {
    imageUrls = [],
    subjectDescriptions = [],
    duration = 15,
    shotCount: requestedShotCount,
    r18 = false,
    sceneDescription,
    imagePrompt,
    shots,
    soundscape,
    music,
  } = options;

  // 优先使用传入的 shots，其次自动生成
  // Keep the prompt English. If an older caller still supplies free-form Chinese
  // scene text, convert it to the English extractor; preserve <d> dialogue as-is.
  const chineseOutsideDialogue = !!sceneDescription && /[\u4e00-\u9fff]/.test(
    sceneDescription.replace(/<d>[\s\S]*?<\/d>/gi, ''),
  );
  const normalizedScene = chineseOutsideDialogue && sceneDescription
    ? [
        extractVideoPromptFromImagePrompt({ imagePrompt: imagePrompt || '', sceneDescription, r18Mode: r18 }),
        ...[...sceneDescription.matchAll(/<d>[\s\S]*?<\/d>/gi)].map((m) => m[0]),
      ].join(' ')
    : sceneDescription;

  const effectiveShots = shots ?? buildShotsFromImagePrompt(
    imagePrompt || '',
    duration,
    r18,
    normalizedScene,
    requestedShotCount,
  );

  const parts = [
    buildSubjectDefinitions(imageUrls, subjectDescriptions, r18),
    buildSummary(imageUrls, r18, normalizedScene),
    buildRetentionAnalysis(imageUrls, r18),
    buildDetailedDescription(effectiveShots, imageUrls, duration, r18),
    soundscape ?? buildSoundscape(r18),
    music ?? buildMusic(),
  ];

  const prompt = parts.join('\n\n');
  return r18 ? applyPovVisualUpgrade(prompt, { duration, force: true }) : prompt;
}

/**
 * 根据图片提示词列表批量生成 H3 提示词（用于分镜场景）
 *
 * @param imagePrompts 图片提示词数组，每个元素对应一个分镜
 * @param durationPerShot 每个分镜对应的视频时长（秒），默认 5
 * @param options 其他生成参数
 * @returns Map<分镜序号, H3提示词>
 */
export function generateH3PromptsForStoryboard(
  imagePrompts: string[],
  durationPerShot: number = 5,
  options: Partial<Omit<H3PromptOptions, 'imagePrompt' | 'shots'>> = {}
): Map<number, string> {
  const result = new Map<number, string>();

  imagePrompts.forEach((prompt, idx) => {
    const shotDuration = options.duration ?? durationPerShot;
    const h3Prompt = generateH3Prompt({
      ...options,
      imagePrompt: prompt,
      duration: shotDuration,
    });
    result.set(idx + 1, h3Prompt);
  });

  return result;
}

/**
 * 根据分镜数据批量生成 H3 提示词（用于剧情分镜场景）
 *
 * @param panels 分镜数组，每个包含 image_prompt 和 scene_description
 * @param durationPerShot 每个分镜的时长（秒），默认 5
 * @param options 其他生成参数
 * @returns Map<分镜序号, H3提示词>
 */
export function generateH3PromptsForPanels(
  panels: { image_prompt: string; scene_description?: string }[],
  durationPerShot: number = 5,
  options: Partial<Omit<H3PromptOptions, 'imagePrompt' | 'shots' | 'sceneDescription'>> = {}
): Map<number, string> {
  const result = new Map<number, string>();

  panels.forEach((panel, idx) => {
    const h3Prompt = generateH3Prompt({
      ...options,
      imagePrompt: panel.image_prompt,
      sceneDescription: panel.scene_description,
      duration: options.duration ?? durationPerShot,
    });
    result.set(idx + 1, h3Prompt);
  });

  return result;
}

// ════════════════════════════════════════════════════════════════════════════════
// ─── 分镜分片模式 (Per-Panel Shot Mode) ────────────────────────────────────
//
// 1 个图片分镜 ↔ 1 个视频提示词 (1:1 对应)。每个分镜的提示词只包含：
//   [Shot N] 对应<Picture N>，<运动/动作描述>
//
// 共享部分 (subject_definitions, summary, detailed_description 开场白,
// overall_soundscape, non_diegetic_music) 只生成一次，
// 在最终调用长视频 v1.1 时拼接成完整提示词。
//
// 工作流：
//   1. 调用 generateH3PromptsForPanelsV2 生成每个分镜的 [Shot N] 提示词
//   2. 调用 generateH3CommonParts 一次性生成共享部分
//   3. 用户点击"批量上传到长视频 v1.1"时：
//      - 上传所有分镜图到 slots 0..N-1
//      - 调用 assembleH3Prompt 拼接完整提示词
//      - 跳转到 NinfiniteLongVideoPage
// ════════════════════════════════════════════════════════════════════════════════

/** 单个分镜的 Shot 提示词结构 */
export interface H3PanelShot {
  /** 分镜序号 (从 1 开始) */
  panelIndex: number;
  /** 对应的图片引用编号 */
  pictureNumber: number;
  /** 时间戳 (第一个镜头为 undefined) */
  timestamp?: string;
  /** Shot 提示词完整字符串，例如：
   *   "[Shot 1] 对应<Picture 1>，中景，<Subject 1>端着咖啡站在店内，..."
   *   或
   *   "[Shot 2] At 00:01.800，对应<Picture 2>，<Subject 2>走入画面，..."
   */
  shotPrompt: string;
}

/** 共享部分结构 */
export interface H3CommonParts {
  subjectDefinitions: string;
  summary: string;
  retentionAnalysis: string;
  detailedDescriptionIntro: string;
  overallSoundscape: string;
  nonDiegeticMusic: string;
}

/**
 * 从 LLM 返回中提取 Shot N 的运动描述。
 *
 * 处理三种情况：
 *   A. LLM 返回的是 i2v 单段运动描述（80-150 字）→ 原样返回
 *   B. LLM 返回的是 H3 Ref2VA 六段式（含 `[Shot N]` 行）→ 抽出对应 Shot 的描述
 *   C. LLM 返回的是 H3 Ref2VA 但缺 Shot 标记 → 抽出 detailed_description 下第一段
 *
 * @param llmOutput 原始 LLM 返回
 * @param shotNumber 要提取的 Shot 编号（1-based）
 * @returns Shot N 的纯运动描述（无 H3 头部标记）；若完全无法识别则返回原文本
 */
export function extractShotFromLLMOutput(llmOutput: string, shotNumber: number): string {
  if (!llmOutput) return '';
  const text = llmOutput.trim();
  if (!text) return '';

  // A. 匹配 `[Shot N]` / `[镜头 N]` 行
  const shotPatterns: RegExp[] = [
    new RegExp(`\\[Shot\\s*${shotNumber}\\b[^\\]]*\\][^\\n]*`, 'i'),
    new RegExp(`\\[镜头\\s*${shotNumber}\\b[^\\]]*\\][^\\n]*`, 'i'),
  ];

  for (const pat of shotPatterns) {
    const m = text.match(pat);
    if (m) {
      const line = m[0];
      // 优先：抽出 `对应<Picture N>，<motion>` 之后的部分
      const afterPicture = line.match(/对应<Picture\s*\d+>[，,]\s*(.+)$/);
      if (afterPicture && afterPicture[1].trim()) {
        return afterPicture[1].trim();
      }
      // 次选：去掉 `[Shot N] At 00:00.000，对应<Picture N>，` 头部
      const cleaned = line
        .replace(/\[(?:Shot|镜头)\s*\d+\]\s*(?:At\s+[\d:.]+\s*)?/, '')
        .replace(/对应<Picture\s*\d+>[，,]\s*/, '')
        .trim();
      if (cleaned) return cleaned;
      // 最后兜底：去掉 [Shot N] 前缀后整行
      const stripped = line.replace(/\[(?:Shot|镜头)\s*\d+\][^，,\n]*[，,]\s*/, '').trim();
      if (stripped) return stripped;
    }
  }

  // B. 没有 Shot 标记但含 detailed_description / subject_definitions → 是 H3 格式
  if (/detailed_description\s*:|subject_definitions\s*:/i.test(text)) {
    const lines = text.split('\n');
    let inDetailed = false;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (/^detailed_description\s*:/i.test(line)) { inDetailed = true; continue; }
      if (!inDetailed) continue;
      if (/^(overall_soundscape|non_diegetic_music|retention_analysis|summary|subject_definitions)\s*:/i.test(line)) break;
      if (/^\[(?:Shot|镜头)\s*\d+\]/i.test(line)) continue;
      if (/^目标视频采用/.test(line)) continue;
      return line;
    }
    return text;
  }

  // C. 不是 H3 格式也不是 i2v 单段 → 原样返回
  return text;
}

/**
 * 从图片提示词/LLM 返回中提取运动/动作描述（用于 Shot 提示词）。
 *
 * LLM (`expandVideoFromImage`) 偶尔会忽略 i2v system prompt 的限制，把整段
 * H3 Ref2VA 六段式输出塞进单次响应（包含 subject_definitions / summary /
 * retention_analysis / detailed_description / [Shot 1..6] 等）。如果不处理，
 * Shot 1 就会包含全部 6 个 Shots 的内容，破坏单分镜 1:1 对应关系。
 *
 * 这里先尝试从 LLM 返回中精确提取当前 Shot N 的描述：
 *   1. 如果包含 `[Shot N] ... 对应<Picture N>，<motion>` 标记 → 抽出 <motion>
 *   2. 否则尝试提取 `detailed_description:` 之后的第一段镜头描述
 *   3. 都没有则退回到 image_prompt 或默认模板
 */
function extractMotionFromPanel(
  panel: { image_prompt: string; scene_description?: string },
  shotNumber: number,
  r18: boolean,
): string {
  const sceneDesc = (panel.scene_description || '').trim();

  if (sceneDesc) {
    // 用后处理函数提取 Shot N 的纯运动描述（自动剔除 H3 六段式头部）
    const extracted = extractShotFromLLMOutput(sceneDesc, shotNumber);
    if (extracted) return extracted;
    return sceneDesc;
  }

  // Fallback: 使用 image_prompt 作为描述基线
  const base = (panel.image_prompt || '').trim();
  if (!base) return '角色保持画面构图，动作自然流畅。';
  return base;
}

/**
 * 为单个分镜生成 Shot 提示词（[Shot N] 对应<Picture N>，<description>）
 *
 * 输出格式严格对齐官方 H3 模板：
 *   [Shot 1] 对应<Picture 1>，<motion description>
 *   [Shot 2] At 00:01.800，对应<Picture 2>，<motion description>
 *
 * @param panelIndex 分镜序号 (从 0 开始)
 * @param panel { image_prompt, scene_description }
 * @param totalPanels 总分镜数
 * @param duration 总视频时长（秒）
 * @param r18 是否 R18
 * @returns H3PanelShot 对象
 */
export function generateH3ShotPrompt(
  panelIndex: number,  // 0-based
  panel: { image_prompt: string; scene_description?: string },
  totalPanels: number,
  duration: number = 15,
  r18: boolean = false,
): H3PanelShot {
  const pictureNumber = panelIndex + 1;
  const shotNumber = pictureNumber;
  const motion = extractMotionFromPanel(panel, shotNumber, r18);

  // 计算时间戳：每个 Shot 持续 duration/totalPanels 秒
  let timestamp: string | undefined;
  if (shotNumber > 1) {
    const interval = duration / totalPanels;
    const seconds = Math.round((shotNumber - 1) * interval * 1000) / 1000;
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3).padStart(6, '0');
    timestamp = `${String(mins).padStart(2, '0')}:${secs}`;
  }

  let shotPrompt: string;
  if (shotNumber === 1) {
    shotPrompt = `[Shot ${shotNumber}] 对应<Picture ${pictureNumber}>，${motion}`;
  } else {
    shotPrompt = `[Shot ${shotNumber}] At ${timestamp}，对应<Picture ${pictureNumber}>，${motion}`;
  }

  return {
    panelIndex: pictureNumber,
    pictureNumber,
    timestamp,
    shotPrompt,
  };
}

/**
 * 批量为多个分镜生成 Shot 提示词
 */
export function generateH3ShotPromptsForPanels(
  panels: { image_prompt: string; scene_description?: string }[],
  duration: number = 15,
  r18: boolean = false,
): Map<number, H3PanelShot> {
  const result = new Map<number, H3PanelShot>();
  const total = panels.length;
  panels.forEach((panel, idx) => {
    const shot = generateH3ShotPrompt(idx, panel, total, duration, r18);
    result.set(shot.panelIndex, shot);
  });
  return result;
}

/**
 * 生成 H3 共享部分 (subject_definitions, summary, retention_analysis,
 * detailed_description intro, overall_soundscape, non_diegetic_music)。
 *
 * 这部分在一次生图中只生成一次，最终在调用长视频 v1.1 时
 * 与每个分镜的 Shot 提示词拼接成完整的 H3 提示词。
 */
export function generateH3CommonParts(
  panels: { image_prompt: string; scene_description?: string }[],
  options: {
    duration?: number;
    shotCount?: number;
    r18?: boolean;
    sceneDescription?: string;
    subjectDescriptions?: string[];
  } = {},
): H3CommonParts {
  const { duration = 15, r18 = false, sceneDescription, subjectDescriptions = [] } = options;

  // 用一个虚拟的 imageUrls 长度代表 Picture 数量
  const virtualImageUrls = Array(panels.length).fill('placeholder');
  const effectiveSubjectDescs = subjectDescriptions.length === panels.length
    ? subjectDescriptions
    : panels.map((p, i) => {
        // 从第一个图片提示词中提取简短主体描述
        const cleaned = (p.image_prompt || '').replace(/\[.*?\]/g, '').replace(/\s+/g, ' ').trim();
        if (cleaned.length > 80) {
          return cleaned.slice(0, 80).trim() + '…';
        }
        return cleaned || `<Picture ${i + 1}> 中的角色`;
      });

  return {
    subjectDefinitions: buildSubjectDefinitions(virtualImageUrls, effectiveSubjectDescs, r18),
    summary: buildSummary(virtualImageUrls, r18, sceneDescription),
    retentionAnalysis: buildRetentionAnalysis(virtualImageUrls, r18),
    detailedDescriptionIntro: r18
      ? 'Live-action cinematic adult-film style with intimate mood lighting and natural sound.'
      : 'Live-action cinematic style with natural lighting and ambient sound.',
    overallSoundscape: buildSoundscape(r18),
    nonDiegeticMusic: buildMusic(),
  };
}

/**
 * 将共享部分和每个分镜的 Shot 提示词拼接成完整 H3 提示词。
 * @param prependConstraint 可选的前置约束文本（如强制约束开关打开时传入 H3_CONSTRAINT_TEXT）
 */
export function assembleH3Prompt(
  commonParts: H3CommonParts,
  shotPrompts: H3PanelShot[],
  duration: number = 15,
  prependConstraint?: string,
): string {
  const shotLines = shotPrompts.map((s) => s.shotPrompt);

  // detailed_description 由 intro + shots 拼接
  const detailedDescription = [
    'detailed_description:',
    commonParts.detailedDescriptionIntro,
    ...shotLines,
  ].join('\n');

  const parts = [
    commonParts.subjectDefinitions,
    commonParts.summary,
    commonParts.retentionAnalysis,
    detailedDescription,
    commonParts.overallSoundscape,
    commonParts.nonDiegeticMusic,
  ];

  const basePrompt = parts.join('\n\n');
  const upgraded = applyPovVisualUpgrade(basePrompt, { duration });
  return prependConstraint ? `${prependConstraint}\n\n${upgraded}` : upgraded;
}

/**
 * 一次性函数：批量生成分镜 Shot 提示词 + 共享部分。
 * 返回 { shotPrompts: Map, commonParts } 供 UI 层缓存，
 * 后续上传时调用 assembleH3Prompt 拼接完整提示词。
 */
export function generateH3PromptsForPanelsV2(
  panels: { image_prompt: string; scene_description?: string }[],
  options: {
    duration?: number;
    r18?: boolean;
    sceneDescription?: string;
    subjectDescriptions?: string[];
  } = {},
): { shotPrompts: Map<number, H3PanelShot>; commonParts: H3CommonParts } {
  const { duration = 15, r18 = false } = options;
  return {
    shotPrompts: generateH3ShotPromptsForPanels(panels, duration, r18),
    commonParts: generateH3CommonParts(panels, options),
  };
}

/**
 * 单个分镜图 → H3 图生视频提示词（2-3 个 Shot，分镜图作为首帧）。
 *
 * 与旧的 generateH3ShotPrompt 不同：
 *  - 旧版把「全片 N 个分镜」拆成 [Shot 1..N]，每个分镜卡只拿到其中一个镜头；
 *  - 线性分镜是「一图一视频」，每个分镜需要自己的 2-3 个镜头，
 *    并且始终引用 <Picture 1>（该分镜图本身），不是全片第 N 张图。
 */
export function buildPanelH3Prompt(
  panel: { image_prompt?: string; scene_description?: string },
  options: { r18?: boolean; duration?: number; isFinal?: boolean; index?: number; total?: number; themeTitle?: string; storyOutline?: string } = {},
): string {
  const duration = Math.max(5, Number(options.duration) || 15);
  const index = options.index ?? 0;
  const total = Math.max(1, options.total ?? 1);
  const isFinal = options.isFinal ?? index === total - 1;
  const zh = String(panel.scene_description || '').replace(/\s+/g, ' ').trim();
  const en = String(panel.image_prompt || '').replace(/\s+/g, ' ').trim();
  const text = `${zh} ${en}`.toLowerCase();
  const negatedMale = /\b(?:no|without)\s+(?:men|man|males?)\b/i.test(text)
    || /无男性|没有男|无男伴|只有她|只有女性|两名女性|两个女人|女同|独自|单人/.test(zh);
  const hasMale = !negatedMale && (/男人|男性|男主|男伴|男技师|男教练|男球手|男演员|男治疗师|男同学|男同事|男医生|男秘书|男孩|男朋友|丈夫|儿子|兄弟|父亲|\bhe\b|\bhim\b|\bmale\b|\bman\b|\bmen\b|\btherapist\s+man\b/.test(text));
  const { oral: isOral, explicit: isSex } = detectLinearPanelAct(panel);

  // All descriptive language is English. Chinese is allowed only inside <d> dialogue.
  const femaleDesc = /韩国|korean/.test(text) ? 'the Korean woman' : /日本|japanese/.test(text) ? 'the Japanese woman' : /中国|chinese/.test(text) ? 'the Chinese woman' : 'the East Asian woman';
  const maleDesc = /黑人|black man/.test(text) ? 'the Black man' : 'the East Asian man';
  const safeEnglish = (value: string) => value.replace(/[\u3400-\u9fff]+/g, ' ').replace(/\s+/g, ' ').trim();
  const containsCjk = (value: string) => /[\u3400-\u9fff]/.test(value);
  // <Subject 3> is the SCENE, not the action. Feeding the whole image_prompt in
  // here (a) duplicated the subject line and (b) got sliced mid-word. Pull out
  // only location-ish phrases, at a word boundary, and drop body-part/clothing
  // fragments ("on the thighs under the gym shorts" is not a scene).
  const enClean = cleanPanelText(safeEnglish(en));
  const sceneCleanEn = cleanPanelText(safeEnglish(zh));
  const locationCandidates = (enClean.match(/\b(?:in|at|inside|on)\s+(?:the|a|an)?\s*[a-z][a-z\s-]{2,60}?(?=,|\.|;|$)/gi) || [])
    .map((s) => s.trim())
    .filter((s) => !/penis|vagina|thrust|nudity|nude|climax|thigh|waist|hip|hips|chest|breast|breasts|arm|arms|hand|hands|leg|legs|shoulder|shoulders|neck|face|lips|mouth|back|butt|buttocks|ass|skin|shorts|shirt|pants|skirt|dress|bra|panties|underwear|clothes|clothing|knee|knees|feet|foot|stomach|belly|wrist|hair|missionary|position|penetrat|intercourse|sex\b|panic|fear|angry|nervous|trembl|breath|glanc|stare|whisper|moan|scream|cry|tears|desire|pleasure|nightgown|pajamas|pyjamas|lingerie|silk|lace|heels|coat|jacket|uniform|suit\b|tie\b|gloves|stockings|boots|robe|gown|outfit|wardrobe|wearing|dressed/i.test(s));
  const preferredLocations = locationCandidates.filter((s) => /^(?:in|inside|at)\b/i.test(s));
  const sceneLocation = (preferredLocations.length ? preferredLocations : locationCandidates).slice(0, 2).join(', ') || 'the same location, lighting and props as the first frame';
  const [beat1, beat2, beat3] = buildLinearPanelBeats(panel, index, total, { honorPanelAct: true });
  // 时长分级：越长分镜越多（15s=3 → 30s=4 → 60s=6 → 120s=9 → 180s=11 → 240s=12），
  // 只在显式性行为/口交分镜里增加不同的插入姿势与口交节拍，非露骨分镜保持 3 镜。
  const panelShotCount = isSex || isOral ? computePanelShotCount(duration) : 3;
  const panelHasPenetration = isSex && (
    detectLinearSexPosition(panel) !== 'generic'
    || /【体位[：:]|penetrat|insert|thrust|fuck\b|vagina|pussy|\bsex\b|后入|插入|抽插|性交|做爱|性爱/i.test(text)
  );
  const extraBeats = panelShotCount > 3
    ? buildPanelDurationExtras(panelHasPenetration || !isOral, isOral, panelShotCount - 3)
    : [];
  const beatTexts = [beat1, beat2, ...extraBeats, beat3];
  const times = beatTexts.map((_, i) => formatTime((i * duration) / beatTexts.length));

  const phase = isFinal
    ? 'finale — complete this panel\'s action and reaction without introducing a new act'
    : index === 0
      ? 'opening — establish the participants, setting and the panel\'s specific action'
      : `middle beat ${index + 1}/${total} — continue the panel action and transition naturally into the next panel`;
  const title = safeEnglish(String(options.themeTitle || '')).slice(0, 120);
  // Keep the summary short: a plot line, never the entire panel prompt again.
  // Prefer an English scene_description (expanded animation prompt) when present;
  // otherwise use the cleaned English image_prompt. Strip [ANCHOR:...] first.
  // Prefer whichever field survives as real English prose after CJK stripping.
  const enWordCount = (t: string) => (t.match(/[A-Za-z]{2,}/g) || []).length;
  const plotSource = enWordCount(sceneCleanEn) >= enWordCount(enClean) && enWordCount(sceneCleanEn) > 6 ? sceneCleanEn : enClean;
  const clipAtWord = (value: string, max: number): string => {
    if (value.length <= max) return value;
    const cut = value.slice(0, max);
    const space = cut.lastIndexOf(' ');
    return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`;
  };
  const panelPlot = (() => {
    const first = clipAtWord(plotSource.split(/(?<=\.)\s/)[0], 180);
    // 去掉只剩标点的碎片（中英混杂剥离后常留下「， ， 、」），避免 summary 变成空话。
    const cleaned = first.replace(/[\s，、,;；。.]+/g, ' ').trim();
    if ((cleaned.match(/[A-Za-z]{2,}/g) || []).length < 3) return '';
    return first.replace(/^[\s，、,;；。.]+|[\s，、,;；。.]+$/g, '');
  })();
  // Never put the whole-film arc into a single panel prompt: doing so makes H3
  // jump straight to later acts (e.g. penetration during the opening dance panel).
  const storyLine = panelPlot || (title ? `${title}; the same coherent scene continues across ${total} panels` : 'the same coherent scene continues across the storyboard');

  // 台词已经写在每个 beat 里（剧情段是主题对白，激情段是情色对白），这里不再重复追加，
  // 只在收尾 shot 本身没有台词时补一句收束，且一句只给一个说话人。
  const closingLine = (isSex || isOral) && isFinal && !/<d>[\s\S]*?<\/d>/.test(beat3)
    ? `(S1): <d>${isOral ? '咽下去了……' : '别动……'}</d>`
    : '';
  // 铺垫段：只把情绪推到临界点，让下一格的激情接得上；不写说明性文字。
  const buildUpTail = isSex || isOral
    ? ''
    : index === 0
      ? ' End on a held look and a shaky breath.'
      : index === 1
        ? ' End with her not pulling away, breath catching.'
        : ' End with her wrist held, bodies nearly pressed together, breathing hard.';

  // 逐人衣着状态：首帧女穿男裸时要分开描述，不能一句 "clothing/nudity state" 笼统带过。
  const linearWardrobe = detectWardrobe(`${zh} ${en}`);
  const womanState = wardrobeWord(linearWardrobe.woman, 'wardrobe shown in the first frame');
  const manState = wardrobeWord(linearWardrobe.man, 'wardrobe shown in the first frame');
  const subjectLines = [
    `<Subject 1> is @Woman <Picture 1> — ${femaleDesc} in the first frame; preserve her exact face, hair and body proportions from <Picture 1>; preserve her visible ${womanState} of the first frame.`,
  ];
  if (hasMale) subjectLines.push(`<Subject 2> is @Man <Picture 1> — ${maleDesc} in the first frame; preserve his face, hair and build from <Picture 1>; preserve his ${manState} of the first frame.`);
  subjectLines.push(`<Subject 3> is @Scene — ${sceneLocation}; keep the same location, lighting and props in every shot.`);

  const hasDialogue = /[“"「].{1,80}[”"」]|台词[:：]|<d>/.test(`${zh} ${en}`);
  const shots = beatTexts.map((beat, i) => {
    const isClosingShot = i === beatTexts.length - 1;
    return `[Shot ${i + 1}] At ${times[i]}, ${beat}${isClosingShot ? `${closingLine ? ` ${closingLine}` : ''}${buildUpTail}` : ''}`;
  });
  const spoken = /<d>[\s\S]*?<\/d>/.test(shots.join('\n'));
  const soundLine = spoken
    ? `${isSex ? 'room tone, fabric friction, skin contact, breathing, loud rhythmic female moans and gasps, broken sobbing and tearful whimpering, wet squelching, skin-slapping, heavy male groans, synchronized vocal reactions' : 'room tone, natural ambient sounds, subtle movement and breathing'}. Only the short lines inside <d>...</d> are spoken; no narration, no gibberish.`
    : `${isSex ? 'room tone, fabric friction, skin contact and breathing, loud rhythmic female moans and gasps, broken sobbing and tearful whimpering, wet squelching and skin-slapping, heavy male groans' : 'room tone, natural ambient sounds, subtle movement and breathing'} only; no spoken lines, no narration, no gibberish.`;
  const speakerLine = hasDialogue && spoken
    ? `\nspeaker_mapping: ${hasMale ? '{(S1): the adult woman; (S2): the adult man}' : '{(S1): the adult woman}'}`
    : '';

  const prompt = `subject_definitions:
${subjectLines.join('\n')}
summary:
[reference generation] ${storyLine}${/[.!?…]$/.test(storyLine) ? '' : '.'} Panel ${index + 1}/${total}; ${phase}. One continuous ${duration}-second scene; identity, clothing state and location remain continuous from the first frame.
retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hair, body proportions and first-frame ${womanState} stay consistent.
${hasMale ? `<Subject 2> <Picture 1>: fully_preserved — face, hair, build and first-frame ${manState} stay consistent.\n` : ''}<Subject 3> @Scene: fully_preserved — same location, lighting and props in every shot.
detailed_description:
${shots.join('\n')}
Each shot continues the previous action.
overall_soundscape: ${soundLine}${speakerLine}
non_diegetic_music: None`;
  return isSex || isOral
    ? applyPovVisualUpgrade(prompt, { duration, force: true })
    : prompt;
}
