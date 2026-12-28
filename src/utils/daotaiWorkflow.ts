export type DaotaiWorkflowId = '2110330160000516098' | '2117221178451431425' | '2137036636148441089' | '2137047039325614081';

export const DAOTAI_WORKFLOWS: Array<{
  id: DaotaiWorkflowId;
  label: string;
  short: string;
  maxRefs: number;
  segDuration: number;
  segDurations: number[];
  showTargetSegs: boolean;
  showShotsPerSeg: boolean;
}> = [
  { id: '2110330160000516098', label: '导演台 H3 (det16)', short: 'det16', maxRefs: 5, segDuration: 15, segDurations: [15], showTargetSegs: false, showShotsPerSeg: false },
  { id: '2117221178451431425', label: 'Chain 多段拼接 · 每段30s', short: 'Chain30s', maxRefs: 6, segDuration: 30, segDurations: [15, 30], showTargetSegs: true, showShotsPerSeg: true },
  { id: '2137036636148441089', label: 'Pika 多段 · 6参考 · 越狱+超分', short: 'Pika', maxRefs: 6, segDuration: 15, segDurations: [15], showTargetSegs: false, showShotsPerSeg: false },
  { id: '2137047039325614081', label: 'pika30s·二采超分', short: 'pika30s', maxRefs: 6, segDuration: 30, segDurations: [15, 30], showTargetSegs: false, showShotsPerSeg: false },
];

// v2：2026-12 起默认工作流改为 Pika 多段 · 6参考 · 越狱（旧 key 可能缓存过 det16，
// 换 key 让老用户也能一次性升级到新的默认值；之后用户点「设为默认」仍照常持久化）。
const KEY = 'nsfwxo:daotai:default_workflow_v2';
export const DEFAULT_DAOTAI_WORKFLOW_ID: DaotaiWorkflowId = '2137036636148441089';

export function getDefaultDaotaiWorkflow(): DaotaiWorkflowId {
  try {
    const v = localStorage.getItem(KEY);
    if (v && DAOTAI_WORKFLOWS.some(w => w.id === v)) return v as DaotaiWorkflowId;
  } catch {}
  return DEFAULT_DAOTAI_WORKFLOW_ID;
}

export function setDefaultDaotaiWorkflow(id: DaotaiWorkflowId) {
  try { localStorage.setItem(KEY, id); } catch {}
}

export function daotaiWorkflowMeta(id?: string) {
  return DAOTAI_WORKFLOWS.find(w => w.id === id) || DAOTAI_WORKFLOWS[0];
}
