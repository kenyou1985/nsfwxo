export type DaotaiWorkflowId = '2110330160000516098' | '2117221178451431425' | '2127021738236506113';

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
  { id: '2127021738236506113', label: 'Pika 多段 · 6参考 · 越狱', short: 'Pika', maxRefs: 6, segDuration: 15, segDurations: [15], showTargetSegs: false, showShotsPerSeg: false },
];

const KEY = 'nsfwxo:daotai:default_workflow';

export function getDefaultDaotaiWorkflow(): DaotaiWorkflowId {
  try {
    const v = localStorage.getItem(KEY);
    if (v && DAOTAI_WORKFLOWS.some(w => w.id === v)) return v as DaotaiWorkflowId;
  } catch {}
  return '2110330160000516098';
}

export function setDefaultDaotaiWorkflow(id: DaotaiWorkflowId) {
  try { localStorage.setItem(KEY, id); } catch {}
}

export function daotaiWorkflowMeta(id?: string) {
  return DAOTAI_WORKFLOWS.find(w => w.id === id) || DAOTAI_WORKFLOWS[0];
}
