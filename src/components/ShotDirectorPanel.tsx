import React, { useEffect, useMemo, useState } from 'react';
import { VIDEO_POSE_PRESETS, type VideoPosePreset } from '../data/presetPoses';
import {
  parseH3Shots,
  replaceDialogueRange,
  replaceShotPose,
  type H3ShotInfo,
} from '../utils/h3ShotDirector';
import { getPoseRecipe } from '../services/poseH3Prompt';
import {
  POSE_CATEGORY_TABS,
  getPoseCategoryTags,
  matchesPoseCategory,
  type PoseCategoryId,
} from '../services/poseCategories';

interface ShotDirectorPanelProps {
  prompt: string;
  onPromptChange: (next: string) => void;
  className?: string;
}

const UI = {
  panel: 'rounded-2xl border border-indigo-500/25 bg-slate-950/80 shadow-xl shadow-indigo-950/30 overflow-hidden flex flex-col',
  header: 'flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-indigo-950/70 via-slate-900/70 to-fuchsia-950/40',
  tag: 'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-4 whitespace-nowrap',
};

function DialogueEditor({
  shotIndex,
  dialogueIndex,
  speaker,
  text,
  onCommit,
}: {
  shotIndex: number;
  dialogueIndex: number;
  speaker: string;
  text: string;
  onCommit: (nextText: string) => void;
}) {
  const [draft, setDraft] = useState(text);
  useEffect(() => {
    setDraft(text);
  }, [text]);
  const dirty = draft !== text;
  const commit = () => {
    if (dirty) onCommit(draft);
  };
  return (
    <div className="rounded-lg border border-amber-400/30 bg-amber-500/[0.07] p-2" data-shot-dialogue={`${shotIndex}-${dialogueIndex}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className={`${UI.tag} bg-amber-400/15 text-amber-200 border border-amber-400/25`}>
          <span aria-hidden>💬</span>
          {speaker ? `台词 · ${speaker}` : '台词'}
        </span>
        {dirty && <span className="text-[10px] text-amber-300/80">失焦后自动同步 ← 左侧</span>}
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[\r\n]+/g, ' '))}
        onBlur={commit}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') (e.target as HTMLTextAreaElement).blur();
        }}
        rows={1}
        spellCheck={false}
        className="w-full resize-y rounded-md border border-amber-300/20 bg-black/40 px-2 py-1.5 text-[12px] leading-5 text-amber-50 outline-none transition focus:border-amber-300/60 focus:ring-1 focus:ring-amber-300/30"
        placeholder="输入这一镜的台词…"
      />
    </div>
  );
}

function PoseBadge({ label, tone }: { label: string; tone: 'pose' | 'camera' | 'pov' | 'dialogue' | 'muted' }) {
  const cls = {
    pose: 'bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/30',
    camera: 'bg-sky-500/15 text-sky-200 border-sky-400/25',
    pov: 'bg-rose-500/15 text-rose-200 border-rose-400/30',
    dialogue: 'bg-amber-400/15 text-amber-200 border-amber-400/25',
    muted: 'bg-white/5 text-slate-400 border-white/10',
  }[tone];
  return <span className={`${UI.tag} border ${cls}`}>{label}</span>;
}

function ShotCard({
  shot,
  prompt,
  onPromptChange,
}: {
  shot: H3ShotInfo;
  prompt: string;
  onPromptChange: (next: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [category, setCategory] = useState<PoseCategoryId>('all');
  const [keyword, setKeyword] = useState('');

  // 与「视频姿势预设」面板共用同一套分类（poseCategories），保证边栏姿势库与主面板同步
  const filtered = useMemo(() => {
    if (!pickerOpen) return [];
    const kw = keyword.trim().toLowerCase();
    return VIDEO_POSE_PRESETS.filter((preset) => {
      const label = getPoseRecipe(preset);
      if (category !== 'all' && !matchesPoseCategory(preset, category)) return false;
      if (!kw) return true;
      return `${preset.nameZh} ${preset.name} ${label.labelZh} ${label.labelEn} ${preset.prompt}`.toLowerCase().includes(kw);
    }).map((preset) => {
      const r = getPoseRecipe(preset);
      return { preset, labelZh: r.labelZh, labelEn: r.labelEn, key: r.key, povKind: r.povKind };
    });
  }, [pickerOpen, category, keyword]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: VIDEO_POSE_PRESETS.length };
    for (const preset of VIDEO_POSE_PRESETS) {
      for (const tag of getPoseCategoryTags(preset)) counts[tag] = (counts[tag] || 0) + 1;
    }
    return counts;
  }, []);

  const handlePickPose = (preset: VideoPosePreset) => {
    onPromptChange(replaceShotPose(prompt, shot.index, preset));
    setPickerOpen(false);
    setKeyword('');
    setCategory('all');
  };

  return (
    <div
      className="rounded-xl border border-white/10 bg-white/[0.035] transition hover:border-indigo-400/30"
      data-shot-card={shot.index}
    >
      <div className="flex items-start justify-between gap-2 px-3 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-500/25 text-[11px] font-bold text-indigo-200">
            {shot.index}
          </span>
          <span className="truncate text-[12px] font-semibold text-slate-200">
            分镜 {shot.shotNumber}
            {shot.time && <span className="ml-2 font-mono text-[11px] font-normal text-slate-400">{shot.time}</span>}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-slate-400 hover:bg-white/10 hover:text-slate-200"
        >
          {expanded ? '收起' : '展开'}
        </button>
      </div>

      <div className="flex flex-wrap gap-1 px-3 pt-2">
        {shot.poseKey && <PoseBadge tone="pose" label={`姿势 · ${shot.poseLabel}`} />}
        {!shot.poseKey && <PoseBadge tone="muted" label="姿势 · 未识别" />}
        {shot.isPov && (
          <PoseBadge
            tone="pov"
            label={shot.povType === 'female_pov' ? '女方 POV' : shot.povType === 'male_pov' ? '男方 POV' : '第一人称 POV'}
          />
        )}
        {shot.cameraTags
          .filter((t) => !t.endsWith('POV'))
          .slice(0, 4)
          .map((tag) => (
            <PoseBadge key={tag} tone="camera" label={tag} />
          ))}
        {shot.dialogues.length > 0 && <PoseBadge tone="dialogue" label={`台词 ×${shot.dialogues.length}`} />}
      </div>

      <div className="px-3 pb-3 pt-2">
        <p className={`text-[11px] leading-[1.55] text-slate-400 ${expanded ? '' : 'line-clamp-4'}`}>{shot.summary || '（这一镜暂无正文）'}</p>

        {expanded && shot.cameraText && (
          <div className="mt-2 rounded-lg border border-sky-400/15 bg-sky-500/[0.045] p-2">
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300/80">
              <span aria-hidden>🎥</span> 运镜 RUNNING CAMERA
            </div>
            <p className="text-[11px] leading-relaxed text-sky-100/75">{shot.cameraText}</p>
          </div>
        )}

        {shot.dialogues.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {shot.dialogues.map((d, di) => (
              <DialogueEditor
                key={`${shot.index}-${di}-${d.textStart}`}
                shotIndex={shot.index}
                dialogueIndex={di}
                speaker={d.speaker}
                text={d.text}
                onCommit={(newText) => {
                  const next = replaceDialogueRange(prompt, d.textStart, d.textEnd, newText);
                  if (next !== prompt) onPromptChange(next);
                }}
              />
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
              pickerOpen
                ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-100'
                : 'border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-200 hover:border-fuchsia-300/50 hover:bg-fuchsia-500/20'
            }`}
          >
            <span aria-hidden>🎭</span>
            {pickerOpen ? '收起姿势预设' : '更换本镜姿势'}
          </button>
          {shot.isPov && <span className="text-[10px] text-slate-500">POV 镜会自动应用第一人称版本</span>}
        </div>

        {pickerOpen && (
          <div className="mt-2 rounded-xl border border-fuchsia-400/25 bg-slate-950/95 p-2">
            <div className="flex items-center gap-2">
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索姿势，如：69 / 后入 / 打桩机 / 抱起…"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-fuchsia-400/50"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  className="rounded px-1.5 py-1 text-[10px] text-slate-400 hover:bg-white/10"
                >
                  清空
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {POSE_CATEGORY_TABS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.hint}
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                    category === c.id
                      ? 'border-fuchsia-400/60 bg-fuchsia-500/25 text-fuchsia-100'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {c.label} <span className="opacity-70">{categoryCounts[c.id] || 0}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-0.5">
              {filtered.length === 0 && (
                <div className="py-5 text-center text-[11px] text-slate-500">没有匹配的姿势预设</div>
              )}
              {filtered.map((item) => (
                <button
                  key={`${item.preset.id}-${item.preset.nameZh}`}
                  type="button"
                  onClick={() => handlePickPose(item.preset)}
                  className="group flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-white/[0.03] px-2 py-1.5 text-left transition hover:border-fuchsia-400/35 hover:bg-fuchsia-500/10"
                  data-pose-option={item.preset.id}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-medium text-slate-200 group-hover:text-fuchsia-100">
                      {item.preset.nameZh}
                    </span>
                    <span className="block truncate text-[10px] text-slate-500">
                      {item.preset.name} → {item.labelEn}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-md border border-fuchsia-400/25 bg-fuchsia-500/10 px-1.5 py-0.5 text-[10px] text-fuchsia-200">
                    {item.labelZh}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
              点击姿势仅替换本镜这 1 个 shot 的动作与运镜（不改变总镜数：15 秒提示词仍为 3 镜，60 秒仍为 9 镜）；台词、场景锁定和其它分镜保持不变；原镜为 POV 时自动套用该姿势的第一人称视角版本。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function ShotDirectorPanel({ prompt, onPromptChange, className = '' }: ShotDirectorPanelProps) {
  const shots = useMemo(() => parseH3Shots(prompt), [prompt]);
  const dialogueCount = useMemo(() => shots.reduce((n, s) => n + s.dialogues.length, 0), [shots]);
  const povCount = shots.filter((s) => s.isPov).length;

  return (
    <aside className={`${UI.panel} ${className}`} data-shot-director-panel>
      <div className={UI.header}>
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500/80 to-indigo-600/80 text-sm shadow-lg shadow-fuchsia-900/30">
            🎬
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold text-white">导演台 · Shot 分镜</div>
            <div className="truncate text-[10px] text-slate-400">
              {shots.length > 0
                ? `已解析 ${shots.length} 镜 · ${povCount} 个 POV · ${dialogueCount} 段台词`
                : '等待左侧提示词生成分镜'}
            </div>
          </div>
        </div>
        <span className="hidden shrink-0 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] text-indigo-200 sm:inline">
          实时同步
        </span>
      </div>

      {shots.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-xl">🎞️</div>
          <div className="text-[12px] font-medium text-slate-300">还没有可解析的分镜</div>
          <p className="max-w-[260px] text-[11px] leading-relaxed text-slate-500">
            左侧提示词使用 <code className="rounded bg-white/10 px-1 text-fuchsia-200">[Shot N]</code> 标记分镜后，这里会自动提取每一镜的运镜、姿势、POV 与台词。
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {shots.map((shot) => (
            <ShotCard key={shot.index} shot={shot} prompt={prompt} onPromptChange={onPromptChange} />
          ))}
          <div className="rounded-lg border border-dashed border-white/10 px-3 py-2 text-[10px] leading-relaxed text-slate-500">
            💡 台词框失焦后自动写回左侧提示词；改姿势会替换本镜的动作描述与运镜，并保留台词、场景锁定和说话人。
          </div>
        </div>
      )}
    </aside>
  );
}

export default ShotDirectorPanel;
