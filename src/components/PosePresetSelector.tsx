import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { User, Search, Lock, Play, Trash2, Video, X } from 'lucide-react';
import { IMAGE_POSE_PRESETS, VIDEO_POSE_PRESETS, type ImagePosePreset, type VideoPosePreset } from '../data/presetPoses';
import type { GirlfriendPreset } from '../data/girlfriendPresets';
import { buildPoseH3Prompt, type PosePromptDuration } from '../services/poseH3Prompt';
import {
  getPoseVideos,
  removePoseVideo,
  seedPoseVideosFromHistory,
  setActivePose,
  POSE_VIDEOS_CHANGED_EVENT,
  type PoseVideoRecord,
} from '../services/poseVideoStore';
import { POSE_CATEGORY_TABS, getPoseCategoryTags, matchesPoseCategory, getPosePrimaryCategory, getPoseCategoryLabel, type PoseCategoryId } from '../services/poseCategories';

function formatPoseVideoDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface PosePresetSelectorProps {
  type: 'image' | 'video';
  onSelect: (prompt: string, name: string) => void;
  disabled?: boolean;
  selectedGirlfriend?: GirlfriendPreset | null;
  /** 多数字人锚定场景：传入全部已锚定的女友 */
  selectedGirlfriends?: GirlfriendPreset[];
  forceUnlock?: boolean;
}

function buildIdentityPrefix(gf: GirlfriendPreset | null | undefined, gfs?: GirlfriendPreset[]): string {
  // 多数字人：把每个女友的身份锚点串起来
  if (gfs && gfs.length > 0) {
    return gfs
      .map(
        (g) =>
          `Strictly preserve the exact identity, character, and features of ${g.nameZh} (ID:${g.id.toUpperCase()}); do not alter the character at all. `
      )
      .join('');
  }
  // No male character prefix - use pose presets as-is
  // Only add girlfriend identity anchor if one is selected
  if (!gf) return '';
  return `Strictly preserve the exact identity, character, and features of ${gf.nameZh} (ID:${gf.id.toUpperCase()}); do not alter the character at all. `;
}

export function PosePresetSelector({ type, onSelect, disabled, selectedGirlfriend = null, selectedGirlfriends, forceUnlock = false }: PosePresetSelectorProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PoseCategoryId>('all');
  const [expanded, setExpanded] = useState(false);
  // 视频姿势预设默认应用 15 秒精简版（3 镜）；需要完整分镜时可切到 60 秒完整版（9 镜）。
  const [promptDuration, setPromptDuration] = useState<PosePromptDuration>('15s');

  const presets = type === 'video' ? VIDEO_POSE_PRESETS : IMAGE_POSE_PRESETS;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return presets.filter((p) => {
      if (category !== 'all' && !matchesPoseCategory(p, category)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nameZh.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q)
      );
    });
  }, [presets, search, category]);

  const displayPresets = filtered;
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: presets.length };
    for (const p of presets) {
      for (const tag of getPoseCategoryTags(p)) counts[tag] = (counts[tag] || 0) + 1;
    }
    return counts;
  }, [presets]);
  const groupedPresets = useMemo(() => {
    const groups = new Map<string, typeof displayPresets>();
    for (const p of displayPresets) {
      const key = getPosePrimaryCategory(p);
      const list = groups.get(key) || [];
      list.push(p);
      groups.set(key, list);
    }
    return groups;
  }, [displayPresets]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLockedToast, setShowLockedToast] = useState(false);

  // ── 姿势预设已生成视频：主题（预设）下方直接显示预览、可点击播放、可删除 ──
  const [poseVideos, setPoseVideos] = useState<PoseVideoRecord[]>(() => {
    seedPoseVideosFromHistory();
    return getPoseVideos();
  });
  const [videoModal, setVideoModal] = useState<{ record: PoseVideoRecord; index: number } | null>(null);

  useEffect(() => {
    if (type !== 'video') return;
    const refresh = () => setPoseVideos(getPoseVideos());
    refresh();
    window.addEventListener(POSE_VIDEOS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(POSE_VIDEOS_CHANGED_EVENT, refresh);
  }, [type]);

  const videosByPose = useMemo(() => {
    const map = new Map<string, PoseVideoRecord[]>();
    for (const v of poseVideos) {
      const list = map.get(v.poseId) || [];
      list.push(v);
      map.set(v.poseId, list);
    }
    map.forEach((list) => list.sort((a, b) => b.createdAt - a.createdAt));
    return map;
  }, [poseVideos]);

  const handleDeletePoseVideo = useCallback((record: PoseVideoRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm('确定删除这个视频吗？删除后无法恢复。')) return;
    }
    removePoseVideo(record.id);
    setPoseVideos(getPoseVideos());
    setVideoModal((prev) => (prev && prev.record.id === record.id ? null : prev));
  }, []);

  // 弹层：ESC 关闭 / 方向键切换
  useEffect(() => {
    if (!videoModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVideoModal(null);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = videosByPose.get(videoModal.record.poseId) || [];
        if (list.length <= 1) return;
        const step = e.key === 'ArrowRight' ? 1 : -1;
        const nextIndex = (videoModal.index + step + list.length) % list.length;
        setVideoModal({ record: list[nextIndex], index: nextIndex });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoModal, videosByPose]);

  const isImageMode = type === 'image';
  const isLocked =
    isImageMode &&
    !forceUnlock &&
    !selectedGirlfriend &&
    !(selectedGirlfriends && selectedGirlfriends.length > 0) &&
    !disabled;

  const handleToggle = () => {
    if (disabled) return;
    if (isLocked) {
      setShowLockedToast(true);
      setTimeout(() => setShowLockedToast(false), 3000);
      return;
    }
    setExpanded(!expanded);
  };

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleToggle();
  };

  const handleSelect = (preset: ImagePosePreset | VideoPosePreset) => {
    if (disabled) return;

    if (isLocked) {
      setShowLockedToast(true);
      setTimeout(() => setShowLockedToast(false), 3000);
      return;
    }

    setSelectedId(preset.id);
    if (type === 'video') {
      // 记录当前选中的视频姿势预设：提交任务时用来自动绑定姿势（完成后视频回挂到该主题下）
      setActivePose({ poseId: preset.id, poseNameZh: preset.nameZh, duration: promptDuration });
    }
    const identityPrefix = buildIdentityPrefix(
      selectedGirlfriend,
      selectedGirlfriends && selectedGirlfriends.length > 0 ? selectedGirlfriends : undefined
    );
    const base = type === 'video'
      ? buildPoseH3Prompt(preset as VideoPosePreset, promptDuration)
      : preset.prompt;
    const fullPrompt = identityPrefix + base;
    const durationLabel = type === 'video'
      ? `${preset.nameZh}（${promptDuration === '15s' ? '15秒 · 3镜' : '60秒 · 9镜'}）`
      : preset.nameZh;
    onSelect(fullPrompt, durationLabel);
  };

  return (
    <div className="border border-border rounded-xl bg-white overflow-hidden">
      <div
        onClick={handleToggleClick}
        className="w-full px-4 py-3 flex items-center justify-between bg-bg-elevated hover:bg-bg-hover transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <div className="flex items-center gap-2">
          {isLocked ? (
            <Lock className="w-4 h-4 text-text-tertiary" />
          ) : (
            <User className="w-4 h-4 text-primary" />
          )}
          <span className={`text-sm font-medium ${isLocked ? 'text-text-tertiary' : 'text-text-primary'}`}>
            {type === 'video' ? '视频姿势预设' : '图片姿势预设'}
          </span>
          {selectedGirlfriend && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
              {selectedGirlfriends && selectedGirlfriends.length > 1
                ? `${selectedGirlfriends.length} 位`
                : selectedGirlfriend.nameZh}
            </span>
          )}
        </div>
        <svg
          className={`w-4 h-4 text-text-tertiary transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* 锁定提示 */}
      {showLockedToast && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-xs text-center animate-pulse">
          请先在左上方选择 AI 女友，才能加载预设姿势
        </div>
      )}

      {/* 锁定时的提示覆盖层 */}
      {isLocked && expanded && (
        <div className="p-3 border-t border-border">
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <div className="w-12 h-12 rounded-full bg-bg-elevated flex items-center justify-center">
              <Lock className="w-6 h-6 text-text-tertiary" />
            </div>
            <div>
              <p className="text-sm font-medium text-text-secondary">需要先选择角色</p>
              <p className="text-xs text-text-tertiary mt-1">
                请先从上方「AI 女友」区域选择一个人物，姿势预设会自动锚定该角色
              </p>
            </div>
          </div>
        </div>
      )}

      {expanded && !isLocked && (
        <div className="p-3 border-t border-border">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-tertiary" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索姿势..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-border rounded-lg bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {type === 'video' && (
            <div className="mb-3 rounded-lg border border-border bg-bg-elevated p-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-secondary">提示词版本（镜头数）</span>
                <span className="text-[10px] text-text-tertiary">可筛选 · 1 分钟版保留</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPromptDuration('15s')}
                  className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                    promptDuration === '15s'
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-white text-text-secondary hover:border-primary/50'
                  }`}
                  data-pose-duration-option="15s"
                >
                  <div className="text-[11px] font-semibold">15 秒 · 3 镜（默认）</div>
                  <div className={`text-[10px] ${promptDuration === '15s' ? 'text-white/75' : 'text-text-tertiary'}`}>精简版：建立 → POV → 特写</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPromptDuration('60s')}
                  className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                    promptDuration === '60s'
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-white text-text-secondary hover:border-primary/50'
                  }`}
                  data-pose-duration-option="60s"
                >
                  <div className="text-[11px] font-semibold">60 秒 · 9 镜</div>
                  <div className={`text-[10px] ${promptDuration === '60s' ? 'text-white/75' : 'text-text-tertiary'}`}>完整版：多机位 + 双 POV</div>
                </button>
              </div>
            </div>
          )}

          <div className="mb-2.5 flex flex-wrap gap-1">
            {POSE_CATEGORY_TABS.map((tab) => {
              const count = categoryCounts[tab.id] || 0;
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.hint}
                  onClick={() => setCategory(tab.id)}
                  className={[
                    'px-2 py-1 rounded-full border text-[10px] transition-colors',
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-white text-text-secondary hover:border-primary/50',
                  ].join(' ')}
                >
                  {tab.label} <span className={active ? 'text-white/75' : 'text-text-tertiary'}>{count}</span>
                </button>
              );
            })}
          </div>
          <div
            className="max-h-80 overflow-y-auto space-y-3"
            style={{ scrollbarWidth: 'thin' }}
          >
            {displayPresets.length === 0 && (
              <div className="py-5 text-center text-[11px] text-text-tertiary">该分类下暂无匹配姿势</div>
            )}
            {Array.from(groupedPresets.entries()).map(([group, items]) => (
              <div key={group}>
                <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-text-tertiary">
                  <span>{getPoseCategoryLabel(group as Exclude<PoseCategoryId, 'all'>)}</span>
                  <span className="font-normal">· {items.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {items.map((preset) => {
                    const _vids = type === 'video' ? (videosByPose.get(preset.id) || []) : [];
                    const _active = selectedId === preset.id;
                    return (
                      <div key={preset.id} className="min-w-0 rounded-lg bg-bg-elevated overflow-hidden">
                        <div className="flex items-start gap-1">
                          <button
                            onClick={() => handleSelect(preset)}
                            className={[
                              'flex-1 min-w-0 text-left px-2.5 py-2 text-xs transition-colors',
                              _active ? 'bg-primary text-white' : 'hover:bg-primary-light hover:text-primary',
                            ].join(' ')}
                            title={preset.prompt}
                          >
                            <div className="font-medium truncate">{preset.nameZh}</div>
                            <div className={`text-[10px] truncate ${_active ? 'text-white/70' : 'text-text-tertiary'}`}>
                              {preset.name}
                            </div>
                          </button>
                          {_vids.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVideoModal({ record: _vids[0], index: 0 });
                              }}
                              title={`查看视频（${_vids.length} 个）`}
                              className="mr-1.5 mt-1.5 flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-medium hover:bg-rose-100 transition-colors shrink-0"
                              data-pose-video-entry={preset.id}
                            >
                              <Video size={10} />
                              查看视频
                            </button>
                          )}
                        </div>
                        {_vids.length > 0 && (
                          <div className="flex flex-wrap gap-1 px-2 pb-2" data-pose-video-thumbs={preset.id}>
                            {_vids.map((v, vi) => (
                              <div key={v.id} className="relative group shrink-0 w-14">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVideoModal({ record: v, index: vi });
                                  }}
                                  title="点击播放视频"
                                  className="relative block w-full h-10 rounded-md overflow-hidden bg-black"
                                >
                                  <video
                                    src={v.url}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover pointer-events-none"
                                  />
                                  <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                    <Play size={12} className="text-white drop-shadow" />
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeletePoseVideo(v, e)}
                                  title="删除视频"
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center shadow opacity-90 hover:opacity-100"
                                >
                                  <Trash2 size={9} />
                                </button>
                                <div
                                  className="mt-0.5 text-[9px] leading-none text-text-tertiary text-center whitespace-nowrap truncate"
                                  title={new Date(v.createdAt).toLocaleString()}
                                >
                                  {formatPoseVideoDate(v.createdAt)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-2 pt-2 border-t border-border flex items-center justify-between">
            <span className="text-[10px] text-text-tertiary">
              共 {displayPresets.length} 个预设{type === 'video' ? ` · 当前将应用 ${promptDuration === '15s' ? '15 秒 3 镜' : '60 秒 9 镜'}` : ''}
              {selectedGirlfriend && (
                <span className="ml-2 text-primary/70">
                  · 已锚定{' '}
                  {selectedGirlfriends && selectedGirlfriends.length > 1
                    ? selectedGirlfriends.map((g) => g.nameZh).join('、')
                    : selectedGirlfriend.nameZh}
                </span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* 视频预览弹层：点击小图标/查看视频后弹出，可直接播放、切换、删除 */}
      {videoModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setVideoModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`视频预览：${videoModal.record.poseName}`}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-bg-surface border border-border shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border">
              <div className="min-w-0">
                <div className="text-sm font-medium text-text-primary truncate">{videoModal.record.poseName}</div>
                <div className="text-[10px] text-text-tertiary truncate">
                  {videoModal.record.duration ? `时长 ${videoModal.record.duration} · ` : ''}
                  {videoModal.record.createdAt ? new Date(videoModal.record.createdAt).toLocaleString() : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDeletePoseVideo(videoModal.record)}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-[11px] hover:bg-rose-100"
                  title="删除这个视频"
                >
                  <Trash2 size={12} />
                  删除
                </button>
                <button
                  type="button"
                  onClick={() => setVideoModal(null)}
                  className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-bg-elevated"
                  title="关闭"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="bg-black flex items-center justify-center">
              <video
                key={videoModal.record.id}
                src={videoModal.record.url}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[70vh] object-contain bg-black"
              />
            </div>
            {(() => {
              const list = videosByPose.get(videoModal.record.poseId) || [];
              if (list.length <= 1) return null;
              return (
                <div className="flex gap-1.5 overflow-x-auto px-3 py-2 border-t border-border" style={{ scrollbarWidth: 'thin' }}>
                  {list.map((v, vi) => (
                    <div key={v.id} className="shrink-0 w-16">
                      <button
                        type="button"
                        onClick={() => setVideoModal({ record: v, index: vi })}
                        className={`relative w-full h-10 rounded-md overflow-hidden border-2 ${
                          v.id === videoModal.record.id ? 'border-primary' : 'border-transparent'
                        }`}
                        title="切换到该视频"
                      >
                        <video src={v.url} muted playsInline preload="metadata" className="w-full h-full object-cover pointer-events-none" />
                        <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                          <Play size={12} className="text-white drop-shadow" />
                        </span>
                      </button>
                      <div
                        className="mt-0.5 text-[9px] leading-none text-text-tertiary text-center whitespace-nowrap truncate"
                        title={new Date(v.createdAt).toLocaleString()}
                      >
                        {formatPoseVideoDate(v.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
