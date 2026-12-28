import React from 'react';
import { Sparkles } from 'lucide-react';
import type { TaskManagerReturn } from '../hooks/useTaskManager';

// ─── 导演台 Krea2 文生图提示词面板 ───────────────────────────────────────────
// 模型 / 比例 / 张数 / 开始生成 已上移到 TextToImagePage 顶部固定工具条；
// 本组件只负责导演台模式下的提示词输入区域。

export type DaotaiGenerationMode = 'daotai' | 'official';

interface DaotaiImagePanelProps {
  prompt: string;
  onPromptChange: (prompt: string) => void;
  modelName?: string;
  taskManager: TaskManagerReturn;
}

export function DaotaiImagePanel({
  prompt,
  onPromptChange,
  modelName,
  taskManager,
}: DaotaiImagePanelProps) {
  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card px-4 py-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-text-primary">
          <Sparkles size={13} className="text-accent" />
          导演台 Krea2 提示词
          <span className="text-[10px] text-accent font-medium">免扣费</span>
        </div>
        {modelName && (
          <span className="text-[10px] text-text-tertiary truncate max-w-[55%]">
            当前模型：{modelName}
          </span>
        )}
      </div>
      <textarea
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        rows={3}
        placeholder="输入图片描述，例如：cinematic portrait of a woman, soft warm light, 35mm film..."
        className="w-full rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent resize-y"
        disabled={taskManager.isFull}
      />
      <p className="text-[10px] text-text-tertiary">
        支持直接输入，或点击下方标签库 / 图片姿势预设自动填入；提交后任务显示在顶部任务列表。
      </p>
    </div>
  );
}
