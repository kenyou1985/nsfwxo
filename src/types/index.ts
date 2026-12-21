export interface NodeInfo {
  nodeId: string;
  fieldName: string;
  fieldValue: string;
  fieldData?: string;
  description: string | null;
}

export interface RunTaskRequest {
  nodeInfoList: NodeInfo[];
  instanceType: string;
  usePersonalQueue: boolean | string;
  randomSeed?: boolean;
  retainSeconds?: number;
}

export type TaskStatus = 'PENDING' | 'QUEUEING' | 'RUNNING' | 'FINISHED' | 'FAILED';

/** 导演台 (daotai) 图片任务的参数：与 RunningHub 工作流无关 */
export interface DaotaiImgConfig {
  model: 'krea2' | 'krea2-muse' | 'qwen-image-2.1' | 'moss';
  ratio: string;
  batch: number;
  refs: string[];
  /**
   * 提交给模型的提示词（可选）。任务列表/分镜匹配仍用 task.prompt 原文显示，
   * 只有真正发给模型时才用它。MOSS 走这个字段：Krea2 风格的 [ANCHOR] 和
   * "no nudity" 安全宣言会与露骨场景打架。
   */
  promptOverride?: string;
}

export interface TaskResult {
  url: string;
  nodeId: string;
  outputType: 'zip' | 'image' | string;
  text: string | null;
  fileUrl?: string;
  fileType?: string;
}

export interface TaskUsage {
  consumeMoney: number | null;
  consumeCoins: string | null;
  taskCostTime: string | null;
  thirdPartyConsumeMoney: number | null;
}

export interface TaskResponse {
  taskId: string;
  status: 'SUCCESS' | 'FAILED' | 'RUNNING' | string;
  errorCode: string;
  errorMessage: string;
  results: TaskResult[] | null;
  clientId: string;
  promptTips: string;
  failedReason: Record<string, unknown>;
  usage: TaskUsage | null;
  parentTaskId: string | null;
  taskUsageList: Array<{
    taskId: string;
    parentTaskId: string | null;
    taskStatus: string;
    usage: TaskUsage;
  }> | null;
}

export interface UploadResponse {
  code: number;
  msg: string;
  data?: {
    image?: string;
    fileName?: string;
  };
}

export type TabType = 'txt2img' | 'img2img' | 'img2vid' | 'aiprompt' | 'gptimg2' | 'history' | 'models';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export interface TextToImageParams {
  width: number;
  height: number;
  imageCount: number;
  enableNegativePrompt: boolean;
  prompt: string;
  lora1Name: string;
  lora1Weight: number;
  lora2Name: string;
  lora2Weight: number;
  lora3Name: string;
  lora3Weight: number;
  enableRandomPrompt: boolean;
  checkpoint: string;
  /** KREA2 工作流专用：UNet 模型 */
  unet: string;
  /** 3LoRA 模型专用：随机提示词开关（独立于 enableRandomPrompt，UI 显示时可为空） */
  threeLoraRandomPrompt: boolean;
  bodyType: string;
  facialExpression: string;
  hairColor: string;
  hairLength: string;
  hairStyle: string;
  shot: string;
  clothes: string;
  femaleLingerie: string;
  lightDirection: string;
  lightType: string;
  modelPose: string;
  props: string[];
  cameraAngle: string;
  /** RunningHub workflow ID override — empty uses the default workflow */
  workflowId: string;
}

export interface ImageToImageParams {
  prompt: string;
  batchSize: number;
  /** RunningHub fileName path (for workflows that use fileName input) */
  uploadedImagePath: string;
  /** Full download URL (for workflows that use imageUrls input) */
  uploadedImageUrl: string;
}

export interface QueuedTask {
  id: string;
  taskId: string | null;
  workflowType: 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video';
  workflowIdOverride?: string;
  status: TaskStatus;
  prompt: string;
  zipUrl: string | null;
  images: string[];
  error: string | null;
  startTime: number;
  elapsedSeconds: number;
  coins: string | null;
  nodeInfoList: NodeInfo[];
  /** Identifies which storyboard panel this task belongs to (if any). */
  storyboardInfo?: { historyId: string; panelIdx: number };
  /** Identifies which UI module produced this task — used to render a source
   * tag in the history page (e.g. "智能扩写", "随机抽卡", "剧情分镜").
   * Falls back to the workflowType-derived label when missing.
   * - expand          → 智能扩写
   * - random          → 随机抽卡
   * - smart-storyboard → 智能分镜 (StoryboardSection 在智能扩写页内触发的任务)
   * - storyboard      → 剧情分镜 (剧情分镜页面内的批量/单图任务) */
  source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video';
  /** Storyboard / random theme title. Displayed alongside the source badge in
   * the history page so users can tell which story/theme a finished image
   * belongs to. Optional — only set for sources that have a theme context. */
  themeTitle?: string;
  /** 1-based panel number this task belongs to. Combined with themeTitle it
   * gives users a clear "剧情: 主题名 · 第N镜" annotation. Optional. */
  panelNumber?: number;
  /** 导演台 (daotai) 图片任务专用：调用 /api/daotai/image 所需的参数
   * （与 RunningHub 工作流无关，submitTask 会路由到 nsfwxo 后端 daotai 路由） */
  daotaiConfig?: DaotaiImgConfig;
}
