/** 导演台生视频（Pika 多段 / pika30s）固定参数选项，与 DaotaiH3Panel 保持一致。 */
export const PIKA_MODEL_OPTIONS = [
  { id: '2137036636148441089', label: 'Pika 多段 · 6参考 · 越狱+超分', short: 'Pika 多段 6 参考' },
  { id: '2137047039325614081', label: 'pika30s · 二采超分', short: 'pika30s' },
];

export const DURATION_OPTIONS = [
  { value: 13, label: '13 秒/段' },
  { value: 15, label: '15 秒/段' },
  { value: 20, label: '20 秒/段' },
  { value: 30, label: '30 秒/段' },
];

export const RESOLUTION_OPTIONS = [
  { value: 0.1, label: '0.1（快速探测）' },
  { value: 0.2, label: '0.2（默认）' },
  { value: 0.3, label: '0.3' },
  { value: 0.4, label: '0.4' },
  { value: 0.5, label: '0.5（720p）' },
  { value: 0.7, label: '0.7' },
  { value: 1.0, label: '1.0（1080p）' },
];

export const ASPECT_RATIO_OPTIONS = [
  { value: '9:16', label: '9:16 竖屏' },
  { value: '16:9', label: '16:9 横屏' },
  { value: '1:1', label: '1:1 方形' },
  { value: '4:3', label: '4:3' },
  { value: 'match', label: '跟随参考图' },
];
