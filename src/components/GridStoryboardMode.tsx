import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutList, Wand2, Loader2, Check, X, Film, Sparkles,
  RotateCcw, Zap, History, Trash2, ChevronDown,
  ChevronUp, ChevronLeft, ChevronRight, Grid3X3, LayoutGrid,
  BookTemplate, ArrowLeft, Settings,
  Download, Heart, Copy, RefreshCw, ZoomIn, Shuffle, XCircle,
} from 'lucide-react';
import { GridPanelEditor } from './GridPanelEditor';
import { reconcileImagePromptColors } from '../utils/imagePromptColor';
import { _ensureSync, deleteCachedStoryboardPanelImages } from '../services/imageCacheService';
import { GRID_TEMPLATES, type GridTemplate } from '../data/gridTemplates';
import type { GridPanel, GridHistoryItem } from '../services/storage';
import {
  getGridHistory, addGridHistory, touchGridHistory, removeGridHistory, clearGridHistory, clearGridHistoryImages, updateGridHistoryImages,
  getGridSession, saveGridSession, clearGridSession,
  cacheStoryboardPanelImages, getCachedStoryboardPanelImages,
  addFavorite, removeFavorite, getFavorites, isFavorited as isFavoritedFn,
  resolvePanelImages,
  getBackendUrl,
} from '../services/storage';
import {
  generateStoryboardOutline,
  generateStoryboardThemes, listStoryboardThemes,
  getPromptTaskStatus,
  type StoryboardThemeOption,
  type StoryboardPanel,
} from '../services/promptApi';
import { useFinishedTaskImages } from '../contexts/FinishedTaskImagesContext';
import { MAX_TASKS, type TaskManagerReturn } from '../hooks/useTaskManager';
import type { GirlfriendPreset } from '../data/girlfriendPresets';
import { buildTxt2ImgNodeList } from '../utils/txt2imgNodeBuilder';
import { buildUnifiedTxt2ImgOptions } from '../utils/txt2imgDefaults';
import { withQualityBoost, sanitizePromptForClip } from '../constants';
import { normalizeMossPrompt } from '../utils/mossPrompt';
import { WORKFLOW, uploadImage } from '../services/runninghub';
import { composeGridStoryboard } from '../utils/gridComposite';
import { buildGridH3VideoPrompt, buildGridCellH3Prompt, detectWardrobe, detectLinearPanelAct, detectLinearSexPosition } from '../services/themeVideoPrompt';
import { VideoModelSettings, useVideoModelSettings } from './VideoModelSettings';
import { submitDaotaiVideo, pollDaotaiTask, concatDaotaiVideos } from '../services/daotai';
import { publishExternalVideoTask } from '../services/videoTaskBridge';
import { cacheVideo } from '../services/videoCache';
import { CachedVideo } from './CachedVideo';
import type { TabType } from '../types';

const GRID_LOG_PREFIX = '[GridStoryboardMode]';

type GridStep = 'themes' | 'edit' | 'view';
type GridSize = 4 | 6 | 9 | 12;

/**
 * Compute the (cols, rows) layout for a given number of panels.
 * Always uses a vertical 9:16 sheet, so cols ≤ rows:
 *   4 panels  → 2 cols × 2 rows (2×2)
 *   6 panels  → 2 cols × 3 rows (2×3)
 *   9 panels  → 3 cols × 3 rows (3×3)
 *  12 panels  → 3 cols × 4 rows (3×4)
 *  other → square-root balanced layout (still cols ≤ rows).
 */
const friendlyVideoError = (message?: string): string => {
  const raw = String(message || '').trim();
  if (!raw || /^(load failed|failed to fetch|networkerror|network request failed)$/i.test(raw)) {
    return '后端连接失败，请检查 9000 后端服务后重试';
  }
  return raw;
};

function getGridLayout(panelCount: number): { cols: number; rows: number; label: string } {
  if (panelCount === 4) return { cols: 2, rows: 2, label: '2×2' };
  if (panelCount === 6) return { cols: 2, rows: 3, label: '2×3' };
  if (panelCount === 9) return { cols: 3, rows: 3, label: '3×3' };
  if (panelCount === 12) return { cols: 3, rows: 4, label: '3×4' };
  // Generic fallback — pick the smallest cols such that cols*rows >= count
  const cols = Math.max(2, Math.ceil(Math.sqrt(panelCount)));
  const rows = Math.ceil(panelCount / cols);
  return { cols, rows, label: `${cols}×${rows}` };
}

const PANEL_PREFIX_RE = /^\s*Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]\s*/i;
const SHOT_PREFIX_RE = /^\s*SHOT\s*\d+\s*[—–-]\s*([^:\n]{1,100}):\s*/i;

function stripPanelLabel(text: string): string {
  let out = String(text || '').trim();
  out = out.replace(PANEL_PREFIX_RE, '');
  const shot = out.match(SHOT_PREFIX_RE);
  if (shot) out = out.replace(SHOT_PREFIX_RE, `${shot[1].trim()}. `);
  return out.trim();
}

function extractPanelBody(raw: string, panelNumber?: number): string {
  const label = panelNumber
    ? new RegExp(`Panel\\s*${panelNumber}(?:\\s*\\(\\s*row\\s*\\d+\\s*,\\s*column\\s*\\d+\\s*\\))?\\s*[:：]`, 'i')
    : /Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]/i;
  const m = raw.match(label) || raw.match(/Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]/i);
  if (!m || m.index === undefined) return stripPanelLabel(raw);
  const after = raw.slice(m.index + m[0].length);
  const next = after.match(/\n\s*Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]/i);
  return stripPanelLabel(next ? after.slice(0, next.index) : after);
}

function detectPanelPeople(text: string): number {
  const explicit = text.match(/\b(one|two|three|four|1|2|3|4)\s+(?:person|people|persons|characters?|figures?|women|men|girls?|boys?)\b/i);
  if (explicit) {
    const map: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, '1': 1, '2': 2, '3': 3, '4': 4 };
    return map[explicit[1].toLowerCase()] || 0;
  }
  if (/\b(couple|both people|both characters|two-shot)\b|两个人|两人|双人/i.test(text)) return 2;
  const hasWoman = /\b(woman|female|girl|bride|actress|model|she|her)\b|女人|女性|女主/i.test(text);
  const hasMan = /\b(man|male|boy|guy|coach|he|him|his)\b|男人|男性|男主|教练/i.test(text);
  if (hasWoman && hasMan) return 2;
  return hasWoman || hasMan ? 1 : 0;
}

function detectPanelShot(text: string): string {
  const m = text.match(/\b(extreme close-up|medium close-up|medium two-shot|medium full-body|full-body|wide establishing|establishing shot|wide shot|medium shot|close-up|over-the-shoulder|side profile|rear three-quarter|three-quarter|low angle|high angle|bird['’]?s?-?eye|top-down|macro|POV)\b/i);
  return m ? m[0] : '';
}

function detectPanelSetting(text: string): string {
  const m = text.match(/\b(?:inside|within|in|at|on)\s+(?:the\s+|a\s+|an\s+)?[^.;,\n]{2,80}/i);
  return m ? m[0].trim() : '';
}

function detectPanelLighting(text: string): string {
  const m = text.match(/\b(?:warm|dim|cool|bright|soft|harsh|natural|dramatic|neon|golden|sunset|lantern|candlelight|moonlight|sunlight|low-key|high-key)\b[^.;,\n]{0,60}\b(?:light|lighting|glow|sunlight|lantern|shadow)\b[^.;,\n]*/i)
    || text.match(/\blighting\b[^.;,\n]*/i);
  return m ? m[0].trim() : '';
}

function structureGridPanelText(text: string, index: number, previousPeople: number): { text: string; missing: string[]; people: number } {
  const clean = stripPanelLabel(text).replace(/\s+/g, ' ').trim();
  const missing: string[] = [];
  let people = detectPanelPeople(clean);
  if (!people) {
    people = previousPeople || 2;
    missing.push('人物数');
  }
  const shot = detectPanelShot(clean);
  if (!shot) missing.push('景别');
  let action = clean || 'a transitional moment in the same scene';
  if (shot && action.toLowerCase().startsWith(shot.toLowerCase())) {
    action = action.slice(shot.length).replace(/^[\s.:：,—-]+/, '');
  }
  action = action.replace(/^vertical\s+medium shot,\s*/i, '').trim() || 'a transitional moment in the same scene';
  const shotValue = shot || 'medium shot';
  // Keep the tile line readable, like a storyboard caption ("Medium shot,
  // woman in ... , coach ..."). Repeating "Setting:/Lighting:" in every tile
  // re-states the same room and light 9 times and dilutes the grid
  // instruction, so the tile only carries what is unique to it: shot + action.
  return {
    text: `${shotValue.charAt(0).toUpperCase()}${shotValue.slice(1)}, ${action}`,
    missing,
    people,
  };
}

const GRID_PANEL_LINE_RE = /^Panel\s+\d+\s+\(row\s+\d+,\s*column\s+\d+\)\s*(?:\[[^\]]*\])?\s*:/;

function validateGridPrompt(prompt: string, expectedCount: number, rows: number, cols: number): string[] {
  const warnings: string[] = [];
  const panelLines = prompt.split('\n').filter((line) => GRID_PANEL_LINE_RE.test(line));
  if (panelLines.length !== expectedCount) warnings.push(`九宫格校验：Panel 数量 ${panelLines.length} ≠ ${expectedCount}`);
  const layoutHits = prompt.match(/OUTPUT (?:LAYOUT\s*[—-]\s*MANDATORY|FORMAT):/g) || [];
  if (layoutHits.length !== 1) warnings.push(`九宫格校验：布局说明 ${layoutHits.length} 处（应为 1 处）`);
  if (!new RegExp(`strict ${rows} rows × ${cols} columns|strict ${cols}x${rows} grid`, 'i').test(prompt)) warnings.push(`九宫格校验：缺少 ${cols}×${rows} 布局声明`);
  if (/SHOT\s*\d+\s*[—–-]/i.test(prompt)) warnings.push('九宫格校验：仍含旧 SHOT 头');
  for (let i = 0; i < panelLines.length; i++) {
    const body = panelLines[i].replace(/^Panel\s+\d+\s+\(row\s+\d+,\s*column\s+\d+\)\s*(?:\[[^\]]*\])?\s*:\s*/i, '').trim();
    if (!body) warnings.push(`九宫格校验：第 ${i + 1} 格为空`);
  }
  return warnings;
}

function countStructuredGridPanels(prompt: string): number {
  return prompt.split('\n').filter((line) => GRID_PANEL_LINE_RE.test(line)).length;
}

/**
 * Structural gate before submitting a composite grid prompt to the image model.
 * Prevents stale editor text / legacy builder output (e.g. 8 Panel blocks with
 * SHOT headers, or 12-panel sheets) from being sent for a selected grid size.
 */
function isGridPromptStructureValid(prompt: string, expectedCount: number, rows: number, cols: number): boolean {
  if (!prompt.trim()) return false;
  if (countStructuredGridPanels(prompt) !== expectedCount) return false;
  const layoutHits = prompt.match(/OUTPUT (?:LAYOUT\s*[—-]\s*MANDATORY|FORMAT):/g) || [];
  if (layoutHits.length !== 1) return false;
  if (!new RegExp(`strict ${rows} rows × ${cols} columns|strict ${cols}x${rows} grid`, 'i').test(prompt)) return false;
  if (/SHOT\s*\d+\s*[—–-]/i.test(prompt)) return false;
  return true;
}

// All available categories for built-in templates
const ALL_CATEGORIES = [
  '全部',
  '都市夜景',
  '自然野外',
  '猎奇场景',
  '废弃工业',
  '运动健身',
  '猎奇特奇',
  '凌辱羞耻',
  '恐怖惊奇',
  '角色扮演',
  '著名景点',
  '中国著名',
  '裸体运动',
  '口交高潮',
  '强制凌辱',
] as const;

function formatElapsedTime(startTime?: number): string {
  if (!startTime) return '';
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  if (elapsed < 60) return `${elapsed}s`;
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  return `${mins}m${secs}s`;
}

function saveGridVideoHistory(url: string, prompt: string, taskId: string, title: string) {
  if (!url) return;
  try {
    const key = 'nsfwxo_video_history';
    const records = JSON.parse(localStorage.getItem(key) || '[]');
    if (records.some((r: any) => r.taskId === taskId && r.images?.[0] === url)) return;
    records.unshift({ id: `${taskId}-${Date.now()}`, prompt, images: [url], coins: 0, taskId, createdAt: Date.now(), workflowId: '2110330160000516098', title });
    localStorage.setItem(key, JSON.stringify(records.slice(0, 50)));
  } catch {}
}

async function detectGridLayout(url: string): Promise<{ cols: number; rows: number }> {
  try {
    const blob = url.startsWith('data:') ? await (await fetch(url)).blob() : await (await fetch(url, { mode: 'cors' })).blob();
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    const maxW = 600;
    const scale = Math.min(1, maxW / bmp.width);
    c.width = Math.max(1, Math.round(bmp.width * scale));
    c.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { cols: 3, rows: 3 };
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    const isWhite = (x: number, y: number) => {
      const i = (y * width + x) * 4;
      return data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235;
    };
    const v: number[] = [], h: number[] = [];
    for (let x = 0; x < width; x++) {
      let n = 0;
      for (let y = 0; y < height; y++) if (isWhite(x, y)) n++;
      if (n / height > 0.82) v.push(x);
    }
    for (let y = 0; y < height; y++) {
      let n = 0;
      for (let x = 0; x < width; x++) if (isWhite(x, y)) n++;
      if (n / width > 0.82) h.push(y);
    }
    const groups = (arr: number[]) => arr.filter((n, i) => i === 0 || n - arr[i - 1] > 3).length;
    const cols = Math.max(1, groups(v) - 1);
    const rows = Math.max(1, groups(h) - 1);
    if (cols * rows >= 4 && cols * rows <= 12) return { cols, rows };
  } catch {}
  return { cols: 3, rows: 3 };
}

async function cropGridCell(url: string, index = 0, cols = 3, rows = 3): Promise<File | null> {
  try {
    const blob = url.startsWith('data:') ? await (await fetch(url)).blob() : await (await fetch(url, { mode: 'cors' })).blob();
    const bmp = await createImageBitmap(blob);
    const cw = Math.floor(bmp.width / cols), ch = Math.floor(bmp.height / rows);
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bmp, (index % cols) * cw, Math.floor(index / cols) * ch, cw, ch, 0, 0, cw, ch);
    const out = await new Promise<Blob | null>(res => c.toBlob(res, 'image/png'));
    return out ? new File([out], `grid_cell_${index + 1}.png`, { type: 'image/png' }) : null;
  } catch { return null; }
}

function dedupeGridPanels(panels: GridPanel[]): GridPanel[] {
  const seen = new Set<string>();
  const picks = ['a different pose and moment', 'a changed gesture and body angle', 'a new arrangement of hands and action', 'a different moment in the same sequence', 'a subtle change in expression and pose'];
  return panels.map((p, i) => {
    let img = (p.image_prompt || '').trim();
    // 每格都塞一遍 [ANCHOR] 会产生互相冲突的服装/裸露状态；逐格生成只靠参考图锁人物
    img = img.replace(/\[ANCHOR:[^\]]*\]/gi, '');
    // 把旧 SHOT N — ...: 头化为镜头描述，不再追加 SHOT 编号头覆盖全局布局
    const shotHeader = img.match(SHOT_PREFIX_RE);
    if (shotHeader) img = img.replace(SHOT_PREFIX_RE, `${shotHeader[1].trim()}. `).trim();
    const hasCostume = /costume|leotard|dress|lingerie|thong|stockings|heels|tuxedo|tailcoat/i.test(img);
    if (hasCostume) img = img.replace(/\bfully nude\b/gi, 'partially undressed');
    if (i === panels.length - 1) {
      img = img
        .replace(/\bfacial\b/gi, 'thick white semen streaking across her cheek and open mouth')
        .replace(/tongue[^.]*\.?/gi, 'only her own tongue visible, no other person\'s tongue or mouth on her face.');
    }
    const key = img.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key) return { ...p, image_prompt: img };
    if (!seen.has(key)) { seen.add(key); return { ...p, image_prompt: img }; }
    const extra = picks[i % picks.length];
    return { ...p, image_prompt: `${img}, ${extra}, different moment and action from the previous panel` };
  });
}

interface GridStoryboardModeProps {
  r18Mode: boolean;
  taskManager: TaskManagerReturn;
  apiKey: string;
  displayLang: 'en' | 'zh';
  digitalHumanMode: boolean;
  selectedGirlfriend: GirlfriendPreset | null;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  onNavigate?: (tab: TabType) => void;
}

/**
 * Random sexy outfit for variety across panels.
 */
const sexyOutfitPool = [
  'sexy lace lingerie',
  'slip satin dress',
  'tight mini skirt with crop top',
  'V-neck silk blouse',
  'leather mini dress',
  'off-shoulder bodysuit',
  'sheer mesh top',
  'wrap dress with deep neckline',
  'corset with garter belt',
  'backless halter top',
  'bodycon dress',
  'plunging neckline top',
];

/**
 * Build a single grid storyboard prompt from individual panels.
 * Automatically adds sexy clothing descriptions to the base prompt.
 * Ensures character consistency and camera angle variety across panels.
 */
// Camera angles and shot types for variety
const cameraAngles = [
  'medium shot', 'close-up shot', 'wide shot', 'low angle shot',
  'high angle shot', 'over-the-shoulder shot', 'side profile shot',
  'Dutch angle shot', 'tracking shot', 'POV shot', 'establishing shot',
  'bird eye view', 'worm eye view', 'three-quarter view',
];

// Default clothing fallback for early panels lacking clothing descriptions
const SHE_CLOTHES = [
  'in a black evening gown','in a white blouse and pencil skirt','in a red cocktail dress',
  'in a casual t-shirt and jeans','in a light trench coat and skirt','in a floral sundress',
  'in a silk slip dress','in a denim jacket and shorts','in a cozy knit sweater and leggings',
  'in a white summer dress','in a black turtleneck and pleated skirt',
];
const HE_CLOTHES = [
  'in a dark shirt and slacks','in a white button-up and dress pants','in a black hoodie and jeans',
  'in a grey sweater and chinos','in a leather jacket and dark pants','in a light blue shirt and cargo pants',
  'in a navy blazer and trousers','in a casual polo and dark jeans',
];
const CLOTHING_RE = /\b(wearing|in a|in her|in his|in the|dressed in|dressed as|clothed|穿着|blouse|sweater|dress|skirt|shirt|jeans|suit|jacket|coat|lingerie|bikini|underwear|pants|t-shirt|hoodie|gown|apron|uniform|corset|silk|leather)/i;

function enforceGridPanelContinuity(text: string, idx: number, total: number): string {
  let out = text.trim();
  if (!out || total < 9) return out;
  const hasSexAction = /(sex|penetrat|thrust|riding|enters? her|insert|插入|进入|交合|性交|抽插)/i.test(out);
  // 每一格都必须有人：空镜、只有道具、没有身体或脸的画面都要补回人物。
  // 特写只允许「对着人的身体部位」并保留她的脸或上半身，不允许解剖剖面图或脱离人体的器官。
  const hasPerson = /\b(?:woman|man|she|her|he|his|body|face|breasts?|thighs?|hips?)\b|女人|女性|男人|男性|她|他|身体|脸/i.test(out);
  if (!hasPerson) {
    out = `${out} The adult woman's body and her face stay in frame: ${out}`;
  }
  if (/(cross[- ]section|anatomical diagram|cutaway|剖面|解剖图)/i.test(out)) {
    out = out.replace(/\b(?:cross[- ]section(?: view)?|anatomical diagram|cutaway(?: view)?)\b/gi, 'macro close-up on the joined bodies')
      .replace(/剖面(?:图|视角)?|解剖图/g, '交合处微距特写');
    out += ' Frame it on the two people, never as a medical diagram: her face or upper body is visible above the joined point.';
  }

  // Panel 4 (idx 3) in a 9/12-grid is a fixed passive buttocks display tile:
  // tight rear close-up, back to camera, buttocks toward the lens, no man in frame.
  // The video prompt later starts from this exact frame (male POV) and has the man
  // strip any remaining clothing, crouch behind her, spank her buttocks and lick her vulva.
  // Strip negated clauses first so "no penetration" is not read as insertion.
  const positive = out.replace(/\b(?:no|without|never)\s+(?:[a-z]+\s+){0,3}(?:penetration|insertion|inserting|thrusting|intercourse|man'?s?\s+genitals)\b/gi, ' ');
  if ((total === 9 || total === 12) && idx === 3) {
    out = 'Vertical tight rear close-up from behind at hip height, male POV: the adult woman\'s buttocks fill the frame, her back fully to the camera, legs slightly apart, buttocks presented toward the lens; if any clothing covers her lower body, it is pulled down or lifted aside enough to expose her buttocks, no man in frame, no penetration, no male genitals; same character, location, lighting and wardrobe/nudity continuity as the adjacent panels.';
  }

  // Panel 6 (idx 5) in a 9-grid is the oral beat: heterosexual → fellatio with
  // deep-throat, two women → cunnilingus, solo → clitoral masturbation.
  // The replacement text is deliberately plain: it names only the act itself,
  // never "no insertion / same undress state / 69 options" style boilerplate.
  if ((total === 9 || total === 12) && idx === 5) {
    const hasOral = /(oral|fellatio|blowjob|cunnilingus|69|lick|口交|舔)/i.test(out);
    const hasInsertion = /(penetrat|thrust|enters? her|insert|插入|抽插)/i.test(positive);
    const hasMale = /\b(?:man|men|he|his|him|male|guy)\b|男人|男性|男子|他/i.test(out);
    if (!hasOral || hasInsertion) {
      out = hasMale
        ? `Vertical medium close-up of the adult woman on her knees, the adult man standing over her as she takes his shaft into her mouth, lips sealed around it, tongue circling the head; he gathers her hair and pushes deeper until her nose meets his pelvis, her throat working around him, saliva on her chin.`
        : `Vertical medium close-up of the adult woman alone, lying back with her legs spread, two fingers circling her clit and dipping inside, hips rocking into her own hand.`;
    }
  }

  // Panel 5: overhead/bird's-eye shots are often so wide that the joined
  // bodies become tiny. Keep the overhead angle but make it a tight
  // close-up of the point of penetration.
  if (idx === 4 && hasSexAction && /(overhead|bird['’]?s?-?eye|top[- ]down|俯拍|鸟瞰)/i.test(out)) {
    out = out
      .replace(/overhead\s+bird['’]?s?-?eye\s+wide\s+shot/gi, 'tight high-angle overhead close-up')
      .replace(/overhead\s+wide\s+shot/gi, 'tight high-angle overhead close-up')
      .replace(/bird['’]?s?-?eye\s+wide\s+shot/gi, 'tight high-angle overhead close-up')
      .replace(/wide shot/gi, 'medium close-up');
    out += ' Framing is tight on the two joined bodies: hips, thighs and the point of penetration fill most of the frame, with clear visible insertion; keep the same partners, position and lighting as the adjacent panels.';
  }

  // Panel 5 fixed beat: female masturbation fitting the scene (standing in the
  // space or lying on its surface), no male insertion and no squirting.
  if (idx === 4 && (total === 9 || total === 12)) {
    out = 'Vertical medium close-up of the adult woman alone, masturbating: she stands leaning back against the scene\'s railing/wall or lies back on the scene\'s bench/seat, one hand spreading her thighs, two fingers working her clit and dipping inside in a fast rhythm, her other hand on her breast, mouth open, breath ragged, hips lifting into her own hand; same character, location, lighting and wardrobe continuity as the adjacent panels, no man, no penis, no penetration, no squirting.';
  }

  // Panel 8 in a 9-grid: a reflection/expression description alone easily
  // collapses to a solo portrait. Force the partner and the ongoing action to remain.
  if (total === 9 && idx === 7) {
    const hasMale = /\b(man|male|his|him|he)\b|男人|男性|男主/i.test(out);
    const hasOngoing = /(thrust|enter|insert|riding|fuck|sex|penetrat|插入|抽插|进入)/i.test(out);
    if (!hasMale || !hasOngoing) {
      out += ' The same male partner from panel 7 stays in frame with her, same undress state, same ongoing sexual position and body contact; both partners together, never a solo clothed woman or an empty hallway.';
    }
    if (/(fully clothed|wearing|dressed|穿衣|穿着)/i.test(out)) {
      out += ' Do not revert to clothed clothing: preserve the same nude/half-undressed state as panel 7.';
    }
  }

  // Panel 9: the final cell must land on one explicit climax state: creampie
  // close-up (still inserted) or oral facial. Keep it to ONE state, with the
  // people in frame, and do not stack extra actions like pulling out.
  if (total === 9 && idx === 8) {
    const oralEnding = /(oral|blowjob|fellatio|suck|口交|口爆)/i.test(out);
    if (oralEnding) {
      out += ' Final panel: explicit oral facial climax — he ejaculates into or onto her open mouth, with visible semen on her tongue and lips; keep the same partners, action and undress state, her face clearly in frame.';
    } else {
      out = out
        .replace(/\b(?:man\s+)?(?:pulls?\s+out|withdraws?|pulled\s+out|withdrawing)\b/gi, 'keeps his penis inserted')
        .replace(/\bonto (?:her lower back|the glass|her back)[^.]*\.?/gi, 'inside her vagina');
      out += ' Final panel: one unambiguous climax close-up with his penis still fully inserted in her vagina — he thrusts deep and ejaculates inside her, semen visibly overflowing at the joined point (creampie close-up), her face or upper body visible above the joined point; keep the same male and female partners, position and undress state. Never pull out, never withdraw before or during the shot. Do not switch to a soft afterglow, a clothed ending, or a non-explicit standing shot.';
    }
  }
  return out;
}

const UNDRESS_REQUEST_RE = /脱衣|脱掉|脱下|褪下|剥去|解开|掀|撩起|全裸|裸体|赤裸|露胸|露乳|undress|strip|takes? off|pulls? off|pulls? (?:down|up|aside)|pushes? (?:it )?aside|slips? off|sliding off|slides? (?:down|off)|lift(?:s|ed)? (?:her|the) (?:skirt|dress|shirt|top)|bunched|torn|ripped|unbutton|unzip|remove[sd]? (?:her|his|the) (?:clothes|shirt|dress|bra|panties|skirt|top)|nude|naked|topless|bare breasts|half[- ]undressed/i;

// Explicit acts that already imply exposed genitals, so the clothed lock must
// stop there (genital contact, oral, insertion). Kissing/caressing alone does
// NOT count: that is the foreplay that stays dressed.
const EXPOSED_ACT_RE = /\b(?:oral|fellatio|blowjob|cunnilingus|69|erect penis|his penis|her vulva|her vagina|her clitoris|her clit|buttocks (?:presented|exposed|toward)|spread(?:s|ing)? her (?:thighs|legs|pussy)|fingers? (?:into|inside) her|lick(?:s|ing)? (?:her|his) (?:vulva|vagina|pussy|clit))\b|口交|舔阴|阴茎|阴道|阴部|插(?:入|进)|交合/i;

/**
 * Positive wardrobe lock for opening / foreplay tiles.
 * The state is carried from tile to tile: 穿衣状态延续，直到剧本第一次明确脱衣
 * 或出现裸体描述为止（脱衣后不回穿，之后的格子不再加穿衣锁）。
 * Does not change the story and does not know any theme, location or outfit:
 * it only states "this tile is still dressed", the same way the made-nude
 * carry states "this tile is nude".
 */
function enforceEarlyPanelWardrobe(
  text: string,
  state: { woman: 'clothed' | 'nude' | 'unknown'; man: 'clothed' | 'nude' | 'unknown'; undressed: boolean },
): string {
  const out = text.trim();
  if (!out) return out;
  const wardrobe = detectWardrobe(out);
  // Strip negated clauses first: "no penetration yet" must not read as insertion.
  const positive = out.replace(/\b(?:no|without|never|not)\s+(?:[a-z]+\s+){0,3}(?:penetration|insertion|inserting|thrusting|intercourse|sex|nudity|nude|undress\w*|clothing removal)\b/gi, ' ')
    .replace(/(?:无|没有|不|未|禁止|避免|无需|不需要)(?:任何)?(?:插入|抽插|内射|性交|做爱|口交|裸体|全裸|脱衣|露点)/g, ' ');
  const asksUndress = UNDRESS_REQUEST_RE.test(positive)
    // Genital contact / oral / insertion implies the undress point has passed:
    // do not lock "fully clothed" onto an explicit sex panel.
    || EXPOSED_ACT_RE.test(positive);
  if (asksUndress || wardrobe.woman === 'nude' || wardrobe.man === 'nude') {
    state.undressed = true;
    if (wardrobe.woman === 'nude') state.woman = 'nude';
    if (wardrobe.man === 'nude') state.man = 'nude';
  } else {
    // Nothing undressed yet: clothing carries forward to the next tile.
    if (wardrobe.woman === 'clothed') state.woman = 'clothed';
    if (wardrobe.man === 'clothed') state.man = 'clothed';
  }
  if (state.undressed) return out;

  const hasWoman = /\b(?:woman|women|she|her|female|girl)\b|女人|女性|女子|她|女孩|<Picture\s*1>/i.test(out);
  const hasMan = /\b(?:man|men|he|his|him|male|guy)\b|男人|男性|男子|他|壮硕男性/i.test(out);
  // A tile that only describes the man (e.g. "the man presses her from behind")
  // still contains the woman, and a tile that only describes her still contains
  // him in a two-person sheet: lock everyone who is still dressed and present.
  const mentionsPartner = /\b(?:behind her|against her|from behind|her waist|her hips|her breasts?|into her|between her)\b|从背后|环抱|搂住|抱住|按住|压住|贴近/i.test(out);
  const locks: string[] = [];
  if ((hasWoman || mentionsPartner) && state.woman === 'clothed') {
    locks.push('the adult woman wears the outfit described above, fully on');
  }
  if ((hasMan || mentionsPartner) && state.man === 'clothed') {
    locks.push('the adult man wears his outfit described above, fully on');
  }
  if (!locks.length) return out;
  // Also forbid the shared-sheet bleed: keep this tile dressed like the
  // previous tile, stated positively (no "not nude" negation for the model).
  return `${out} Wardrobe lock for this panel only: ${locks.join('; ')}. This tile stays fully dressed like the previous tile.`;
}

const normalizeGridPanelPrompt = (panel: GridPanel, idx: number, total: number) => {
  const raw = panel.image_prompt || panel.scene_description || '';
  const text = extractPanelBody(raw, panel.panel_number || idx + 1);
  const normalized = enforceGridPanelContinuity(text, idx, total);
  return normalized;
};

// 九宫格第 6 格固定为口交节拍：图片提示词、界面展示、视频首帧必须同源，
// 避免大纲里原始的第 6 格文本（例如“站立后入”）残留在 scene_description 中，
// 导致视频脚本把口交首帧误判成插入动作。
const GRID_ORAL_SCENE_ZH =
  '【第6镜·口交】成年女性跪在成年男性身前，含住并吞吐他的性器，随后深喉；同一场景与人物，首帧为口交姿势，视频结尾口爆（射在口腔与面部）。';
const GRID_MASTURBATION_SCENE_ZH =
  '【第5镜·自慰】成年女性独自在场景中自慰：倚靠墙边或坐在/躺在场景座椅上，双腿微张，一只手揉弄阴蒂并探入手指自慰，另一只手抚摸胸部，呼吸急促、神情沉醉；同一场景与人物，服装与相邻分镜保持连续，首帧无男性。';

/**
 * 视频提示词必须与首帧图同源：九宫格/十二宫格图片是经过 enforceGridPanelContinuity
 * 修正后生成的，视频若用原始 panel 文本，就会出现「首帧是自慰/背对特写、提示词却是插入」的错位。
 */
function alignPanelWithGridImage(panel: GridPanel, index: number, total: number): GridPanel {
  const normalized = normalizeGridPanelPrompt(panel, index, total);
  if ((total === 9 || total === 12) && index === 4) {
    return { ...panel, scene_description: GRID_MASTURBATION_SCENE_ZH, image_prompt: normalized };
  }
  if ((total === 9 || total === 12) && index === 5) {
    return { ...panel, scene_description: GRID_ORAL_SCENE_ZH, image_prompt: normalized };
  }
  return { ...panel, image_prompt: normalized };
}

export interface GridPromptBuildResult {
  prompt: string;
  warnings: string[];
}

function buildFullGridPrompt(panels: GridPanel[], gridSize: number): string {
  return buildFullGridPromptDetailed(panels, gridSize).prompt;
}

export function buildFullGridPromptDetailed(
  panels: GridPanel[],
  gridSize: number,
  options?: { anchorText?: string },
): GridPromptBuildResult {
  if (panels.length === 0) return { prompt: '', warnings: [] };

  const layout = getGridLayout(gridSize);
  const cols = layout.cols;
  const rows = layout.rows;
  const panelTotal = cols * rows;
  const layoutLabel = layout.label;

  const promptPanels: GridPanel[] = panels.slice(0, panelTotal).map((p, i) => ({ ...p, panel_number: i + 1 }));
  while (promptPanels.length < panelTotal) {
    const i = promptPanels.length;
    const prev = promptPanels[i - 1];
    const next = panels[i];
    const prevText = prev ? extractPanelBody(prev.image_prompt || prev.scene_description || '', prev.panel_number) : null;
    const nextText = next ? extractPanelBody(next.image_prompt || next.scene_description || '', next.panel_number) : null;
    const filled = autoFillPanelContent(i + 1, prevText, nextText);
    promptPanels.push({ panel_number: i + 1, scene_description: filled, image_prompt: filled });
  }

  const rawPrompts = panels.slice(0, panelTotal).map((p) => (p.image_prompt || p.scene_description || '').trim());
  const firstLabel = rawPrompts[0]?.match(/Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]/i);
  let basePart = firstLabel && firstLabel.index !== undefined
    ? rawPrompts[0].slice(0, firstLabel.index).trim()
    : '';
  if (!basePart && rawPrompts.length > 1) {
    let commonPrefix = rawPrompts[0] || '';
    for (const raw of rawPrompts.slice(1)) {
      let n = commonPrefix.length;
      while (n > 0 && !raw.startsWith(commonPrefix.slice(0, n))) n--;
      commonPrefix = commonPrefix.slice(0, n);
      if (!commonPrefix) break;
    }
    if (commonPrefix.length >= 40 && commonPrefix.includes('\n')) basePart = commonPrefix.trim();
  }

  const LAYOUT_BLOCK =
    `strict ${cols}x${rows} grid, exactly ${panelTotal} equal-sized panels, ${rows} rows and ${cols} columns, perfectly aligned, clear thin black borders between every panel, no missing panels, no extra panels, no overlapping, no merged panels, cinematic storyboard layout. ` +
    `OUTPUT FORMAT: ONE single image containing a COLLAGE of exactly ${panelTotal} separate picture tiles (${layoutLabel}), equal-sized rectangular tiles, thin black gaps between tiles. ` +
    `This is a multi-panel contact sheet, NOT one scene: each tile is a complete independent picture with its own composition, camera and framing. ` +
    `Total image: strict 9:16 vertical aspect ratio (taller than wide), cinematic movie storyboard. ` +
    `Keep the same female character with the same face, and the same male character (if present) with consistent appearance, across all ${panelTotal} panels; consistent lighting style. ` +
    `REQUIRED: exactly ${panelTotal} filled tiles in ${layoutLabel} grid. COUNT CHECK: exactly ${rows} rows and exactly ${cols} columns, ${cols} × ${rows} = ${panelTotal} tiles, no extra row and no extra column. ` +
    `PANEL BOUNDARIES OVERRIDE CONTENT: a panel text asking for a wide establishing shot, close-up or full room view applies ONLY INSIDE its own tile; the tile border, tile size and ${layoutLabel} grid stay fixed, a wide shot never makes a tile grow or merge. ` +
    `WARDROBE IS PER TILE: each tile has its own clothing state taken from its own description; tiles that describe clothes are fully dressed, only tiles that describe undress or nudity are nude, no shared nudity across the sheet. ` +
    `Each panel below describes one tile's content; the grid layout and panel count are fixed by this header and must not be changed by per-panel shot descriptions. ` +
    `Keep the grid boundaries and tile count fixed. `;

  const LEGACY_HEADER_PATTERN =
    /^\s*(?:cinematic\s+storyboard\s+grid\s+in\s+strict[^,]*,\s*\d*\s*panel[s]?\s*arranged\s+in\s*\d*\s*[×x*]\s*\d*\s*grid\s*,?\s*|output\s+layout\s*[—-]\s*mandatory[^.]*\.|important\s*[—-]\s*layout\s+requirement[^.]*\.)/i;
  let cleanedBase = basePart
    .replace(LEGACY_HEADER_PATTERN, '')
    .replace(/(?:^|\n)\s*SHOT\s*\d+\s*[—–-]\s*[^:\n]{1,100}:\s*[^\n]*/gi, '')
    .replace(/OUTPUT LAYOUT\s*[—-]\s*MANDATORY:[^\n]*/gi, '')
    .replace(/SHOT TYPE:[^\n]*/gi, '')
    .replace(/,\s*no\s+grid\s+layout\s*,?\s*$/gi, '')
    .replace(/,\s*no\s+multiple\s+panels\s*,?\s*$/gi, '')
    .replace(/,\s*no\s+storyboard\s+split\s*,?\s*$/gi, '')
    .replace(/^[\s,]+/g, '')
    .trim();

  const anchor = options?.anchorText?.trim() || '';
  const anchorTag = anchor ? `[ANCHOR: ${anchor}]` : '';
  // Layout FIRST. Diffusion attention weights leading tokens hardest: when the
  // base/scene text (e.g. "SHOT 1 — WIDE ESTABLISHING: ...") leads, the model
  // composes the whole canvas as that single shot and ignores the grid block.
  // Keeping the grid header at index 0 makes "one canvas = N tiles" the
  // dominant instruction regardless of what the panel texts ask for.
  let fullPrompt = cleanedBase ? LAYOUT_BLOCK + ' SCENE CONTEXT: ' + cleanedBase : LAYOUT_BLOCK;

  const allWarnings: string[] = [];
  const panelTexts: string[] = [];
  let previousPeople = 0;
  const wardrobeState: { woman: 'clothed' | 'nude' | 'unknown'; man: 'clothed' | 'nude' | 'unknown'; undressed: boolean } = {
    woman: 'unknown',
    man: 'unknown',
    undressed: false,
  };
  for (let i = 0; i < promptPanels.length; i++) {
    const panel = promptPanels[i];
    const reconciled = reconcileImagePromptColors(panel.image_prompt || '', panel.scene_description || '');
    const withoutBase = basePart && reconciled.startsWith(basePart) ? reconciled.slice(basePart.length).trim() : reconciled;
    let panelSpecific = extractPanelBody(withoutBase, i + 1);
    const MIN_PANEL_CONTENT = 30;
    if (panelSpecific.length < MIN_PANEL_CONTENT) {
      const prev = i > 0 ? panelTexts[i - 1] : null;
      const next = i < promptPanels.length - 1
        ? extractPanelBody(promptPanels[i + 1].image_prompt || promptPanels[i + 1].scene_description || '', i + 2)
        : null;
      const filled = autoFillPanelContent(i + 1, prev, next);
      console.warn(`${GRID_LOG_PREFIX} Panel${i + 1} was empty, auto-filled with: ${filled.slice(0, 80)}…`);
      allWarnings.push(`第${i + 1}镜为空 → 已自动续写`);
      panelSpecific = filled;
    }
    panelSpecific = enforceGridPanelContinuity(panelSpecific, i, promptPanels.length);

    // Opening / foreplay tiles: if the panel's own text still describes clothing
    // (no undress or nudity asked for), positively lock the character into it.
    // A 9-panel sheet shares one prompt, so explicit later tiles bleed nudity
    // backwards; without a positive lock on the early tiles they render nude
    // from the first frame even though their text says "in a coat and skirt".
    panelSpecific = enforceEarlyPanelWardrobe(panelSpecific, wardrobeState);

    const { text: sanitized, warnings } = sanitizePanelContent(panelSpecific);
    if (warnings.length > 0) {
      console.warn(`${GRID_LOG_PREFIX} Panel${i + 1} sanitized:`, warnings.join('; '));
      allWarnings.push(`第${i + 1}镜: ${warnings.join('; ')}`);
    }
    panelSpecific = sanitized;

    const structured = structureGridPanelText(panelSpecific, i, previousPeople);
    if (structured.missing.length > 0) {
      allWarnings.push(`第${i + 1}镜缺${structured.missing.join('/')} → 已自动补齐`);
    }
    previousPeople = structured.people;
    panelTexts.push(stripPanelLabel(structured.text));
  }

  if (panelTexts.length > 0 && anchorTag) {
    fullPrompt += `\n\n${anchorTag} ${panelTexts[0]}`;
  }

  for (let i = 0; i < panelTexts.length; i++) {
    const row = Math.floor(i / cols) + 1;
    const col = (i % cols) + 1;
    // Position words are what the working reference prompt uses ("Top-left
    // panel 1"): the model anchors a tile by its place on the sheet, not by
    // index. For 4-row sheets "Top/Middle/Bottom" is ambiguous, so the row and
    // column counts are always written out. The canonical
    // "Panel N (row R, column C):" prefix is kept intact because the validators
    // and the MOSS panel protection key on it.
    const vPos = row === 1 ? 'Top' : row === rows ? 'Bottom' : 'Middle';
    const hPos = col === 1 ? 'left' : col === cols ? 'right' : (cols % 2 === 1 ? 'center' : 'middle');
    const anchorPrefix = i === 0 && anchorTag ? ` ${anchorTag}` : '';
    fullPrompt += `\nPanel ${i + 1} (row ${row}, column ${col}) [${vPos}-${hPos} tile, row ${row} of ${rows}, column ${col} of ${cols}]:${anchorPrefix} ${panelTexts[i]}`;
  }

  // Repeat the grid contract at the END too: the working reference prompt closes
  // with it, and MOSS drifts to fewer rows when the reminder is only leading.
  fullPrompt += `\nstrict ${cols}x${rows} grid, exactly ${panelTotal} panels, ${rows} rows of ${cols}, equal size, clear borders, no missing or extra panels`;

  allWarnings.push(...validateGridPrompt(fullPrompt, panelTotal, rows, cols));
  return { prompt: fullPrompt, warnings: allWarnings };
}

// Keep wardrobe continuity driven by the script itself, never by panel index.
// Previously the last 40% of panels had their clothing descriptions DELETED by
// index, which both violated "服装来自当前主题剧本" and let nude late panels
// contaminate the whole sheet. Now each panel keeps its own wording; a person
// is only made nude once, and after that the nude state is carried forward
// (脱衣后不回穿), while panels that still describe clothing keep it.
function applyClothingProgression(panels: GridPanel[]): GridPanel[] {
  let womanNude = false;
  let manNude = false;
  return panels.map((panel) => {
    const text = `${panel.scene_description || ''} ${panel.image_prompt || ''}`;
    const wardrobe = detectWardrobe(text);
    if (!womanNude && wardrobe.woman === 'nude') womanNude = true;
    if (!manNude && wardrobe.man === 'nude') manNude = true;
    if (!womanNude && !manNude) return panel;

    const carry: string[] = [];
    if (womanNude) carry.push('the adult woman stays fully nude from the previous panel, no clothing returns');
    if (manNude) carry.push('the adult man stays fully nude from the previous panel, no clothing returns');
    const clause = carry.join('; ');
    if (new RegExp(clause.slice(0, 24), 'i').test(panel.image_prompt || '')) return panel;
    return { ...panel, image_prompt: `${panel.image_prompt} ${clause}.` };
  });
}

/**
 * Validate a single panel's prompt content and auto-fix obvious logical
 * errors that would otherwise confuse Krea2 (e.g. "the male client's
 * breast" — the model would happily render female breasts on a male
 * body, producing nonsense).
 *
 * Returns { text, warnings } so the caller can show the user what was
 * fixed. If the input is essentially empty (less than 30 chars of real
 * content), the caller should call autoFillPanelContent() instead.
 */
function sanitizePanelContent(text: string): { text: string; warnings: string[] } {
  const warnings: string[] = [];
  let cleaned = text;

  // ── Fix 1: "the male client's breast / breasts" → "chest"
  //     The NSFW template often describes the woman squeezing or
  //     fondling the male client's "breast" which is anatomically wrong
  //     (men have flat chests with nipples, not breasts). Replace with
  //     "chest" so the model doesn't render female breasts on the male.
  const breastFixes = [
    [/\b(client|man|male|guy|gentleman|husband|boyfriend|partner|customer|gent|crew member|african|black|asian|white)\s*'s\s+(breast|breasts)\b/gi,
      (m: string) => `${m.replace(/\s*(breast|breasts)\s*$/i, '')} chest`],
    [/\b(her|she|woman|female|girl)'s\s+(client|man|male|guy|husband|boyfriend)\s+(breast|breasts)\b/gi,
      (m: string) => m.replace(/(breast|breasts)/i, 'chest')],
    [/\bsqueezes\s+(?:and\s+rubs\s+)?the\s+(client|man|male|guy|husband|boyfriend|partner)'s\s+(breast|breasts|chest\s+bra)\b/gi,
      'caresses the male client\'s chest and abdomen'],
    [/\b(rubs?|touches?|squeezes?)\s+(?:and\s+(?:rubs?|touches?|squeezes?)\s+)?the\s+(client|man|male|guy|husband|boyfriend)'s\s+(breast|breasts)\b/gi,
      'touches the male client\'s chest'],
  ];
  for (const [pat, rep] of breastFixes) {
    const before = cleaned;
    // Use replace with a function wrapper so TypeScript can resolve the
    // overload: RegExp.prototype.replace accepts (string | function) but
    // when `rep` is typed as a union of `string | function`, TS picks
    // the string overload. We coerce to a function-only form here.
    cleaned = cleaned.replace(pat as RegExp, ((m: string) =>
      typeof rep === 'string' ? rep : (rep as (s: string) => string)(m)
    ) as (substring: string, ...args: unknown[]) => string);
    if (before !== cleaned) {
      warnings.push('"男性客户的乳房" → 已替换为"胸部"，避免模型在男性身上画出女性乳房');
    }
  }

  // ── Fix 2: "strong black female flight attendant" when only Asian
  //     female is in the scene → strip the racial descriptor that
  //     doesn't apply to her (or remove the duplicate character).
  const wrongRaceFemale = /\b(strong|muscular|big|tall|athletic)\s+(black|african|white|caucasian)\s+(female|woman|girl|flight attendant|stewardess)\b/gi;
  if (wrongRaceFemale.test(cleaned)) {
    cleaned = cleaned.replace(wrongRaceFemale, 'east asian female');
    warnings.push('"strong black female" 与实际角色不符 → 已改为 "east asian female"');
  }

  // ── Fix 3: red high heels / different colored heels that contradict
  //     the ANCHOR describing "black high heels" earlier in the same
  //     template. If "black high heels" appears in the ANCHOR/header and
  //     "red high heels" appears later, replace red with black.
  const anchorSaysBlack = /\bblack\s+(high\s+heels?|stiletto(?:es)?|pumps?|stilettos)\b/i.test(cleaned);
  if (anchorSaysBlack) {
    const redHeels = /\b(red|pink|blue|white|gold|silver|green|yellow|purple)\s+(high\s+heels?|stiletto(?:es)?|pumps?|stilettos)\b/gi;
    if (redHeels.test(cleaned)) {
      cleaned = cleaned.replace(redHeels, 'black $2');
      warnings.push('"红色高跟鞋" 与 anchor 中的 "黑色高跟鞋" 矛盾 → 已统一为黑色');
    }
  }

  // ── Fix 4: Panel that mentions "two blacks" but the scene has only
  //     one black male + one Asian female — remove the duplicate.
  if (/\b(black|african)\s+(male|female|man|woman|girl|guy)\s+(and|with|,)\s+(black|african)\s+(male|female|man|woman|girl|guy)\b/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /\b(black|african)\s+(male|female|man|woman|girl|guy)\s+(and|with|,)\s+(black|african)\s+(male|female|man|woman|girl|guy)\b/gi,
      'one black male and one east asian female'
    );
    warnings.push('描述了"两个黑人"但场景只有一黑男一亚女 → 已修正');
  }

  // ── Fix 5: physically impossible simultaneous actions on a single
  //     character — e.g. "his tongue deeply licking her breasts while
  //     his tongue and fingers intensely lick her vagina" (one tongue
  //     cannot lick breasts and vagina at the same time). Simplify to
  //     a single action.
  const impossibleTongue = /\b(his|her)\s+tongue\s+([\w\s,]{2,80}?)\s+while\s+(his|her)\s+tongue\s+([\w\s,]{2,80}?)/i;
  if (impossibleTongue.test(cleaned)) {
    cleaned = cleaned.replace(impossibleTongue, '$1 tongue $2 while $1 fingers $4');
    warnings.push('"一条舌头同时做两件事"在物理上不可能 → 已修正为舌头+手指分工');
  }

  return { text: cleaned, warnings };
}

/**
 * Auto-fill an empty panel by interpolating between its neighbors.
  //
  // Triggered when a panel's image_prompt is missing or has less than
  // ~30 chars of real content after "PanelN:". Without this, Krea2 is
  // given "Panel3: " and renders a blank or random tile, breaking the
  // 3×3 grid.
  //
  // The interpolation strategy:
  //   - If only prev panel exists → repeat prev with a slight progression
  //   - If only next panel exists → anticipate next by reversing from it
  //   - If both → blend the two with a transitional action
  //
  // The generated content is intentionally conservative (re-uses the
  // prev/next panel's setting + camera angle) so it doesn't invent
  // content that contradicts the surrounding panels.
 */
function autoFillPanelContent(
  panelNumber: number,
  prevText: string | null,
  nextText: string | null
): string {
  const extractSetting = (text: string): string => {
    const settingMatch = text.match(/\b(in|inside|at|on|within)\s+(the\s+|[a-z]+\s+)?([a-z\s]{3,40}?)(?=,|\.|$)/i);
    return settingMatch ? settingMatch[0] : '';
  };

  const transitionalActions = [
    'continuing the same scene, the moment between actions',
    'a transitional beat as they pause and look at each other',
    'the same setting with tension building between them',
    'continuing the same pose with subtle movement',
    'a brief pause in the action with eye contact',
    'the same characters in the same setting, a transitional moment',
  ];

  const action = transitionalActions[panelNumber % transitionalActions.length];

  if (prevText && nextText) {
    return `${action}, same characters and setting between adjacent panels, photorealistic, 8k`;
  }
  if (prevText) {
    const setting = extractSetting(prevText);
    return `${action}, continuing from the previous frame${setting ? `, ${setting}` : ', same characters and setting'}, photorealistic, 8k`;
  }
  if (nextText) {
    const setting = extractSetting(nextText);
    return `${action}, building toward the next frame${setting ? `, ${setting}` : ', same characters and setting'}, photorealistic, 8k`;
  }
  return `${action}, same scene setting, photorealistic, 8k, cinematic storyboard panel`;
}

function normalizeGridSize(value: number): GridSize {
  return value === 4 || value === 6 || value === 9 || value === 12 ? value : 9;
}

type TwelvePoseKey = 'doggy' | 'spooning' | 'missionary' | 'standing' | 'seated' | 'cowgirl';
const TWELVE_GRID_POSE_SLOTS: Array<{ key: TwelvePoseKey; zh: string; clause: string }> = [
  { key: 'doggy', zh: '后入式', clause: 'doggy-style rear entry — woman braced on her hands and knees or bent forward over a stable surface from the theme scene, man behind her gripping her hips' },
  { key: 'spooning', zh: '侧卧侧入', clause: 'spooning side-lying entry — both lying on their sides, man behind her, her upper leg lifted, his arm around her waist' },
  { key: 'missionary', zh: '传教士体位', clause: 'missionary position — woman lying on her back, man above her between her legs, her knees raised' },
  { key: 'standing', zh: '站立后入', clause: 'standing rear entry — both standing, woman bent forward bracing her hands on the theme scene wall or furniture, man behind her' },
  { key: 'seated', zh: '坐姿抱姿', clause: 'seated embrace / lotus position — man seated, woman on his lap facing him with her legs around his waist, bodies embracing' },
  { key: 'cowgirl', zh: '女上位', clause: 'cowgirl — woman on top straddling the man, seated upright and riding him, man beneath her' },
];

const TWELVE_POSE_TERM_RE = /【体位[：:][^】]*】|\b(?:reverse[- ]cowgirl|cowgirl|missionary(?:\s+position)?|doggy(?:[- ]style)?|spooning(?:\s+side[- ]lying(?:\s+entry)?)?|lotus(?:\s+position)?|seated\s+embrace|standing\s+rear[- ]entry|standing\s+behind|from\s+behind|prone[- ]bone|woman\s+on\s+top|riding\s+him)\b|反向女上位|女上位|传教士(?:体位)?|后入式|后入|侧卧侧入|侧卧|侧躺|侧入|坐姿抱姿|莲花坐|站立后入|俯卧/gi;

const stripTwelvePoseTerms = (text: string): string =>
  String(text || '')
    .replace(/POSE LOCK\s*(?:\(hard requirement for this panel\))?\s*[—\-:]?.*?(?:adapted to the current theme scene and props\.?|adapt its support to the available props\.?|supported by the current theme props\.?)/gi, ' ')
    .replace(TWELVE_POSE_TERM_RE, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/([,.;:])\s*([,.;:])+/g, '$1')
    .trim();

/**
 * 12-grid panels 7-12 are all insertion beats. Keep one distinct position
 * category per panel; when the model repeats a category (or omits it), slot in
 * an unused one while preserving the panel theme, props and wardrobe syntax.
 */
function applyTwelveGridPosePlan(panels: GridPanel[], total: number): GridPanel[] {
  if (total !== 12 || panels.length < 12) return panels;
  const next = [...panels];
  const used = new Set<TwelvePoseKey>();
  const normalizedPosition = (p: GridPanel): TwelvePoseKey | 'generic' => {
    let pos = detectLinearSexPosition(p);
    if (pos === 'reverse_cowgirl') pos = 'cowgirl';
    if (pos === 'doggy' || pos === 'spooning' || pos === 'missionary' || pos === 'standing' || pos === 'seated' || pos === 'cowgirl') return pos;
    return 'generic';
  };
  for (let i = 6; i < 12; i++) {
    const panel = next[i];
    if (detectLinearPanelAct(panel).oral) continue;
    let pos = normalizedPosition(panel);
    let slot = TWELVE_GRID_POSE_SLOTS.find((s) => s.key === pos && !used.has(s.key));
    if (!slot) {
      slot = TWELVE_GRID_POSE_SLOTS.find((s) => !used.has(s.key));
    }
    if (!slot) {
      if (pos !== 'generic') used.add(pos);
      continue;
    }
    const scene = stripTwelvePoseTerms(String(panel.scene_description || ''));
    const image = stripTwelvePoseTerms(String(panel.image_prompt || ''));
    next[i] = {
      ...panel,
      scene_description: `【体位：${slot.zh}】${scene}`,
      image_prompt: `${image ? `${image} ` : ''}POSE LOCK — required position: ${slot.clause}. Keep this exact position category, adapted to the current theme scene and props.`,
    };
    used.add(slot.key);
  }
  return next;
}

function applyGridFixedPanelAlignment(panels: GridPanel[], total: number): GridPanel[] {
  if ((total !== 9 && total !== 12) || panels.length <= 4) {
    return total === 12 ? applyTwelveGridPosePlan(panels, total) : panels;
  }
  const next = [...panels];
  const fifth = panels[4];
  const fifthNormalized = normalizeGridPanelPrompt(fifth, 4, total);
  if (fifth.scene_description !== GRID_MASTURBATION_SCENE_ZH || fifth.image_prompt !== fifthNormalized) {
    next[4] = { ...fifth, scene_description: GRID_MASTURBATION_SCENE_ZH, image_prompt: fifthNormalized };
  }
  if ((total === 9 || total === 12) && panels.length > 5) {
    const sixth = panels[5];
    const sixthNormalized = normalizeGridPanelPrompt(sixth, 5, total);
    if (sixth.scene_description !== GRID_ORAL_SCENE_ZH || sixth.image_prompt !== sixthNormalized) {
      next[5] = { ...sixth, scene_description: GRID_ORAL_SCENE_ZH, image_prompt: sixthNormalized };
    }
  }
  return total === 12 ? applyTwelveGridPosePlan(next, total) : next;
}

function normalizePanelsForGrid(panels: GridPanel[], gridSize: GridSize | number): GridPanel[] {
  const size = normalizeGridSize(gridSize);
  const layout = getGridLayout(size);
  const target = layout.cols * layout.rows;
  const out = panels.slice(0, target).map((p, i) => ({ ...p, panel_number: i + 1 }));
  while (out.length < target) {
    const i = out.length;
    const prev = out[i - 1];
    const next = panels[i];
    const prevText = prev ? (prev.image_prompt || prev.scene_description) : null;
    const nextText = next ? (next.image_prompt || next.scene_description) : null;
    const filled = autoFillPanelContent(i + 1, prevText, nextText);
    out.push({ panel_number: i + 1, scene_description: filled, image_prompt: filled });
  }
  return applyGridFixedPanelAlignment(out, target);
}

export function GridStoryboardMode({
  r18Mode,
  taskManager,
  apiKey,
  displayLang,
  digitalHumanMode,
  selectedGirlfriend,
  onError,
  onSuccess,
  onNavigate,
}: GridStoryboardModeProps) {
  // Step state
  const [step, setStep] = useState<GridStep>('themes');
  const [gridSize, setGridSize] = useState<GridSize>(9);
  const [imageModel, setImageModel] = useState<'krea2-n' | 'qwen' | 'moss' | 'official'>('moss');
  const { settings: videoSettings, update: updateVideoSettings } = useVideoModelSettings();
  type GridVideoChild = { index: number; status: string; taskId?: string; url?: string; error?: string; frame?: string; prompt?: string };
  type GridVideoState = { status: 'idle'|'running'|'done'|'error'; url?: string; taskId?: string; error?: string; title?: string; children?: GridVideoChild[] };
  const [gridVideoMap, setGridVideoMap] = useState<Record<string, GridVideoState>>(() => {
    try {
      const raw = localStorage.getItem('nsfwxo_grid_video_tasks');
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, GridVideoState>;
      const cleaned: Record<string, GridVideoState> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (value && value.status === 'error' && /load failed/i.test(value.error || '')) {
          cleaned[key] = value.taskId ? { ...value, status: 'running', error: undefined } : { status: 'idle' };
        } else {
          cleaned[key] = value;
        }
      }
      return cleaned;
    } catch {}
    return {};
  });
  useEffect(() => { try { localStorage.setItem('nsfwxo_grid_video_tasks', JSON.stringify(gridVideoMap)); } catch {} }, [gridVideoMap]);

  // Theme selection state
  const [themeOptions, setThemeOptions] = useState<StoryboardThemeOption[]>([]);
  const [selectedTemplates, setSelectedTemplates] = useState<GridTemplate[]>([]);
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<string>('全部');
  const [customThemeMode, setCustomThemeMode] = useState(false);
  const [customThemeDescription, setCustomThemeDescription] = useState('');
  const [customThemeCount, setCustomThemeCount] = useState(3);
  const [themeLibraryOpen, setThemeLibraryOpen] = useState(false);
  const [loadingThemeLibrary, setLoadingThemeLibrary] = useState(false);
  const [themeSearchQuery, setThemeSearchQuery] = useState('');
  const [themeCategoryFilter, setThemeCategoryFilter] = useState('');
  const [generatingThemes, setGeneratingThemes] = useState(false);

  // Selected themes (like linear storyboard)
  const [selectedThemes, setSelectedThemes] = useState<StoryboardThemeOption[]>([]);

  // Random theme confirmation state
  const [randomThemes, setRandomThemes] = useState<StoryboardThemeOption[]>([]);
  const [showRandomConfirm, setShowRandomConfirm] = useState(false);

  // Grid task tracking - one per selected theme
  const [gridTasks, setGridTasks] = useState<Array<{ taskId: string; themeTitle: string; status: string; progress?: string; panels?: GridPanel[]; startTime?: number; gridSize?: GridSize }>>([]);
  const gridPollIntervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);

  // Completed themes - user can click to load any of them.
  // Persist the whole theme pool so switching pages / returning does not lose
  // the stable themeTitle -> video-state mapping.
  const [completedThemes, setCompletedThemes] = useState<Array<{ themeTitle: string; panels: GridPanel[]; gridSize: GridSize }>>(() => {
    try {
      const raw = localStorage.getItem('nsfwxo_grid_themes');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((t: any) => t && typeof t.themeTitle === 'string' && Array.isArray(t.panels));
    } catch { return []; }
  });
  const completedThemesRef = useRef<Array<{ themeTitle: string; panels: GridPanel[]; gridSize: GridSize }>>(completedThemes);
  useEffect(() => { completedThemesRef.current = completedThemes; }, [completedThemes]);
  // 只在本次会话内持久化主题池：历史主题不再被恢复到新会话。
  // 只持久化已经有大纲的主题，避免刚点“生成”时的空壳覆盖上一轮可用数据。
  useEffect(() => {
    try {
      const ready = completedThemes.filter((t) => t.panels.length > 0);
      if (ready.length === 0) return;
      localStorage.setItem('nsfwxo_grid_themes', JSON.stringify(ready));
    } catch {}
  }, [completedThemes]);
  const [activeThemeIdx, setActiveThemeIdx] = useState<number>(0);
  // 轮询回调里拿到的 activeThemeIdx 可能是旧闭包值，用 ref 保证判断最新。
  const activeThemeIdxRef = useRef(activeThemeIdx);
  useEffect(() => { activeThemeIdxRef.current = activeThemeIdx; }, [activeThemeIdx]);
  const savedActiveThemeTitle = (() => { try { return localStorage.getItem('nsfwxo_grid_active_theme') || ''; } catch { return ''; } })();
  const activeThemeTitle = completedThemes[activeThemeIdx]?.themeTitle || selectedThemes[activeThemeIdx]?.title || (completedThemes.length ? savedActiveThemeTitle : '') || '九宫格分镜';
  useEffect(() => {
    try { if (activeThemeTitle) localStorage.setItem('nsfwxo_grid_active_theme', activeThemeTitle); } catch {}
  }, [activeThemeTitle]);
  const gridVideoKey = (idx: number) => completedThemesRef.current[idx]?.themeTitle || completedThemes[idx]?.themeTitle || String(idx);
  const gridVideo: GridVideoState = gridVideoMap[gridVideoKey(activeThemeIdx)] || gridVideoMap[activeThemeTitle] || gridVideoMap[String(activeThemeIdx)] || { status: 'idle' };
  const setGridVideoFor = (idx: number, st: GridVideoState) => setGridVideoMap(prev => {
    const title = gridVideoKey(idx);
    const saved = { ...st, title };
    return { ...prev, [title]: saved, [String(idx)]: saved };
  });
  const setGridVideo = (st: GridVideoState) => setGridVideoFor(activeThemeIdx, st);
  // 最新 gridVideoMap 的镜像：异步轮询/重试闭包里读到的 state 可能是旧的。
  const gridVideoMapRef = useRef(gridVideoMap);
  useEffect(() => { gridVideoMapRef.current = gridVideoMap; }, [gridVideoMap]);
  // Each video batch gets a run token per theme. A stale batch (from before a
  // regenerate) checks this token and stops writing frames/videos into the UI.
  const gridVideoRunSeqRef = useRef<Record<string, number>>({});
  const [gridFramesExpanded, setGridFramesExpanded] = useState(false);
  const hasGridFrames = !!gridVideo.url || !!gridVideo.children?.some((c) => c.frame);
  useEffect(() => { setGridFramesExpanded(hasGridFrames); }, [activeThemeTitle, hasGridFrames]);

  // 迁移旧版按数组下标保存的视频状态到主题名键，避免切换主题后丢失。
  useEffect(() => {
    setGridVideoMap((prev) => {
      const next = { ...prev };
      let changed = false;
      completedThemes.forEach((theme, idx) => {
        const oldKey = String(idx);
        if (next[oldKey] && !next[theme.themeTitle]) {
          next[theme.themeTitle] = next[oldKey];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [completedThemes]);

  // Per-panel redraw state
  const [redrawPanelIdx, setRedrawPanelIdx] = useState<number | null>(null);
  const streamPanelsRef = useRef<GridPanel[]>([]);

  // ── Generate mode toggle: separate per-panel images vs one composite grid ──
  // When true, txt2img submits one task per panel (like digital-human mode),
  // each going to redrawnPanelImages so they auto-compose after completion.
  // Locked to true when digitalHumanMode is active.
  const [generateSeparatePanels, setGenerateSeparatePanels] = useState(false);
  // Dedicated historyId for the separate-panel generation batch — used by
  // finishedTasks to distinguish these tasks from the composite-grid path.
  const [separatePanelsHistoryId, setSeparatePanelsHistoryId] = useState<string | null>(null);
  const [separatePanelsHistoryMap, setSeparatePanelsHistoryMap] = useState<Record<number, string>>({});

  // Enforce separate-panel mode when digital-human anchoring is active.
  useEffect(() => {
    if (digitalHumanMode) {
      setGenerateSeparatePanels(true);
    }
  }, [digitalHumanMode]);

  // Panels state
  const [panels, setPanels] = useState<GridPanel[]>([]);
  // 提示词面板当前展开的格子；「裁剪首帧 i → 第 i 格脚本」一一对应。
  const [promptPanelIdx, setPromptPanelIdx] = useState(0);
  // 完整九宫格图片提示词常驻面板：生成图片后仍保持展开，不再隐藏。
  const [fullPromptExpanded, setFullPromptExpanded] = useState(true);
  useEffect(() => {
    if (promptPanelIdx > panels.length - 1) setPromptPanelIdx(0);
  }, [panels.length, promptPanelIdx]);
  // 唯一的「第 i 格 → 提示词」入口：展示、提交、重试都用它，保证界面上的提示词
  // 与真正提交给 H3 的提示词一一对应（首帧 i 配第 i 格脚本，3 个 shot 连贯）。
  const gridCellPromptFor = (i: number, total: number) =>
    buildGridCellH3Prompt(alignPanelWithGridImage(panels[i] || {}, i, total), i, total, videoSettings.duration);
  // 单格脚本固定 3 个 shot：提交时 shots_per_seg 至少为 3，
  // 否则后端 _clip_shots 只保留 Shot 1，后两个 shot 被丢弃。
  const gridCellShotsPerSeg = Math.max(videoSettings.shotsPerSeg, 3);
  const gridCellPromptAll = () => {
    const total = panels.length;
    if (!total) return '';
    return panels.map((_, i) => `# 分镜 ${i + 1}/${total}（首帧：第 ${i + 1} 格裁剪图）\n${gridCellPromptFor(i, total)}`).join('\n\n');
  };
  useEffect(() => {
    setPanels(prev => {
      const next = dedupeGridPanels(prev);
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
  }, [panels]);
  // 首次挂载时把已加载的旧九宫格/十二宫格固定格提示词同步：
  // 第 5 格统一自慰首帧（9/12 格），9 宫格第 6 格统一口交节拍。
  useEffect(() => {
    setPanels(prev => {
      if (prev.length !== 9 && prev.length !== 12) return prev;
      const next = applyGridFixedPanelAlignment(prev, prev.length);
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
  }, []);

  const [fullPrompt, setFullPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  // Multiple images state (API may return multiple grid images)
  // Store images per-theme to support multi-theme switching
  const [gridImagesMap, setGridImagesMap] = useState<Record<number, string[]>>({});
  const [gridImages, setGridImages] = useState<string[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  // Track generating state per-theme
  const [isGeneratingMap, setIsGeneratingMap] = useState<Record<number, boolean>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  // Track historyId per-theme
  const [currentHistoryIdMap, setCurrentHistoryIdMap] = useState<Record<number, string | null>>({});
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);
  // 刷新恢复：主题名 → historyId 落盘。多主题并行时，页面重载后要靠它把
  // 已完成任务重新归位到正确主题（否则 finishedTasks 找不到归属，图片丢失）。
  const HISTORY_ID_MAP_KEY = 'nsfwxo_grid_history_map_v1';
  useEffect(() => {
    try {
      const map: Record<string, string> = {};
      for (const [idx, hid] of Object.entries(currentHistoryIdMap)) {
        if (!hid) continue;
        const title = completedThemesRef.current[Number(idx)]?.themeTitle;
        if (title) map[title] = hid;
      }
      if (Object.keys(map).length) localStorage.setItem(HISTORY_ID_MAP_KEY, JSON.stringify(map));
    } catch {}
  }, [currentHistoryIdMap]);

  // Track task IDs that belong to per-panel redraws (not the original 9-grid generation).
  // We need this so the finishedTasks handler can route redraw images to
  // `redrawnPanelImages[panelIdx]` instead of mixing them with the original grid
  // images, which is what was filling Panel 1 and Panel 2 with the full-grid
  // thumbnails even though the user never redrew them.
  const redrawTaskIdsRef = useRef<Set<string>>(new Set());
  // 刷新 / 断线恢复：把这些归属关系落盘。页面重载后 finishedTasks 重新遍历时，
  // 才能判断某张图是“逐格重绘”还是“整张九宫格”，不会把结果丢进错误槽位。
  const REDRAW_MAP_KEY = 'nsfwxo_grid_redraw_map_v1';
  const BATCH_MAP_KEY = 'nsfwxo_grid_batch_map_v1';
  // 挂载时先把上一轮的归属关系读回来（在任何任务完成之前）。
  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(REDRAW_MAP_KEY) || '[]');
      if (Array.isArray(r)) r.forEach((id: string) => id && redrawTaskIdsRef.current.add(id));
      const b = JSON.parse(localStorage.getItem(BATCH_MAP_KEY) || '[]');
      if (Array.isArray(b)) b.forEach(([tid, hid]: [string, string]) => tid && batchTaskHistoryMapRef.current.set(tid, hid));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(REDRAW_MAP_KEY, JSON.stringify(Array.from(redrawTaskIdsRef.current)));
      localStorage.setItem(BATCH_MAP_KEY, JSON.stringify(Array.from(batchTaskHistoryMapRef.current.entries())));
    } catch {}
  }, [taskManager.tasks.length]);

  // Tracks the 9 task IDs submitted by handleGenerateImage in digital-human
  // mode (one task per panel, all routing to redrawnPanelImages[panelIdx]).
  // When this set is empty, the 9-panel batch is fully done and we can
  // clear the isGenerating flag for the batch. Each entry is removed as
  // its corresponding task finishes (mirrors the redrawTaskIdsRef pattern).
  const batchTaskIdsRef = useRef<Set<string>>(new Set());
  // 每个批量任务归属的 historyId：多主题并行时，用于判断某个主题的批量是否全部完成。
  const batchTaskHistoryMapRef = useRef<Map<string, string>>(new Map());
  const themeStillHasBatchTask = (historyId: string) => {
    for (const hid of batchTaskHistoryMapRef.current.values()) {
      if (hid === historyId) return true;
    }
    return false;
  };
  // 已处理过的完成任务 id：防止 finishedTasks 重新遍历时同一任务被重复处理、
  // 把已存好的多张图片覆盖成一张。
  const processedFinishedTaskIds = useRef<Set<string>>(new Set());
  // 自动生图：分镜提示词生成完成后自动提交，无需手动点生图。
  // autoSubmittedThemesRef 记录已提交过的主题，避免重复提交。
  const autoSubmittedThemesRef = useRef<Set<string>>(new Set());
  // 只有本次会话里新生成的主题才自动生图；从 localStorage 恢复的旧主题不自动跑。
  const pendingAutoThemesRef = useRef<Set<string>>(new Set());

  // Lightbox state
  const [showLightbox, setShowLightbox] = useState(false);

  // History
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<GridHistoryItem[]>(() => getGridHistory());

  // Every generated theme must have a visible history entry. Do not rely only
  // on the image-generation path: video submission may be reached from a theme
  // loaded from the theme pool where no image history id existed.
  const ensureHistoryForTheme = useCallback((title: string, themePanels: GridPanel[], themeIdx: number, activate = true) => {
    const all = getGridHistory();
    let item = currentHistoryIdMap[themeIdx]
      ? all.find((h) => h.id === currentHistoryIdMap[themeIdx])
      : undefined;
    if (item && item.plot !== title) item = undefined;
    if (!item) item = all.find((h) => h.plot === title);
    let id: string;
    if (!item) {
      id = addGridHistory({
        plot: title,
        grid_size: themePanels.length,
        r18: r18Mode,
        panels: themePanels,
      });
    } else {
      id = item.id;
      touchGridHistory(id);
    }
    // 后台主题生图时不要覆盖当前正在查看的主题的 history id。
    if (activate) {
      setCurrentHistoryId(id);
      sessionStorage.setItem('sb_latest_history_id', id);
    }
    setCurrentHistoryIdMap((prev) => ({ ...prev, [themeIdx]: id }));
    setHistory(getGridHistory());
    return id;
  }, [currentHistoryIdMap, r18Mode]);

  // Clear only this theme's video/crop assets and invalidate any still-running
  // video batch so stale results from an older task cannot repaint the UI.
  const clearThemeVideoAssets = useCallback((themeIdx: number, themeTitle: string, historyId?: string) => {
    const themeKeys = new Set([themeTitle, String(themeIdx), gridVideoKey(themeIdx)].filter(Boolean));
    gridVideoRunSeqRef.current[themeTitle] = (gridVideoRunSeqRef.current[themeTitle] || 0) + 1;
    setGridVideoMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const key of Object.keys(next)) {
        if (themeKeys.has(key) || next[key]?.title === themeTitle) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setCachedFramesMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const key of Object.keys(next)) {
        for (const t of themeKeys) {
          if (key.startsWith(`${t}:`)) {
            delete next[key];
            changed = true;
            break;
          }
        }
      }
      return changed ? next : prev;
    });
    setGridFramesExpanded(false);
    if (historyId) deleteCachedStoryboardPanelImages(historyId, 100, 124);
  }, []);

  // Starting a new image generation round for a theme clears ALL outputs of
  // that theme's previous run (image candidates, per-panel images, composite
  // sheet, cropped frames, videos and cached history thumbnails). Other themes
  // keep their own assets untouched.
  const clearThemeGeneratedAssets = useCallback((themeIdx: number, themeTitle: string, historyId?: string) => {
    setGridImagesMap((prev) => {
      const next = { ...prev };
      delete next[themeIdx];
      return next;
    });
    setRedrawnPanelImagesMap((prev) => {
      const next = { ...prev };
      delete next[themeIdx];
      return next;
    });
    setCompositeSheetUrlMap((prev) => {
      const next = { ...prev };
      if (!(themeIdx in next)) return prev;
      delete next[themeIdx];
      return next;
    });
    if (themeIdx === activeThemeIdxRef.current) {
      setGridImages([]);
      setActiveImageIdx(0);
      setRedrawnPanelImages({});
      setCompositeSheetUrl(null);
    }
    clearThemeVideoAssets(themeIdx, themeTitle, historyId);
    if (historyId) {
      deleteCachedStoryboardPanelImages(historyId, 0, 100);
      clearGridHistoryImages(historyId);
      setHistory(getGridHistory());
    }
  }, [clearThemeVideoAssets]);

  // Hydrate persisted crop frames from IndexedDB after the unified cache has
  // loaded on a cold page. Keep the cached image data in memory only; the
  // localStorage video map stays small and stores stable URLs/metadata.
  const [cachedFramesMap, setCachedFramesMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await _ensureSync();
      if (cancelled) return;
      const nextMap: Record<string, string> = {};
      for (const key of Object.keys(gridVideoMap)) {
        const state = gridVideoMap[key];
        if (!state?.children?.length) continue;
        const title = /^\d+$/.test(key) ? completedThemesRef.current[Number(key)]?.themeTitle : key;
        const history = getGridHistory().find((h) => h.plot === (title || key));
        if (!history) continue;
        state.children.forEach((child, i) => {
          if (!child.frame) return;
          const cached = getCachedStoryboardPanelImages(history.id, 100 + i)[0];
          if (cached) {
            nextMap[`${key}:${i}`] = cached;
            if (title) nextMap[`${title}:${i}`] = cached;
          }
        });
      }
      setCachedFramesMap(nextMap);
    })();
    return () => { cancelled = true; };
  }, []);

  // Favorites
  const [favorites, setFavorites] = useState(() => getFavorites());

  // Per-panel redrawn images (cleared when theme changes).
  const [redrawnPanelImages, setRedrawnPanelImages] = useState<Record<number, string[]>>({});

  // Per-panel images and composite sheet saved per theme (themeIdx → data).
  // This is what makes theme switching seamless — each theme's per-panel
  // images are restored when you switch back to it, no collisions.
  const [redrawnPanelImagesMap, setRedrawnPanelImagesMap] = useState<Record<number, Record<number, string[]>>>({});
  const [compositeSheetUrlMap, setCompositeSheetUrlMap] = useState<Record<number, string | null>>({});

  // Frontend-composited 9-panel sheet (data: URL). Built on demand from
  // redrawnPanelImages via composeNinePanelGrid. Only populated when the
  // user clicks "合成/下载" or the main image area in digital-human mode
  // (where we no longer receive a single composite from the model).
  const [compositeSheetUrl, setCompositeSheetUrl] = useState<string | null>(null);
  const [compositing, setCompositing] = useState(false);

  // Lightbox state for redrawn images
  const [showRedrawLightbox, setShowRedrawLightbox] = useState(false);
  const [lightboxImageList, setLightboxImageList] = useState<string[]>([]);
  const [lightboxImageIdx, setLightboxImageIdx] = useState(0);
  const [lightboxPanelIdx, setLightboxPanelIdx] = useState<number | null>(null);

  // Refs
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => { onSuccessRef.current = onSuccess; }, [onSuccess]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  // Restore session on mount. If a persisted theme pool exists, return to the
  // last viewed theme instead of wiping everything back to the theme picker.
  useEffect(() => {
    isGeneratingRef.current = false;
    // 刷新恢复：把主题名 → historyId 的映射读回来，让后台已完成任务的图片
    // 能重新归位到对应主题（多主题并行刷新不丢失）。
    try {
      const raw = localStorage.getItem(HISTORY_ID_MAP_KEY);
      if (raw) {
        const map = JSON.parse(raw) as Record<string, string>;
        const restored: Record<number, string | null> = {};
        completedThemesRef.current.forEach((t, idx) => {
          const hid = map[t.themeTitle];
          if (hid) restored[idx] = hid;
        });
        if (Object.keys(restored).length) setCurrentHistoryIdMap((prev) => ({ ...restored, ...prev }));
      }
    } catch {}
    // Rebuild history entries for themes that have persisted video state but
    // no matching history row (older versions only wrote history during image
    // generation, so these themes had no entry to click).
    try {
      const existing = getGridHistory();
      const titles = new Set(existing.map((h) => h.plot));
      let added = false;
      // First reflect persisted themes that have no history row at all.
      completedThemesRef.current.forEach((theme) => {
        if (titles.has(theme.themeTitle)) return;
        addGridHistory({
          plot: theme.themeTitle,
          grid_size: theme.panels.length,
          r18: r18Mode,
          panels: theme.panels,
        });
        titles.add(theme.themeTitle);
        added = true;
      });
      // Also recover themes whose only surviving state is a video task map.
      Object.entries(gridVideoMap).forEach(([key, st]) => {
        if (/^\d+$/.test(key) || !st?.children?.length || titles.has(key)) return;
        const theme = completedThemesRef.current.find((t) => t.themeTitle === key);
        addGridHistory({
          plot: key,
          grid_size: st.children.length,
          r18: r18Mode,
          panels: theme?.panels || [],
        });
        titles.add(key);
        added = true;
      });
      if (added) setHistory(getGridHistory());
    } catch {}
    if (completedThemesRef.current.length > 0) {
      const saved = (() => { try { return localStorage.getItem('nsfwxo_grid_active_theme') || ''; } catch { return ''; } })();
      const restoreIdx = completedThemesRef.current.findIndex((t) => t.themeTitle === saved);
      const idx = restoreIdx >= 0 ? restoreIdx : 0;
      const theme = completedThemesRef.current[idx];
      if (theme) {
        const restoredSize = normalizeGridSize(theme.gridSize || theme.panels.length);
        const historyItem = getGridHistory().find((h) => h.plot === theme.themeTitle);
        const cachedImages = historyItem ? getCachedStoryboardPanelImages(historyItem.id, 0) : [];
        const hasRunningTask = taskManager.tasks.some(
          (t) => t.storyboardInfo && !['FINISHED', 'FAILED'].includes(t.status),
        );
        const hasRunningVideo = Object.values(gridVideoMap).some((v) => v?.status === 'running');
        // 只有还有进行中的生图/视频任务时才恢复到工作页面。
        // 已完成的结果留在“历史”里，进入九宫格分镜应停留在“选主题”页，
        // 不能被上一轮的主题持续拉回（用户反馈的“一直自动加载到旧主题”）。
        if (!hasRunningTask && !hasRunningVideo) {
          setStep('themes');
          setPanels([]);
          setGridImages([]);
          return;
        }
        setActiveThemeIdx(idx);
        setPanels(normalizePanelsForGrid(theme.panels, restoredSize));
        setGridSize(restoredSize);
        if (cachedImages.length > 0) {
          setGridImages(cachedImages.slice(0, 2));
          setGridImagesMap((prev) => ({ ...prev, [idx]: cachedImages.slice(0, 2) }));
          setCurrentHistoryId(historyItem!.id);
          setCurrentHistoryIdMap((prev) => ({ ...prev, [idx]: historyItem!.id }));
        }
        setStep('view');
        return;
      }
    }
    setStep('themes');
    setPanels([]);
    setGridImages([]);
  }, []);

  // Persist session
  useEffect(() => {
    if (panels.length > 0) {
      saveGridSession({
        plot: selectedTemplates[0]?.titleZh || '',
        gridSize,
        panels,
        themeTitle: selectedTemplates[0]?.titleZh,
        historyId: currentHistoryId || undefined,
      });
    }
  }, [panels, gridSize, selectedTemplates, currentHistoryId]);

  // Update fullPrompt whenever panels change
  //
  // The preview shown in the prompt editor uses EXACTLY the same
  // `buildFullGridPromptDetailed` builder that the image-submit path
  // uses — including the working-format structure:
  //   <base prompt> <LAYOUT_BLOCK>
  //   [ANCHOR: <anchor>] <main scene = Panel1 content>
  //   Panel1: [ANCHOR: <anchor>] <main scene>
  //   Panel2: <panel2 content> ... PanelN: <panelN content>
  //
  // The anchor is the [ANCHOR: ...] block (or Chinese 【严格锁定】 in
  // digital-human mode). What the user sees in the prompt editor is
  // exactly what gets sent to the model — no silent differences.
  useEffect(() => {
    if (panels.length > 0) {
      // Use the same 【严格锁定】 format as linear storyboard and handleGenerateImage
      // to ensure consistent character locking across both modes.
      // This format explicitly locks the character's face, features, and proportions
      // without using pronouns like "woman/her" which can cause portrait focus.
      let anchorText: string | undefined;
      if (digitalHumanMode && selectedGirlfriend) {
        const charId = (selectedGirlfriend.id as string).toUpperCase().slice(0, 4);
        anchorText =
          `【严格锁定】严格锁定图中${selectedGirlfriend.gender === 'male' ? '22岁男性' : '22岁女性'}（ID:${charId}），完全保留原有面部特征，` +
          `五官轮廓、脸型、眼睛、鼻子、嘴唇、发型、肤色、身材比例完全不变，不做任何面部修改，` +
          `动作流畅不僵硬。超高清8K，写实细节，皮肤质感细腻，无畸变、无模糊、无穿模。`;
      }
      const result = buildFullGridPromptDetailed(panels, gridSize, { anchorText });
      setFullPrompt(result.prompt);
      // 提示词自检/修复在后台静默完成：修复后的 prompt 已写入 fullPrompt，
      // 提交时 handleGenerateImage 也会按同一套逻辑重建，无需额外提示。
      if (result.warnings.length > 0) {
        console.debug(`${GRID_LOG_PREFIX} grid prompt auto-fixed silently:`, result.warnings);
      }
    }
  }, [panels, gridSize, digitalHumanMode, selectedGirlfriend]);

  // Watch gridTasks and update loading state when all tasks are done
  useEffect(() => {
    if (gridTasks.length === 0) return;
    const allDone = gridTasks.every((t) => ['DONE', 'FAILED'].includes(t.status));
    if (allDone) {
      setLoading(false);
      isGeneratingRef.current = false;
      gridPollIntervalsRef.current = [];
    }
  }, [gridTasks]);

  // Auto-compose the 9-panel sheet when all 9 per-panel images are present
  // and we're in the view step. The composite is what the user sees in the
  // main image area and downloads — it's built locally from the 9 individual
  // per-panel images, so it is ALWAYS a true 3×3 of 9 full panels (one
  // image per tile), no matter what the model produced.
  //
  // We don't auto-compose while generating (would race against the still-
  // arriving panels) — the view-mode UI handles the "in progress" state.
  const allPanelsReady = panels.length > 0 && Array.from({ length: panels.length }, (_, i) => redrawnPanelImages[i]?.[0]).every(Boolean);
  useEffect(() => {
    // Reset the composite whenever we change theme or regenerate — it'll
    // be rebuilt lazily the first time the view renders with all panels
    // ready.
    setCompositeSheetUrl(null);
  }, [panels, activeThemeIdx, currentHistoryId]);

  const buildComposite = useCallback(async () => {
    if (panels.length === 0) return;
    const themeIdx = activeThemeIdx;
    const themePanels = panels;
    const themeRedrawn = redrawnPanelImages;
    setCompositing(true);
    try {
      const urls = Array.from({ length: themePanels.length }, (_, i) => themeRedrawn[i]?.[0] ?? null);
      const labels = Array.from({ length: themePanels.length }, (_, i) => `Panel ${i + 1}`);
      // composeGridStoryboard auto-derives the (cols, rows) layout from
      // urls.length, so the composite sheet always matches the user's
      // selected panel count (2×2 / 2×3 / 3×3 / 3×4).
      const url = await composeGridStoryboard(urls, { panelLabels: labels });
      // 合成期间用户可能已切到别的主题：写入发起时的主题，别污染当前主题。
      setCompositeSheetUrlMap((prev) => ({ ...prev, [themeIdx]: url }));
      if (themeIdx === activeThemeIdx) setCompositeSheetUrl(url);
    } catch (err) {
      console.error(`${GRID_LOG_PREFIX} buildComposite failed:`, err);
      onError('合成面板图失败：' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setCompositing(false);
    }
  }, [panels, redrawnPanelImages, onError, activeThemeIdx]);

  // Auto-build the composite when entering the view step with all panels
  // ready (and no composite yet). Skips if user is regenerating.
  useEffect(() => {
    if (step !== 'view') return;
    if (!allPanelsReady) return;
    if (compositeSheetUrl) return;
    if (isGenerating) return;
    if (digitalHumanMode && batchTaskIdsRef.current.size > 0) return;
    void buildComposite();
  }, [step, allPanelsReady, compositeSheetUrl, isGenerating, digitalHumanMode, buildComposite]);

  // Subscribe to finished task images - handles per-theme image tracking
  const { finishedTasks } = useFinishedTaskImages();
  useEffect(() => {
    // Collect all active history IDs from all themes
    const allHistoryIds = new Set<string>();
    if (currentHistoryId) allHistoryIds.add(currentHistoryId);
    Object.values(currentHistoryIdMap).forEach((hid) => { if (hid) allHistoryIds.add(hid); });
    if (sessionStorage.getItem('sb_latest_history_id')) allHistoryIds.add(sessionStorage.getItem('sb_latest_history_id')!);
    // Also track the separate-panel batch history ID.
    if (separatePanelsHistoryId) allHistoryIds.add(separatePanelsHistoryId);
    Object.values(separatePanelsHistoryMap).forEach(hid => { if (hid) allHistoryIds.add(hid); });

    if (allHistoryIds.size === 0) return;

    // Process finished tasks for each theme
    for (const [taskId, info] of Object.entries(finishedTasks)) {
      const { images, storyboardInfo } = info;
      if (!images || images.length === 0) continue;
      // 同一个 taskId 会被重复处理（finishedTasks 每次新增都会重新遍历全部条目，
      // 而每个 task 的 images 固定不变）。不记账的话：第二次遍历会把上轮已存满 2 张的
      // gridImages 覆盖成 1 张（多图任务只剩一张显示）。
      if (processedFinishedTaskIds.current.has(taskId)) continue;
      const hid = storyboardInfo?.historyId;
      if (!hid || !allHistoryIds.has(hid)) continue;
      const { panelIdx } = storyboardInfo ?? {};
      if (panelIdx === undefined) continue;
      processedFinishedTaskIds.current.add(taskId);

      // ── Distinguish per-panel redraw vs original 9-grid generation.
      // If we registered this taskId when the user clicked "重绘" we treat it
      // as a redraw and route the image only to redrawnPanelImages. Otherwise
      // it is the original storyboard generation and we route to gridImages.
      const isRedraw = redrawTaskIdsRef.current.has(taskId);
      if (isRedraw) redrawTaskIdsRef.current.delete(taskId);

      // Same routing is used for the 9-panel digital-human batch (each
      // per-panel task also lives in batchTaskIdsRef). We check this so
      // we can detect "all 9 panels are done" and clear isGenerating.
      const isBatchTask = batchTaskIdsRef.current.has(taskId);
      if (isBatchTask) {
        batchTaskIdsRef.current.delete(taskId);
        batchTaskHistoryMapRef.current.delete(taskId);
      }

      // Find which theme this historyId belongs to
      let themeIdx = -1;
      if (currentHistoryId === hid) {
        themeIdx = activeThemeIdx;
      } else {
        for (const [idx, historyId] of Object.entries(currentHistoryIdMap)) {
          if (historyId === hid) {
            themeIdx = parseInt(idx);
            break;
          }
        }
        if (themeIdx < 0) {
          for (const [idx, historyId] of Object.entries(separatePanelsHistoryMap)) {
            if (historyId === hid) {
              themeIdx = parseInt(idx);
              break;
            }
          }
        }
      }
      // 任务不属于当前任何主题：跳过。以前这里会回退到 activeThemeIdx，
      // 结果上一轮旧主题的完成任务图片被写进新主题的槽位，页面看起来
      // “还是跳回旧主题”（截图3/4 的 bug）。
      if (themeIdx < 0) continue;

      // Collect images for this task
      const newImages: string[] = [];
      if (images.length > 1) {
        for (let i = 0; i < images.length; i++) {
          if (images[i] && !newImages[i]) newImages[i] = images[i];
        }
      } else {
        if (!newImages[panelIdx]) newImages[panelIdx] = images[0];
      }

      if (newImages.length === 0) continue;

      if (isRedraw) {
        // ── Per-panel redraw branch ──
        // The single redrawn image goes to the corresponding panel slot of the
        // theme it belongs to. Do NOT touch gridImagesMap.
        if (themeIdx === activeThemeIdx) {
          setRedrawnPanelImages((prev) => {
            const next = { ...prev };
            for (let i = 0; i < newImages.length; i++) {
              if (newImages[i]) {
                next[i] = [...(prev[i] || []), newImages[i]];
              }
            }
            return next;
          });
        }
        // Persist to the exact theme this task belongs to (may be inactive) so
        // switching to that theme later restores its panels.
        setRedrawnPanelImagesMap((prev) => {
          const themeImages = { ...(prev[themeIdx] || {}) };
          for (let i = 0; i < newImages.length; i++) {
            if (newImages[i]) {
              themeImages[i] = [...(themeImages[i] || []), newImages[i]];
            }
          }
          return { ...prev, [themeIdx]: themeImages };
        });
        // Persist to per-panel image cache so it survives page refresh.
        for (let i = 0; i < newImages.length; i++) {
          if (newImages[i]) {
            cacheStoryboardPanelImages(hid, i, [newImages[i]]).catch(() => {});
          }
        }
        if (themeIdx === activeThemeIdx) {
          onSuccess?.(`第 ${(panelIdx ?? 0) + 1} 镜图片已生成`);
        }
        // Clear the per-panel loading indicator now that the image arrived.
        setRedrawPanelIdx(null);
        setLoading(false);

        // If this task was part of a 9-panel digital-human batch and the
        // batch is now fully done, clear isGenerating so the UI can
        // settle on the view step. We check batchTaskIdsRef.current.size
        // — when it reaches 0, all N per-panel tasks have completed.
        if (isBatchTask && !themeStillHasBatchTask(hid)) {
          setIsGeneratingMap((prev) => ({ ...prev, [themeIdx]: false }));
          if (themeIdx === activeThemeIdx) setIsGenerating(false);
          // Clear the separate-panel history ID since the batch is done.
          if (themeIdx === activeThemeIdx) setSeparatePanelsHistoryId(null);
          const themePanels = completedThemesRef.current[themeIdx]?.panels || panels;
          const layoutHint = themePanels.length >= 9 ? '3×3' : themePanels.length >= 6 ? '2×3' : '2×2';
          onSuccess?.(`独立 ${themePanels.length} 张分镜图已全部生成，已自动合成 ${layoutHint} 分镜`);
        }
        continue;
      }

      // ── Original 9-grid generation branch (existing behaviour) ──
      // 一次生成只保留本次返回的 2 张图，避免多次生成累积成 8 张
      const latestImages = newImages.filter(Boolean).slice(0, 2);
      if (latestImages.length === 0) continue;
      setGridImagesMap((prev) => ({ ...prev, [themeIdx]: latestImages }));
      // 新图片对应新一轮任务，清掉上一轮（包括旧的 Load failed）视频状态
      setGridVideoMap((prev) => { const next = { ...prev }; delete next[String(themeIdx)]; delete next[completedThemesRef.current[themeIdx]?.themeTitle || '']; return next; });

      // Update current theme's images if this is the active theme
      if (themeIdx === activeThemeIdx) {
        setGridImages(latestImages);
        setActiveImageIdx(0);
        setStep('view');
      }

      // Set generating to false for this theme
      setIsGeneratingMap((prev) => ({ ...prev, [themeIdx]: false }));
      if (themeIdx === activeThemeIdx) setIsGenerating(false);

      // Cache all images
      for (let i = 0; i < newImages.length; i++) {
        if (newImages[i]) {
          cacheStoryboardPanelImages(hid, i, [newImages[i]]).catch(() => {});
        }
      }

      // Save images to history record for thumbnail display
      const panelImages: Record<number, string[]> = {};
      for (let i = 0; i < newImages.length; i++) {
        if (newImages[i]) panelImages[i] = [newImages[i]];
      }
      updateGridHistoryImages(hid, panelImages);
      // Refresh history list to show thumbnails
      setHistory(getGridHistory());
    }
  }, [finishedTasks, currentHistoryId, currentHistoryIdMap, activeThemeIdx]);

  // ── Theme selection handlers ──

  const handleLoadThemeLibrary = async () => {
    console.log(`${GRID_LOG_PREFIX} handleLoadThemeLibrary called`);
    setThemeLibraryOpen(true);
    setLoadingThemeLibrary(true);
    try {
      const res = await listStoryboardThemes();
      console.log(`${GRID_LOG_PREFIX} handleLoadThemeLibrary success:`, res.themes?.length, 'themes');
      setThemeOptions(res.themes);
    } catch (err) {
      console.error(`${GRID_LOG_PREFIX} handleLoadThemeLibrary error:`, err);
      onError(err instanceof Error ? err.message : '主题库加载失败');
    } finally {
      setLoadingThemeLibrary(false);
    }
  };

  const handleGenerateThemes = async () => {
    console.log(`${GRID_LOG_PREFIX} handleGenerateThemes called, count=${customThemeCount}`);
    setGeneratingThemes(true);
    try {
      const desc = customThemeMode && customThemeDescription.trim() ? customThemeDescription.trim() : undefined;
      const res = await generateStoryboardThemes(r18Mode, customThemeCount, desc || undefined, false);
      console.log(`${GRID_LOG_PREFIX} handleGenerateThemes success:`, res.themes?.length, 'themes');
      setThemeOptions(res.themes);
      setThemeLibraryOpen(true);
      // Auto-select the generated themes
      setSelectedThemes(res.themes);
      onSuccess(`生成了 ${res.themes.length} 个主题，已自动选中，点击"生成九宫格分镜"开始生成`);
    } catch (err) {
      console.error(`${GRID_LOG_PREFIX} handleGenerateThemes error:`, err);
      onError(err instanceof Error ? err.message : '主题生成失败');
    } finally {
      setGeneratingThemes(false);
    }
  };

  const handleToggleTemplate = (template: GridTemplate) => {
    console.log(`${GRID_LOG_PREFIX} handleToggleTemplate:`, template.titleZh);
    setSelectedTemplates((prev) => {
      const exists = prev.some((t) => t.id === template.id);
      if (exists) {
        return prev.filter((t) => t.id !== template.id);
      }
      return [...prev, template];
    });
  };

  const handleLoadTemplate = (template: GridTemplate) => {
    const templatePanels = template.panels.map((p) => ({
      panel_number: p.panel_number,
      scene_description: p.scene_description,
      image_prompt: `${template.basePrompt}\n${p.image_prompt}`,
    }));
    const templateSize = normalizeGridSize(templatePanels.length);
    setPanels(normalizePanelsForGrid(templatePanels, templateSize));
    setGenerateSeparatePanels(false);
    setGridSize(templateSize);
    setStep('edit');
    onSuccess(`已加载模板「${template.titleZh}」，可编辑提示词后生成图片`);
  };

  const handleGenerateSelectedTemplates = () => {
    if (selectedTemplates.length === 0) {
      onError('请至少选择一个模板');
      return;
    }
    // Add all selected templates to completedThemes (same flow as theme library)
    const newCompleted = selectedTemplates.map((template) => {
      const rawPanels = template.panels.map((p) => ({
        panel_number: p.panel_number,
        scene_description: p.scene_description,
        // Format: basePrompt\nPanelX: panel-specific-description (matches API format)
        image_prompt: `${template.basePrompt}\nPanel${p.panel_number}: ${p.image_prompt}`,
      }));
      const size = normalizeGridSize(rawPanels.length);
      return { themeTitle: template.titleZh, panels: normalizePanelsForGrid(rawPanels, size), gridSize: size };
    });

    // 新一轮主题池：只保留本次选中的模板，旧主题不再混进来
    // （否则 activeThemeIdx=0 可能指向旧主题，页面显示旧主题内容。
    const merged = [...newCompleted];
    const newHistoryIdMap: Record<number, string | null> = {};
    merged.forEach((entry, idx) => {
      const historyId = addGridHistory({
        plot: entry.themeTitle,
        grid_size: entry.gridSize,
        r18: r18Mode,
        panels: entry.panels,
      });
      newHistoryIdMap[idx] = historyId;
    });

    completedThemesRef.current = merged;
    setCompletedThemes(merged);
    // 新一批主题：允许它们自动生图。
    autoSubmittedThemesRef.current = new Set();
    pendingAutoThemesRef.current = new Set(newCompleted.map((t) => t.themeTitle));

    // Merge history ID map
    setCurrentHistoryIdMap(newHistoryIdMap);

    // Load first template's panels and show editor
    const first = newCompleted[0];
    setPanels(first.panels);
    setGridSize(first.gridSize);
    setActiveThemeIdx(0);
    setCurrentHistoryId(newHistoryIdMap[0] || null);
    sessionStorage.setItem('sb_latest_history_id', newHistoryIdMap[0] || '');
    setStep('edit');
    setSelectedTemplates([]);

    onSuccess(`已选择 ${newCompleted.length} 个模板，正在生成图片`);
  };

  // ── Generate grid storyboard using the same API as linear storyboard ──
  // Uses async mode (returns task_id) + polling, identical to linear storyboard flow

  // Cancel a specific task by index - just stop polling and mark as cancelled
  const handleCancelTask = (taskIndex: number) => {
    // Find and clear the polling interval for this task
    const interval = gridPollIntervalsRef.current[taskIndex];
    if (interval) {
      clearInterval(interval);
      gridPollIntervalsRef.current[taskIndex] = undefined as any;
    }
    // Mark as cancelled
    setGridTasks((prev) => {
      const next = [...prev];
      if (next[taskIndex] && ['SUBMITTING', 'RUNNING'].includes(next[taskIndex].status)) {
        next[taskIndex] = { ...next[taskIndex], status: 'FAILED', progress: '已取消' };
      }
      return next;
    });
  };

  // Retry counters for storyboard generation
  const retryCountRef = useRef<Record<number, number>>({});
  const maxRetries = 2;

  // Poll for grid task result - keeps polling until DONE or FAILED (no max limit)
  const startGridTaskPolling = (taskId: string, themeTitle: string, taskIndex: number, requestedGridSize: GridSize) => {
    let pollCount = 0;

    const pollInterval = setInterval(async () => {
      pollCount++;

      try {
        const statusRes = await getPromptTaskStatus(taskId);
        console.log(`${GRID_LOG_PREFIX} poll ${pollCount} for ${themeTitle}: status=${statusRes.status}`);

        // Still running - update progress and keep polling
        if (statusRes.status === 'RUNNING' || statusRes.status === 'PENDING') {
          setGridTasks((prev) => {
            const next = [...prev];
            if (next[taskIndex]) {
              next[taskIndex] = {
                ...next[taskIndex],
                status: statusRes.status,
                progress: statusRes.progress || `生成中 (${Math.floor(pollCount * 3 / 60)}分${(pollCount * 3) % 60}秒)`,
              };
            }
            return next;
          });
          return; // keep polling
        }

        // Done or failed - stop polling
        clearInterval(pollInterval);

        if (statusRes.status === 'DONE' && statusRes.result) {
          let resultPanels = statusRes.result.storyboard || [];

          // Check if panels have empty content - retry if needed
          const emptyPanels = resultPanels.filter((p: GridPanel) => !p.scene_description?.trim() || !p.image_prompt?.trim());
          const retryCount = retryCountRef.current[taskIndex] || 0;

          if (emptyPanels.length > 0 && retryCount < maxRetries) {
            // Has empty panels - retry
            retryCountRef.current[taskIndex] = retryCount + 1;
            console.warn(`${GRID_LOG_PREFIX} ${themeTitle} has ${emptyPanels.length} empty panels, retrying (${retryCount + 1}/${maxRetries})...`);

            setGridTasks((prev) => {
              const next = [...prev];
              if (next[taskIndex]) {
                next[taskIndex] = {
                  ...next[taskIndex],
                  status: 'RUNNING',
                  progress: `重试中 (${retryCount + 1}/${maxRetries}) - ${emptyPanels.length}格为空`,
                };
              }
              return next;
            });

            // Retry the generation
            try {
              const retryRes = await generateStoryboardOutline(
                selectedThemes[taskIndex]?.id || 0,
                themeTitle,
                requestedGridSize,
                r18Mode,
                true
              );
              if (retryRes.task_id) {
                // Start new polling for retry
                startGridTaskPolling(retryRes.task_id, themeTitle, taskIndex, requestedGridSize);
                return;
              } else if (retryRes.storyboard?.length) {
                // Sync result - use retry result
                resultPanels = retryRes.storyboard;
                const stillEmpty = resultPanels.filter((p: GridPanel) => !p.scene_description?.trim() || !p.image_prompt?.trim());
                if (stillEmpty.length > 0 && retryCount + 1 < maxRetries) {
                  // Still empty, will retry on next poll check - but since sync, just use what we have
                }
              }
            } catch (retryErr) {
              console.error(`${GRID_LOG_PREFIX} retry failed for ${themeTitle}:`, retryErr);
            }
          }

          // Post-process panels for clothing progression
          const processedPanels = applyClothingProgression(normalizePanelsForGrid(resultPanels, requestedGridSize));

          setGridTasks((prev) => {
            const next = [...prev];
            if (next[taskIndex]) {
              next[taskIndex] = {
                ...next[taskIndex],
                status: 'DONE',
                panels: processedPanels,
                gridSize: requestedGridSize,
                progress: `完成 ${processedPanels.length} 格`,
              };
            }
            return next;
          });
          // Add to completedThemes immediately when done
          const completedEntry = {
            themeTitle,
            panels: processedPanels,
            gridSize: requestedGridSize,
          };
          setCompletedThemes((prev) => {
            const existing = prev.findIndex((t) => t.themeTitle === themeTitle);
            if (existing >= 0) {
              const next = [...prev];
              next[existing] = completedEntry;
              completedThemesRef.current = next;
              return next;
            }
            const next = [...prev, completedEntry];
            completedThemesRef.current = next;
            return next;
          });
          // 当前正在查看的主题完成时，把分镜填进编辑器。
          // 自动生图由下面监听 completedThemes 的 effect 统一触发（每个主题各自提交）。
          if (taskIndex === activeThemeIdxRef.current) {
            setPanels(processedPanels);
            setGridSize(requestedGridSize);
            setStep('edit');
          }
        } else if (statusRes.status === 'FAILED') {
          // Retry on failure
          const retryCount = retryCountRef.current[taskIndex] || 0;
          if (retryCount < maxRetries) {
            retryCountRef.current[taskIndex] = retryCount + 1;
            console.warn(`${GRID_LOG_PREFIX} ${themeTitle} failed, retrying (${retryCount + 1}/${maxRetries})...`);

            setGridTasks((prev) => {
              const next = [...prev];
              if (next[taskIndex]) {
                next[taskIndex] = {
                  ...next[taskIndex],
                  status: 'RUNNING',
                  progress: `重试中 (${retryCount + 1}/${maxRetries})`,
                };
              }
              return next;
            });

            // Retry the generation
            try {
              const retryRes = await generateStoryboardOutline(
                selectedThemes[taskIndex]?.id || 0,
                themeTitle,
                requestedGridSize,
                r18Mode,
                true
              );
              if (retryRes.task_id) {
                startGridTaskPolling(retryRes.task_id, themeTitle, taskIndex, requestedGridSize);
                return;
              }
            } catch (retryErr) {
              console.error(`${GRID_LOG_PREFIX} retry failed for ${themeTitle}:`, retryErr);
            }
          }

          setGridTasks((prev) => {
            const next = [...prev];
            if (next[taskIndex]) {
              next[taskIndex] = {
                ...next[taskIndex],
                status: 'FAILED',
                progress: statusRes.error || '生成失败',
              };
            }
            return next;
          });
        }
      } catch (err) {
        console.warn(`${GRID_LOG_PREFIX} poll error for ${themeTitle}:`, err);
        // Don't stop polling on network errors - keep trying
      }
    }, 3000); // poll every 3 seconds

    gridPollIntervalsRef.current.push(pollInterval);
  };

  // Cancel all ongoing tasks - stop polling and mark as cancelled
  const handleCancelAll = () => {
    // Stop all polling intervals
    gridPollIntervalsRef.current.forEach((interval) => clearInterval(interval));
    gridPollIntervalsRef.current = [];

    // Mark running tasks as cancelled
    setGridTasks((prev) =>
      prev.map((t) =>
        ['SUBMITTING', 'RUNNING'].includes(t.status)
          ? { ...t, status: 'FAILED', progress: '已取消' }
          : t
      )
    );

    setLoading(false);
    isGeneratingRef.current = false;
    onError('已取消生成任务');
  };

  // Check if all tasks are complete - just add to completedThemes
  // The useEffect watching gridTasks handles setting loading=false
  const checkAllTasksComplete = () => {
    setGridTasks((current) => {
      const allDone = current.every((t) => ['DONE', 'FAILED'].includes(t.status));
      if (allDone) {
        const successful = current.filter((t) => t.status === 'DONE' && t.panels?.length);
        if (successful.length > 0) {
          const newCompleted = successful.map((t) => ({
            themeTitle: t.themeTitle,
            panels: t.panels!,
            gridSize: t.gridSize ?? normalizeGridSize(t.panels!.length),
          }));
          completedThemesRef.current = newCompleted;
          setCompletedThemes(newCompleted);
          // Auto-load first theme only if no theme is currently displayed
          if (panels.length === 0 || step === 'themes') {
            setPanels(successful[0].panels!);
            setGridSize(successful[0].gridSize ?? normalizeGridSize(successful[0].panels!.length));
            setActiveThemeIdx(0);
            setStep('edit');
            // Create history entry for first theme only if none exists
            let historyId = currentHistoryIdMap[0];
            if (!historyId) {
              historyId = addGridHistory({
                plot: successful[0].themeTitle || `九宫格主题1`,
                grid_size: successful[0].panels!.length,
                r18: r18Mode,
                panels: successful[0].panels!,
              });
            }
            setCurrentHistoryId(historyId);
            setCurrentHistoryIdMap((prev) => ({ ...prev, [0]: historyId }));
            sessionStorage.setItem('sb_latest_history_id', historyId);
          }
          setTimeout(() => onSuccess(`${successful.length} 个主题分镜已生成完成`), 0);
        } else {
          setTimeout(() => onError('所有主题的分镜生成均失败，请重试'), 0);
        }
      }
      return current;
    });
  };

  // Load a theme by its themeTitle (works for both gridTasks and completedThemes)
  const handleLoadTheme = (themeTitle: string) => {
    // Find in completedThemes first
    let theme = completedThemesRef.current.find((t) => t.themeTitle === themeTitle);
    if (!theme) theme = completedThemes.find((t) => t.themeTitle === themeTitle);
    // Also check gridTasks for DONE status
    if (!theme) {
      const task = gridTasks.find((t) => t.themeTitle === themeTitle && t.status === 'DONE');
      if (task?.panels) {
        theme = { themeTitle: task.themeTitle, panels: task.panels, gridSize: task.gridSize ?? normalizeGridSize(task.panels.length) };
      }
    }
    if (theme) {
      // Save current theme's images and generating state before switching
      setGridImagesMap((prev) => ({ ...prev, [activeThemeIdx]: gridImages.slice(0, 2) }));
      setIsGeneratingMap((prev) => ({ ...prev, [activeThemeIdx]: isGenerating }));
      setCurrentHistoryIdMap((prev) => ({ ...prev, [activeThemeIdx]: currentHistoryId }));
      // Save per-panel images per theme so they are restored when switching back.
      setRedrawnPanelImagesMap((prev) => ({
        ...prev,
        [activeThemeIdx]: redrawnPanelImages,
      }));
      // Save composite sheet per theme too.
      setCompositeSheetUrlMap((prev) => ({
        ...prev,
        [activeThemeIdx]: compositeSheetUrl,
      }));

      // Restore new theme's images and state
      const themeIdx = completedThemes.findIndex((t) => t.themeTitle === themeTitle);
      const newThemeIdx = themeIdx >= 0 ? themeIdx : activeThemeIdx;
      let newImages = (gridImagesMap[newThemeIdx] || []).slice(0, 2);
      // 兜底：内存 map 偶发缺失时，从该主题 history 的本地缓存恢复九宫格图片
      if (newImages.length === 0) {
        const hidForCache = currentHistoryIdMap[newThemeIdx];
        if (hidForCache) newImages = getCachedStoryboardPanelImages(hidForCache, 0);
      }
      const newIsGenerating = isGeneratingMap[newThemeIdx] || false;
      const newHistoryId = currentHistoryIdMap[newThemeIdx] || null;
      // Restore per-panel images for the target theme (or empty if not yet generated).
      const newRedrawnPanelImages = redrawnPanelImagesMap[newThemeIdx] || {};
      const newCompositeSheet = compositeSheetUrlMap[newThemeIdx] || null;

      setGridImages(newImages);
      setActiveImageIdx(0);
      setIsGenerating(newIsGenerating);
      setCurrentHistoryId(newHistoryId);
      setRedrawnPanelImages(newRedrawnPanelImages);
      setCompositeSheetUrl(newCompositeSheet);
      const loadSize = normalizeGridSize(theme.gridSize || theme.panels.length);
      setPanels(normalizePanelsForGrid(theme.panels, loadSize));
      setGridSize(loadSize);
      setActiveThemeIdx(newThemeIdx);
      // Restore step: if generating, show view; if has images, show view; else show edit
      if (newIsGenerating) {
        setStep('view');
      } else if (newImages.length > 0) {
        setStep('view');
      } else {
        setStep('edit');
      }
      // Note: Do NOT create new history entry when loading a theme - this causes duplicates
    }
  };

  // 主题恢复只在挂载时做一次（见上面的 session restore effect）。
  // 用户之后主动切换主题 / 加载模板 / 生成新主题时，不能再被
  // localStorage 里的旧主题名拉回（截图3/4 的 bug）。



  // 主题切换后，如果当前显示图与主题 map 不一致，强制恢复该主题图片
  useEffect(() => {
    const imgs = gridImagesMap[activeThemeIdx] || [];
    if (imgs.length > 0 && gridImages.length === 0) {
      setGridImages(imgs.slice(0, 2));
      setActiveImageIdx(0);
    }
  }, [activeThemeIdx, gridImagesMap, gridImages.length]);

  // ── Random: pick 3 themes from library and add to theme pool ──

  const handleRandomClick = async () => {
    console.log(`${GRID_LOG_PREFIX} handleRandomClick called`);
    // If we don't have themes loaded yet, load them first
    let themes = themeOptions;
    if (themes.length === 0) {
      try {
        const res = await listStoryboardThemes();
        themes = res.themes;
        setThemeOptions(res.themes);
      } catch (err) {
        onError('主题库加载失败，无法随机选择');
        return;
      }
    }
    // Pick 3 random themes and add to themeOptions for display
    const shuffled = [...themes].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, 3);
    // Add to themeOptions if not already there
    setThemeOptions((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const newThemes = picked.filter((t) => !existingIds.has(t.id));
      return [...prev, ...newThemes];
    });
    // Auto-select the 3 random themes
    setSelectedThemes(picked);
    onSuccess(`已随机选择 3 个主题，点击"生成九宫格分镜"按钮开始生成`);
  };

  // Toggle theme selection
  const handleToggleTheme = (theme: StoryboardThemeOption) => {
    setSelectedThemes((prev) => {
      const exists = prev.some((t) => t.id === theme.id);
      if (exists) {
        return prev.filter((t) => t.id !== theme.id);
      }
      return [...prev, theme];
    });
  };

  // Ref to prevent concurrent generation calls
  const isGeneratingRef = useRef(false);

  // 单次提交最多等 90 秒；后端已扣费但接口不返回时，不能让 UI 永久停在“生成中”
  const submitOutlineWithTimeout = async (...args: Parameters<typeof generateStoryboardOutline>) => {
    return await Promise.race([
      generateStoryboardOutline(...args),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('分镜提交超时（5分钟），请重试')), 300000)),
    ]);
  };

  // Generate grid storyboard from the first selected theme
  const handleGenerateGridStoryboard = async () => {
    console.log(`${GRID_LOG_PREFIX} handleGenerateGridStoryboard called, selectedThemes=${selectedThemes.length}`);
    if (selectedThemes.length === 0) {
      onError('请先选择一个主题');
      return;
    }

    // 点击后立即进入“编辑分镜”页（不等待任何主题大纲生成完）。
    // 主题标签只保留本次选中的主题，上一轮的历史主题不再显示。
    const seededThemes = selectedThemes.map((t) => ({
      themeTitle: t.title,
      panels: [] as GridPanel[],
      gridSize,
    }));
    completedThemesRef.current = seededThemes;
    setCompletedThemes(seededThemes);
    setActiveThemeIdx(0);
    setPanels([]);
    setGridSize(gridSize);
    setCurrentHistoryId(null);
    // 新一轮：允许同名主题重新自动生图。
    autoSubmittedThemesRef.current = new Set();
    pendingAutoThemesRef.current = new Set(selectedThemes.map((t) => t.title));
    setStep('edit');

    // Clear any existing polling
    gridPollIntervalsRef.current.forEach((interval) => clearInterval(interval));
    gridPollIntervalsRef.current = [];

    // Prevent concurrent generation
    if (isGeneratingRef.current) {
      console.log(`${GRID_LOG_PREFIX} generation already in progress`);
      return;
    }
    isGeneratingRef.current = true;
    setLoading(true);

    const requestedGridSize = gridSize;
    // Generate for ALL selected themes in parallel
    const tasks: Array<{ taskId: string; themeTitle: string; status: string; progress?: string; panels?: GridPanel[]; startTime?: number; gridSize?: GridSize }> = [];

    for (const theme of selectedThemes) {
      console.log(`${GRID_LOG_PREFIX} submitting task for theme: ${theme.title}`);
      tasks.push({ taskId: '', themeTitle: theme.title, status: 'SUBMITTING', startTime: Date.now(), gridSize: requestedGridSize });
    }
    setGridTasks([...tasks]);

    // Submit all tasks in parallel
    const results = await Promise.allSettled(
      selectedThemes.map(async (theme, index) => {
        try {
          const res = await submitOutlineWithTimeout(theme.id, theme.title, requestedGridSize, r18Mode, true);
          if (res.task_id) {
            setGridTasks((prev) => {
              const next = [...prev];
              next[index] = { ...next[index], taskId: res.task_id!, status: 'RUNNING' };
              return next;
            });
            return { taskId: res.task_id, themeTitle: theme.title, index };
          } else if (res.storyboard?.length) {
            // Check for empty panels
            const emptyPanels = res.storyboard.filter((p: GridPanel) => !p.scene_description?.trim() || !p.image_prompt?.trim());
            const retryCount = retryCountRef.current[index] || 0;

            if (emptyPanels.length > 0 && retryCount < maxRetries) {
              // Has empty panels - retry
              retryCountRef.current[index] = retryCount + 1;
              console.warn(`${GRID_LOG_PREFIX} ${theme.title} has ${emptyPanels.length} empty panels, retrying (${retryCount + 1}/${maxRetries})...`);

              // Retry the generation (async mode)
              const retryRes = await generateStoryboardOutline(theme.id, theme.title, requestedGridSize, r18Mode, true);
              if (retryRes.task_id) {
                setGridTasks((prev) => {
                  const next = [...prev];
                  next[index] = { ...next[index], taskId: retryRes.task_id!, status: 'RUNNING' };
                  return next;
                });
                return { taskId: retryRes.task_id, themeTitle: theme.title, index };
              } else if (retryRes.storyboard?.length) {
                res.storyboard = retryRes.storyboard;
              }
            }

            // Post-process panels for clothing progression
            const processedPanels = applyClothingProgression(normalizePanelsForGrid(res.storyboard, requestedGridSize));
            setGridTasks((prev) => {
              const next = [...prev];
              next[index] = { ...next[index], status: 'DONE', panels: processedPanels };
              return next;
            });
            // 同步回包也视为主题大纲完成：加入 completedThemes，触发主题标签/自动生图/历史，
            // 否则该主题只停留在 gridTasks 中，界面看起来像“只生成了 1 个主题”。
            const completedEntry = {
              themeTitle: theme.title,
              panels: processedPanels,
              gridSize: requestedGridSize,
            };
            setCompletedThemes((prev) => {
              const existing = prev.findIndex((t) => t.themeTitle === theme.title);
              const next = existing >= 0 ? [...prev] : [...prev, completedEntry];
              if (existing >= 0) next[existing] = completedEntry;
              completedThemesRef.current = next;
              return next;
            });
            if (index === activeThemeIdxRef.current) {
              setPanels(processedPanels);
              setGridSize(requestedGridSize);
              setStep('edit');
            }
            return { taskId: '', themeTitle: theme.title, index, panels: processedPanels };
          }
          throw new Error('返回的分镜为空');
        } catch (err) {
          setGridTasks((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], status: 'FAILED', progress: err instanceof Error ? err.message : '生成失败' };
            return next;
          });
          return { taskId: '', themeTitle: theme.title, index };
        }
      }),
    );

    // Start polling for tasks that got a task_id
    results.forEach((result) => {
      if (result.status === 'fulfilled' && result.value?.taskId) {
        startGridTaskPolling(result.value.taskId, result.value.themeTitle, result.value.index, requestedGridSize);
      }
    });

    onSuccess(`已为 ${selectedThemes.length} 个主题提交分镜生成任务`);
  };

  // 刷新后继续轮询九宫格视频任务（按主题独立）
  useEffect(() => {
    const running = Object.entries(gridVideoMap).filter(([, v]) => v.status === 'running' && v.taskId);
    if (!running.length) return;
    let cancelled = false;
    const tick = async () => {
      for (const [idx, v] of running) {
        if (cancelled) return;
        try {
          const st = await pollDaotaiTask(apiKey, v.taskId!);
          const url = st.video_url || st.url || st.output?.video_url || '';
          if (st.status === 'SUCCESS' && url) {
            const idxNum = Number(idx); const nidx = Number.isFinite(idxNum) ? idxNum : completedThemesRef.current.findIndex(t => t.themeTitle === idx); if (nidx >= 0) setGridVideoFor(nidx, { status: 'done', url, taskId: v.taskId });
            saveGridVideoHistory(url, buildGridH3VideoPrompt(panels, activeThemeTitle), v.taskId!, '九宫格分镜视频');
          } else if (st.status === 'FAILED') {
            const idxNum = Number(idx); const nidx = Number.isFinite(idxNum) ? idxNum : completedThemesRef.current.findIndex(t => t.themeTitle === idx); if (nidx >= 0) setGridVideoFor(nidx, { status: 'error', error: st.message || '视频生成失败', taskId: v.taskId });
          }
        } catch {}
      }
    };
    void tick();
    const timer = setInterval(tick, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [gridVideoMap, apiKey, panels]);

  const handleToggleLibraryTheme = (theme: StoryboardThemeOption) => {
    handleToggleTheme(theme);
  };

  const handleConfirmLibraryThemes = () => {
    setThemeLibraryOpen(false);
    onSuccess(`已选择 ${selectedThemes.length} 个主题，点击"生成九宫格分镜"按钮开始生成`);
  };

  // ── Panel editing handlers ──

  const handleUpdatePanel = useCallback((idx: number, field: 'scene_description' | 'image_prompt', value: string) => {
    setPanels((prev) => {
      const next = [...prev];
      if (next[idx]) {
        next[idx] = { ...next[idx], [field]: value };
      }
      return next;
    });
  }, []);

  const handleFullPromptChange = useCallback((prompt: string) => {
    setFullPrompt(prompt);
  }, []);

  // ── Image generation handler (single grid image) ──

  const handleGenerateImage = useCallback(async (override?: { themeIdx?: number; panels?: GridPanel[]; gridSize?: GridSize; themeTitle?: string }) => {
    // Per-theme override: a background theme can submit its own image task as
    // soon as its outline is ready, without hijacking the editor the user is
    // currently looking at.
    const genPanels = override?.panels ?? panels;
    const genGridSize = override?.gridSize ?? gridSize;
    const themeIdx = override?.themeIdx ?? activeThemeIdx;
    const isActiveTheme = themeIdx === activeThemeIdx;
    const basePrompt = override
      ? buildFullGridPromptDetailed(genPanels, genGridSize).prompt
      : fullPrompt;
    if (!basePrompt.trim()) return;
    if (taskManager.isFull) { onError('任务队列已满'); return; }

    // Submit guard: the composite prompt must structurally match the selected
    // grid. Old builds / stale editor text could carry a different panel count
    // (legacy SHOT headers, 8 panels, duplicate layout blocks) and weak image
    // models then drift to 12 tiles. Rebuild from `panels` when mismatched.
    const layout = getGridLayout(genGridSize);
    const expectedPanelCount = layout.cols * layout.rows;
    let effectiveFullPrompt = basePrompt;
    if (!isGridPromptStructureValid(effectiveFullPrompt, expectedPanelCount, layout.rows, layout.cols)) {
      let anchorText: string | undefined;
      if (digitalHumanMode && selectedGirlfriend) {
        const charId = (selectedGirlfriend.id as string).toUpperCase().slice(0, 4);
        anchorText =
          `【严格锁定】严格锁定图中${selectedGirlfriend.gender === 'male' ? '22岁男性' : '22岁女性'}（ID:${charId}），完全保留原有面部特征，` +
          `五官轮廓、脸型、眼睛、鼻子、嘴唇、发型、肤色、身材比例完全不变，不做任何面部修改，` +
          `动作流畅不僵硬。超高清8K，写实细节，皮肤质感细腻，无畸变、无模糊、无穿模。`;
      }
      const rebuilt = genPanels.length > 0
        ? buildFullGridPromptDetailed(genPanels, genGridSize, { anchorText }).prompt
        : '';
      if (!rebuilt.trim()) {
        onError(`当前提示词不是有效的 ${layout.cols}×${layout.rows}（${expectedPanelCount} 格）九宫格提示词，已阻止提交`);
        return;
      }
      effectiveFullPrompt = rebuilt;
      if (isActiveTheme) setFullPrompt(rebuilt);
      onError(`提示词与当前 ${layout.cols}×${layout.rows}（${expectedPanelCount} 格）布局不一致，已按当前分镜重建后提交`);
    }

    console.log(`${GRID_LOG_PREFIX} handleGenerateImage called, themeIdx=${themeIdx}, prompt length=${effectiveFullPrompt.length}`);

    // Get theme title from completedThemes or gridTasks for THIS theme index
    const themeTitle = override?.themeTitle
      || completedThemesRef.current[themeIdx]?.themeTitle
      || gridTasks[themeIdx]?.themeTitle
      || selectedTemplates[0]?.titleZh
      || `九宫格${themeIdx + 1}`;

    const historyId = ensureHistoryForTheme(themeTitle, genPanels, themeIdx, isActiveTheme);

    // 新任务开始前自动清空该主题上一轮的全部生成资产（图片/分镜/裁剪首帧/视频/历史缩略图）。
    clearThemeGeneratedAssets(themeIdx, themeTitle, historyId);

    // Ignore any late results from the previous image batch of this theme.
    // The backend task may still run, but it must not overwrite the new round.
    for (const t of taskManager.tasks) {
      if (t.storyboardInfo?.historyId === historyId) {
        processedFinishedTaskIds.current.add(t.id);
      }
    }
    // Reset the batch tracker for THIS theme so the finishedTasks effect
    // knows this is a fresh 9-task digital-human batch. Other themes'
    // in-flight batches must keep their tracking entries.
    for (const tid of Array.from(batchTaskIdsRef.current)) {
      if (batchTaskHistoryMapRef.current.get(tid) === historyId) {
        batchTaskIdsRef.current.delete(tid);
        batchTaskHistoryMapRef.current.delete(tid);
      }
    }

    if (isActiveTheme) {
      setIsGenerating(true);
      setStep('view');
      setGridImages([]);
      setActiveImageIdx(0);
      setGridImagesMap((prev) => ({ ...prev, [themeIdx]: [] }));
      setRedrawnPanelImages({});
      setCompositeSheetUrl(null);
      // 新一轮任务：不能清空 processedFinishedTaskIds，否则其他主题已完成的任务
      // 会被重新处理、覆盖已存好的图片。taskId 本身不会复用，无需清理。
    }
    setIsGeneratingMap((prev) => ({ ...prev, [themeIdx]: true }));

    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await (async () => {
          const res = await fetch(selectedGirlfriend.portraitUrl);
          const blob = await res.blob();
          return new File([blob], `${selectedGirlfriend.id}.jpg`, { type: blob.type || 'image/jpeg' });
        })();
        const result = await uploadImage(apiKey, file);
        imagePath = result.imagePath;
        downloadUrl = result.downloadUrl;
      } catch {
        onError('AI 女友图片上传失败');
        setIsGenerating(false);
        return;
      }
    }

    // Submit image generation tasks (may produce multiple images)
    // 每个主题默认出 2 张候选；多主题并发生成时也保持每主题 2 张
    const imageCount = 2;

    // ── Determine the effective generation mode ────────────────────────────
    // digitalHumanMode always uses separate-per-panel tasks (character anchor).
    // For txt2img, the user can choose via the generateSeparatePanels toggle.
    const useSeparatePanels = digitalHumanMode || generateSeparatePanels;

    try {
      if (useSeparatePanels && selectedGirlfriend && digitalHumanMode) {
        // ── Digital human mode: 9-PANEL = 9 SEPARATE img2img tasks ──
        //
        // Why one task per panel (instead of one big grid task).
        //
        // Empirically we saw two failure modes when we asked the model to
        // render all 9 panels in ONE img2img call with a strong face
        // reference image:
        //
        //   A. The model collapses to a wide strip of three half-faces
        //      (a horizontal layout with 3 large tiles, each 1/3 of a
        //      face) — exactly what the user reported in the screenshot.
        //   B. The model overemphasises layout instructions and renders
        //      tiny abstract tiles with no usable scene content.
        //
        // The reliable path — same one the linear storyboard page uses for
        // every panel — is to issue 9 INDEPENDENT img2img tasks, one per
        // panel, each with `count=1` and a per-panel prompt that contains
        // NO layout / grid / 9-panel instructions at all. The UI then
        // arranges the 9 results in a 3×3 sheet (and `composeGridStoryboard`
        // stitches them into a single PNG for download).
        //
        // The per-panel prompt is exactly what `panels[i].image_prompt`
        // already contains (the text after `PanelN:` in the assembled
        // prompt). We strip the `PanelN:` prefix because that label only
        // makes sense inside a single 9-panel composite prompt — a
        // standalone task should just describe the scene.
        //
        // For the anchor, we use the same Chinese `【严格锁定】` text as
        // `AIPromptPage.handleStoryboardGenerateImage` (the linear
        // storyboard page), which the user has confirmed works.

        const charId = (selectedGirlfriend.id as string).toUpperCase().slice(0, 4);
        const anchorPrompt =
          `【严格锁定】严格锁定图中${selectedGirlfriend.gender === 'male' ? '22岁男性' : '22岁女性'}（ID:${charId}），完全保留原有面部特征，` +
          `五官轮廓、脸型、眼睛、鼻子、嘴唇、发型、肤色、身材比例完全不变，不做任何面部修改，` +
          `动作流畅不僵硬。超高清8K，写实细节，皮肤质感细腻，无畸变、无模糊、无穿模。`;

        // Track the 9 task IDs in redrawTaskIdsRef so the finishedTasks
        // handler routes their images into `redrawnPanelImages[panelIdx]`
        // (the existing redraw branch). This makes the new 9-task flow
        // indistinguishable from the per-panel redraw flow in the rest of
        // the component — we reuse the same UI states without touching
        // the finishedTasks effect.
        const submittedTaskIds: string[] = [];
        let submittedCount = 0;
        let skippedEmpty = 0;

        for (let i = 0; i < genPanels.length; i++) {
          const panel = genPanels[i];

          // Extract the per-panel text. Strip "PanelN:" prefix and any
          // leftover single-shot / no-grid qualifiers that the per-panel
          // redraw path added — for a true standalone panel those words
          // are harmless, but they don't help either.
          const rawPrompt = panel.image_prompt || panel.scene_description || '';
          const panelMatch = rawPrompt.match(/Panel\d+:\s*(.*)/s);
          let panelText = (panelMatch ? panelMatch[1] : rawPrompt).trim();
          panelText = enforceGridPanelContinuity(panelText, i, genPanels.length);

          if (panelText.length < 20) {
            // Skip near-empty panels rather than submit a meaningless task.
            skippedEmpty++;
            console.warn(`${GRID_LOG_PREFIX} skipping empty panel ${i + 1}`);
            continue;
          }

          const finalPrompt = `${anchorPrompt}\n\n${panelText}`;
          const nodes = [
            { nodeId: '291', fieldName: 'prompt', fieldValue: finalPrompt, description: 'prompt' },
            { nodeId: '172', fieldName: 'value', fieldValue: '9', description: 'width' },
            { nodeId: '173', fieldName: 'value', fieldValue: '16', description: 'height' },
            { nodeId: '269', fieldName: 'value', fieldValue: '1', description: 'count' },
            { nodeId: '104', fieldName: 'image', fieldValue: downloadUrl || imagePath, description: 'image' },
            { nodeId: '273', fieldName: 'value', fieldValue: 'false', description: 'enhance' },
          ];

          try {
            const tid = await taskManager.addTask(
              'img2img',
              nodes,
              finalPrompt,
              WORKFLOW.IMAGE_TO_IMAGE,
              undefined,
              { historyId, panelIdx: i },
              'storyboard',
              themeTitle,
              i + 1,
            );
            submittedTaskIds.push(tid);
            redrawTaskIdsRef.current.add(tid);
            // Register in the batch tracker so finishedTasks knows when the
            // full 9-panel batch has completed (used to clear isGenerating
            // and trigger composite rebuild).
            batchTaskIdsRef.current.add(tid);
            batchTaskHistoryMapRef.current.set(tid, historyId);
            submittedCount++;
            console.log(`${GRID_LOG_PREFIX} panel ${i + 1} task submitted, taskId=${tid}`);
          } catch (panelErr) {
            console.error(`${GRID_LOG_PREFIX} panel ${i + 1} submit failed:`, panelErr);
          }
        }

        if (submittedCount === 0) {
          throw new Error('所有 9 镜的提示词均为空，无法生成');
        }
        console.log(
          `${GRID_LOG_PREFIX} submitted ${submittedCount} per-panel img2img tasks ` +
          `(skipped ${skippedEmpty} empty)`,
        );
        onSuccess(
          `已为 ${submittedCount} 个分镜提交图生图任务${skippedEmpty ? `（跳过 ${skippedEmpty} 个空白镜）` : ''}，` +
          `完成后将自动合成 ${genPanels.length >= 9 ? '3×3' : genPanels.length >= 6 ? '2×3' : '2×2'} 分镜`,
        );
      } else if (useSeparatePanels && !digitalHumanMode) {
        // ── Txt2img separate panel mode ─────────────────────────────────
        //
        // User toggled "一键生成独立9张" in txt2img mode (no character anchor).
        // We submit one txt2img task per panel, each going to redrawnPanelImages
        // so they auto-compose after all complete — same UX as digital-human mode.
        //
        // We create a dedicated historyId so finishedTasks can distinguish
        // these separate-panel tasks from any concurrent composite-grid tasks.

        const sepHistoryId = addGridHistory({
          plot: `${themeTitle}（独立分镜）`,
          grid_size: genPanels.length,
          r18: r18Mode,
          panels: genPanels,
        });
        if (isActiveTheme) setSeparatePanelsHistoryId(sepHistoryId);
        setSeparatePanelsHistoryMap(prev => ({ ...prev, [themeIdx]: sepHistoryId }));

        let submittedCount = 0;
        let skippedEmpty = 0;

        for (let i = 0; i < genPanels.length; i++) {
          const panel = genPanels[i];
          const rawPrompt = panel.image_prompt || panel.scene_description || '';
          const panelMatch = rawPrompt.match(/Panel\d+:\s*(.*)/s);
          let panelText = (panelMatch ? panelMatch[1] : rawPrompt).trim();
          panelText = enforceGridPanelContinuity(panelText, i, genPanels.length);

          if (panelText.length < 20) {
            skippedEmpty++;
            continue;
          }

          const rawFinalPrompt = withQualityBoost(sanitizePromptForClip(panelText));
          const finalPrompt = imageModel === 'moss' ? normalizeMossPrompt(rawFinalPrompt) : rawFinalPrompt;
          let nodes = [] as ReturnType<typeof buildTxt2ImgNodeList>;
          if (imageModel === 'official') {
            const txt2imgOptions = buildUnifiedTxt2ImgOptions(finalPrompt);
            txt2imgOptions.imageCount = 1;
            txt2imgOptions.width = 832;
            txt2imgOptions.height = 1475;
            nodes = buildTxt2ImgNodeList(txt2imgOptions);
          }

          try {
            const tid = await taskManager.addTask(
              imageModel === 'official' ? 'txt2img' : 'daotai-img',
              nodes,
              finalPrompt,
              undefined,
              undefined,
              { historyId: sepHistoryId, panelIdx: i },
              'storyboard',
              themeTitle,
              i + 1,
              imageModel === 'official' ? undefined : {
                model: imageModel === 'qwen' ? 'qwen-image-2.1' : imageModel === 'moss' ? 'moss' : 'krea2',
                ratio: '9:16',
                batch: 1,
                refs: [],
              },
            );
            redrawTaskIdsRef.current.add(tid);
            batchTaskIdsRef.current.add(tid);
            batchTaskHistoryMapRef.current.set(tid, sepHistoryId);
            submittedCount++;
          } catch (panelErr) {
            console.error(`${GRID_LOG_PREFIX} panel ${i + 1} txt2img submit failed:`, panelErr);
          }
        }

        if (submittedCount === 0) {
          throw new Error('所有分镜的提示词均为空，无法生成');
        }
        onSuccess(
          `已为 ${submittedCount} 个分镜提交独立图生图任务，${skippedEmpty > 0 ? `跳过 ${skippedEmpty} 个空白镜，` : ''}完成后自动合成`,
        );
      } else {
        // ── Default: one composite grid image (existing behaviour) ────────
        const storyboardInfo = { historyId, panelIdx: 0 };
        // The full grid prompt (~9k chars) MUST be sent intact. The default
        // 900-char limit in sanitizePromptForClip is calibrated for single-panel
        // prompts and STRIPS the OUTPUT LAYOUT block + all 9 Panel lines from
        // a grid prompt — the symptom was "变成单图了，9宫格前缀都没有了" (no
        // grid, layout prefix dropped). Bypass the truncation here by passing a
        // 20k-char ceiling (the grid prompt is well-structured, not repetitive,
        // so the only failure mode this trim guards against doesn't apply).
        // The repetitive-adverb dedupe still runs and is harmless for grid
        // prompts since Chinese adverbs aren't part of the OUTPUT LAYOUT block.
        const rawFinalPrompt = withQualityBoost(sanitizePromptForClip(effectiveFullPrompt, 20000));
        const finalPrompt = imageModel === 'moss' ? normalizeMossPrompt(rawFinalPrompt) : rawFinalPrompt;
        let nodes = [] as ReturnType<typeof buildTxt2ImgNodeList>;
        if (imageModel === 'official') {
          const txt2imgOptions = buildUnifiedTxt2ImgOptions(finalPrompt);
          txt2imgOptions.imageCount = imageCount;
          nodes = buildTxt2ImgNodeList(txt2imgOptions);
        }
        await taskManager.addTask(
          imageModel === 'official' ? 'txt2img' : 'daotai-img',
          nodes,
          finalPrompt,
          undefined,
          undefined,
          storyboardInfo,
          'storyboard',
          themeTitle,
          1,
          imageModel === 'official' ? undefined : {
            model: imageModel === 'qwen' ? 'qwen-image-2.1' : imageModel === 'moss' ? 'moss' : 'krea2',
            ratio: '9:16',
            batch: imageCount,
            refs: [],
          },
        );
        onSuccess('九宫格合成图生成中...');
      }
      console.log(`${GRID_LOG_PREFIX} task(s) submitted successfully`);
    } catch (err) {
      console.error(`${GRID_LOG_PREFIX} handleGenerateImage error:`, err);
      onError(err instanceof Error ? err.message : '生成失败');
      setIsGenerating(false);
    }
  }, [fullPrompt, panels, gridSize, activeThemeIdx, taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, r18Mode, selectedTemplates, generateSeparatePanels, selectedThemes, imageModel]);

  // ── Regenerate handler ──

  const handleRegenerate = useCallback(async () => {
    if (panels.length === 0) return;
    if (taskManager.isFull) { onError('任务队列已满'); return; }
    const hasPrompt = !!fullPrompt.trim();
    if (!hasPrompt) {
      const rebuilt = buildFullGridPromptDetailed(panels, gridSize).prompt;
      if (!rebuilt.trim()) return;
      setFullPrompt(rebuilt);
    }
    // 不再被 isGenerating 拦截：即使旧任务尚未收尾，也允许用户重新发起一轮生成。
    await handleGenerateImage(
      hasPrompt ? undefined : { panels, gridSize, themeIdx: activeThemeIdx, themeTitle: activeThemeTitle },
    );
  }, [fullPrompt, panels, gridSize, activeThemeIdx, activeThemeTitle, taskManager, onError, handleGenerateImage]);

  // 自动生图：任何一个主题的大纲生成完成，就立刻为该主题提交生图任务，
  // 不等其他主题，也不需要用户手动点“生成九宫格分镜图片”。
  // autoSubmittedThemesRef 保证每个主题只自动提交一次。
  useEffect(() => {
    for (let idx = 0; idx < completedThemes.length; idx++) {
      const theme = completedThemes[idx];
      if (!theme?.panels?.length) continue;
      if (!pendingAutoThemesRef.current.has(theme.themeTitle)) continue;
      if (autoSubmittedThemesRef.current.has(theme.themeTitle)) continue;
      // 队列满时先不标记，等已有任务结束、effect 再次运行时重试。
      if (taskManager.isFull) break;
      autoSubmittedThemesRef.current.add(theme.themeTitle);
      void handleGenerateImage({
        themeIdx: idx,
        panels: theme.panels,
        gridSize: theme.gridSize || normalizeGridSize(theme.panels.length),
        themeTitle: theme.themeTitle,
      });
    }
  }, [completedThemes, handleGenerateImage, taskManager.tasks.length]);

  // 刷新 / 切页返回后继续显示生图进度：只把「确实还有任务在跑」的主题标成生成中。
  // 以前只要有任意主题在生图，就会把当前主题也标成生成中，导致当前主题已出图时
  // 「重新生成」按钮仍被禁用；这里改为按 historyId 归属到各主题独立统计。
  useEffect(() => {
    const themeRunning = new Set<number>();
    const resolveThemeIdx = (historyId?: string | null): number => {
      if (!historyId) return -1;
      if (currentHistoryId === historyId) return activeThemeIdx;
      for (const [idx, hid] of Object.entries(currentHistoryIdMap)) {
        if (hid === historyId) return Number(idx);
      }
      if (separatePanelsHistoryId === historyId) return activeThemeIdx;
      for (const [idx, hid] of Object.entries(separatePanelsHistoryMap)) {
        if (hid === historyId) return Number(idx);
      }
      return -1;
    };
    for (const t of taskManager.tasks) {
      if (!t.storyboardInfo || ['FINISHED', 'FAILED'].includes(t.status)) continue;
      const idx = resolveThemeIdx(t.storyboardInfo.historyId);
      if (idx >= 0) themeRunning.add(idx);
      else if (!currentHistoryId) themeRunning.add(activeThemeIdx);
    }
    setIsGeneratingMap((prev) => {
      const next = { ...prev };
      let changed = false;
      completedThemesRef.current.forEach((_, idx) => {
        const running = themeRunning.has(idx);
        if (next[idx] !== running) { next[idx] = running; changed = true; }
      });
      for (const key of Object.keys(next)) {
        const idx = Number(key);
        if (!themeRunning.has(idx) && next[idx]) { next[idx] = false; changed = true; }
      }
      return changed ? next : prev;
    });
    const activeRunning = themeRunning.has(activeThemeIdx);
    setIsGenerating(activeRunning);
    if (activeRunning) {
      setStep((s) => (s === 'themes' ? 'view' : s));
    }
  }, [taskManager.tasks, currentHistoryId, currentHistoryIdMap, separatePanelsHistoryId, separatePanelsHistoryMap, activeThemeIdx]);

  // ── Per-panel smart edit: modify prompt to emphasize variety ──
  // (The regenerateGridPanel API is not available, so we use a smart edit approach:
  // when user clicks "重绘", we auto-enhance the panel's prompt with diverse actions/clothing)

  const sexyOutfits = [
    'sexy lace lingerie',
    'slip satin dress',
    'tight mini skirt with crop top',
    'V-neck silk blouse unbuttoned',
    'leather mini dress',
    'off-shoulder bodysuit',
    'sheer mesh top',
    'wrap dress with deep neckline',
    'corset with garter belt',
    'backless halter top',
  ];

  const undressingActions = [
    'unbuttoning her blouse',
    'slipping off her dress zipper',
    'pulling down her skirt',
    'unhooking her bra',
    'sliding off her straps',
    'peeling off her stockings',
    'wriggling out of her tight dress',
  ];

  // ── Per-panel redraw: use same API as linear storyboard ──

  const handleRedrawPanel = useCallback(async (idx: number) => {
    if (idx < 0 || idx >= panels.length) return;
    const panelSnapshot = panels[idx];
    console.log(`[Redraw] === START panel=${panelSnapshot.panel_number} idx=${idx} ===`);
    setRedrawPanelIdx(idx);
    setLoading(true);

    // ── Build the single-panel prompt.
    // The LLM generates a 9-panel storyboard prompt that contains the shared
    // "cinematic storyboard grid in strict 9:16 vertical aspect ratio,
    // 9 panels arranged in 3×3 grid, ..." prefix. For a single-panel redraw
    // we must:
    //   1. Strip the "3×3 grid" / "9 panels" prefix.
    //   2. Strip the leading "Panel N:" / "PanelN:" markers (they are 9-grid
    //      indices that confuse Krea2 into rendering the full 9-grid).
    //   3. NEUTRALIZE any plural-character-coherence phrases inherited from
    //      the template basePrompt, e.g.:
    //        - "consistent young asian woman throughout all panels"
    //        - "identical character face and body proportions preserved in every panel"
    //      These plural phrases still hint "this is one of N panels" and make
    //      Krea2 lay out a grid even when we add "single cinematic shot".
    //      Replace them with singular equivalents so the model renders ONE shot.
    //   4. Prepend a "single cinematic vertical frame" hint so Krea2 always
    //      treats this as a single full-frame image, not a storyboard split.
    const rawPrompt = reconcileImagePromptColors(panelSnapshot.image_prompt || panelSnapshot.scene_description || '', panelSnapshot.scene_description || '');

    const SINGLE_PANEL_HINT =
      'single cinematic vertical frame, full frame single subject, focused on this moment only, no grid layout, no multiple panels, no storyboard split, single subject only, ';

    // Strip the "9 panels arranged in 3×3 grid" prefix anywhere in the prompt.
    const NINE_GRID_REGEX = /cinematic storyboard grid[^,]*,\s*9 panels arranged in\s*(?:3×3|3x3)\s*grid,?\s*/gi;

    // Neutralize any plural-character-coherence phrases inherited from the
    // template basePrompt so Krea2 does not interpret the prompt as describing
    // ONE panel out of MANY (which causes it to lay out a grid anyway).
    // We replace each plural phrase with a singular equivalent.
    const PLURAL_NEUTRALIZERS: Array<[RegExp, string]> = [
      [/consistent\s+(\w[\w\s,-]{0,80}?)\s+throughout\s+all\s+panels/gi,
        'consistent $1 in this single shot'],
      [/consistent\s+(\w[\w\s,-]{0,80}?)\s+across\s+all\s+panels/gi,
        'consistent $1 in this single shot'],
      [/identical\s+(\w[\w\s,-]{0,80}?)\s+preserved\s+in\s+every\s+panel/gi,
        'identical $1 in this single shot'],
      [/preserved\s+in\s+every\s+panel/gi, 'preserved in this single shot'],
      [/throughout\s+all\s+panels/gi, 'in this single shot'],
      [/across\s+all\s+panels/gi, 'in this single shot'],
      [/in\s+every\s+panel/gi, 'in this single shot'],
      [/in\s+all\s+\d+\s+panels/gi, 'in this single shot'],
      [/\b9\s+panels\b/gi, 'this single shot'],
      [/\b9-panel\s+grid\b/gi, 'this single shot'],
      [/\b3×3\s+grid\b/gi, 'this single shot'],
      [/\b3x3\s+grid\b/gi, 'this single shot'],
      [/\bmulti-panel\b/gi, 'single panel'],
      [/\bmultiple\s+panels\b/gi, 'this single shot'],
    ];

    let cleanedPrompt = rawPrompt
      .replace(NINE_GRID_REGEX, '')
      .replace(/^Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]\s*/gi, '')
      .replace(/\n\s*Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]\s*/gi, '\n')
      .trim();

    for (const [regex, replacement] of PLURAL_NEUTRALIZERS) {
      cleanedPrompt = cleanedPrompt.replace(regex, replacement);
    }

    const rawFinalPrompt = withQualityBoost(SINGLE_PANEL_HINT + sanitizePromptForClip(cleanedPrompt), { force: true });
    const finalPrompt = imageModel === 'moss' ? normalizeMossPrompt(rawFinalPrompt) : rawFinalPrompt;
    console.log(`[Redraw] cleaned prompt: ${finalPrompt.slice(0, 200)}`);

    if (taskManager.isFull) {
      console.warn('[Redraw] taskManager.isFull=true');
      onError('任务队列已满，无法自动生成图片，请稍后重试');
      setRedrawPanelIdx(null);
      setLoading(false);
      return;
    }

    const historyId = currentHistoryIdMap[activeThemeIdx];
    const themeTitle =
      completedThemesRef.current[activeThemeIdx]?.themeTitle ||
      gridTasks[activeThemeIdx]?.themeTitle ||
      selectedTemplates[0]?.titleZh ||
      `九宫格${activeThemeIdx + 1}`;
    const storyboardInfo = { historyId: historyId ?? '', panelIdx: idx };
    console.log(`[Redraw] submitting: panelIdx=${idx} promptLen=${finalPrompt.length}`);

    try {
      if (digitalHumanMode && selectedGirlfriend) {
        console.log('[Redraw] img2img path');
        let downloadUrl = selectedGirlfriend.portraitUrl;
        let imgPath = selectedGirlfriend.portraitUrl;
        try {
          const file = await (async () => {
            const res = await fetch(selectedGirlfriend.portraitUrl);
            const blob = await res.blob();
            return new File([blob], `${selectedGirlfriend.id}.jpg`, { type: blob.type || 'image/jpeg' });
          })();
          const result = await uploadImage(apiKey, file);
          imgPath = result.imagePath;
          downloadUrl = result.downloadUrl;
        } catch (e) {
          console.warn('[Redraw] img2img upload failed:', e);
        }
        const charId = (selectedGirlfriend.id as string).toUpperCase().slice(0, 4);
        const anchorPrompt = `【严格锁定】严格锁定图中${selectedGirlfriend.gender === 'male' ? '22岁男性' : '22岁女性'}（ID:${charId}），完全保留原有面部特征，五官轮廓、脸型、眼睛、鼻子、嘴唇、发型、肤色、身材比例完全不变，不做任何面部修改，动作流畅不僵硬。超高清8K，写实细节，皮肤质感细腻，无畸变、无模糊、无穿模。`;
        const imgFinalPrompt = `${anchorPrompt}\n\n${finalPrompt}`;
        const nodes = [
          { nodeId: '291', fieldName: 'prompt', fieldValue: imgFinalPrompt, description: 'prompt' },
          { nodeId: '172', fieldName: 'value', fieldValue: '9', description: 'width' },
          { nodeId: '173', fieldName: 'value', fieldValue: '16', description: 'height' },
          { nodeId: '269', fieldName: 'value', fieldValue: '1', description: 'count' },
          { nodeId: '104', fieldName: 'image', fieldValue: downloadUrl || imgPath, description: 'image' },
          { nodeId: '273', fieldName: 'value', fieldValue: 'false', description: 'enhance' },
        ];
        const taskId = await taskManager.addTask('img2img', nodes, imgFinalPrompt, WORKFLOW.IMAGE_TO_IMAGE, undefined, storyboardInfo, 'storyboard', themeTitle, 1);
        redrawTaskIdsRef.current.add(taskId);
        console.log(`[Redraw] ✅ img2img task submitted! taskId=${taskId}`);
      } else if (imageModel === 'moss') {
        // MOSS 走导演台（企业级免扣费 + 内建自杀链），和九宫格主生成同一条通道；
        // 它没有原生 txt2img 工作流，走上面那条会偷偷用回 Krea2 出图。
        console.log('[Redraw] moss daotai path');
        const taskId = await taskManager.addTask('daotai-img', [], finalPrompt, undefined, undefined, storyboardInfo, 'storyboard', themeTitle, 1, {
          model: 'moss',
          ratio: '9:16',
          batch: 1,
          refs: [],
        });
        redrawTaskIdsRef.current.add(taskId);
        console.log(`[Redraw] ✅ moss daotai task submitted! taskId=${taskId}`);
      } else {
        console.log('[Redraw] txt2img path');
        const txt2imgOptions = buildUnifiedTxt2ImgOptions(finalPrompt);
        if (imageModel === 'krea2-n') txt2imgOptions.workflowId = WORKFLOW.KREA2;
        // Force single image and a strict 9:16 vertical aspect ratio for
        // per-panel redraws so the model can never render a 3×3 grid again.
        txt2imgOptions.imageCount = 1;
        txt2imgOptions.width = 832;
        txt2imgOptions.height = 1472;
        const nodes = buildTxt2ImgNodeList(txt2imgOptions);
        console.log(`[Redraw] nodes count=${nodes.length} (9:16 single)`);
        const taskId = await taskManager.addTask('txt2img', nodes, finalPrompt, undefined, undefined, storyboardInfo, 'storyboard', themeTitle, 1);
        redrawTaskIdsRef.current.add(taskId);
        console.log(`[Redraw] ✅ txt2img task submitted! taskId=${taskId}`);
      }
      onSuccess(`第 ${panelSnapshot.panel_number} 镜图片生成中，请等待…`);
    } catch (genErr) {
      console.error('[Redraw] task submission failed:', genErr);
      onError(`第 ${panelSnapshot.panel_number} 镜图片生成失败（${genErr instanceof Error ? genErr.message : String(genErr)}）。请手动点击"生成"出图。`);
      // Submission failed → clear the per-panel loading state immediately.
      setRedrawPanelIdx(null);
      setLoading(false);
    }
    // Note: we deliberately do NOT clear redrawPanelIdx on success here.
    // The redraw task runs in the background for 1–2 minutes, and the user
    // must keep seeing the spinning button + "重绘中…" indicator on the
    // panel card the whole time. The indicator is cleared by the
    // finishedTasks handler below when the redraw image is actually received.
  }, [panels, onError, onSuccess, taskManager, activeThemeIdx, currentHistoryIdMap, completedThemesRef, gridTasks, selectedTemplates, digitalHumanMode, selectedGirlfriend, apiKey]);

  // ── History handlers ──

  const handleHistoryLoad = async (item: GridHistoryItem) => {
    console.log(`${GRID_LOG_PREFIX} handleHistoryLoad:`, item.plot);
    // Guard: if a redraw is in progress, don't overwrite the panel state with stale history data.
    // The redraw API call is still running and will update the panels when it completes.
    // A history row must always be viewable. A stale redraw flag must not
    // trap the user on the edit screen; clear it and restore the saved row.
    if (redrawPanelIdx !== null) {
      console.warn(`${GRID_LOG_PREFIX} handleHistoryLoad: clearing stale redrawPanelIdx=${redrawPanelIdx}`);
      setRedrawPanelIdx(null);
    }
    // A history row must restore the exact theme title used by the video
    // state map. If this row is not in the persisted theme pool, add it so
    // the video preview and retry state are reachable from the history entry.
    let themeIdx = completedThemesRef.current.findIndex((t) => t.themeTitle === item.plot);
    if (themeIdx < 0) {
      const addedTheme = { themeTitle: item.plot, panels: item.panels, gridSize: normalizeGridSize(item.grid_size || item.panels.length) };
      const nextThemes = [...completedThemesRef.current, addedTheme];
      completedThemesRef.current = nextThemes;
      setCompletedThemes(nextThemes);
      themeIdx = nextThemes.length - 1;
    }
    setActiveThemeIdx(themeIdx);
    const historySize = normalizeGridSize(item.grid_size || item.panels.length);
    const historyPanels = normalizePanelsForGrid(item.panels, historySize);
    setPanels(historyPanels);
    setGridSize(historySize);
    setCurrentHistoryId(item.id);
    setCurrentHistoryIdMap((prev) => ({ ...prev, [themeIdx]: item.id }));
    setShowHistory(false);
    setStep('edit');

    const cached = getCachedStoryboardPanelImages(item.id, 0);
    if (cached.length > 0) {
      setGridImages(cached.slice(0, 2));
      setGridImagesMap((prev) => ({ ...prev, [themeIdx]: cached.slice(0, 2) }));
    }
    // Crop frames are stored at 100+i; an older cache may use i. Check the
    // whole grid (not just the first four) before deciding whether this
    // history row can open the video view.
    const totalCells = historyPanels.length;
    let hasCropCache = false;
    const restoredFrames: Record<string, string> = {};
    for (let i = 0; i < totalCells; i++) {
      const frame = getCachedStoryboardPanelImages(item.id, 100 + i)[0]
        || getCachedStoryboardPanelImages(item.id, i)[0];
      if (frame) {
        hasCropCache = true;
        restoredFrames[`${item.plot}:${i}`] = frame;
        restoredFrames[`${themeIdx}:${i}`] = frame;
      }
    }
    if (Object.keys(restoredFrames).length) setCachedFramesMap((prev) => ({ ...prev, ...restoredFrames }));
    let historyVideo = gridVideoMap[item.plot]
      || gridVideoMap[String(themeIdx)]
      || Object.values(gridVideoMap).find((v) => v?.title === item.plot);
    if (!historyVideo) {
      // Final videos are also written to the global video history. Recover
      // them if the grid map entry was evicted or predates title keys.
      try {
        const records = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
        const match = records.find((r: any) => typeof r?.prompt === 'string' && r.prompt.includes(item.plot));
        const url = match?.images?.[0];
        if (url) historyVideo = { status: 'done', url, title: item.plot };
      } catch {}
    }
    if (historyVideo) setGridVideoFor(themeIdx, historyVideo);
    setStep(cached.length > 0 || hasCropCache || !!historyVideo?.url || !!historyVideo?.children?.length ? 'view' : 'edit');
    onSuccess(`已加载历史记录：${item.plot}`);
  };
  const mergeInFlightRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const mergeDoneGridChildren = async (themeIdx: number, children: GridVideoChild[], publishedId?: string, shouldAbort?: () => boolean): Promise<string | null> => {
    const mergeKey = gridVideoKey(themeIdx);
    const inFlight = mergeInFlightRef.current.get(mergeKey);
    if (inFlight) return inFlight;
    const run = (async () => {
      const done = children.filter((c) => c.status === 'done' && c.url);
      if (!done.length) return null;
      let videoUrl = done[0].url!;
      if (done.length > 1) {
        const concat = await concatDaotaiVideos(apiKey, done.map((c) => c.url!));
        if (shouldAbort?.()) return null;
        videoUrl = concat.video_url;
      }
      if (shouldAbort?.()) return null;
      const title = completedThemesRef.current[themeIdx]?.themeTitle || activeThemeTitle;
      const prompt = buildGridH3VideoPrompt(panels, title);
      const id = publishedId || `grid-${done[0].taskId || Date.now()}`;
      setGridVideoFor(themeIdx, { status: 'done', url: videoUrl, children: [...children] });
      saveGridVideoHistory(videoUrl, prompt, id, '九宫格分镜视频');
      publishExternalVideoTask({
        id, taskId: done[0].taskId || '', status: 'FINISHED', prompt, imagePreview: '', images: [videoUrl],
        coins: null, elapsedSeconds: 0, error: null, startTime: Date.now(), nodeInfoList: [],
        engine: 'daotai', workflowId: videoSettings.workflowId,
      });
      void cacheVideo(videoUrl);
      return videoUrl;
    })();
    mergeInFlightRef.current.set(mergeKey, run);
    try {
      return await run;
    } finally {
      if (mergeInFlightRef.current.get(mergeKey) === run) mergeInFlightRef.current.delete(mergeKey);
    }
  };

  // A finished batch may be restored after a refresh (or all children may
  // finish through a persisted poller) without the original submit loop
  // running its final merge step. Auto-merge settled batches until a final
  // video URL exists.
  useEffect(() => {
    const key = gridVideoKey(activeThemeIdx);
    const current = gridVideoMap[key] || gridVideoMap[String(activeThemeIdx)];
    const children = current?.children || [];
    if (!children.length || current?.url) return;
    const settled = children.every((c) => c.status === 'done' || c.status === 'failed');
    const done = children.filter((c) => c.status === 'done' && c.url);
    if (!settled || !done.length) return;
    void mergeDoneGridChildren(activeThemeIdx, children).catch((err) => {
      console.error('[grid-video] auto merge failed:', err);
    });
  }, [activeThemeIdx, gridVideoMap]);

  // 函数式更新单格状态：并发轮询/重试/合成都基于最新 state 打补丁，
  // 避免「重试拿旧数组覆盖别的格刚完成的进度」导致首帧/视频错位。
  const updateGridChild = (themeIdx: number, childIdx: number, patch: Partial<GridVideoChild>) => {
    setGridVideoMap((prev) => {
      const key = gridVideoKey(themeIdx);
      const cur = prev[key] || prev[String(themeIdx)];
      if (!cur?.children?.length) return prev;
      const children = cur.children.map((c, i) => (i === childIdx ? { ...c, ...patch } : c));
      const saved = { ...cur, children };
      return { ...prev, [key]: saved, [String(themeIdx)]: saved };
    });
  };

  // 对齐 RunningHub 后台任务 ID：轮询拿到平台真实 ID 后，把该格记录的 taskId
  // 从内部 job.id 替换成平台 ID（展示、历史、找回都与后台一致）。
  const adoptPlatformTaskId = (themeIdx: number, childIdx: number, internalId: string, platformId: string) => {
    if (!platformId || platformId === internalId) return;
    updateGridChild(themeIdx, childIdx, { taskId: platformId });
    const key = gridVideoKey(themeIdx);
    const cur = gridVideoMapRef.current[key] || gridVideoMapRef.current[String(themeIdx)];
    const saved = cur ? { ...cur, taskId: cur.taskId === internalId ? platformId : cur.taskId } : undefined;
    if (saved) {
      setGridVideoMap((prev) => ({ ...prev, [key]: saved, [String(themeIdx)]: saved }));
      try {
        const raw = JSON.parse(localStorage.getItem('nsfwxo_grid_video_tasks') || '{}');
        const rec = raw[key] || raw[String(themeIdx)];
        if (rec && rec.taskId === internalId) {
          rec.taskId = platformId;
          raw[key] = rec;
          raw[String(themeIdx)] = rec;
          localStorage.setItem('nsfwxo_grid_video_tasks', JSON.stringify(raw));
        }
      } catch {}
    }
  };

  const handleRetryGridChild = async (childIdx: number) => {
    const videoThemeIdx = activeThemeIdx;
    const current = gridVideoMap[gridVideoKey(videoThemeIdx)] || gridVideoMap[String(videoThemeIdx)];
    const child = current?.children?.[childIdx];
    if (!child || child.status !== 'failed') return;
    if (!apiKey) { onError('缺少 RunningHub API Key'); return; }
    if (!child.frame) { onError('缺少裁剪首帧，无法单独重试'); return; }

    const prompt = gridCellPromptFor(childIdx, current.children?.length || panels.length);
    const children = current.children!.map((c, i) => i === childIdx ? { ...c, status: 'running', taskId: undefined, error: undefined } : c);
    setGridVideoFor(videoThemeIdx, { status: 'running', error: undefined, children: [...children] });
    updateGridChild(videoThemeIdx, childIdx, { status: 'running', taskId: undefined, error: undefined });

    try {
      const res = await submitDaotaiVideo(apiKey, prompt, {
        firstFrameUrl: child.frame,
        media: [],
        workflow_id: videoSettings.workflowId,
        duration: videoSettings.duration,
        target_segs: videoSettings.targetSegs,
        loop_routes: videoSettings.loopRoutes,
        shots_per_seg: gridCellShotsPerSeg,
        resolution: videoSettings.resolution,
        aspect_ratio: videoSettings.aspectRatio,
        no_llm: true,
        use_bridge: false,
      });
      updateGridChild(videoThemeIdx, childIdx, { status: 'running', taskId: res.taskId, prompt });

      let finalError = '';
      let childStatus = 'running';
      let childUrl = '';
      const deadline = Date.now() + 10 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 5000));
        try {
          const st = await pollDaotaiTask(apiKey, res.taskId);
          if (st.taskId) adoptPlatformTaskId(videoThemeIdx, childIdx, res.taskId, st.taskId);
          const url = st.video_url || st.url || st.output?.video_url || '';
          if (st.status === 'SUCCESS' && url) {
            childStatus = 'done';
            childUrl = url;
            updateGridChild(videoThemeIdx, childIdx, { status: 'done', url, error: undefined });
            break;
          }
          if (st.status === 'FAILED') {
            finalError = st.message || '生成失败';
            childStatus = 'failed';
            updateGridChild(videoThemeIdx, childIdx, { status: 'failed', error: finalError });
            break;
          }
        } catch (e) {
          finalError = e instanceof Error ? e.message : '网络请求失败';
        }
      }
      if (childStatus !== 'done') {
        finalError = finalError || '生成超时（10分钟）';
        childStatus = 'failed';
        updateGridChild(videoThemeIdx, childIdx, { status: 'failed', error: finalError });
      }
      // 用最新 state 判断是否需要合成，不用闭包里的旧数组。
      const latest = gridVideoMapRef.current[gridVideoKey(videoThemeIdx)] || gridVideoMapRef.current[String(videoThemeIdx)];
      const latestChildren = latest?.children || [];
      if (childStatus === 'done' && latestChildren.some((c) => c.status === 'done' && c.url)) {
        await mergeDoneGridChildren(videoThemeIdx, latestChildren, `grid-${res.taskId}`);
      } else if (childStatus !== 'done') {
        setGridVideoFor(videoThemeIdx, { status: 'error', error: finalError || '分镜生成失败', children: [...latestChildren] });
      }
    } catch (e) {
      const err = friendlyVideoError(e instanceof Error ? e.message : '提交失败');
      updateGridChild(videoThemeIdx, childIdx, { status: 'failed', error: err });
      const latest = gridVideoMapRef.current[gridVideoKey(videoThemeIdx)] || gridVideoMapRef.current[String(videoThemeIdx)];
      const latestChildren = latest?.children || [];
      if (latestChildren.some((c) => c.status === 'done' && c.url)) {
        await mergeDoneGridChildren(videoThemeIdx, latestChildren, `grid-${child.taskId || Date.now()}`);
      } else {
        setGridVideoFor(videoThemeIdx, { status: 'error', error: err, children: [...latestChildren] });
      }
    }
  };

  const handleGenerateGridVideo = async () => {
    const videoThemeIdx = activeThemeIdx;
    const baseTask = {
      id: `grid-${Date.now()}`, taskId: '', status: 'RUNNING' as const, prompt: buildGridH3VideoPrompt(panels, activeThemeTitle),
      imagePreview: heroImage || '', images: [] as string[], coins: null, elapsedSeconds: 0, error: null,
      startTime: Date.now(), nodeInfoList: [] as never[], engine: 'daotai' as const, workflowId: videoSettings.workflowId,
    };
    let publishedId = baseTask.id;
    let runCancelled = false;
    const full = heroImage?.trim();
    if (!full) { onError('还没有九宫格图片，先生成图片'); return; }
    if (!apiKey) { onError('缺少 RunningHub API Key'); return; }

    // Make sure this theme has a visible history entry even when it was
    // generated/loaded without going through the image-history path.
    const frameTitle = completedThemesRef.current[videoThemeIdx]?.themeTitle || activeThemeTitle;
    const frameHistoryId = ensureHistoryForTheme(frameTitle, panels, videoThemeIdx);

    // 新一轮视频生成：先清空该主题上一轮的视频/裁剪首帧资产，避免旧图残留覆盖，
    // 并用运行令牌让旧轮询/旧合成结果失效。
    clearThemeVideoAssets(videoThemeIdx, frameTitle, frameHistoryId);
    const runSeq = (gridVideoRunSeqRef.current[frameTitle] || 0) + 1;
    gridVideoRunSeqRef.current[frameTitle] = runSeq;
    const isStaleRun = () => gridVideoRunSeqRef.current[frameTitle] !== runSeq;
    const setThisGridVideo = (st: GridVideoState) => {
      if (isStaleRun()) return;
      setGridVideoFor(videoThemeIdx, st);
    };

    // 以分镜数对应的网格布局为准：12 格就是 3×4，不能被分隔线检测
    // 误判成 3×3 后只裁 9 个首帧。只有分镜数不属于 4/6/9/12 时才回退检测。
    const knownLayout = [4, 6, 9, 12].includes(panels.length)
      ? getGridLayout(panels.length)
      : null;
    const detected = knownLayout ?? await detectGridLayout(full);
    if (isStaleRun()) return;
    let cols = detected.cols;
    let rows = detected.rows;
    // Trust the actual layout (4/9/12 cells), not a fixed 9-cell cap.
    let cells = Math.max(1, cols * rows);
    const children: Array<{ index: number; status: string; taskId?: string; url?: string; error?: string; frame?: string; prompt?: string }> = Array.from({ length: cells }, (_, i) => ({ index: i, status: 'uploading' }));
    setThisGridVideo({ status: 'running', error: undefined, children });

    try {
      // 1) 后端 PIL 裁切（避免浏览器跨域 canvas 裁切失败），再逐格上传
      const withTimeout = <T,>(p: Promise<T>, ms: number, label: string) => Promise.race([
        p,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(label + '超时')), ms)),
      ]);
      let cellUrls: string[] = [];
      try {
        const splitResp = await withTimeout(fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/split-grid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_url: full, cols, rows }),
        }), 60000, '九宫格裁切');
        const splitData = await splitResp.json().catch(() => ({}));
        if (Array.isArray(splitData.images) && splitData.images.length) {
          cellUrls = splitData.images.slice(0, 12);
          // 后端 PIL 用真实分隔线检测行列，结果最可信。前端 canvas 检测可能
          // 与它不一致（例如前端判 4 格、后端判 10 格）→ 首帧按错误行列裁切。
          // 以后端为准统一 cols/rows/cells，保证第 i 格 = 第 i 个分镜。
          // 例外：已知分镜数（4/6/9/12）时，检测结果与分镜数不符就说明
          // 分隔线没检全（12 宫格被误判 3×3），保留分镜数对应的布局。
          const sCols = Number(splitData.cols) || 0;
          const sRows = Number(splitData.rows) || 0;
          const agree = !knownLayout || (sCols === knownLayout.cols && sRows === knownLayout.rows);
          if (sCols > 0 && sRows > 0 && sCols * sRows >= cellUrls.length && agree) {
            cols = sCols;
            rows = sRows;
            cells = sCols * sRows;
          }
        }
      } catch (e) {
        console.warn('[grid-video] server split failed, fallback to canvas', e);
      }
      // 后端裁出的格数少于分镜数（12 宫格只认出 9 格）：丢弃，改用前端
      // 按已知行列逐格裁切，保证 12 个首帧一个不少。
      if (cellUrls.length && cellUrls.length < cells) {
        console.warn(`[grid-video] server split returned ${cellUrls.length}/${cells} cells, using canvas crop`);
        cellUrls = [];
      }
      if (!cellUrls.length) {
        cellUrls = await Promise.all(Array.from({ length: cells }, async (_, i) => {
          const file = await withTimeout(cropGridCell(full, i, cols, rows), 20000, `第 ${i + 1} 格裁切`);
          if (!file) throw new Error(`第 ${i + 1} 格裁切失败`);
          const up = await withTimeout(uploadImage(apiKey, file), 60000, `第 ${i + 1} 格上传`);
          let frame = up.downloadUrl || up.imagePath;
          if (frame.startsWith('/')) frame = getBackendUrl().replace(/\/$/, '') + frame;
          return frame;
        }));
      }
      // 后端裁切结果已经是 9000 可直接访问的 URL，导演台 Job 会自行下载，
      // 不必再逐格上传 RunningHub（9 个并发上传很容易限流/卡住）。
      const frames: string[] = cellUrls;
      if (isStaleRun()) return;
      if (frameHistoryId) {
        // Persist the cropped first frames in IndexedDB; the original URL can
        // expire or be unavailable after a page reload / theme switch.
        await Promise.all(frames.map((frame, i) =>
          cacheStoryboardPanelImages(frameHistoryId, 100 + i, [frame]).catch(() => {})
        ));
        if (isStaleRun()) return;
        const cachedEntries: Record<string, string> = {};
        frames.forEach((frame, i) => {
          const cached = getCachedStoryboardPanelImages(frameHistoryId, 100 + i)[0];
          if (cached) {
            cachedEntries[`${frameTitle}:${i}`] = cached;
            cachedEntries[`${String(videoThemeIdx)}:${i}`] = cached;
          }
        });
        if (!isStaleRun() && Object.keys(cachedEntries).length) {
          setCachedFramesMap((prev) => ({ ...prev, ...cachedEntries }));
        }
      }
      const actualCells = Math.min(12, frames.length || cells);
      // 直接改 length 会留下空洞（forEach 跳过、渲染读 c.index 崩）。按格数重建，
      // 保留已存在的状态，新格初始化为 uploading。
      const previous = children.slice();
      children.length = 0;
      for (let i = 0; i < actualCells; i++) {
        children.push(previous[i] || { index: i, status: 'uploading' });
      }

      // 2) 9 个独立 H3 任务，每个 15/30 秒，提示词 3 个 shot（不生成额外视频）
      children.forEach((c, i) => { c.index = i; c.status = 'running'; c.frame = frames[i]; });
      setThisGridVideo({ status: 'running', error: undefined, children: [...children] });
      // 单次最多并发提交 5 个分镜，避免九宫格同时发起 9 路 Pika 任务导致平台限流/断链。
      const submitted: Array<{ i: number; taskId: string; prompt: string }> = [];
      const submitConcurrency = Math.min(5, Math.max(1, frames.length));
      let submitCursor = 0;
      // 约束：第 i 格首帧必须配第 i 个分镜脚本。panels 少于格数时
      // 绝不能取模回绕（第 9 格会拿到第 1 格的口交脚本，首帧与剧情错位）。
      const panelForCell = (i: number) => panels[i];
      const isPlaceholderPanel = (p?: GridPanel) =>
        !!p && /placeholder panel|low-effort description due to LLM error/i.test(`${p.image_prompt || ''} ${p.scene_description || ''}`);
      await Promise.all(Array.from({ length: submitConcurrency }, async () => {
        while (true) {
          if (runCancelled || isStaleRun()) return;
          const i = submitCursor++;
          if (i >= frames.length) return;
          const frame = frames[i];
          const panel = panelForCell(i);
          if (!panel || !String(panel.image_prompt || panel.scene_description || '').trim() || isPlaceholderPanel(panel)) {
            // 缺脚本的分镜不能拿别格脚本硬凑；标记失败，可单独重试。
            children[i] = {
              ...children[i],
              status: 'failed',
              error: panel ? `第 ${i + 1} 镜脚本为空（占位内容），请先补齐分镜再生成` : `第 ${i + 1} 镜缺少分镜脚本`,
            };
            setThisGridVideo({ status: 'running', children: [...children] });
            continue;
          }
          const prompt = gridCellPromptFor(i, actualCells);
          try {
            const res = await submitDaotaiVideo(apiKey, prompt, {
              firstFrameUrl: frame,
              media: [],
              workflow_id: videoSettings.workflowId,
              duration: videoSettings.duration,
              target_segs: videoSettings.targetSegs,
              loop_routes: videoSettings.loopRoutes,
              shots_per_seg: gridCellShotsPerSeg,
              resolution: videoSettings.resolution,
              aspect_ratio: videoSettings.aspectRatio,
              no_llm: true,
              use_bridge: false,
            });
            if (runCancelled || isStaleRun()) return;
            children[i] = { ...children[i], status: 'running', taskId: res.taskId, prompt };
            submitted.push({ i, taskId: res.taskId, prompt });
          } catch (err) {
            if (runCancelled || isStaleRun()) return;
            children[i] = { ...children[i], status: 'failed', error: friendlyVideoError(err instanceof Error ? err.message : '提交失败') };
          }
          setThisGridVideo({ status: 'running', children: [...children] });
        }
      }));
      submitted.sort((a, b) => a.i - b.i);
      if (runCancelled || isStaleRun()) return;
      if (!submitted.length) {
        const first = children.find(c => c.status === 'failed');
        const error = first?.error || '分镜提交失败';
        setThisGridVideo({ status: 'error', error, children: [...children] });
        publishExternalVideoTask({ ...baseTask, id: publishedId, status: 'FAILED', error });
        return;
      }
      setThisGridVideo({ status: 'running', children: [...children] });
      publishedId = `grid-${submitted[0]?.taskId || Date.now()}`;
      publishExternalVideoTask({ ...baseTask, id: publishedId, taskId: submitted[0]?.taskId || '', prompt: submitted[0]?.prompt || baseTask.prompt });

      // 3) 并发轮询 9 个任务（单格网络抖动只重试该格，不能拖垮整批）
      const urls: string[] = new Array(actualCells).fill('');
      const pollDeadline = Date.now() + 10 * 60 * 1000;
      const pollResults = await Promise.all(submitted.map(async ({ i, taskId }) => {
        let lastNetworkError = '';
        while (!runCancelled && !isStaleRun() && Date.now() < pollDeadline) {
          await new Promise(r => setTimeout(r, 5000));
          if (runCancelled || isStaleRun()) return { i, ok: false };
          let st;
          try {
            st = await pollDaotaiTask(apiKey, taskId);
            if (runCancelled || isStaleRun()) return { i, ok: false };
            if (st.taskId) adoptPlatformTaskId(videoThemeIdx, i, taskId, st.taskId);
          } catch (err) {
            lastNetworkError = err instanceof Error ? err.message : '网络请求失败';
            continue;
          }
          const url = st.video_url || st.url || st.output?.video_url || '';
          if (st.status === 'SUCCESS' && url) {
            if (runCancelled || isStaleRun()) return { i, ok: false };
            urls[i] = url;
            children[i] = { ...children[i], status: 'done', url, error: undefined };
            setThisGridVideo({ status: 'running', children: [...children] });
            void cacheVideo(url);
            return { i, ok: true };
          }
          if (st.status === 'FAILED') {
            if (runCancelled || isStaleRun()) return { i, ok: false };
            children[i] = { ...children[i], status: 'failed', error: st.message || '失败' };
            setThisGridVideo({ status: 'running', children: [...children] });
            return { i, ok: false };
          }
        }
        if (!runCancelled && !isStaleRun()) {
          children[i] = {
            ...children[i],
            status: 'failed',
            error: lastNetworkError ? '网络连接失败，请重试' : '生成超时（10分钟）',
          };
          setThisGridVideo({ status: 'running', children: [...children] });
        }
        return { i, ok: false };
      }));
      if (runCancelled || isStaleRun()) return;
      const failedChild = children.find(c => c.status === 'failed');
      if (runCancelled || isStaleRun()) return;
      const hasDone = children.some((c) => c.status === 'done' && c.url);
      if (!hasDone) {
        const error = failedChild?.error ? `分镜${failedChild.index + 1}：${failedChild.error}` : '部分分镜生成失败';
        setThisGridVideo({ status: 'error', error, children: [...children] });
        publishExternalVideoTask({ ...baseTask, id: publishedId, status: 'FAILED', error });
        return;
      }

      // 4) 只要还有已完成的分段，就自动合成；失败的单格可随后重试。
      const mergedUrl = await mergeDoneGridChildren(videoThemeIdx, children, publishedId, () => runCancelled || isStaleRun());
      if (runCancelled || isStaleRun()) return;
      if (!mergedUrl) {
        const error = failedChild?.error || '视频合成失败';
        setThisGridVideo({ status: 'error', error, children: [...children] });
        publishExternalVideoTask({ ...baseTask, id: publishedId, status: 'FAILED', error });
      }
    } catch (e) {
      runCancelled = true;
      if (isStaleRun()) return;
      const error = friendlyVideoError(e instanceof Error ? e.message : '视频生成失败');
      children.forEach((c) => {
        if (!c.url && c.status !== 'done') {
          c.status = 'failed';
          c.error = error;
        }
      });
      setThisGridVideo({ status: 'error', error, children: [...children] });
      publishExternalVideoTask({ ...baseTask, id: publishedId, status: 'FAILED', error });
    }
  };

  const handleDeleteHistory = (id: string) => {
    removeGridHistory(id);
    setHistory(getGridHistory());
  };

  // Refresh history when panel opens or when images are saved
  useEffect(() => {
    if (showHistory) {
      setHistory(getGridHistory());
    }
  }, [showHistory]);

  // Refresh history after images are generated
  useEffect(() => {
    setHistory(getGridHistory());
  }, [currentHistoryIdMap]);

  // ── Favorites ──

  const handleToggleFavorite = useCallback((imageUrl: string, prompt?: string) => {
    const existing = favorites.find((f) => f.imageRef === imageUrl || f.imageUrl === imageUrl);
    if (existing) {
      removeFavorite(existing.id);
    } else {
      addFavorite({ imageUrl, prompt, source: 'storyboard', r18: r18Mode });
    }
    setFavorites(getFavorites());
  }, [favorites, r18Mode]);

  // ── Download ──

  const handleDownload = (imageUrl?: string) => {
    // Prefer an explicitly-passed URL (e.g. when downloading a single
    // per-panel image). Otherwise, in digital-human mode, synthesize the
    // 9-panel sheet on the fly so the user downloads a TRUE 3×3 grid
    // instead of whatever the model produced (which is what gave us the
    // "3 wide tiles, each 1/3 of a face" bug).
    if (imageUrl) {
      downloadDataUrl(imageUrl, `grid_storyboard_${Date.now()}.png`);
      return;
    }
    if (digitalHumanMode && compositeSheetUrl) {
      downloadDataUrl(compositeSheetUrl, `grid_storyboard_${Date.now()}.png`);
      return;
    }
    if (digitalHumanMode) {
      // Composite not built yet — build it now, then download.
      void (async () => {
        try {
          await buildComposite();
          // Read the latest value via closure on the React state: we
          // re-call after a microtask so buildComposite's setState has
          // landed. The cleanest way is to call buildComposite and then
          // rely on the auto-build effect to populate compositeSheetUrl,
          // but for download on demand we synthesize inline.
          const urls = Array.from({ length: panels.length }, (_, i) => redrawnPanelImages[i]?.[0] ?? null);
          const url = await composeGridStoryboard(urls, {
            panelLabels: Array.from({ length: panels.length }, (_, i) => `Panel ${i + 1}`),
          });
          downloadDataUrl(url, `grid_storyboard_${Date.now()}.png`);
        } catch (err) {
          console.error(`${GRID_LOG_PREFIX} download (digital-human) failed:`, err);
          onError('下载 9 宫格失败：' + (err instanceof Error ? err.message : String(err)));
        }
      })();
      return;
    }
    // txt2img path: use the model-produced composite image directly.
    const url = gridImages[activeImageIdx];
    if (!url) return;
    downloadDataUrl(url, `grid_storyboard_${Date.now()}.png`);
  };

  const downloadDataUrl = async (url: string, filename: string) => {
    const mimeMatch = url.match(/^data:(image\/[a-zA-Z0-9+.-]+);/);
    const ext = mimeMatch ? mimeMatch[1].split('/')[1] : 'png';
    const name = filename.replace(/\.png$/, `.${ext}`);
    try {
      // 跨域图片直接用 <a download> 会被浏览器忽略，先抓成 blob 再下载
      const blob = url.startsWith('data:') ? await (await fetch(url)).blob() : await (await fetch(url, { mode: 'cors' })).blob();
      const obj = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = obj; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(obj), 1000);
    } catch (err) {
      console.error(`${GRID_LOG_PREFIX} download failed:`, err);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.target = '_blank';
      document.body.appendChild(a); a.click(); a.remove();
    }
  };

  // ── Reset ──

  const handleReset = () => {
    setPanels([]);
    setFullPrompt('');
    setGridImages([]);
    setActiveImageIdx(0);
    setSelectedTemplates([]);
    setStep('themes');
    setCurrentHistoryId(null);
    clearGridSession();
  };

  // ── Render ──

  // Image display strategy:
  //
  // In digital-human mode we no longer receive a single composite image
  // from the model. Instead we have `redrawnPanelImages[0..8]` (one
  // image per panel from 9 independent img2img tasks) and we render them
  // as a 3×3 grid directly — the user sees 9 full panels exactly as the
  // linear storyboard UI does.
  //
  // For txt2img mode the existing behavior (single composite image from
  // the model) is unchanged.
  //
  // For the header buttons (Enlarge / Download / Favorite) we synthesize
  // a 3×3 composite on demand via `composeNinePanelGrid`, then use that
  // data: URL like any other image. This means "Download" downloads a
  // proper 9-panel sheet in both modes.
  const showPerPanelGrid =
    digitalHumanMode &&
    panels.length > 0 &&
    // Show as soon as ANY per-panel image is available so the user sees
    // progress while the remaining panels generate.
    Object.values(redrawnPanelImages).some((arr) => arr && arr.length > 0);

  // CSS grid-template-columns value for the per-panel digital-human view.
  // Derived from the user's selected panel count so the visible layout
  // matches what the model was asked to render:
  //   4 panels  → 2 cols
  //   6 panels  → 2 cols
  //   9 panels  → 3 cols
  //  12 panels  → 3 cols
  const perPanelCols = getGridLayout(gridSize).cols;
  const heroImage = digitalHumanMode ? compositeSheetUrl : gridImages[activeImageIdx];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl bg-white border border-border shadow-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Grid3X3 size={14} className={r18Mode ? 'text-red-500' : 'text-primary'} />
            <span className="text-sm font-medium text-text-primary">
              {displayLang === 'zh' ? '九宫格分镜' : 'Grid Storyboard'}
            </span>
            {r18Mode && <span className="text-xs text-red-500 font-medium">(R18)</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all ${showHistory ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}
            >
              <History size={12} />
              {displayLang === 'zh' ? '历史' : 'History'}
            </button>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-3">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${step === 'themes' ? 'bg-primary text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">1</span>
            <span>{displayLang === 'zh' ? '选主题' : 'Theme'}</span>
          </div>
          <div className="flex-1 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${step === 'edit' ? 'bg-primary text-white' : step === 'view' ? 'bg-green-500 text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">2</span>
            <span>{displayLang === 'zh' ? '编辑分镜' : 'Edit'}</span>
          </div>
          <div className="flex-1 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${step === 'view' ? 'bg-green-500 text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">3</span>
            <span>{displayLang === 'zh' ? '图片展示' : 'View'}</span>
          </div>
        </div>

        {/* Grid size selector (only in themes step) */}
        {step === 'themes' && (
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xs text-text-tertiary">{displayLang === 'zh' ? '网格尺寸:' : 'Grid:'}</span>
            <div className="flex gap-1">
              {([4, 6, 9, 12] as GridSize[]).map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    const size = normalizeGridSize(n);
                    setGridSize(size);
                    if (panels.length > 0) setPanels((prev) => normalizePanelsForGrid(prev, size));
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    gridSize === n
                      ? 'bg-primary text-white'
                      : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'
                  }`}
                >
                  {n === 4 ? '2×2' : n === 6 ? '2×3' : n === 9 ? '3×3' : '3×4'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 生图模型（主题库/随机选题时也显示） */}
        {step === 'themes' && (
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] text-text-tertiary">生图模型:</span>
            <select
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value as typeof imageModel)}
              className="px-2 py-1 rounded-lg text-[10px] border border-border bg-white text-text-primary"
            >
              <option value="krea2-n">Krea2 最强N版（文生图）</option>
              <option value="qwen">Qwen 图像（文生图）</option>
              <option value="moss">MOSS Image 25步（文生图）</option>
              <option value="official">官方默认</option>
            </select>
            <label className="flex items-center gap-1 text-[10px] text-text-secondary ml-2">
              <input
                type="checkbox"
                checked={generateSeparatePanels}
                onChange={(e) => setGenerateSeparatePanels(e.target.checked)}
              />
              逐格生成（9 张单图）
            </label>
          </div>
        )}

        {/* Theme selection area */}
        {step === 'themes' && (
          <div className="space-y-3">
            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={handleLoadThemeLibrary}
                disabled={loadingThemeLibrary}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium text-sm transition-all ${
                  loadingThemeLibrary
                    ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                    : 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90 active:scale-[0.98]'
                }`}
              >
                {loadingThemeLibrary ? (
                  <><Loader2 size={14} className="animate-spin" /> {displayLang === 'zh' ? '加载中...' : 'Loading...'}</>
                ) : (
                  <><LayoutList size={14} />{displayLang === 'zh' ? '从主题库选择' : 'Theme Library'}</>
                )}
              </button>
              <button
                onClick={handleRandomClick}
                disabled={loading}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                  loading
                    ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                    : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90 active:scale-[0.98]'
                }`}
              >
                {loading ? (
                  <><Loader2 size={14} className="animate-spin" /></>
                ) : (
                  <><Shuffle size={14} />{displayLang === 'zh' ? '随机选题' : 'Random'}</>
                )}
              </button>
            </div>

            {/* Custom theme input */}
            <div className="p-3 rounded-xl border border-border bg-bg-elevated">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-text-primary">{displayLang === 'zh' ? '自定义选题' : 'Custom Theme'}</span>
                  <span className="text-[10px] text-text-tertiary">{displayLang === 'zh' ? '输入描述生成主题' : 'Enter description'}</span>
                </div>
                <button
                  onClick={() => setCustomThemeMode(!customThemeMode)}
                  className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 ${customThemeMode ? 'bg-primary' : 'bg-gray-300'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${customThemeMode ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              {customThemeMode && (
                <div className="space-y-2">
                  <textarea
                    value={customThemeDescription}
                    onChange={(e) => setCustomThemeDescription(e.target.value)}
                    placeholder={displayLang === 'zh' ? '例如：办公室暧昧、浴室激情、古风青楼...' : 'e.g., office romance, bathroom passion...'}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-border text-sm text-text-primary placeholder:text-text-tertiary resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                    rows={2}
                  />
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-text-tertiary">{displayLang === 'zh' ? '生成数量:' : 'Count:'}</span>
                      <div className="flex gap-0.5">
                        {[1, 3, 5, 10].map((n) => (
                          <button
                            key={n}
                            onClick={() => setCustomThemeCount(n)}
                            className={`w-7 h-6 rounded text-[10px] font-medium transition-all ${
                              customThemeCount === n
                                ? 'bg-primary text-white'
                                : 'bg-white border border-border text-text-tertiary hover:bg-bg-hover'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex-1" />
                    <button
                      onClick={handleGenerateThemes}
                      disabled={generatingThemes || !customThemeDescription.trim()}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        generatingThemes || !customThemeDescription.trim()
                          ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                          : 'bg-primary text-white hover:bg-primary/90'
                      }`}
                    >
                      {generatingThemes ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                      {displayLang === 'zh' ? '生成主题' : 'Generate'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Selected themes + Generate button (like linear storyboard) */}
            {selectedThemes.length > 0 && (
              <div className="p-3 rounded-xl border border-purple-200 bg-purple-50/30">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-text-primary">
                      {displayLang === 'zh' ? `已选主题 ${selectedThemes.length}` : `Selected ${selectedThemes.length}`}
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedThemes([])}
                    className="text-[10px] text-text-tertiary hover:text-red-400 transition-colors"
                  >
                    {displayLang === 'zh' ? '清空' : 'Clear'}
                  </button>
                </div>
                <div className="space-y-1.5 mb-3">
                  {selectedThemes.map((theme) => (
                    <div key={theme.id} className="flex items-center gap-2 p-2 rounded-lg bg-white border border-purple-100">
                      <span className="text-xs font-semibold text-text-primary flex-1">{theme.title}</span>
                      <span className={`text-[9px] px-1 py-0.5 rounded-full font-medium ${
                        theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                      }`}>
                        {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                      </span>
                      <button
                        onClick={() => handleToggleTheme(theme)}
                        className="p-0.5 rounded text-text-tertiary hover:text-red-400 transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleGenerateGridStoryboard}
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg text-xs font-medium bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-1.5">
                      <Loader2 size={12} className="animate-spin" />
                      {displayLang === 'zh' ? '生成中...' : 'Generating...'}
                    </span>
                  ) : (
                    displayLang === 'zh' ? '✨ 生成九宫格分镜' : '✨ Generate Grid Storyboard'
                  )}
                </button>
              </div>
            )}

            {/* Built-in templates - Multi-select with scroll */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <BookTemplate size={12} className="text-purple-500" />
                  <span className="text-xs font-medium text-text-primary">{displayLang === 'zh' ? '内置模板' : 'Templates'}</span>
                  <span className="text-[10px] text-text-tertiary">
                    {templateCategoryFilter === '全部'
                      ? (displayLang === 'zh' ? `快速套用 (${GRID_TEMPLATES.length})` : `Quick start (${GRID_TEMPLATES.length})`)
                      : (displayLang === 'zh' ? `${templateCategoryFilter} (${GRID_TEMPLATES.filter((t) => t.category === templateCategoryFilter).length})` : `${templateCategoryFilter} (${GRID_TEMPLATES.filter((t) => t.category === templateCategoryFilter).length})`)
                    }
                  </span>
                </div>
                {selectedTemplates.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-purple-600 font-medium">{selectedTemplates.length} 已选</span>
                    <button
                      onClick={() => setSelectedTemplates([])}
                      className="px-2 py-1 rounded-lg text-[10px] font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
                    >
                      {displayLang === 'zh' ? '清空' : 'Clear'}
                    </button>
                    <button
                      onClick={handleGenerateSelectedTemplates}
                      className="px-2 py-1 rounded-lg text-[10px] font-medium bg-purple-500 text-white hover:bg-purple-600 transition-colors"
                    >
                      {displayLang === 'zh' ? '生成选中' : 'Generate'}
                    </button>
                  </div>
                )}
              </div>
              {/* Category filter bar */}
              <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1 scrollbar-thin">
                {ALL_CATEGORIES.map((cat) => {
                  const catCount = cat === '全部'
                    ? GRID_TEMPLATES.length
                    : GRID_TEMPLATES.filter((t) => t.category === cat).length;
                  if (catCount === 0 && cat !== '全部') return null;
                  const isActive = templateCategoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setTemplateCategoryFilter(cat)}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
                        isActive
                          ? 'bg-purple-500 text-white shadow-sm'
                          : 'bg-bg-elevated text-text-secondary hover:bg-bg-hover border border-border'
                      }`}
                    >
                      {cat}
                      <span className={`ml-1 ${isActive ? 'text-purple-200' : 'text-text-tertiary'}`}>{catCount}</span>
                    </button>
                  );
                })}
              </div>
              <div className="max-h-[280px] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {GRID_TEMPLATES.filter((t) =>
                    templateCategoryFilter === '全部' || t.category === templateCategoryFilter
                  ).map((template) => {
                    const isSelected = selectedTemplates.some((t) => t.id === template.id);
                    return (
                      <div
                        key={template.id}
                        className={`relative rounded-xl border transition-all ${
                          isSelected
                            ? 'border-purple-400 bg-purple-50/50 ring-2 ring-purple-200'
                            : 'border-border bg-bg-elevated hover:border-purple-300'
                        }`}
                      >
                        <button
                          onClick={() => handleLoadTemplate(template)}
                          className="text-left p-3 w-full"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-semibold text-text-primary">{template.titleZh}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-600 font-medium">9格</span>
                          </div>
                          <p className="text-[10px] text-text-tertiary leading-relaxed line-clamp-2">{template.description}</p>
                        </button>
                        {/* Category tag */}
                        <span className="absolute bottom-2 left-3 text-[9px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium">{template.category}</span>
                        {/* Checkbox overlay */}
                        <button
                          onClick={() => handleToggleTemplate(template)}
                          className={`absolute top-2 right-2 w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                            isSelected
                              ? 'border-purple-500 bg-purple-500'
                              : 'border-gray-300 bg-white hover:border-purple-400'
                          }`}
                        >
                          {isSelected && <Check size={12} className="text-white" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Back to themes button */}
        {step !== 'themes' && (
          <div className="flex gap-2">
            <button
              onClick={() => setStep('themes')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
            >
              <ArrowLeft size={12} />
              {displayLang === 'zh' ? '返回选主题' : 'Back'}
            </button>
            {step === 'view' && (
              <button
                onClick={() => setStep('edit')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
              >
                {displayLang === 'zh' ? '继续编辑' : 'Edit More'}
              </button>
            )}
            <div className="flex-1" />
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-text-tertiary hover:text-red-400 transition-colors"
            >
              <RotateCcw size={12} />
              {displayLang === 'zh' ? '重新开始' : 'Reset'}
            </button>
          </div>
        )}
      </div>

      {/* Random Theme Modal - shows 3 random themes for selection */}
      {showRandomConfirm && (
        <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowRandomConfirm(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Shuffle size={18} className="text-purple-500" />
                <span className="font-semibold text-text-primary">{displayLang === 'zh' ? '随机选题' : 'Random Theme'}</span>
              </div>
              <button onClick={() => setShowRandomConfirm(false)} className="p-2 rounded-lg hover:bg-bg-hover transition-colors">
                <X size={18} className="text-text-tertiary" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm text-text-secondary mb-4">
                {displayLang === 'zh' ? '已为您随机选择 3 个主题，点击选择：' : '3 random themes picked for you:'}
              </p>
              <div className="space-y-2">
                {randomThemes.map((theme) => {
                  const isSelected = selectedThemes.some((t) => t.id === theme.id);
                  return (
                    <button
                      key={theme.id}
                      onClick={() => handleToggleTheme(theme)}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        isSelected
                          ? 'border-purple-400 bg-purple-50 ring-2 ring-purple-200'
                          : 'border-border bg-bg-elevated hover:bg-purple-50/50 hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
                        }`}>
                          {isSelected && <Check size={10} className="text-white" />}
                        </div>
                        <span className="text-sm font-semibold text-text-primary">{theme.title}</span>
                        <span className={`text-[9px] px-1 py-0.5 rounded-full font-medium ${
                          theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                        }`}>
                          {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-tertiary leading-relaxed ml-6">{theme.description}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={handleRandomClick}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
                >
                  <RefreshCw size={12} />
                  {displayLang === 'zh' ? '换一批' : 'Refresh'}
                </button>
                <button
                  onClick={() => {
                    setShowRandomConfirm(false);
                    onSuccess(`已选择 ${selectedThemes.length} 个主题，点击"生成九宫格分镜"按钮开始生成`);
                  }}
                  disabled={selectedThemes.length === 0}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                    selectedThemes.length === 0
                      ? 'bg-bg-elevated text-text-tertiary cursor-not-allowed'
                      : 'bg-purple-500 text-white hover:bg-purple-600'
                  }`}
                >
                  <Check size={12} />
                  {displayLang === 'zh' ? `确定 (${selectedThemes.length})` : `Confirm (${selectedThemes.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid Tasks Progress Overlay */}
      {gridTasks.length > 0 && (
        <div className="rounded-2xl bg-white shadow-card p-4 border border-purple-200">
          <div className="flex items-center gap-2 mb-3">
            {loading ? (
              <Loader2 size={16} className="animate-spin text-purple-500" />
            ) : (
              <Check size={16} className="text-green-500" />
            )}
            <span className="text-sm font-medium text-text-primary">
              {loading
                ? (displayLang === 'zh' ? `正在为 ${gridTasks.length} 个主题生成分镜...` : `Generating for ${gridTasks.length} themes...`)
                : (displayLang === 'zh' ? `${gridTasks.length} 个主题分镜生成完成` : `${gridTasks.length} themes completed`)
              }
            </span>
            {loading && (
              <button
                onClick={handleCancelAll}
                className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium text-red-500 hover:bg-red-50 transition-colors"
              >
                <XCircle size={12} />
                {displayLang === 'zh' ? '取消' : 'Cancel'}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {gridTasks.map((task, idx) => (
              <div key={idx}>
                <div
                  className={`flex items-center gap-2 p-2 rounded-lg ${
                    task.status === 'DONE' && task.panels?.length
                      ? 'bg-green-50 cursor-pointer hover:bg-green-100 transition-colors'
                      : 'bg-bg-elevated'
                  }`}
                  onClick={() => {
                    if (task.status === 'DONE' && task.panels?.length) {
                      handleLoadTheme(task.themeTitle);
                    }
                  }}
                >
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    {task.status === 'DONE' ? (
                      <Check size={14} className="text-green-500" />
                    ) : task.status === 'FAILED' ? (
                      <X size={14} className="text-red-500" />
                    ) : (
                      <Loader2 size={14} className="animate-spin text-purple-500" />
                    )}
                  </div>
                  <span className="text-xs text-text-primary flex-1 truncate">{task.themeTitle}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                    task.status === 'DONE' ? 'bg-green-100 text-green-700' :
                    task.status === 'FAILED' ? 'bg-red-100 text-red-700' :
                    'bg-purple-100 text-purple-700'
                  }`}>
                    {task.status === 'SUBMITTING' ? (displayLang === 'zh' ? '提交中' : 'Submitting') :
                     task.status === 'RUNNING' ? (displayLang === 'zh' ? '生成中' : 'Running') :
                     task.status === 'DONE' ? (displayLang === 'zh' ? `完成 ${task.panels?.length || 0} 格` : `Done ${task.panels?.length || 0}`) :
                     task.status === 'FAILED' ? (displayLang === 'zh' ? '失败' : 'Failed') :
                     task.status}
                  </span>
                  {task.status === 'DONE' && task.panels?.length && (
                    <button
                      className="text-[10px] text-purple-600 hover:text-purple-800 font-medium"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLoadTheme(task.themeTitle);
                      }}
                    >
                      {displayLang === 'zh' ? '加载' : 'Load'}
                    </button>
                  )}
                  {(task.status === 'SUBMITTING' || task.status === 'RUNNING') && (
                    <button
                      className="text-[10px] text-red-500 hover:text-red-700 font-medium"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelTask(idx);
                      }}
                    >
                      {displayLang === 'zh' ? '取消' : 'Cancel'}
                    </button>
                  )}
                </div>
                {task.status === 'RUNNING' && (
                  <div className="mt-1.5 ml-7">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1 rounded-full bg-bg-elevated overflow-hidden">
                        <div className="h-full rounded-full bg-purple-400 animate-pulse" style={{ width: '60%' }} />
                      </div>
                      <span className="text-[9px] text-text-tertiary">
                        {task.startTime ? formatElapsedTime(task.startTime) : ''}
                      </span>
                    </div>
                    {task.progress && (
                      <p className="text-[9px] text-text-tertiary mt-0.5 truncate">{task.progress}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="text-[10px] text-text-tertiary mt-2">
            {displayLang === 'zh'
              ? loading
                ? '提示：每个主题独立生成，完成后可点击"加载"查看（其他任务继续在后台运行）'
                : '提示：点击"加载"按钮或主题标签切换查看不同主题的分镜'
              : loading
                ? 'Each theme generates independently. Click "Load" when ready (others continue in background)'
                : 'Click "Load" or theme tabs to switch between completed themes'}
          </p>
        </div>
      )}

      {/* Theme Library Modal */}
      {themeLibraryOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4 animate-fade-in" onClick={() => setThemeLibraryOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
              <div className="flex items-center gap-2">
                <LayoutList size={18} className="text-primary" />
                <span className="font-semibold text-text-primary">{displayLang === 'zh' ? '主题库' : 'Theme Library'}</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-bg-elevated text-text-tertiary">{themeOptions.length}</span>
              </div>
              <button onClick={() => setThemeLibraryOpen(false)} className="p-2 rounded-lg hover:bg-bg-hover transition-colors">
                <X size={18} className="text-text-tertiary" />
              </button>
            </div>
            <div className="px-5 py-3 border-b border-border flex-shrink-0 space-y-2">
              <input
                type="text"
                placeholder={displayLang === 'zh' ? '搜索主题...' : 'Search themes...'}
                className="w-full px-3 py-2 rounded-lg bg-bg-elevated border border-border text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary/30"
                onChange={(e) => setThemeSearchQuery(e.target.value.toLowerCase())}
              />
              <div className="flex flex-wrap gap-1">
                {[
                  { label: '全部', cat: '' },
                  { label: '户外', cat: 'outdoor' },
                  { label: '室内', cat: 'indoor' },
                  { label: '制服', cat: 'costume' },
                  { label: 'SM', cat: 'sm' },
                  { label: '幻想', cat: 'fantasy' },
                  { label: '职场', cat: 'work' },
                  { label: '交通', cat: 'transport' },
                ].map(({ label, cat }) => (
                  <button
                    key={cat}
                    onClick={() => setThemeCategoryFilter(cat)}
                    className={`px-2 py-0.5 rounded-full text-[11px] transition-all ${
                      themeCategoryFilter === cat ? 'bg-primary text-white' : 'bg-bg-elevated text-text-secondary hover:bg-primary hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {loadingThemeLibrary ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={24} className="animate-spin text-text-tertiary" />
                </div>
              ) : themeOptions.length === 0 ? (
                <div className="text-center py-12 text-text-tertiary text-sm">
                  <LayoutList size={32} className="mx-auto mb-2 opacity-40" />
                  <p>{displayLang === 'zh' ? '暂无主题，请先点击「从主题库选择」或「自定义选题」生成' : 'No themes loaded yet'}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {themeOptions
                    .filter((t) => {
                      const matchesCategory = !themeCategoryFilter || t.category === themeCategoryFilter;
                      const matchesSearch = !themeSearchQuery ||
                        t.title.toLowerCase().includes(themeSearchQuery) ||
                        t.description.toLowerCase().includes(themeSearchQuery) ||
                        t.tags.some((tag) => tag.toLowerCase().includes(themeSearchQuery));
                      return matchesCategory && matchesSearch;
                    })
                    .map((theme) => {
                      const isSelected = selectedThemes.some((st) => st.id === theme.id);
                      return (
                        <div
                          key={theme.id}
                          className={`p-3 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-purple-400 bg-purple-50 ring-2 ring-purple-200'
                              : 'border-border bg-bg-elevated hover:bg-bg-hover hover:border-primary/40'
                          }`}
                          onClick={() => handleToggleLibraryTheme(theme)}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                              isSelected ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
                            }`}>
                              {isSelected && <Check size={10} className="text-white" />}
                            </div>
                            <span className="text-sm font-semibold text-text-primary">{theme.title}</span>
                            <span className={`text-[9px] px-1 py-0.5 rounded-full font-medium ${
                              theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                            }`}>
                              {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                            </span>
                          </div>
                          <p className="text-[11px] text-text-tertiary leading-relaxed line-clamp-2 ml-6">{theme.description}</p>
                          {theme.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5 ml-6">
                              {theme.tags.slice(0, 3).map((tag, i) => (
                                <span key={i} className="text-[9px] px-1 py-0.5 rounded-full bg-bg-elevated text-text-secondary">{tag}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
            {/* Bottom confirm bar */}
            {themeOptions.length > 0 && (
              <div className="px-5 py-3 border-t border-border flex items-center gap-3 flex-shrink-0">
                <span className="text-xs text-text-tertiary">
                  {selectedThemes.length > 0
                    ? (displayLang === 'zh' ? `已选 ${selectedThemes.length} 个主题` : `${selectedThemes.length} selected`)
                    : (displayLang === 'zh' ? '点击主题进行选择' : 'Click themes to select')
                  }
                </span>
                <div className="flex-1" />
                <button
                  onClick={() => setSelectedThemes([])}
                  disabled={selectedThemes.length === 0}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {displayLang === 'zh' ? '清空' : 'Clear'}
                </button>
                <button
                  onClick={handleConfirmLibraryThemes}
                  disabled={selectedThemes.length === 0}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    selectedThemes.length === 0
                      ? 'bg-bg-elevated text-text-tertiary cursor-not-allowed'
                      : 'bg-purple-500 text-white hover:bg-purple-600'
                  }`}
                >
                  {displayLang === 'zh' ? '确定' : 'Confirm'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* History Panel */}
      {showHistory && (
        <div className="rounded-2xl bg-white border border-border shadow-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-bg-elevated">
            <div className="flex items-center gap-2">
              <History size={14} className="text-text-tertiary" />
              <span className="text-sm font-medium text-text-primary">{displayLang === 'zh' ? '九宫格历史' : 'Grid History'}</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-bg-elevated text-text-tertiary">{history.length}</span>
            </div>
            <div className="flex items-center gap-2">
              {history.length > 0 && (
                <button onClick={() => { clearGridHistory(); setHistory([]); }} className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all">
                  <Trash2 size={11} />{displayLang === 'zh' ? '清空' : 'Clear'}
                </button>
              )}
              <button onClick={() => setShowHistory(false)} className="p-1.5 rounded-lg text-text-tertiary hover:bg-bg-hover transition-all">
                <X size={14} />
              </button>
            </div>
          </div>
          {history.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <ClockIcon size={24} className="mx-auto text-text-tertiary/40 mb-2" />
              <p className="text-sm text-text-tertiary">{displayLang === 'zh' ? '暂无历史记录' : 'No history'}</p>
            </div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto divide-y divide-border/50">
              {history.map((h) => {
                // Get first available image for preview: from history or cache.
                // Refs (content hashes) must be resolved before use as <img src>.
                const cachedPreview = getCachedStoryboardPanelImages(h.id, 0)[0];
                const flatResolved = resolvePanelImages({ 0: h.images || [] })[0]?.[0];
                const panelResolved = resolvePanelImages(h.panelImages || {})[0]?.[0];
                const previewImage = flatResolved || panelResolved || h.images?.[0] || h.panelImages?.[0]?.[0] || cachedPreview || undefined;
                return (
                  <div key={h.id} className="flex items-center gap-2 px-4 py-3 hover:bg-bg-hover/30 transition-colors">
                    <button onClick={() => handleHistoryLoad(h)} className="flex-1 flex items-start gap-2 w-full min-w-0 text-left group">
                      {/* Preview image or grid icon */}
                      {previewImage ? (
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg overflow-hidden border border-border/50">
                          <img src={previewImage} alt="" className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-bg-elevated flex items-center justify-center border border-border/50">
                          <Grid3X3 size={16} className="text-text-tertiary/40" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-text-primary font-medium line-clamp-1">{h.plot}</p>
                        <p className="text-[10px] text-text-tertiary">{h.grid_size} 格 · {new Date(h.timestamp).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    </button>
                    <button onClick={() => handleDeleteHistory(h.id)} className="p-1.5 rounded-lg text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0">
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Theme tabs - 多主题时始终显示，方便在已选/已生成的主题之间切换。
          截图3/4 的 bug：选了两个主题却只显示一个，因为没有可切换的入口。 */}
      {step !== 'themes' && completedThemes.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {completedThemes.map((t, i) => (
            <button
              key={`${t.themeTitle}-${i}`}
              type="button"
              onClick={() => handleLoadTheme(t.themeTitle)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all truncate max-w-[220px] ${
                i === activeThemeIdx
                  ? 'bg-purple-500 text-white shadow-sm'
                  : 'bg-bg-elevated text-text-secondary hover:bg-bg-hover border border-border'
              }`}
              title={t.themeTitle}
            >
              {isGeneratingMap[i] && <Loader2 size={10} className="animate-spin" />}
              <span className="truncate">{t.themeTitle}</span>
            </button>
          ))}
        </div>
      )}

      {/* Step 2 placeholder: jumped here immediately after clicking 生成九宫格分镜,
          waiting for the first theme outline to stream in. */}
      {step === 'edit' && panels.length === 0 && (
        <div className="rounded-2xl bg-white border border-border shadow-card p-6">
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <Loader2 size={20} className="animate-spin text-purple-400" />
            <span className="text-sm text-text-secondary">
              {displayLang === 'zh' ? '分镜提示词生成中，完成后将自动开始生图...' : 'Generating storyboard prompts...'}
            </span>
            {activeThemeTitle && <span className="text-xs text-text-tertiary">{activeThemeTitle}</span>}
          </div>
        </div>
      )}

      {/* Step 2: Panel Editor */}
      {step === 'edit' && panels.length > 0 && (
        <div className="rounded-2xl bg-white border border-border shadow-card p-4">
          {/* 当前主题（只显示当前，不列历史主题标签） */}
          {activeThemeTitle && (
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
              <span className="text-[10px] text-text-tertiary flex-shrink-0">
                {displayLang === 'zh' ? '主题' : 'Theme'}:
              </span>
              <span className="text-xs font-medium text-purple-600 truncate">{activeThemeTitle}</span>
            </div>
          )}
          {/* 提示词自检与修复在后台静默执行，不在界面提示。 */}

          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] text-text-tertiary">生图模型:</span>
            <select
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value as typeof imageModel)}
              className="px-2 py-1 rounded-lg text-[10px] border border-border bg-white text-text-primary"
            >
              <option value="krea2-n">Krea2 最强N版（文生图）</option>
              <option value="qwen">Qwen 图像（文生图）</option>
              <option value="moss">MOSS Image 25步（文生图）</option>
              <option value="official">官方默认</option>
            </select>
            <span className="text-[9px] text-text-tertiary">仅影响本次生成图片</span>
          </div>
          <GridPanelEditor
            panels={panels}
            gridSize={gridSize}
            fullPrompt={fullPrompt}
            onUpdatePanel={handleUpdatePanel}
            onFullPromptChange={handleFullPromptChange}
            onGenerateImages={handleGenerateImage}
            onRedrawPanel={handleRedrawPanel}
            isGenerating={isGenerating}
            redrawPanelIdx={redrawPanelIdx}
            displayLang={displayLang}
            redrawnPanelImages={redrawnPanelImages}
            // Generate mode toggle — locked to true when digitalHumanMode is active
            generateSeparatePanels={generateSeparatePanels}
            onGenerateSeparatePanelsChange={digitalHumanMode ? undefined : setGenerateSeparatePanels}
            isDigitalHumanMode={digitalHumanMode}
            onImageClick={(panelIdx, imgUrl) => {
              const all = redrawnPanelImages[panelIdx] || [];
              const idx = all.indexOf(imgUrl);
              setLightboxPanelIdx(panelIdx);
              setLightboxImageIdx(idx >= 0 ? idx : 0);
              setLightboxImageList(all);
              setShowRedrawLightbox(true);
            }}
            onDownloadImage={(_panelIdx, imgUrl) => handleDownload(imgUrl)}
            onToggleFavorite={(_panelIdx, imgUrl) => {
              handleToggleFavorite(imgUrl, panels[_panelIdx]?.image_prompt);
              setFavorites(getFavorites());
            }}
            isFavorited={(url) => isFavoritedFn(url)}
            imageModel={imageModel}
          />
        </div>
      )}

      {/* Step 3: Image Viewer - Multiple images as tabs */}
      {step === 'view' && (
        <div className="rounded-2xl bg-white border border-border shadow-card p-4">
          {/* 当前主题（只显示当前，不列历史主题标签） */}
          {activeThemeTitle && (
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
              <span className="text-[10px] text-text-tertiary flex-shrink-0">
                {displayLang === 'zh' ? '主题' : 'Theme'}:
              </span>
              <span className="text-xs font-medium text-purple-600 truncate">{activeThemeTitle}</span>
            </div>
          )}
          <div className="space-y-3">
            {/* Image tabs */}
            {gridImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {gridImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      activeImageIdx === idx
                        ? 'bg-purple-500 text-white'
                        : 'bg-bg-elevated text-text-secondary hover:bg-purple-50'
                    }`}
                  >
                    {displayLang === 'zh' ? `图片 ${idx + 1}` : `Image ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film size={14} className="text-purple-500" />
                <span className="text-xs font-medium text-purple-700">
                  {displayLang === 'zh' ? `九宫格分镜图片${gridImages.length > 1 ? ` (${activeImageIdx + 1}/${gridImages.length})` : ''}` : `Grid Storyboard${gridImages.length > 1 ? ` (${activeImageIdx + 1}/${gridImages.length})` : ''}`}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <VideoModelSettings value={videoSettings} onChange={updateVideoSettings} disabled={gridVideo.status === 'running' && !!gridVideo.taskId} compact />
                <button
                  onClick={handleGenerateGridVideo}
                  disabled={(gridVideo.status === 'running' && !!gridVideo.taskId) || !heroImage}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium ${gridVideo.status === 'running' && gridVideo.taskId ? 'bg-purple-200 text-purple-500' : 'bg-purple-600 text-white hover:bg-purple-700'}`}
                >
                  {gridVideo.status === 'running' && gridVideo.taskId ? <Loader2 size={10} className="animate-spin" /> : <Film size={10} />}
                  {gridVideo.status === 'running' && gridVideo.taskId ? '生成中' : '一键视频'}
                </button>
                {heroImage && (
                  <>
                    <button
                      onClick={() => setShowLightbox(true)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors"
                    >
                      <ZoomIn size={10} />
                      {displayLang === 'zh' ? '放大查看' : 'Enlarge'}
                    </button>
                    <button
                      onClick={() => handleDownload()}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
                    >
                      <Download size={10} />
                      {displayLang === 'zh' ? '下载' : 'Download'}
                    </button>
                    {isFavoritedFn && (
                      <button
                        onClick={() => handleToggleFavorite(heroImage, fullPrompt)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                          isFavoritedFn(heroImage) ? 'bg-red-100 text-red-600' : 'bg-bg-elevated text-text-secondary hover:bg-bg-hover'
                        }`}
                      >
                        <Heart size={10} fill={isFavoritedFn(heroImage) ? 'currentColor' : 'none'} />
                        {isFavoritedFn(heroImage) ? (displayLang === 'zh' ? '已收藏' : 'Favorited') : (displayLang === 'zh' ? '收藏' : 'Favorite')}
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors bg-purple-100 text-purple-700 hover:bg-purple-200"
                >
                  {isGenerating ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                  {displayLang === 'zh' ? '重新生成' : 'Regenerate'}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-2">
              <div className="flex items-center justify-between mb-1 gap-2">
                <span className="text-[10px] font-semibold text-violet-700">
                  单格分镜 · 图片提示词 ↔ 视频提示词一一对齐（每格 {videoSettings.duration}s / 3 shot）
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={async () => { const t = gridCellPromptAll(); try { await navigator.clipboard.writeText(t); } catch { const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } }} className="text-[9px] px-2 py-0.5 rounded bg-violet-600 text-white">复制全部视频脚本</button>
                  <button onClick={async () => { const t = gridCellPromptFor(promptPanelIdx, panels.length); try { await navigator.clipboard.writeText(t); } catch { const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } }} className="text-[9px] px-2 py-0.5 rounded bg-violet-600 text-white">复制本格视频脚本</button>
                </div>
              </div>
              {panels.length > 1 && (
                <div className="mb-1 flex flex-wrap gap-1">
                  {panels.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setPromptPanelIdx(i)}
                      className={`px-2 py-0.5 rounded text-[9px] font-medium ${promptPanelIdx === i ? 'bg-violet-600 text-white' : 'bg-white text-violet-700 border border-violet-200 hover:bg-violet-100'}`}
                    >
                      分镜 {i + 1}
                    </button>
                  ))}
                </div>
              )}
              {/* 图片提示词：与下面的视频脚本同属一格，按格对齐 */}
              {panels[promptPanelIdx] && (
                <div className="mb-1.5 rounded border border-violet-200 bg-white p-1.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-violet-700">分镜 {promptPanelIdx + 1} · 图片提示词</span>
                    <button
                      onClick={() => handleRedrawPanel(promptPanelIdx)}
                      disabled={redrawPanelIdx === promptPanelIdx}
                      className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] text-orange-500 hover:bg-orange-50 disabled:opacity-50"
                    >
                      {redrawPanelIdx === promptPanelIdx ? <Loader2 size={9} className="animate-spin" /> : <RefreshCw size={9} />}
                      <span>重绘</span>
                    </button>
                  </div>
                  <textarea
                    value={panels[promptPanelIdx]?.scene_description || ''}
                    onChange={(e) => handleUpdatePanel(promptPanelIdx, 'scene_description', e.target.value)}
                    rows={2}
                    className="w-full rounded-md border border-purple-100 bg-white px-2 py-1 text-[10px] text-text-primary resize-none focus:outline-none focus:border-purple-300 focus:ring-1 focus:ring-purple-200"
                    placeholder="描述这个镜头..."
                  />
                  <textarea
                    value={panels[promptPanelIdx]?.image_prompt || ''}
                    onChange={(e) => handleUpdatePanel(promptPanelIdx, 'image_prompt', e.target.value)}
                    rows={3}
                    className="mt-1 w-full rounded-md border border-purple-100 bg-white px-2 py-1 font-mono text-[9px] text-text-primary resize-none focus:outline-none focus:border-purple-300"
                    placeholder="English image prompt..."
                  />
                  {redrawnPanelImages[promptPanelIdx]?.length > 0 && (
                    <div className="mt-1 flex gap-1 overflow-x-auto">
                      {redrawnPanelImages[promptPanelIdx].map((imgUrl, imgIdx) => (
                        <img
                          key={`tab-${imgIdx}-${imgUrl.slice(-12)}`}
                          src={imgUrl}
                          alt={`分镜 ${promptPanelIdx + 1} 重绘 ${imgIdx + 1}`}
                          onClick={() => {
                            const all = redrawnPanelImages[promptPanelIdx] || [];
                            setLightboxPanelIdx(promptPanelIdx);
                            setLightboxImageIdx(imgIdx);
                            setLightboxImageList(all);
                            setShowRedrawLightbox(true);
                          }}
                          className="h-16 cursor-zoom-in rounded border border-purple-100 object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="mb-0.5 text-[9px] font-semibold text-violet-700">分镜 {promptPanelIdx + 1} · 视频提示词（首帧 → 3 shot）</div>
              <textarea readOnly value={gridCellPromptFor(promptPanelIdx, panels.length)} rows={6} className="w-full text-[9px] font-mono bg-white border border-violet-200 rounded p-1.5" />
              <p className="mt-1 text-[9px] text-violet-600">第 {promptPanelIdx + 1} 格裁剪首帧 → 提交上面这段 3 shot 提示词；{panels.length} 格共 {panels.length * 3} 个 shot，按格顺序拼接成完整视频。</p>
              {gridVideo.status === 'running' && <p className="text-[9px] text-violet-600 mt-1">九宫格分镜生成中 {gridVideo.children?.filter(c => c.status === 'done').length || 0}/{gridVideo.children?.length || 0}…</p>}
              {gridVideo.status === 'error' && <p className="text-[9px] text-red-500 mt-1">失败：{gridVideo.error}</p>}
            </div>

            {/* 完整九宫格图片提示词：生成图片后依然常驻显示，可继续编辑/复制 */}
            <div className="mt-3 rounded-lg border border-purple-200 bg-purple-50/50">
              <button
                type="button"
                onClick={() => setFullPromptExpanded((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                aria-expanded={fullPromptExpanded}
              >
                <span className="text-[10px] font-medium text-purple-700">完整九宫格图片提示词（可编辑）</span>
                <span className="flex items-center gap-2 text-[9px] text-text-tertiary">
                  <button
                    onClick={async (e) => { e.stopPropagation(); try { await navigator.clipboard.writeText(fullPrompt); onSuccess('提示词已复制'); } catch { /* ignore */ } }}
                    className="px-1.5 py-0.5 rounded bg-purple-600 text-white"
                  >复制</button>
                  <ChevronDown size={12} className={`transition-transform ${fullPromptExpanded ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {fullPromptExpanded && (
                <div className="px-2 pb-2">
                  <textarea
                    value={fullPrompt}
                    onChange={(e) => handleFullPromptChange(e.target.value)}
                    rows={8}
                    className="w-full rounded-md border border-purple-200 bg-white px-2 py-1.5 font-mono text-[10px] text-text-primary resize-y focus:outline-none focus:border-purple-400"
                  />
                </div>
              )}
            </div>

            {/* Placeholder preview area: stays present for every theme, collapses when empty,
                and opens automatically as soon as cropped frames are available. */}
            <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50/40">
              <button
                type="button"
                onClick={() => setGridFramesExpanded((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                aria-expanded={gridFramesExpanded}
              >
                <span className="text-[10px] font-medium text-violet-700">
                  裁剪首帧与对应视频
                  {!gridVideo.children?.length && <span className="ml-2 font-normal text-text-tertiary">（等待裁剪首帧，自动展开）</span>}
                </span>
                <span className="flex items-center gap-2 text-[9px] text-text-tertiary">
                  {gridVideo.children?.length ? `${gridVideo.children.filter(c => c.status === 'done').length}/${gridVideo.children.length} 已完成` : '未生成'}
                  <ChevronDown size={12} className={`transition-transform ${gridFramesExpanded ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {gridFramesExpanded && (
                <div className="border-t border-violet-100 px-3 pb-3 pt-2">
                  {!gridVideo.children?.length ? (
                    gridVideo.url ? (
                      <div className="mt-1 rounded-lg border border-purple-200 bg-white p-2">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-violet-700">最终合成视频</span>
                          <a href={gridVideo.url} download className="text-[9px] text-violet-600 hover:underline">下载</a>
                        </div>
                        <CachedVideo src={gridVideo.url} className="max-h-[360px] w-full rounded bg-black object-contain" />
                      </div>
                    ) : (
                      <p className="py-2 text-center text-[9px] text-text-tertiary">裁剪首帧生成后会自动显示这里。</p>
                    )
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-medium text-violet-700">裁剪首帧（{gridVideo.children.length} 格）</span>
                      </div>
                      <div className="grid grid-cols-9 gap-1">
                        {gridVideo.children.map((c) => (
                          <div key={`frame-${c.index}`} className="relative aspect-[9/16] min-w-0 overflow-hidden rounded-lg border border-violet-200 bg-black">
                            {(() => {
                              const frameKey = `${gridVideoKey(activeThemeIdx)}:${c.index}`;
                              const frameSrc = cachedFramesMap[frameKey] || cachedFramesMap[`${activeThemeTitle}:${c.index}`] || c.frame;
                              return frameSrc ? (
                                <img src={frameSrc} alt={`分镜${c.index + 1}裁剪首帧`} className="absolute inset-0 h-full w-full object-contain" />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center p-1 text-center text-[9px] text-white/60">等待裁切首帧…</div>
                              );
                            })()}
                            <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] text-white">分镜 {c.index + 1}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-medium text-violet-700">对应视频（{gridVideo.children.length} 格）</span>
                      </div>
                      <div className="grid grid-cols-9 gap-1">
                        {gridVideo.children.map((c) => (
                          <div key={`video-${c.index}`} className="min-w-0 overflow-hidden rounded-lg border border-violet-200 bg-white">
                            <div className="relative aspect-[9/16] bg-black">
                              {c.url ? (
                                <CachedVideo
                                  src={c.url}
                                  className="absolute inset-0 h-full w-full object-contain"
                                />
                              ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-1 text-center text-[9px]">
                                  <span className={c.status === 'failed' ? 'text-red-500' : 'text-white/70'}>
                                    {c.status === 'failed' ? `生成失败：${c.error || '未知错误'}` : c.status === 'done' ? '视频任务已完成但未返回 URL' : '视频生成中…'}
                                  </span>
                                  {c.status === 'failed' && (
                                    <button
                                      onClick={() => void handleRetryGridChild(c.index)}
                                      className="flex items-center gap-1 rounded bg-purple-600 px-2 py-1 text-[9px] font-medium text-white hover:bg-purple-700"
                                    >
                                      <RefreshCw size={9} />
                                      重新生成
                                    </button>
                                  )}
                                </div>
                              )}
                              <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] text-white">分镜 {c.index + 1}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      {gridVideo.url ? (
                        <div className="mt-3 rounded-lg border border-purple-200 bg-white p-2">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-[10px] font-semibold text-violet-700">最终合成视频</span>
                            <a href={gridVideo.url} download className="text-[9px] text-violet-600 hover:underline">下载</a>
                          </div>
                          <CachedVideo
                            src={gridVideo.url}
                            className="max-h-[360px] w-full rounded bg-black object-contain"
                          />
                        </div>
                      ) : gridVideo.children?.length && gridVideo.children.every((c) => c.status === 'done' || c.status === 'failed') && gridVideo.children.some((c) => c.status === 'done' && c.url) ? (
                        <div className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-violet-200 bg-violet-50 py-3 text-[10px] text-violet-600">
                          <Loader2 size={12} className="animate-spin" />
                          正在自动合成最终视频…
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="relative rounded-lg overflow-hidden border border-purple-100/60 bg-bg-elevated"
            >
              {showPerPanelGrid ? (
                // ── Digital-human mode: 3×3 grid of per-panel images ──
                // Renders a 3-column × 3-row grid of the per-panel images. Each
                // tile is clickable to open a lightbox of that panel's images.
                // The cells maintain a 9:16 tile aspect ratio so the sheet is
                // exactly the 9:16 vertical aspect ratio the user expects.
                <div
                  className="grid gap-1 p-1 bg-bg-elevated"
                  style={{ aspectRatio: '9 / 16', gridTemplateColumns: `repeat(${perPanelCols}, minmax(0, 1fr))` }}
                >
                  {panels.map((panel, idx) => {
                    const url = redrawnPanelImages[idx]?.[0];
                    const isThisPanelGenerating = isGenerating && !url;
                    return (
                      <button
                        key={`dh-grid-${panel.panel_number}-${idx}`}
                        onClick={() => {
                          if (url) {
                            const all = redrawnPanelImages[idx] || [];
                            const i = all.indexOf(url);
                            setLightboxPanelIdx(idx);
                            setLightboxImageList(all);
                            setLightboxImageIdx(i);
                            setShowRedrawLightbox(true);
                          }
                        }}
                        disabled={!url}
                        className={`relative rounded-md overflow-hidden border border-purple-100/40 ${
                          url ? 'cursor-zoom-in hover:border-purple-300' : 'cursor-default'
                        } transition-colors`}
                        style={{ aspectRatio: '9 / 16' }}
                        title={url ? `Panel ${panel.panel_number}` : `Panel ${panel.panel_number} 等待生成…`}
                      >
                        {url ? (
                          <img
                            src={url}
                            alt={`Panel ${panel.panel_number}`}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-bg-elevated flex flex-col items-center justify-center">
                            {isThisPanelGenerating ? (
                              <>
                                <Loader2 size={16} className="animate-spin text-purple-400" />
                                <span className="mt-1 text-[9px] text-text-tertiary">
                                  {displayLang === 'zh' ? '生成中' : 'Generating'}
                                </span>
                              </>
                            ) : (
                              <span className="text-[9px] text-text-tertiary">
                                Panel {panel.panel_number}
                              </span>
                            )}
                          </div>
                        )}
                        <span className="absolute top-1 left-1 px-1 py-0.5 rounded text-[9px] font-bold bg-black/55 text-white">
                          {panel.panel_number}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : heroImage ? (
                <>
                <div
                  className="relative group cursor-pointer"
                  onClick={() => setShowLightbox(true)}
                >
                  <img
                    src={heroImage}
                    alt="Grid Storyboard"
                    className="w-full h-auto object-contain"
                    style={{ maxHeight: '72vh' }}
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                        <ZoomIn size={24} className="text-gray-700" />
                      </div>
                    </div>
                  </div>
                </div>
                {gridImages.length > 1 && (
                  <div className="flex gap-2 mt-2 overflow-x-auto p-1 bg-white">
                    {gridImages.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIdx(idx)}
                        className={`flex-shrink-0 rounded-md overflow-hidden border-2 ${idx === activeImageIdx ? 'border-purple-500' : 'border-transparent'}`}
                      >
                        <img src={img} alt={`grid ${idx + 1}`} className="w-20 h-28 object-cover" />
                        <span className="block text-[9px] text-center py-0.5">图片 {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                )}
                </>
              ) : (
                <div className="h-24 flex flex-col items-center justify-center">
                  {isGenerating ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 size={20} className="animate-spin text-purple-400" />
                      <span className="text-xs text-text-tertiary">
                        {displayLang === 'zh'
                          ? (digitalHumanMode
                              ? '九宫格 9 张图生成中（每张单独生成）...'
                              : '九宫格分镜图片生成中...')
                          : 'Generating grid storyboard...'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <Film size={32} className="text-purple-200" />
                      <span className="text-sm text-text-tertiary">
                        {displayLang === 'zh' ? '点击上方"生成"按钮获取九宫格图片' : 'Click "Generate" above to create grid image'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Panel descriptions - editable with per-panel redraw */}
            {panels.length > 0 && (
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] text-text-tertiary font-medium">
                    {displayLang === 'zh' ? '分镜描述（可编辑 / 可单独重绘）' : 'Panel Descriptions (editable / redrawable)'}
                  </span>
                  <span className="text-[9px] text-text-tertiary bg-bg-elevated px-1.5 py-0.5 rounded">
                    {displayLang === 'zh' ? '✏️ 点击编辑 🔄 重绘' : '✏️ Edit 🔄 Redraw'}
                  </span>
                </div>
                {/* 2 cards per row (was 3) so each textarea shows full sentences
                    instead of clipping on standard laptop viewports. */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-2">
                  {panels.map((panel, idx) => (
                    <div
                      key={panel.panel_number}
                      className={`rounded-lg p-2.5 border transition-colors ${
                        redrawPanelIdx === idx
                          ? 'border-orange-300 bg-orange-50/50'
                          : 'border-purple-100/60 bg-bg-elevated hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-500 text-white text-[9px] font-bold">
                            {panel.panel_number}
                          </span>
                          <span className="text-[10px] text-purple-600 font-medium">
                            {displayLang === 'zh' ? '镜' : 'Panel'}
                          </span>
                        </div>
                        <button
                          onClick={() => handleRedrawPanel(idx)}
                          disabled={redrawPanelIdx === idx}
                          className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] text-orange-500 hover:bg-orange-50 transition-colors disabled:opacity-50"
                          title={displayLang === 'zh' ? '单独重绘此镜' : 'Redraw this panel'}
                        >
                          {redrawPanelIdx === idx ? (
                            <Loader2 size={9} className="animate-spin" />
                          ) : (
                            <RefreshCw size={9} />
                          )}
                          <span>{displayLang === 'zh' ? '重绘' : 'Redraw'}</span>
                        </button>
                      </div>
                      <textarea
                        value={panel.scene_description}
                        onChange={(e) => handleUpdatePanel(idx, 'scene_description', e.target.value)}
                        rows={2}
                        className="w-full px-2 py-1 rounded-md border border-purple-100 bg-white text-[10px] text-text-primary resize-none focus:outline-none focus:border-purple-300 focus:ring-1 focus:ring-purple-200"
                        placeholder={displayLang === 'zh' ? '描述这个镜头...' : 'Describe this scene...'}
                      />
                      {/* Redraw progress indicator (view-mode panel) */}
                      {redrawPanelIdx === idx && (
                        <div className="mt-2 rounded-md border border-orange-200 bg-orange-50/70 px-2 py-1.5 flex items-center gap-1.5">
                          <Loader2 size={11} className="animate-spin text-orange-500 flex-shrink-0" />
                          <span className="text-[10px] text-orange-600 font-medium">
                            {displayLang === 'zh' ? '重绘中…' : 'Redrawing…'}
                          </span>
                        </div>
                      )}
                      {/* Redrawn images preview (view-mode panel) */}
                      {redrawnPanelImages && redrawnPanelImages[idx] && redrawnPanelImages[idx].length > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="text-[9px] text-text-tertiary font-medium flex items-center gap-1">
                            <span className="w-1 h-1 rounded-full bg-orange-400" />
                            {displayLang === 'zh' ? `已生成 ${redrawnPanelImages[idx].length} 张` : `${redrawnPanelImages[idx].length} image(s)`}
                          </div>
                          <div className="flex flex-col gap-1">
                            {redrawnPanelImages[idx].map((imgUrl, imgIdx) => (
                              <div
                                key={`view-${idx}-${imgIdx}-${imgUrl.slice(-16)}`}
                                className="relative group rounded-md overflow-hidden border border-purple-100 bg-bg-elevated"
                                style={{ aspectRatio: '9 / 16' }}
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Panel ${panel.panel_number} redraw ${imgIdx + 1}`}
                                  className="absolute inset-0 w-full h-full object-cover cursor-zoom-in hover:scale-105 transition-transform"
                                  onClick={() => {
                                    const all = redrawnPanelImages[idx] || [];
                                    const i = all.indexOf(imgUrl);
                                    setLightboxPanelIdx(idx);
                                    setLightboxImageIdx(i >= 0 ? i : 0);
                                    setLightboxImageList(all);
                                    setShowRedrawLightbox(true);
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => {
                                      const all = redrawnPanelImages[idx] || [];
                                      const i = all.indexOf(imgUrl);
                                      setLightboxPanelIdx(idx);
                                      setLightboxImageIdx(i >= 0 ? i : 0);
                                      setLightboxImageList(all);
                                      setShowRedrawLightbox(true);
                                    }}
                                    className="w-5 h-5 rounded-full bg-white/90 text-gray-800 hover:bg-white flex items-center justify-center"
                                    title={displayLang === 'zh' ? '放大' : 'Zoom'}
                                  >
                                    <ZoomIn size={9} />
                                  </button>
                                  <button
                                    onClick={() => handleDownload(imgUrl)}
                                    className="w-5 h-5 rounded-full bg-white/90 text-gray-800 hover:bg-white flex items-center justify-center"
                                    title={displayLang === 'zh' ? '下载' : 'Download'}
                                  >
                                    <Download size={9} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      handleToggleFavorite(imgUrl, panel.image_prompt);
                                      setFavorites(getFavorites());
                                    }}
                                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                      isFavoritedFn(imgUrl)
                                        ? 'bg-red-500 text-white hover:bg-red-600'
                                        : 'bg-white/90 text-gray-800 hover:bg-white'
                                    }`}
                                    title={displayLang === 'zh' ? '收藏' : 'Favorite'}
                                  >
                                    <Heart size={9} fill={isFavoritedFn(imgUrl) ? 'currentColor' : 'none'} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {showLightbox && heroImage && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center animate-fade-in"
          onClick={() => setShowLightbox(false)}
        >
          <div className="relative w-full h-full flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowLightbox(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
            >
              <X size={20} />
            </button>

            {/* Image navigation for multiple images (txt2img only) */}
            {!digitalHumanMode && gridImages.length > 1 && activeImageIdx > 0 && (
              <button
                onClick={() => setActiveImageIdx(i => i - 1)}
                className="absolute left-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronLeft size={24} />
              </button>
            )}

            <img
              src={heroImage}
              alt="Grid Storyboard"
              className="max-w-full max-h-full object-contain rounded-lg"
            />

            {!digitalHumanMode && gridImages.length > 1 && activeImageIdx < gridImages.length - 1 && (
              <button
                onClick={() => setActiveImageIdx(i => i + 1)}
                className="absolute right-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronRight size={24} />
              </button>
            )}

            {/* Bottom actions */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3">
              {!digitalHumanMode && gridImages.length > 1 && (
                <span className="px-3 py-2 rounded-xl bg-black/60 text-white text-sm font-medium">
                  {activeImageIdx + 1} / {gridImages.length}
                </span>
              )}
              <button
                onClick={() => handleDownload()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 text-gray-800 text-sm font-medium hover:bg-white transition-colors"
              >
                <Download size={16} /> {displayLang === 'zh' ? '下载' : 'Download'}
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(fullPrompt);
                  onSuccess('提示词已复制');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 text-gray-800 text-sm font-medium hover:bg-white transition-colors"
              >
                <Copy size={16} /> {displayLang === 'zh' ? '复制提示词' : 'Copy Prompt'}
              </button>
              <button
                onClick={handleRegenerate}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition-colors"
              >
                {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                {displayLang === 'zh' ? '重新生成' : 'Regenerate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Redraw Lightbox */}
      {showRedrawLightbox && lightboxImageList[lightboxImageIdx] && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center animate-fade-in"
          onClick={() => setShowRedrawLightbox(false)}
        >
          <div className="relative w-full h-full flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowRedrawLightbox(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
            >
              <X size={20} />
            </button>

            {lightboxImageList.length > 1 && lightboxImageIdx > 0 && (
              <button
                onClick={() => setLightboxImageIdx((i) => Math.max(0, i - 1))}
                className="absolute left-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronLeft size={24} />
              </button>
            )}

            <img
              src={lightboxImageList[lightboxImageIdx]}
              alt={`Panel ${(lightboxPanelIdx ?? 0) + 1} redraw`}
              className="max-w-full max-h-full object-contain rounded-lg"
            />

            {lightboxImageList.length > 1 && lightboxImageIdx < lightboxImageList.length - 1 && (
              <button
                onClick={() => setLightboxImageIdx((i) => Math.min(lightboxImageList.length - 1, i + 1))}
                className="absolute right-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronRight size={24} />
              </button>
            )}

            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3">
              <span className="px-3 py-2 rounded-xl bg-black/60 text-white text-sm font-medium">
                {displayLang === 'zh'
                  ? `第 ${(lightboxPanelIdx ?? 0) + 1} 镜重绘 ${lightboxImageIdx + 1}/${lightboxImageList.length}`
                  : `Panel ${(lightboxPanelIdx ?? 0) + 1} redraw ${lightboxImageIdx + 1}/${lightboxImageList.length}`}
              </span>
              <button
                onClick={() => handleDownload(lightboxImageList[lightboxImageIdx])}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 text-gray-800 text-sm font-medium hover:bg-white transition-colors"
              >
                <Download size={16} /> {displayLang === 'zh' ? '下载' : 'Download'}
              </button>
              <button
                onClick={() => {
                  const url = lightboxImageList[lightboxImageIdx];
                  handleToggleFavorite(url, panels[lightboxPanelIdx ?? 0]?.image_prompt);
                  setFavorites(getFavorites());
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isFavoritedFn(lightboxImageList[lightboxImageIdx])
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-white/90 text-gray-800 hover:bg-white'
                }`}
              >
                <Heart
                  size={16}
                  fill={isFavoritedFn(lightboxImageList[lightboxImageIdx]) ? 'currentColor' : 'none'}
                />
                {displayLang === 'zh' ? '收藏' : 'Favorite'}
              </button>
              <button
                onClick={() => {
                  if (lightboxPanelIdx !== null) {
                    setShowRedrawLightbox(false);
                    handleRedrawPanel(lightboxPanelIdx);
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition-colors"
              >
                <RefreshCw size={16} />
                {displayLang === 'zh' ? '再次重绘' : 'Redraw Again'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ClockIcon({ size, className }: { size: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
