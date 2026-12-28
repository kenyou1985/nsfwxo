import React, { useState, useRef, useCallback } from 'react';
import {
  Heart,
  Plus,
  Trash2,
  Upload,
  X,
  Check,
  Star,
  Image,
  ZoomIn,
  Maximize2,
  ChevronDown,
} from 'lucide-react';
import type { GirlfriendPreset } from '../data/girlfriendPresets';
import {
  getCustomGirlfriends,
  saveCustomGirlfriend,
  removeCustomGirlfriend,
  compressImageForStorage,
  toPreset,
  type CustomGirlfriend,
} from '../services/girlfriendStorage';
import { DEFAULT_GIRLFRIEND_PRESETS, clearDefaultAnchor, getDefaultAnchorId, setDefaultAnchorId } from '../data/girlfriendPresets';

interface GirlfriendSelectorProps {
  /** 已选 ID 列表（多数字人锚定场景使用） */
  selectedIds?: string[];
  /** 已选 ID（单选兼容字段，传入时会被视为 [selectedId]） */
  selectedId?: string | null;
  /** 点击女友回调（多数字人场景：父组件根据现有列表决定是新增还是移除） */
  onSelect: (girlfriend: GirlfriendPreset) => void;
  disabled?: boolean;
}

export function GirlfriendSelector({
  selectedIds,
  selectedId,
  onSelect,
  disabled,
}: GirlfriendSelectorProps) {
  // 兼容旧 API：如果只传 selectedId 则视为单选数组
  const activeSelectedIds: string[] =
    selectedIds ?? (selectedId ? [selectedId] : []);
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets');
  const [collapsed, setCollapsed] = useState(true);
  const [genderFilter, setGenderFilter] = useState<'all' | 'female' | 'male'>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | 'jp' | 'west'>('all');
  const [searchText, setSearchText] = useState('');
  const [customGirlfriends, setCustomGirlfriends] = useState<CustomGirlfriend[]>(() =>
    getCustomGirlfriends()
  );
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [previewModal, setPreviewModal] = useState<GirlfriendPreset | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saveNameZh, setSaveNameZh] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [savePrompt, setSavePrompt] = useState('');
  const [saveTags, setSaveTags] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPreview, setUploadingPreview] = useState<string | null>(null);
  const [uploadingError, setUploadingError] = useState('');

  const customPresets: GirlfriendPreset[] = customGirlfriends.map(toPreset);

  /** 将 File 转成 data URL（base64），用于本地持久化存储 */
  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });

  const handleFileUpload = useCallback(async (file: File) => {
    setUploadingError('');
    setSaveError('');
    try {
      const dataUrl = await fileToDataUrl(file);
      setUploadingPreview(dataUrl);
    } catch (err) {
      setUploadingError(err instanceof Error ? err.message : '读取文件失败');
      throw err;
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    handleFileUpload(file);
    setShowSaveModal(true);
    setSaveName('');
    setSaveNameZh('');
    setSaveDesc('');
    setSavePrompt('');
    setSaveTags('');
    setSaveError('');
  };

  const handleSaveGirlfriend = async () => {
    if (!uploadingPreview) {
      setSaveError('请先上传图片');
      return;
    }
    if (!saveName.trim()) {
      setSaveError('请输入名称');
      return;
    }
    setSaveLoading(true);
    try {
      const [compressed, thumb] = await Promise.all([
        compressImageForStorage(uploadingPreview),
        compressImageForStorage(uploadingPreview, 300),
      ]);
      const rawCharPrompt = savePrompt.trim();
      // 如果用户没填 characterPrompt，自动生成一个默认锚点，
      // 和预设数字人行为一致：强调查张图里第一张是人物身份参考。
      const characterPrompt =
        rawCharPrompt ||
        'Maintain the exact facial identity, hairstyle, and body features from the reference image throughout every panel. High-fidelity character consistency, do not alter any defining traits.';

      const result = saveCustomGirlfriend({
        name: saveName.trim(),
        nameZh: saveNameZh.trim() || saveName.trim(),
        description: saveDesc.trim(),
        characterPrompt,
        tags: saveTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        imageDataUrl: compressed,
        thumbnailDataUrl: thumb,
        aspectRatio: '9:16',
      });
      if (!result.success || !result.data) {
        setSaveError(result.error || '保存失败');
        return;
      }
      const preset = toPreset(result.data);
      setCustomGirlfriends(getCustomGirlfriends());
      setShowSaveModal(false);
      setUploadingPreview(null);
      onSelect(preset);
      setActiveTab('custom');
      setCollapsed(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeCustomGirlfriend(id);
    setCustomGirlfriends(getCustomGirlfriends());
  };

  const handleCloseModal = () => {
    setShowSaveModal(false);
    setUploadingPreview(null);
    setSaveError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDoubleClick = (gf: GirlfriendPreset) => {
    setPreviewModal(gf);
  };

  // 选中数字人后自动折叠面板（折叠态在标题栏显示已选角色），需要增减角色时再展开
  const handleSelectAndCollapse = useCallback((gf: GirlfriendPreset) => {
    onSelect(gf);
    setCollapsed(true);
  }, [onSelect]);

  const selectedNames = activeSelectedIds
    .map((id) => {
      const clean = id.startsWith('custom_') ? id.slice(7) : id;
      const found = [...DEFAULT_GIRLFRIEND_PRESETS, ...customPresets].find(
        (g) => (g.isCustom ? `custom_${g.id}` : g.id) === id || g.id === clean,
      );
      return found?.nameZh || found?.name || clean;
    })
    .filter(Boolean);

  const searchLower = searchText.trim().toLowerCase();
  const presets = DEFAULT_GIRLFRIEND_PRESETS.filter((p) => {
    if (genderFilter !== 'all' && (p.gender ?? 'female') !== genderFilter) return false;
    if (regionFilter !== 'all' && p.region !== regionFilter) return false;
    if (searchLower) {
      const hay = `${p.name} ${p.nameZh} ${p.description} ${p.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return (
    <>
      <div className="rounded-xl bg-white border border-border overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-bg-elevated">
          <button type="button" onClick={() => setCollapsed(v => !v)} className="flex items-center gap-1.5">
            <Heart size={12} className="text-red-400" />
            <span className="text-xs font-medium text-text-primary">AI 角色</span>
            <ChevronDown size={11} className={`text-text-tertiary transition-transform ${collapsed ? '' : 'rotate-180'}`} />
            {collapsed && selectedNames.length > 0 && (
              <span className="ml-1 flex items-center gap-1 min-w-0">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-600 font-medium whitespace-nowrap">
                  {selectedNames.length > 2
                    ? `已选 ${selectedNames.length} 位`
                    : selectedNames.join('、')}
                </span>
              </span>
            )}
          </button>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-text-tertiary">
              {activeTab === 'presets' ? `${presets.length} 预设` : `${customPresets.length} 自定义`}
            </span>
            <label className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer transition-all ${disabled ? 'opacity-50 cursor-not-allowed' : 'bg-red-500 text-white hover:bg-red-600 active:scale-95'}`}>
              <Plus size={10} />
              <span>新增</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
                disabled={disabled}
              />
            </label>
          </div>
        </div>

        {!collapsed && (<>
        {/* Tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex-1 py-2 text-[10px] font-medium transition-all ${
              activeTab === 'presets'
                ? 'text-red-500 border-b-2 border-red-500 bg-red-50/50'
                : 'text-text-tertiary hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <Star size={10} />
              预设
            </div>
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            className={`flex-1 py-2 text-[10px] font-medium transition-all ${
              activeTab === 'custom'
                ? 'text-red-500 border-b-2 border-red-500 bg-red-50/50'
                : 'text-text-tertiary hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <Heart size={10} />
              我的 ({customPresets.length})
            </div>
          </button>
        </div>

        {/* 性别 / 地区 / 搜索 筛选 */}
        {activeTab === 'presets' && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 pt-2.5">
            <div className="flex items-center gap-1">
              {([
                ['all', '全部'],
                ['female', '女'],
                ['male', '男'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setGenderFilter(key)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
                    genderFilter === key
                      ? 'bg-red-500 text-white'
                      : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="w-px h-3.5 bg-border" />
            <div className="flex items-center gap-1">
              {([
                ['all', '全部地区'],
                ['jp', '日本'],
                ['west', '欧美'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setRegionFilter(key)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
                    regionFilter === key
                      ? 'bg-slate-800 text-white'
                      : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜索角色名…"
                className="w-36 px-2.5 py-1 rounded-lg bg-bg-elevated border border-transparent focus:border-red-300 focus:bg-white focus:outline-none text-[10px] text-text-primary placeholder:text-text-tertiary/70 transition-colors"
              />
            </div>
          </div>
        )}

        {/* Grid — 大尺寸紧密圆形头像，宽屏一行 20 个 */}
        <div className="px-2 pt-2 pb-2.5">
          {activeTab === 'presets' && (
            <div className="max-h-[600px] overflow-y-auto overscroll-contain pr-0.5">
              {presets.length === 0 ? (
                <div className="text-center py-8">
                  <Image size={22} className="mx-auto text-text-tertiary/20 mb-1.5" />
                  <p className="text-[11px] text-text-tertiary">没有匹配的角色</p>
                </div>
              ) : (
                <CompactAvatarGrid
                  girlfriends={presets}
                  selectedIds={activeSelectedIds}
                  onSelect={handleSelectAndCollapse}
                  onDoubleClick={handleDoubleClick}
                  onDelete={undefined}
                  disabled={disabled}
                />
              )}
            </div>
          )}
          {activeTab === 'custom' && (
            <>
              {customPresets.length === 0 ? (
                <div className="text-center py-6">
                  <Heart size={20} className="mx-auto text-text-tertiary/20 mb-1.5" />
                  <p className="text-[10px] text-text-tertiary">暂无自定义女友</p>
                  <p className="text-[9px] text-text-tertiary/60 mt-0.5">点击「+ 新增」上传图片</p>
                </div>
              ) : (
                <CompactAvatarGrid
                  girlfriends={customPresets}
                  selectedIds={activeSelectedIds}
                  onSelect={handleSelectAndCollapse}
                  onDoubleClick={handleDoubleClick}
                  onDelete={(id, e) => handleDeleteCustom(id.replace('custom_', ''), e)}
                  disabled={disabled}
                />
              )}
            </>
          )}
        </div>
        </>)}
      </div>

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 animate-fade-in">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleCloseModal} />
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden animate-slide-in-bottom">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-bg-elevated">
              <div className="flex items-center gap-2">
                <Heart size={13} className="text-red-400" />
                <span className="text-sm font-semibold text-text-primary">保存新角色</span>
              </div>
              <button
                onClick={handleCloseModal}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-bg-hover transition-colors"
              >
                <X size={15} className="text-text-tertiary" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* Preview */}
              {uploadingPreview ? (
                <div
                  className="relative rounded-xl overflow-hidden bg-bg-elevated border border-border cursor-pointer hover:border-red-400 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <img
                    src={uploadingPreview}
                    alt="预览"
                    className="w-full object-cover"
                    style={{ aspectRatio: '9/16', maxHeight: 220 }}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-green-500 text-white text-[10px] font-medium">
                    已就绪
                  </div>
                </div>
              ) : (
                <div
                  className={`rounded-xl border-2 border-dashed flex items-center justify-center cursor-pointer transition-colors ${
                    uploadingError ? 'border-red-300 bg-red-50' : 'border-border hover:border-red-400'
                  }`}
                  style={{ aspectRatio: '9/16', maxHeight: 220 }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="text-center">
                    <Upload size={22} className="mx-auto text-text-tertiary/40 mb-1" />
                    <p className="text-xs text-text-tertiary">点击上传图片</p>
                  </div>
                </div>
              )}
              {uploadingError && <p className="text-xs text-red-500">{uploadingError}</p>}

              <div className="space-y-2.5">
                <div>
                  <label className="text-[10px] text-text-secondary mb-1 block">名称（英文）</label>
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Luna"
                    className="w-full bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-text-secondary mb-1 block">名称（中文）</label>
                  <input
                    type="text"
                    value={saveNameZh}
                    onChange={(e) => setSaveNameZh(e.target.value)}
                    placeholder="露娜"
                    className="w-full bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-text-secondary mb-1 block">描述</label>
                  <input
                    type="text"
                    value={saveDesc}
                    onChange={(e) => setSaveDesc(e.target.value)}
                    placeholder="温柔可爱的邻家女孩"
                    className="w-full bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-text-secondary mb-1 block">角色提示词</label>
                  <textarea
                    value={savePrompt}
                    onChange={(e) => setSavePrompt(e.target.value)}
                    placeholder="描述这个角色的特征..."
                    rows={2}
                    className="w-full bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-text-secondary mb-1 block">标签（逗号分隔）</label>
                  <input
                    type="text"
                    value={saveTags}
                    onChange={(e) => setSaveTags(e.target.value)}
                    placeholder="粉色头发, 可爱, 温柔"
                    className="w-full bg-bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
              </div>

              {saveError && <p className="text-xs text-red-500">{saveError}</p>}
            </div>

            <div className="px-4 pb-4 flex gap-2">
              <button
                onClick={handleCloseModal}
                className="flex-1 py-2 rounded-xl text-xs font-medium bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSaveGirlfriend}
                disabled={saveLoading || !uploadingPreview}
                className={`flex-1 py-2 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                  saveLoading || !uploadingPreview
                    ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                    : 'bg-gradient-to-r from-red-500 to-pink-500 text-white hover:opacity-90 active:scale-[0.98]'
                }`}
              >
                {saveLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    保存中...
                  </>
                ) : (
                  <>
                    <Heart size={12} />
                    保存女友
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Large Preview Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center p-6 animate-fade-in"
          onClick={() => setPreviewModal(null)}
        >
          <div className="absolute inset-0 bg-black/85 backdrop-blur-sm" />
          <div className={`relative flex flex-col items-center w-full animate-slide-in-bottom ${previewModal.region ? 'max-w-[340px]' : 'max-w-sm'}`}>
            <button
              onClick={() => setPreviewModal(null)}
              className="absolute -top-10 right-0 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X size={16} className="text-white" />
            </button>
            <div className="relative rounded-2xl overflow-hidden shadow-2xl w-full" style={{ aspectRatio: previewModal.region ? '1 / 1' : '9/16' }}>
              <img
                src={previewModal.portraitUrl}
                alt={previewModal.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="mt-3 text-center">
              <p className="text-sm font-semibold text-white">
                {previewModal.nameZh || previewModal.name}
              </p>
              {previewModal.description && (
                <p className="text-[10px] text-white/60 mt-0.5">{previewModal.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Compact Avatar Grid ───────────────────────────────────────────────────────

interface CompactAvatarGridProps {
  girlfriends: GirlfriendPreset[];
  selectedIds: string[];
  onSelect: (gf: GirlfriendPreset) => void;
  onDoubleClick: (gf: GirlfriendPreset) => void;
  onDelete?: (id: string, e: React.MouseEvent) => void;
  disabled?: boolean;
}

function CompactAvatarGrid({
  girlfriends,
  selectedIds,
  onSelect,
  onDoubleClick,
  onDelete,
  disabled,
}: CompactAvatarGridProps) {
  return (
    <div className="grid grid-cols-[repeat(5,minmax(0,1fr))] sm:grid-cols-[repeat(8,minmax(0,1fr))] md:grid-cols-[repeat(10,minmax(0,1fr))] lg:grid-cols-[repeat(14,minmax(0,1fr))] xl:grid-cols-[repeat(20,minmax(0,1fr))] gap-x-1 gap-y-2.5">
      {girlfriends.map((gf) => (
        <AvatarBubble
          key={gf.id}
          girlfriend={gf}
          isSelected={selectedIds.includes(gf.isCustom ? `custom_${gf.id}` : gf.id)}
          onSelect={onSelect}
          onDoubleClick={onDoubleClick}
          onDelete={onDelete}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

// ─── Avatar Bubble ───────────────────────────────────────────────────────────

interface AvatarBubbleProps {
  girlfriend: GirlfriendPreset;
  isSelected: boolean;
  onSelect: (gf: GirlfriendPreset) => void;
  onDoubleClick: (gf: GirlfriendPreset) => void;
  onDelete?: (id: string, e: React.MouseEvent) => void;
  disabled?: boolean;
}

function AvatarBubble({
  girlfriend,
  isSelected,
  onSelect,
  onDoubleClick,
  onDelete,
  disabled,
}: AvatarBubbleProps) {
  const [imgError, setImgError] = useState(false);
  const [isDefault, setIsDefault] = useState(() => getDefaultAnchorId(girlfriend.gender) === girlfriend.id);
  const handleSetDefault = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDefault) {
      clearDefaultAnchor(girlfriend.gender);
      setIsDefault(false);
    } else {
      setDefaultAnchorId(girlfriend.gender, girlfriend.id);
      setIsDefault(true);
    }
  };

  const handleClick = () => {
    if (!disabled) onSelect(girlfriend);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!disabled) onDoubleClick(girlfriend);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete?.(girlfriend.id, e);
  };

  return (
    <div className="flex flex-col items-center gap-1 group min-w-0">
      {/* Avatar Circle */}
      <div
        className={`relative w-full cursor-pointer transition-all ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        title={`${girlfriend.nameZh || girlfriend.name} — 双击预览`}
      >
        <button
          onClick={handleSetDefault}
          title={isDefault ? '当前默认锚定' : '设为默认锚定'}
          className={`absolute -top-0.5 -right-0.5 z-10 w-5 h-5 rounded-full flex items-center justify-center border shadow-sm transition-colors ${isDefault ? 'bg-amber-400 border-amber-500 text-white' : 'bg-white/95 border-border text-text-tertiary hover:text-amber-500'}`}
        >
          <Star size={11} fill={isDefault ? 'currentColor' : 'none'} />
        </button>
        {/* Ring */}
        <div
          className={`rounded-full p-0.5 transition-all ${
            isSelected
              ? 'bg-gradient-to-br from-red-500 to-pink-500 ring-2 ring-red-400 ring-offset-1'
              : 'hover:bg-gradient-to-br hover:from-red-400 hover:to-pink-400'
          }`}
        >
          <div
            className="w-full aspect-square rounded-full overflow-hidden bg-bg-elevated border-2 border-white/30 shadow-[0_1px_4px_rgba(0,0,0,0.10)]"
          >
            {!imgError ? (
              <img
                src={girlfriend.thumbnailUrl || girlfriend.portraitUrl}
                alt={girlfriend.name}
                loading="lazy"
                className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-bg-elevated">
                <Image size={20} className="text-text-tertiary/30" />
              </div>
            )}
          </div>
        </div>

        {/* Selected checkmark */}
        {isSelected && (
          <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-red-500 flex items-center justify-center border-2 border-white shadow-sm">
            <Check size={11} className="text-white" />
          </div>
        )}

        {/* Delete button */}
        {onDelete && (
          <button
            onClick={handleDelete}
            className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-red-500 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-600 z-20"
          >
            <Trash2 size={10} className="text-white" />
          </button>
        )}

        {/* Custom badge */}
        {girlfriend.isCustom && (
          <div className="absolute -top-0.5 -left-0.5 px-1 py-0.5 rounded-full bg-red-500/90 text-white text-[8px] font-medium">
            我的
          </div>
        )}
      </div>

      {/* Name below */}
      <span className={`w-full text-[11px] leading-tight font-medium truncate px-0.5 text-center ${
        isSelected ? 'text-red-500' : 'text-text-secondary'
      }`} title={girlfriend.nameZh || girlfriend.name}>
        {girlfriend.nameZh || girlfriend.name}
      </span>
    </div>
  );
}
