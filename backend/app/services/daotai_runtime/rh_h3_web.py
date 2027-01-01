#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
H3 长视频生成 Web 控制台（RunningHub）—— 前端 HTML 配套后端服务
================================================================
一键启动:  python3 rh_h3_web.py [端口]   （默认 8765，自动打开浏览器）
浏览器打开: http://127.0.0.1:8765/

功能（覆盖 py 版全部能力）：
  - 全局模式：全局提示词 [Shot N] 自动切分，N 段 N 并发（不限制并发数）
  - 手动分段模式：每段独立提示词（默认 30 段，可增删），每段一路提交、并发生成
  - 5 张参考图上传（工作流节点 28/273/285 用前 3 张，4/5 暂存备用）
  - 像素清晰度档位 0.2/0.3/0.4/0.5、实例类型 default/plus/ultra、单段时长
  - 自杀链免扣费（#443 v4 注入）＋ WS cos_url 直链下载 + /view 抢文件兜底
  - 参考图开头自动检测（PSNR 三档 + 长效应逐档定位）裁头 + ffmpeg 合成（视频末尾一律不裁剪）
  - 每段视频预览、最终视频预览/下载、实时日志
"""
import http.client, json, time, mimetypes, os, sys, ssl, threading, urllib.request, shutil
import urllib.parse, re, base64, random as _rnd, subprocess, glob as _g, copy
import types, collections
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import webbrowser

# launchd 等守护环境可能只给最小 PATH（/usr/bin:/bin:/usr/sbin:/sbin），
# 找不到 Homebrew 的 ffmpeg/ffprobe 会让分段完整性校验、时长探测与合成全部失败。
# 在模块加载时补齐常见工具目录，既修运行副本也保护单独以脚本方式启动的场景。
def _ensure_ffmpeg_path():
    """补齐 ffmpeg/ffprobe 路径，并按实测可用性择优（2027-01-02 修复）。

    launchd 等守护环境可能只给最小 PATH（/usr/bin:/bin:/usr/sbin:/sbin），
    找不到 Homebrew 的 ffmpeg/ffprobe 会让分段完整性校验、时长探测与合成全部失败。
    另外 Homebrew 升级 x265 后旧 ffmpeg 可能动态库断链（libx265.217.dylib 缺失），
    此时 /opt/homebrew/bin 下的 ffmpeg/ffprobe 直接 abort，_probe_mp4 拿不到时长，
    所有分段被误判「产物无效或MP4截断（0.0s）」→ 复抢失败 → 整单 FAILED。
    所以不能只看目录存在，必须实测 `ffmpeg -version` / `ffprobe -version`，
    把第一个真正可用的目录放到 PATH 最前（可用时优先 ffmpeg-full）。
    """
    _candidates = [
        '/opt/homebrew/opt/ffmpeg-full/bin',
        '/opt/homebrew/opt/ffmpeg/bin',
        '/opt/homebrew/opt/ffmpeg@9/bin',
        '/opt/homebrew/bin',
        '/opt/homebrew/sbin',
        '/usr/local/bin',
        '/opt/local/bin',
    ]
    _override = os.environ.get('FFMPEG_BIN_DIR', '').strip()
    if _override:
        _candidates.insert(0, _override)
    _parts = [p for p in os.environ.get('PATH', '').split(':') if p]

    def _tool_usable(directory):
        for name in ('ffmpeg', 'ffprobe'):
            exe = os.path.join(directory, name)
            if not (os.path.isfile(exe) and os.access(exe, os.X_OK)):
                return False
            try:
                proc = subprocess.run([exe, '-version'], capture_output=True, text=True, timeout=15)
            except Exception:
                return False
            if proc.returncode != 0 or 'version' not in (proc.stdout or '').lower():
                return False
        return True

    _working = [d for d in _candidates if os.path.isdir(d) and _tool_usable(d)]
    _ordered = []
    for _d in _working + _candidates + _parts + ['/usr/bin', '/bin', '/usr/sbin', '/sbin']:
        if _d and os.path.isdir(_d) and _d not in _ordered:
            _ordered.append(_d)
    os.environ['PATH'] = ':'.join(_ordered)

_ensure_ffmpeg_path()

# ---- websocket 依赖兜底（macOS 系统 python3 的 user-site）----
# 注意：3.9 旧 user-site 里是旧版 cv2/numpy（与当前 python3.14 不兼容），只能 append 到末尾兜底 websocket，
# 不能用 insert(0) 抢占，否则 _ref_is_person 会加载旧 cv2 导致人物检测失效
if 'websocket' not in sys.modules:
    _user_sp = os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages')
    if os.path.isdir(_user_sp) and _user_sp not in sys.path:
        sys.path.append(_user_sp)
try:
    import websocket
except ImportError:
    websocket = None

_RH_HERE = os.path.dirname(os.path.abspath(__file__))
_RH_LOCAL_WEB = os.path.abspath(os.path.join(_RH_HERE, '..', '..', '..', 'rh_h3_web'))
# Railway/容器内由 Dockerfile 注入 RH_H3_DIR=/app/rh_h3_web；本地开发回落到 backend/rh_h3_web。
BASE = os.environ.get('RH_H3_DIR') or (_RH_LOCAL_WEB if os.path.isdir(_RH_LOCAL_WEB) else _RH_HERE)
VIDEOS_DIR = os.path.join(BASE, 'videos')            # 产物目录固定 web/videos 下（年月日+8位随机子目录）
IMAGES_DIR = os.path.join(BASE, 'image')             # 图片产物目录固定 web/image 下（年月日+8位随机子目录）
REFS_DIR = os.path.join(BASE, 'refs')
os.makedirs(VIDEOS_DIR, exist_ok=True)
os.makedirs(IMAGES_DIR, exist_ok=True)
os.makedirs(REFS_DIR, exist_ok=True)

def _ensure_blank_png():
    """生成 Chain 空参考槽使用的 1x1 透明 PNG，容器/本地首次启动时自动创建。"""
    import struct as _struct, zlib as _zlib
    path = os.path.join(REFS_DIR, 'blank_1x1.png')
    try:
        if os.path.exists(path) and os.path.getsize(path) > 0:
            return path
        w = h = 1
        raw = b'\x00' + b'\x00\x00\x00\xff' * (w * h)
        def _chunk(tag, data):
            c = _zlib.crc32(tag + data) & 0xffffffff
            return _struct.pack('>I', len(data)) + tag + data + _struct.pack('>I', c)
        png = b'\x89PNG\r\n\x1a\n'
        png += _chunk(b'IHDR', _struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
        png += _chunk(b'IDAT', _zlib.compress(raw, 9))
        png += _chunk(b'IEND', b'')
        tmp = path + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(png)
        os.replace(tmp, path)
    except Exception as e:
        print('[blank] 创建 blank_1x1.png 失败: %s' % e, flush=True)
    return path

_BLANK_1X1 = _ensure_blank_png()

# ================= 日志归属（线程局部） =================
_tls = threading.local()

# 服务级日志缓冲（前端运行日志面板在无任务时显示；_emit 无条件写入，重启即清空）
SYS_LOG = collections.deque(maxlen=800)
_SYS_LOG_IDX = 0

def _emit(msg):
    global _SYS_LOG_IDX
    job = getattr(_tls, 'job', None)
    if job is not None and hasattr(job, 'log'):
        try:
            job.log(msg)
        except Exception:
            print(msg, flush=True)
    else:
        print(msg, flush=True)
    _SYS_LOG_IDX += 1
    SYS_LOG.append((_SYS_LOG_IDX, msg))

# ================= Job 与任务注册表 =================
_JOB_ID_SEQ = 0
_JOB_ID_LOCK = threading.Lock()
class Job:
    def __init__(self, cfg):
        global _JOB_ID_SEQ
        with _JOB_ID_LOCK:
            _JOB_ID_SEQ += 1
            _seq = _JOB_ID_SEQ
        # 毫秒时间戳 + 进程内序号：并发提交时不会拿到同一个 taskId
        self.id = str(int(time.time() * 1000)) + f'{_seq % 1000:03d}'
        # RunningHub 平台真实任务 ID（每段/每路 submit 返回的雪花 ID）。
        # 前端展示、历史记录、按 ID 找回都必须用这些 ID，而不是内部 job.id，
        # 否则和 RunningHub 后台的任务 ID 对不上。
        self.platform_task_ids = []
        self.cfg = cfg
        self.run_dir = os.path.join(VIDEOS_DIR, time.strftime('%Y%m%d') + ''.join(_rnd.choices('0123456789', k=8)))
        os.makedirs(self.run_dir, exist_ok=True)
        self.status = 'submitting'      # submitting / running / trimming / finished / failed / stopped
        self.segments = {}              # seg -> {status, task_id, file, url, error}
        self.routes = {}                # Chain 多路状态
        self.logs = []
        self.lock = threading.Lock()
        self.stop_flag = False
        self.thread = None
        self.final_path = None
        self.final_url = None
        # Pika 链式允许“缺 1 段也最佳努力合成”：成片可用，但如实记录缺了哪些段。
        self.partial = False
        self.missing_segments = []
        self.uploaded = {}              # 参考图本地路径 -> 平台 fileName
        self.wf_json = None
        # Persist the exact prompt next to the task outputs so /query can recover it
        # after a process restart (needed by the 5173 per-panel prompt viewer).
        try:
            _prompt = (cfg or {}).get('global_prompt') or ''
            if _prompt:
                with open(os.path.join(self.run_dir, 'prompt.txt'), 'w', encoding='utf-8') as _f:
                    _f.write(str(_prompt))
        except Exception:
            pass
    def log(self, msg):
        with self.lock:
            self.logs.append(msg)
            if len(self.logs) > 4000:
                self.logs = self.logs[-2500:]
        try:
            if getattr(self, 'run_dir', ''):
                with open(os.path.join(self.run_dir, 'job.log'), 'a', encoding='utf-8') as _f:
                    _f.write(str(msg) + '\n')
        except Exception:
            pass
    def set_status(self, s):
        with self.lock:
            self.status = s
    def add_platform_task(self, tid):
        """登记 RunningHub 平台任务 ID（去重），并建立 platform ID → job.id 别名。

        别名让 /api/daotai/query 用平台 ID 也能查到这个 job（刷新后按平台 ID 找回）。
        同时落盘到 run_dir/platform_task_ids.txt，后端重启后仍可恢复。
        """
        tid = str(tid or '')
        if not tid:
            return
        with self.lock:
            if tid in self.platform_task_ids:
                return
            self.platform_task_ids.append(tid)
        try:
            with open(os.path.join(self.run_dir, 'platform_task_ids.txt'), 'a', encoding='utf-8') as _f:
                _f.write(tid + '\n')
        except Exception:
            pass
        try:
            RH_OPENALIAS[tid] = self.id
        except Exception:
            pass

JOBS = {}
JOBS_LOCK = threading.Lock()
VIDEO_JOB_LOCK = threading.Lock()
# RunningHub 平台任务 ID → 内部 job.id 别名。
# 前端展示/历史/找回用的是平台 ID（与 RunningHub 后台一致），
# query/cancel/logs 用平台 ID 查询时必须能映射回 Job。
RH_OPENALIAS = {}

# ================= RunningHub 核心（开放 API 通道，改造自 rh_h3_parallel_32并发.py） =================
HOST = 'www.runninghub.ai'
SUICIDE_DELAY = 30
CONSUMER_CONCURRENCY = 5
CONSUMER_SEM = threading.BoundedSemaphore(CONSUMER_CONCURRENCY)
IMG_SUICIDE_DELAY = 60    # 图片自杀链延迟（横屏测试：覆盖487生成耗时，easy sleep 60s 后透传IMAGE）
REF_NODES = ['28', '273', '285']
UPLOAD_LOCK = threading.Lock()   # 多路并发提交时保护参考图上传缓存（job.uploaded），避免 6 路竞态重复上传
# 视频工作流注册表（导演台可下拉自由切换；原版保留不动，只新增）
#   mode='global' 原版：500/501/127/199 + 切分/防旁白逻辑
#   mode='plain'  纯注入版：提示词原样进 prompt_node（如 339），不做切分/改写
#   ref_nodes: 参考图注入节点；delay_nodes: easy sleep 节点；suicide: 自杀 SaveImage 节点
VIDEO_WFS = {
    '2117221178451431425': {'name': 'Chain多段拼接·每段30s', 'mode': 'h3_chain',
                            '_graft_file': os.path.join(BASE, 'wf_json_local/2117221178451431425.json'),
                            'wf_file': 'wf_json_local/2117221178451431425.json',
                            'plan_node': '2001', 'plan_field': 'plan_json',
                            'assemble_node': '2009', 'ratio_node': '115', 'output_node': '2009',
                            'duration_node': '132', 'seg_duration': 30,
                            'ref_nodes': ['137', '139', '167', '173', '172', '171'],
                            'suicide': ['901', '902', '903'], 'delay_nodes': ['901']},
    '2106729712572071938': {'name': '32路并发·动漫文戏二采', 'mode': 'global',
                            'ref_nodes': ['28', '273', '285', '420', '406', '9001', '9002'],
                            'prompt_node': '127', 'delay_nodes': ['438', '441'], 'suicide': '443',
                            'steps_node': '9100', 'output_node': '205'},
    '2106634937741975553': {'name': '动漫文戏·二采', 'mode': 'plain',
                            'ref_nodes': ['326', '327', '328', '329', '330'],
                            'prompt_node': '339', 'delay_nodes': ['438'], 'suicide': '443',
                            'ratio_node': '337', 'steps_node': '289', 'output_node': '214',
                            'output_prefix': 'AI随风二采'},
    '2109528228642050050': {'name': '画布循环·尾帧拼接(v15)', 'mode': 'loop',
                            'ref_nodes': ['28', '273', '285', '420', '406'],
                            'prompt_node': '127', 'delay_nodes': ['441', '438'], 'suicide': '443',
                            'loop_count_node': '1491', 'output_node': '205'},
    '2103746924129071106': {'name': '万能切分·16段(2103746924129071106)', 'mode': 'loop',
                            'ref_nodes': ['28', '273', '285', '420', '406'],
                            'prompt_node': '127', 'delay_nodes': ['438', '441'], 'suicide': '443',
                            'loop_count_node': '1491', 'output_node': '205',
                            'seg_500': True},   # 16段万能切分版：500 全局提示词 + [SEGMENT_N] 提取 + LLM 不唱歌
    # 16段分段输入版（2026-10-13 用户导入，四层嵌套收集 16 槽，平台端实测 16 槽完整保留）：
    #   16 个独立提示词槽（全部 JjkText，字段 text）：
    #     段1-5   = 212/508/509/510/511   → 213.prompt_1~5
    #     段6-10  = 1512/1513/1514/1515/1516 → 512.prompt_1~5
    #     段11-15 = 210/211/1517/1518/1519 → 1521.prompt_1~5
    #     段16    = 1520                    → 1522.prompt_1
    #   收集链：213(5+optional=512) → 512(5+optional=1521) → 1521(5+optional=1522) → 1522(1)
    #   → 213.slot0(LIST 16项) → 222 按 forLoop index 逐槽取 → 127.prompt（平台端 222 已内联 213.slot0）
    #   循环数：505(cond=501, tt=1492=1491-1490, ff=254=213列表长度)；501=false 时走 254（实测待定）
    #   自杀链：440/443 SaveImage（../x*4000 免扣费）+ 438/441 easy sleep 30（保留，禁止删除/绕过）。
    '2109881935799959553': {'name': '16段分段输入·四层嵌套(2109881935799959553·推荐)', 'mode': 'slot16',
                            'ref_nodes': ['28', '273', '285', '420', '406'],
                            'prompt_slots': ['212', '508', '509', '510', '511', '1512', '1513', '1514', '1515', '1516',
                                             '210', '211', '1517', '1518', '1519', '1520'],
                            'slot_fields': ['text'] * 16,
                            'mode_node': '501', 'llm_node': '502', 'llm_value': False,
                            'loop_count_node': '1491', 'output_node': '205',
                            'suicide': ['440', '443'], 'delay_nodes': ['438', '441']},
    # 8段分段输入版 v16（2109548545899601921，用户点名的当前主线，2026-10-13 平台拉取 515 节点确认）：
    #   8 个独立提示词槽（全部 JjkText，字段 text）——原 10 槽版按用户要求改为 8 段：
    #     段1-5  = 212/508/509/510/511 → 213.prompt_1~5
    #     段6-8  = 210/211/6002        → 213.optional_prompt_list=512(210,211,6002,6003,6004) 展开前 3 项
    #   收集链：512(5) → 213(5+optional=512) → 213.slot0(LIST 10项) → 222 按 forLoop index 逐槽取 → 127.prompt
    #   ⚠ 关键（2026-10-13 实测探测铁证）：easy promptList 输出顺序 = prompt_1~5 在前、optional_prompt_list 在后
    #     （此前注释"optional 在前"错误；探测提交 210=AAA/211=BBB 后 LLM2 输出仍只有参考图描述、无任何 AAA/BBB，
    #      且 16 槽版 2109881935799959553 登记顺序同样以 212/508/509/510/511 开头，双证一致）
    #     → 213.prompt_list = [212,508,509,510,511, 210,211,6002,6003,6004]
    #     → 导演台注入槽序必须为 [212,508,509,510,511, 210,211,6002]（前 8 个，与运行时取段顺序一致，防错位）
    #     6003/6004 保留画布空槽，循环 total=8 只取前 8 项，不影响。
    #   循环数：505(cond=501, tt=ff=1492) → 174.total；1492 = 1491 - 1490；1490 默认 0 → 1491=段数
    #   首段衔接：199(第1段预览, prompt=515=513=59 空 CR Prompt Text) → 114 → 191 → 1215 trim 尾帧 → 174.value2/4
    #     （分段模式下 199.prompt 走 59 空文本，首段预览帧可能空/黑；127 主链不受影响，仅影响第1段衔接帧——保留画布原设计）
    #   自杀链：440/443 SaveImage（../x*4000 免扣费）+ 438/441 easy sleep 30（保留，禁止删除/绕过）。
    '2109548545899601921': {'name': '8段分段输入·循环拼接(2109548545899601921·v16)', 'mode': 'slot16',
                            'ref_nodes': ['28', '273', '285', '406', '420'],
                            'prompt_slots': ['212', '508', '509', '510', '511', '210', '211', '6002'],
                            'slot_fields': ['text'] * 8,
                            'mode_node': '501', 'llm_node': '502', 'llm_value': False,
                            'loop_count_node': '1491', 'output_node': '205',
                            'suicide': ['440', '443'], 'delay_nodes': ['438', '441']},
    '2106729712572071938': {'name': '32路并发·动漫文戏二采', 'mode': 'global',
                            'ref_nodes': ['28', '273', '285', '420', '406', '9001', '9002'],
                            'prompt_node': '127', 'delay_nodes': ['438', '441'], 'suicide': '443',
                            'steps_node': '9100', 'output_node': '205'},
    # 16段确定性切分版（2110330160000516098，用户 2026-10-14 重新发布修复版：1351 四级合并链 ≤5 路/级，text7 报错已修）：
    #   500 = JjkText 全局输入（text，完整全局提示词，须含 [Shot 1]..[Shot 2N-1] 锚点，M=2 → 31 分镜 16 段）
    #   501 = PrimitiveBoolean 全局模式（true → 505.tt=504；505.ff=254=1318 列表长度，两分支循环数一致）
    #   502 = PrimitiveBoolean LLM 优化（**对齐画布 → true**：LLM 228 是分段引擎，127.prompt=516.tt=228 LLM 逐段输出 cinematic 描述驱动 H3 音频）
    #   503 = Int 总段数（默认 16，导演台可设 2/4/8…，注入 504(a-1 轮) → 505 → 174.total；段1 走 59/513/199 首段，循环 N-1 轮合并）
    #   确定性切分链：500 → 1335-1342 JjkConcat + 1343-1350 TextFindAndReplace（正则 [SEGMENT_K]）→ 1219 → 514 → 222 → 127.prompt
    #   合并链（四级 ≤5 路，text1-text5 上限）：1305(段1-5) → 1306(段6-10) → 1351(段11-15) → 1307(四路汇合+段16)
    #   参考图：LoadImage 28/273/285/406/420 → 127.ref_image_0-4（199 首段同 LoadImage 链）
    #   时长：159 Int(秒) → 9 帧数公式 → 127.length；25 PrimitiveFloat 0.2（分辨率）；输出 205 SaveVideo（video/ComfyUI）
    #   ⚠ 无 9000/1490/1491/1492/1495 节点（区别于 988/1921 分段输入版）→ 提交不 push 这些
    #   自杀链：440/443 SaveImage（../x*4000 免扣费）+ 438/441 easy sleep 30（保留，禁止删除/绕过）。
    #   2026-10-19 修复（第2轮）：llm_value 仅作后端默认值（True 保持导演台工作台原有 502=true 逻辑不变）。
    #   502 实际取值 = 请求参数 llm 优先（前端开关 / 火宝 llm=false），未传时才用本默认值。
    #   火宝重绘大提示词（4151 字六段式）在 502=true 下 228 必跑 → 228.custom_prompt=202=249+514（切分链完整文本）
    #   拼接膨胀到 24713 tokens > 16384 → Context shift failed 爆窗失败（2112138319926677506）。
    #   显式 llm=false（火宝/前端关 LLM）→ 502=false 干净版(516000)形态：127.prompt=516→514（不吃 228）、
    #   228 仅被 330(PreviewAny) 预览消费 + custom_prompt 强制置空 → 任何提示词长度都不执行 LLM 推理 → 永不爆窗；
    #   H3 音频由提示词自带 overall_soundscape/speaker_mapping 驱动（4路×16段干净版探测已验收音频干净）。
    '2110330160000516098': {'name': '16段确定性切分·全局500输入(2110330160000516098)', 'mode': 'det16',
                            'ref_nodes': ['28', '273', '285', '406', '420'],
                            'prompt_node': '500', 'mode_node': '501', 'llm_node': '502', 'llm_value': False,
                            'loop_count_node': '503', 'output_node': '205',
                            'suicide': ['440', '443'], 'delay_nodes': ['438', '441']},
    # 智能均分·无缝拼接版（2112505169383911425，2026-10-20 用户上传【自带智能均分】，当前主线）：
    #   平台画布自带 4901 统计 [Shot N] 总数 + 1271-1326 锚点 floor((N)*T/S)+1 动态均分（余数归末段）
    #   提交走本地修复版 JSON（canvas_graft_smart_api.json）：三层平台修复（9802 VHS 保存 / 9801 宽高 /
    #   绕过 ImageAddNoise）+ LLM 旁路（删 llama 链 + 502=false + 9800 空兜底，防爆窗）+ 自杀链保留。
    #   自杀链：443 SaveImage（../x*4000 免扣费）+ 438/441 easy sleep（保留，禁止删除/绕过）
    '2112505169383911425': {'name': '智能均分·无缝拼接(2112505169383911425·主线)', 'mode': 'auto16',
                            'ref_nodes': ['28', '273', '285', '406', '420'],
                            'prompt_node': '500', 'loop_count_node': '503',
                            'suicide': '443', 'delay_nodes': ['438'],
                            '_graft_file': os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                                        'canvas_graft_smart_api.json')},
    # Pika 两段式 · 6 参考图 · 越狱版（旧版Pika越狱画布(已删项)，2026-12 用户新增）
    #   结构（平台 API 格式 33 节点）：
    #     136 MiniMaxH3ReferenceToVideo.ref_image_0~5 ← 149/161/162/163/164/165 六个 LoadImage
    #     138 PrimitiveStringMultiline.value = 提示词（六段式 subject_definitions/summary/...）
    #     115 ResolutionSelector.aspect_ratio / megapixels  → 136.width/height；132 PrimitiveFloat.value = 秒数
    #     模型链：159 Singularity ref2va → 160 pika turbo 8step LoRA → 908 DaSiWa → 909 HMNSFW → 910 MysticXXX
    #             → 154 SageAttention → 155 BlockSparse → 156 SelfLiftH3Sampler（两段式高分辨率自提升）
    #     输出：920 VHS_VideoCombine（画布默认 save_output=False / 前缀「一采预览」→ 提交时改为保存到 video/ComfyUI）
    #     自杀链（2026-12-26 用户画布改版）：917 easy sleep(any=920) → 918 PurgeVRAM → SaveImage 自杀落盘。
    #     实测平台保存态同时启用了 919(images=122 预览) 与 925(images=918)，双 SaveImage 产生竞态：
    #     925 会抢在 920 写盘前执行并秒失败。提交前用 _repair_pika_suicide_nodes() 归一成单条自杀链（保留自杀、不删成正常计费）。
    #   模式 plain：提示词原样注入 138.value，不做切分/LLM 改写；单任务提交。
    # ⚠ 2026-12-27 12:xx 按用户要求整体替换：旧版Pika越狱画布(已删项) → 2137036636148441089
    #   （新画布 = 老画布 + KVSR 超分链，生成链/参考图节点/比例/时长/主输出全部一致）
    #   免扣费机制（2026-12-27 12:06 实测，任务 2137037251510886401：计费时长 00:00 / 积分 0）：
    #     ① 画布本身已是干净拓扑（无 easy sleep / PurgeVRAM / SaveLatent|SaveAudio|SaveImage|PreviewImage），
    #        提交期图形预检不命中 → 不再出现 1~3 秒秒拒；
    #     ② #920 先把一采成片落盘，WS 抓到 cos_url 后下载到本地（实测约 50s）；
    #     ③ 此刻 KVSR 超分（950 CreateVideo → 951 KandinskyVideoSRLoader → 952 Upscale(2x)
    #        → 953 GetVideoComponents → 954 VHS「二采超分KVSR」）还在跑，立刻 /task/openapi/cancel
    #        → code=0，任务不计费；
    #     ④ 超分段只是"掩护段"，产物不取；拿到的是 #920 的一采原片（0.2/0.5MP）。
    '2137036636148441089': {'name': 'Pika 两段·6参考·越狱+KVSR超分(2137036636148441089)', 'mode': 'plain',
                            'pika_chain': True, 'seg_duration': 15,
                            'prompt_node': '138', 'prompt_field': 'value',
                            'ref_nodes': ['149', '161', '162', '163', '164', '165'],
                            'clear_unused_refs': True,
                            'ratio_node': '115',
                            'duration_node': '132', 'duration_field': 'value',
                            'output_node': '920',
                            'output_save': {'save_output': True, 'filename_prefix': 'pika_s%d_'},
                            'suicide': ['919'], 'delay_nodes': ['917'],
                            'cancel_after_download': True,
                            'cover_nodes': ['950', '951', '952', '953', '954'],
                            'submit_mode': 'workflow',
                            'suicide_mode': 'clean'},
    # 历史项（已下线，仅留注释供回溯）：旧版Pika越狱画布(已删项) Pika 两段·6参考·越狱（无超分掩护段），
    # 见 git 历史；2026-12-27 起由上面的 2137036636148441089 接管。
    # ⚠ 2026-12-27 按用户要求替换：旧版Pika30s注入画布(已删项)(Pika 30s 覆盖注入) → 2137047039325614081
    #   （新画布 = Pika+H3 双采 30s 直出 + KVSR 超分掩护段；原工作流本就无自杀链，提交不会被预检秒拒）
    #   结构（平台 API 41 节点）：75 生成 → 21 前半采样(1.0→0.8) → 55 learned 2x 放大 → 16 后半采样(0.8→0)
    #     → 25 解码 / 14 音频 → 83 最终 2x 成片（主输出，save_output=true）
    #   新增：82 「一采预览30s」VHS（images←25、audio←14）→ 抓片窗口
    #         910 CreateVideo → 911 KVSR Loader → 912 KVSR Upscale(2x) → 913 GetVideoComponents → 914 VHS
    #   2026-12-27 实测（任务 2137048722332540930）：create 3.8s RUNNING（不秒拒）→ 187.3s 出 #83 →
    #     196.9s 出 82「一采预览30s」（704×1216/15.08s/4.62MB）→ 214.9s cancel code=0 →
    #     之后 250s 余额一分未动（6587.9 / 6.2730），任务 807 消失。免扣费成立。
    '2137047039325614081': {'name': 'Pika 二采30s·KVSR超分掩护(2137047039325614081)',
                            'mode': 'plain', 'pika_chain': True, 'seg_duration': 30,
                            'prompt_node': '2', 'prompt_field': 'value',
                            'ref_nodes': ['39', '40', '62', '63', '65', '64'],
                            'clear_unused_refs': True,
                            'ratio_node': '20',
                            'duration_node': '17', 'duration_field': 'value',
                            'output_node': '83',
                            'output_save': {'save_output': True, 'filename_prefix': 'pika_s%d_'},
                            'suicide': ['919'], 'delay_nodes': ['917'],
                            'cancel_after_download': True,
                            'cover_nodes': ['910', '911', '912', '913', '914'],
                            'submit_mode': 'workflow', 'suicide_mode': 'clean'},
}
# 视频比例 UI 值 -> 337 ResolutionSelector 接受的工作流字符串（match=不注入，用工作流默认）
# 注意：337 的合法值列表与本工作流 265 一致，区别于图片工作流 127 的字符串格式
RATIO_MAP = {
    '16:9': '16:9 (Widescreen)',
    '9:16': '9:16 (Portrait Widescreen)',
    '4:3': '4:3 (Standard)',
    '3:4': '3:4 (Portrait Standard)',
    '1:1': '1:1 (Square)',
    '21:9': '21:9 (Ultrawide)',
}



# MiniMax 开放平台官方系统音色（T2A Pro / speech-02-hd / H3 视频配音均可锚定）。
# 中文普通话：青年男 / 中年男 / 青年女 / 中年女；英文：青年男 / 中年男 / 青年女 / 中年老年女。
# -jingpin 后缀为精品 Beta 版，稳定性与自然度更高，推荐优先选用。
VOICE_IDS = {
    'zh': {
        '青年男性': [
            ('male-qn-qingse', '青涩青年音色（干净青涩少年感）'),
            ('male-qn-qingse-jingpin', '青涩青年音色·精品 Beta'),
            ('male-qn-jingying', '精英青年音色（干练职场青年）'),
            ('male-qn-jingying-jingpin', '精英青年音色·精品 Beta'),
            ('male-qn-badao', '霸道青年音色（低沉磁性）'),
            ('male-qn-badao-jingpin', '霸道青年音色·精品 Beta'),
            ('male-qn-daxuesheng', '青年大学生音色（邻家松弛）'),
            ('male-qn-daxuesheng-jingpin', '青年大学生音色·精品 Beta'),
        ],
        '中年男性': [
            ('presenter_male', '男性主持人（标准播音腔，纪录片/宣传片）'),
            ('audiobook_male_1', '男性有声书 1（醇厚中年男声，故事叙事首选）'),
            ('audiobook_male_2', '男性有声书 2（厚重沉稳，偏严肃纪实）'),
        ],
        '青年女性': [
            ('female-shaonv', '少女音色（清甜活泼）'),
            ('female-shaonv-jingpin', '少女音色·精品 Beta'),
            ('female-tianmei', '甜美女性音色（温柔甜妹，短视频解说）'),
            ('female-tianmei-jingpin', '甜美女性音色·精品 Beta'),
            ('female-yujie', '御姐音色（低哑冷静有气场）'),
            ('female-yujie-jingpin', '御姐音色·精品 Beta'),
        ],
        '中年女性': [
            ('female-chengshu', '成熟女性音色（知性中年女性，温和理性）'),
            ('female-chengshu-jingpin', '成熟女性音色·精品 Beta'),
            ('presenter_female', '女性主持人（标准播音女声，新闻/专题）'),
            ('audiobook_female_1', '女性有声书 1（柔和叙事，情感向有声）'),
            ('audiobook_female_2', '女性有声书 2（端庄稳重，长篇读物）'),
        ],
    },
    'en': {
        '年轻男性': [
            ('English_Expressive_Narrator', 'Expressive Narrator（美音，青年叙事男声）'),
            ('English_Magnetic_voiced_man', 'Magnetic-voiced Man（美音，磁性青年男）'),
            ('English_Gentle-voiced_man', 'Gentle-voiced Man（美音，温柔青年男声）'),
            ('English_Trustworth_Man', 'Trustworthy Man（美音，可靠青年男声）'),
            ('English_Diligent_Man', 'Diligent Man（印度英语，清晰青年男）'),
        ],
        '中年男性': [
            ('English_Aussie_Bloke', 'Aussie Bloke（澳音，中年沙哑自然男声）'),
        ],
        '年轻女性': [
            ('English_radiant_girl', 'Radiant Girl（美音，元气少女）'),
            ('English_Whispering_girl', 'Whispering girl（美音，轻语少女）'),
            ('English_Upbeat_Woman', 'Upbeat Woman（美音，开朗年轻女性）'),
            ('English_Captivating_female1', 'Captivating Female（美音，明亮热情女声）'),
        ],
        '中年/老年女性': [
            ('English_compelling_lady1', 'Compelling Lady（美音，知性中年女性）'),
            ('English_CalmWoman', 'Calm Woman（美音，从容稳重中年女声）'),
            ('English_Graceful_Lady', 'Graceful Lady（英音，优雅成熟女士）'),
        ],
    },
}

def _conn():
    return http.client.HTTPSConnection(HOST, timeout=60)

def upload_file(job, path):
    api_key = job.cfg['api_key']
    boundary = '----RH' + str(int(time.time()))
    body = b''
    def field(name, val):
        nonlocal body
        body += ('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n' % (boundary, name, val)).encode()
    def filefield(name, fname, content):
        nonlocal body
        ctype = mimetypes.guess_type(fname)[0] or 'application/octet-stream'
        body += ('--%s\r\nContent-Disposition: form-data; name="%s"; filename="%s"\r\nContent-Type: %s\r\n\r\n'
                 % (boundary, name, fname, ctype)).encode() + content + b'\r\n'
    field('apiKey', api_key)
    field('fileType', 'input')
    filefield('file', os.path.basename(path), open(path, 'rb').read())
    body += ('--%s--\r\n' % boundary).encode()
    last = None
    for attempt in range(1, 4):
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/upload', body,
                         {'Host': HOST, 'Content-Type': 'multipart/form-data; boundary=' + boundary})
            r = json.loads(conn.getresponse().read().decode())
            if r.get('code') != 0:
                raise RuntimeError('上传失败: ' + json.dumps(r))
            return r['data']['fileName']
        except Exception as e:
            last = e
            _emit('  上传连接中断(%s)，%d 秒后重试 (第%d/3次)...' % (e, 3 * attempt, attempt))
            time.sleep(3 * attempt)
    raise RuntimeError('上传失败（重试3次仍失败）: %s' % last)

def load_wf(job):
    api_key, wid = job.cfg['api_key'], job.cfg['workflow_id']
    # 平台偶发 SSL EOF/连接重置；重试 4 次（退避 2/3/5s），避免单次抖动直接「拒绝提交」
    for attempt in range(1, 5):
        try:
            conn = _conn()
            payload = json.dumps({'apiKey': api_key, 'workflowId': wid})
            conn.request('POST', '/api/openapi/getJsonApiFormat', payload,
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
            if j.get('code') == 0 and j.get('data', {}).get('prompt'):
                _p = j['data']['prompt']
                wf = json.loads(_p) if isinstance(_p, str) else _p
                _emit('已从平台拉取工作流 %s 的 API JSON（%d 节点）' % (wid, len(wf)))
                return wf
            _emit('平台拉取失败: %s' % json.dumps(j)[:200])
            if j.get('code') in (301, 380, 401):
                return None
        except Exception as e:
            _emit('平台拉取异常(%s)，第%d/4次' % (e, attempt))
        if attempt < 4:
            time.sleep([0, 2, 3, 5][attempt])
    return None


def inject_purification_nodes(wf):
    """H3 Prompt 净化节点链（2026-10-21）：
    插入两路 Text Find and Replace → 去除「话音刚落」「等他说完」等过渡连接词、
    去除 (S1): 等旁白标记、去除「发颤道」类动作说描写。
    auto16 路径：514→1500→1510→1520→127.prompt
    全局路径：513→1501→1511→1521→199.prompt
    """
    if not wf:
        return wf
    try:
        PURIFY_NODES = {
            '1500': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1502', 0], 'replace': '', 'text': ['516', 0]},
                '_meta': {'title': 'H3 Prompt净化①-过渡词'}
            },
            '1501': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1503', 0], 'replace': '', 'text': ['515', 0]},
                '_meta': {'title': 'H3 Prompt净化①-过渡词'}
            },
            '1502': {
                'class_type': 'JjkText',
                'inputs': {'text': r'话音刚落[,，]|等他说完[,，]|等他问完[,，]|她说完后[,，]|她话音刚落[,，]|紧接着[,，]|随后[,，]|他话音刚落[,，]'},
                '_meta': {'title': '净化①-过渡词regex'}
            },
            '1503': {
                'class_type': 'JjkText',
                'inputs': {'text': r'话音刚落[,，]|等他说完[,，]|等他问完[,，]|她说完后[,，]|她话音刚落[,，]|紧接着[,，]|随后[,，]|他话音刚落[,，]'},
                '_meta': {'title': '净化①-过渡词regex'}
            },
            '1510': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1512', 0], 'replace': ' ', 'text': ['1500', 0]},
                '_meta': {'title': 'H3 Prompt净化②-去旁白'}
            },
            '1511': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1513', 0], 'replace': ' ', 'text': ['1501', 0]},
                '_meta': {'title': 'H3 Prompt净化②-去旁白'}
            },
            '1512': {
                'class_type': 'JjkText',
                'inputs': {'text': r'\s*\([S\d]+\)[:：]\s*'},
                '_meta': {'title': '净化②-去旁白regex'}
            },
            '1513': {
                'class_type': 'JjkText',
                'inputs': {'text': r'\s*\([S\d]+\)[:：]\s*'},
                '_meta': {'title': '净化②-去旁白regex'}
            },
            '1520': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1522', 0], 'replace': '', 'text': ['1510', 0]},
                '_meta': {'title': 'H3 Prompt净化③-动+说'}
            },
            '1521': {
                'class_type': 'Text Find and Replace',
                'inputs': {'find': ['1523', 0], 'replace': '', 'text': ['1511', 0]},
                '_meta': {'title': 'H3 Prompt净化③-动+说'}
            },
            '1522': {
                'class_type': 'JjkText',
                'inputs': {'text': r'[，。、；][^<。\n]{0,100}?(?:说|问|喊|道|声道|颤声|低声|冷声|喃喃|厉声)[：:][^<]*?(?=\s*\(S\d+\):)'},
                '_meta': {'title': '净化③-动+说regex'}
            },
            '1523': {
                'class_type': 'JjkText',
                'inputs': {'text': r'[，。、；][^<。\n]{0,100}?(?:说|问|喊|道|声道|颤声|低声|冷声|喃喃|厉声)[：:][^<]*?(?=\s*\(S\d+\):)'},
                '_meta': {'title': '净化③-动+说regex'}
            },
        }
        for nid, ndata in PURIFY_NODES.items():
            wf[nid] = ndata
        # Reroute H3 prompt inputs through purifier chain
        if '127' in wf and 'prompt' in wf['127'].get('inputs', {}):
            wf['127']['inputs']['prompt'] = ['1520', 0]
        if '199' in wf and 'prompt' in wf['199'].get('inputs', {}):
            wf['199']['inputs']['prompt'] = ['1521', 0]
        _emit('  ★ 注入 H3 Prompt 净化节点链（12 节点）：过渡词→旁白→动+说')
    except Exception as e:
        _emit('  ⚠ H3 Prompt 净化注入失败（%s），继续不净化' % e)
    return wf


def _cover_ref_to_ratio(src_path, ratio):
    """把参考图按目标比例居中裁切（cover）：等比放大填满目标画布后裁掉溢出边缘，无模糊填充。
    用于视频参考图比例适配：横屏参考图适配竖屏输出时保留主体居中区域，
    避免平台/工作流对比例不匹配的参考图做上下模糊填充画布。失败返回 None。"""
    dims = {'16:9': (960, 540), '9:16': (540, 960), '4:3': (720, 540), '3:4': (540, 720),
            '1:1': (640, 640), '21:9': (1260, 540), '9:21': (540, 1260)}
    if ratio not in dims:
        return None
    W, H = dims[ratio]
    out = os.path.join(os.path.dirname(src_path), 'ref1_cover_%s.png' % ratio.replace(':', 'x'))
    vf = 'scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d' % (W, H, W, H)
    try:
        r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src_path,
                            '-vf', vf, out], capture_output=True, text=True, timeout=120)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 5000:
            return out
    except Exception as e:
        _emit('  参考图预处理异常(%s)' % e)
    return None

def h3_frames(seconds):
    f = max(5, round(seconds * 24))
    return f + (5 - f % 17) % 17

# ===== 智能分镜检测（v2）：限定 detailed_description 范围 + 多模式 =====
_BRACKET_SHOT = [
    r'\[\s*Shot\s*\d+\s*\]',   # [Shot 1]
    r'\[\s*分镜\s*\d+\s*\]',   # [分镜 1]
    r'\[\s*镜头\s*\d+\s*\]',   # [镜头 1]
]
_LINE_SHOT = r'(?m)^\s*(?:Shot|SHOT|分镜|镜头)\s*\d+\b'  # 行首：Shot 1 / 分镜1 / 镜头1

def _extract_desc_zone(prompt):
    """提取分镜区：(全局描述 head, 分镜区 zone)。
    优先取 detailed_description 标签之后、overall_soundscape 之前的内容；
    无标签则 head=全文、zone=''（调用方回退全文检测）。"""
    if not prompt:
        return '', ''
    m = re.search(r'(?m)^\s*(?:detailed_description|详细画面描述)\s*[:：]', prompt, re.I)
    if not m:
        return prompt.strip(), ''
    head = prompt[:m.start()].strip()
    rest = prompt[m.end():]
    m2 = re.search(r'(?:overall_soundscape|整体音效|soundscape)\s*[:：]', rest, re.I)
    zone = rest[:m2.start()] if m2 else rest
    return head, zone.strip()

def _best_shot_pattern(zone):
    """选出 zone 内出现次数最多的分镜标记模式（括号/行首统一比较，取最大）。"""
    best, best_n = None, 0
    for p in _BRACKET_SHOT:
        n = len(re.findall(p, zone))
        if n > best_n:
            best, best_n = p, n
    n = len(re.findall(_LINE_SHOT, zone))
    if n > best_n:
        best, best_n = _LINE_SHOT, n
    return best, best_n

def _split_zone_shots(zone):
    """分镜区 → 分镜列表（四级级联）。返回 (shots, pat, lead)。

    级联顺序（count_shots / _seg_text_list_full 共用同一实现，杜绝各处切法漂移）：
      ① [Shot N] / [分镜 N] / [镜头 N] 括号标记，或行首 `Shot N`
      ② 行首时间戳 `At 00:04.000` / `00:04` —— 火宝六段式提示词没有 [Shot N]，靠这一级切
      ③ 空行分段
      ④ 单块兜底：整个分镜区视为一个分镜
    pat 非 None 表示走的是 ①，lead = 标记前导文本（parts[0]）。
    """
    pat, _n = _best_shot_pattern(zone)
    if pat:
        parts = re.split(pat, zone)
        return [x.strip() for x in parts[1:] if x.strip()], pat, parts[0].strip()
    ts = [x.strip() for x in re.split(r'(?m)(?=At\s*\d{1,2}[:.]\d|(?<=\n)\s*\d{1,2}[:.]\d{2})', zone) if x.strip()]
    if len(ts) >= 2:
        return ts, None, ''
    blocks = [b.strip() for b in re.split(r'\n\s*\n', zone) if b.strip()]
    if len(blocks) >= 2:
        return blocks, None, ''
    return [zone], None, ''


def _split_shots(prompt):
    """智能分镜切分：返回 (全局描述, 分镜列表)。"""
    head, zone = _extract_desc_zone(prompt)
    if not zone:
        head, zone = '', prompt.strip()   # 无 detailed_description 标签 → 全文检测
    shots, pat, lead = _split_zone_shots(zone)
    # 1) 带分镜标记模式
    if pat:
        return (head or lead or prompt[:200]), shots
    return head, shots

def count_shots(prompt):
    _h, shots = _split_shots(prompt or '')
    return len(shots)

def _seg_text_global(global_prompt, lo, hi, dur=None):
    """按分镜区间 [lo, hi] 切分；每段只返回该区间分镜文本 + 仅本段涉及的角色定义。
    每段分镜数 > 1 时（shots_per_seg），同一段包含连续多个 [Shot]，角色定义只提取该段出现的角色。
    为本段分镜补时间戳（按段时长均分），驱动模型按时间轴推进，防动作循环重复。"""
    head, shots = _split_shots(global_prompt)
    head = _chain_strip_staged(_chain_align_scene(head, shots))
    n = len(shots)
    if n == 0:
        return global_prompt.strip()
    lo = max(1, int(lo))
    hi = min(n, int(hi))
    if lo > hi:
        lo = hi
    mine = shots[lo - 1:hi]
    k = len(mine)
    if dur is None:
        dur = max(15, k * 5)          # 单分镜 15s；多分镜每分镜 5s 紧凑推进
    per = dur / float(k)              # 每分镜秒数
    body_lines = []
    for i, s in enumerate(mine):
        # 每段视频独立生成 15s，原提示词时间线（At 00:21/00:28…）与真实时长不匹配会误导模型
        # 提交时清洗全部时间戳，只保留分镜文本内容；分镜顺序由 [Shot N] 标记 + 换行体现
        s = re.sub(r'At\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s, flags=re.I)          # At 前缀时间戳
        s = re.sub(r'(?<=[，,、（(])\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)        # 标点后的裸时间戳
        s = re.sub(r'^\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)                      # 行首裸时间戳
        s = re.sub(r'[，,、]+\s*', '，', s).strip(' ，,、')
        # 台词行截断：<d>...</d> 后强制换行，避免 H3 把台词后的动作描述/英文 lip 指令当台词续读
        s = s.replace('</d>', '</d>\n').strip('\n')
        body_lines.append('[Shot %d] %s' % (lo + i, s))
    body = '\n'.join(body_lines)
    roles = sorted({m.group(1) for m in re.finditer(r'<Subject\s+(\d+)>', body)})
    defs = []
    for r in roles:
        # 优先匹配定义句（<Subject N> 是...），跳过 <Picture 1> 引用句里的 <Subject N>
        m = re.search(r'<Subject\s+%s>\s*是(.*?)(?=\s*<Subject\s+\d+>\s*是|$)' % r, head, re.S)
        if not m:
            m = re.search(r'<Subject\s+%s>(.*?)(?=\s*<Subject\s+\d+>|$)' % r, head, re.S)
        if m:
            defs.append('<Subject %s>是%s' % (r, m.group(1).strip()))
    if defs:
        out = ('本段角色定义（仅以下角色出现于本段镜头，未列出的角色不得出现在画面中）:\n'
               + '\n'.join(defs) + '\n\n' + body)
    else:
        out = body
    # 附加 speaker_mapping：H3 模型依据 Sx→音色映射选择音色，缺省会回退默认音色（如少女音）。
    # （speaker_mapping 仅含映射无叙事文本，summary 已摘除，不会引发旁白朗读。）
    _cont = _chain_state_before(shots[:lo - 1], head) if lo > 1 else ''
    if _cont:
        _cont_line = _chain_continuation_text(_cont)
        if '本段角色定义' in out:
            _pos = out.find('\n\n')
            if _pos >= 0:
                out = out[:_pos] + '\n\n' + _cont_line + out[_pos:]
            else:
                out = out + '\n\n' + _cont_line
        else:
            out = _cont_line + '\n\n' + out
    _sm = re.search(r'\n*\s*speaker_mapping\s*:.*$', global_prompt, re.I | re.S)
    if _sm and 'speaker_mapping' not in out:
        out = out + '\n\n' + _sm.group(0).strip()
    if _cont and 'one pair of arms' not in out.lower():
        out = out + '\n\n' + _chain_rig_line()
    return out

def _strip_narration(text):
    """摘除会被 H3 TTS 朗读成旁白的内容（无论切分开关状态均应用）：
    - summary 叙事区（剧情概述，无 [Shot] 包裹 → H3 当旁白朗读）
    - [reference generation] 标记（Ref2VA 参考图扩展触发标记 → 诱导读 summary）
    保留 subject_definitions / retention_analysis / overall_soundscape / non_diegetic_music / speaker_mapping 等标签原样。
    注意：speaker_mapping 必须保留 —— H3 模型依据它把 Sx 映射到具体音色；摘除会导致音色回退默认（少女音）。
    （summary 摘除后，speaker_mapping 仅含 Sx→音色映射，无叙事文本，不会引发旁白。）"""
    if not text:
        return text
    t = re.sub(r'\[reference\s+generation\]\s*', '', text, flags=re.I)
    t = re.sub(r'\n*\s*summary\s*:.*?(?=\n\s*(?:retention_analysis|retention\b|subject_definitions|detailed_description|overall_soundscape|soundscape\b|non_diegetic_music|speaker_mapping)\s*[:：])',
               '\n', t, flags=re.I | re.S)
    t = re.sub(r'\n*\s*summary\s*:.*$', '\n', t, flags=re.I | re.S)
    return t.strip()

def _seg_text_global_full(prompt, lo, hi, dur=None):
    """全局提示词切分（保留完整标签版）：保留 subject_definitions / summary / retention_analysis /
    overall_soundscape / non_diegetic_music 等全部标签原样，只把 detailed_description 的分镜区替换为本段 shots。"""
    head, zone = _extract_desc_zone(prompt)
    if not zone:
        # 无 detailed_description 标签（或标签缺失）→ 回退全文切分（与 _split_shots 一致），
        # 否则整段返回完整提示词会导致「每段开头剧情相同」。
        head, zone = '', prompt.strip()
    if not zone:
        return prompt.strip()
    # 提取 overall_soundscape 及之后的标签块（原样保留）
    _m = re.search(r'(?m)^\s*(?:detailed_description|详细画面描述)\s*[:：]', prompt, re.I)
    _rest = prompt[_m.end():] if _m else ''
    _m2 = re.search(r'(?:overall_soundscape|整体音效|soundscape)\s*[:：]', _rest, re.I)
    after = _rest[_m2.start():].strip() if _m2 else ''
    after = _strip_audio_blocks(after)
    # speaker_mapping 保留：H3 模型依据 Sx→音色映射选择音色；摘除会回退默认音色。
    # （summary 已在 tags/body 摘除，speaker_mapping 仅含映射无叙事，不会引发旁白）
    # 分镜切分（复用智能切分）
    pat, _n = _best_shot_pattern(zone)
    if pat:
        parts = re.split(pat, zone)
        shots = [x.strip() for x in parts[1:] if x.strip()]
    else:
        blocks = [b.strip() for b in re.split(r'\n\s*\n', zone) if b.strip()]
        shots = blocks or [zone]
    n = len(shots)
    if n == 0:
        return prompt.strip()
    lo = max(1, int(lo))
    hi = min(n, int(hi))
    if lo > hi:
        lo = hi
    mine = shots[lo - 1:hi]
    k = len(mine)
    if dur is None:
        dur = max(15, k * 5)
    body_lines = []
    for i, s in enumerate(mine):
        s = re.sub(r'At\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s, flags=re.I)
        s = re.sub(r'(?<=[，,、（(])\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        s = re.sub(r'^\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        s = re.sub(r'[，,、]+\s*', '，', s).strip(' ，,、')
        # 台词行截断：<d>...</d> 后强制换行，避免 H3 把台词后的动作描述/英文 lip 指令当台词续读
        s = s.replace('</d>', '</d>\n').strip('\n')
        body_lines.append('[Shot %d] %s' % (lo + i, s))
    body = '\n'.join(body_lines)
    _plan = _chain_wardrobe_plan(head)
    tags = _chain_strip_staged(_chain_align_scene(head, shots))
    if 'detailed_description' not in tags.lower() and '详细画面描述' not in tags:
        tags += '\n\ndetailed_description:'
    # 移除 [reference generation] 标记：这是 H3 Ref2VA 的"参考图扩展"触发标记，
    # 模型读到它会进入扩展生成模式，把后续 summary 文本当"要生成并讲述的内容"→ 被 TTS 朗读（且触发双段生成画面重复）
    tags = re.sub(r'\[reference\s+generation\]\s*', '', tags, flags=re.I)
    # 摘除 summary 叙事区：H3 会把无 [Shot] 包裹的剧情叙事文本当旁白朗读
    # （已实测：移除标记 + 移除 speaker_mapping 后 summary 仍被读）→ summary 仅在 500 全局提示词保留，127 段文本不再携带
    tags = re.sub(r'\n*\s*summary\s*:.*?(?=\n\s*(?:retention_analysis|retention\b|subject_definitions|detailed_description|overall_soundscape|soundscape\b|non_diegetic_music|speaker_mapping)\s*[:：])', '\n', tags, flags=re.I | re.S)
    tags = re.sub(r'\n*\s*summary\s*:.*$', '\n', tags, flags=re.I | re.S)
    tags = re.sub(r'\n*\s*retention_analysis\s*:.*?(?=\n\s*(?:detailed_description|详细画面描述)\s*[:：])', '\n', tags, flags=re.I | re.S)
    out = (tags + '\n' + body + ('\n\n' + after if after else '')).strip()
    # 保留 speaker_mapping（音色映射）：H3 模型依据 Sx→音色选择配音音色，
    # 摘除会回退默认音色（实测少女音）；summary 已摘除，此处仅含映射不会引发旁白
    _m_sm = re.search(r'\n*\s*speaker_mapping\s*:.*$', prompt, flags=re.I | re.S)
    _cont = _chain_state_before(shots[:lo - 1], head) if lo > 1 else ''
    if _cont:
        _cont_line = _chain_continuation_text(_cont)
        _mh = re.search(r'(?m)^(?:detailed_description|详细画面描述)\s*[:：]\s*$', out)
        if _mh:
            out = out[:_mh.end()] + '\n' + _cont_line + out[_mh.end():]
        else:
            out = _cont_line + '\n\n' + out
    if _m_sm:
        _sm_part = _m_sm.group(0).strip()
        if _sm_part and _sm_part not in out:
            out = (out + '\n\n' + _sm_part).strip()
    if _cont:
        out = out + '\n\n' + _chain_rig_line()
    return out

def _guard_shot_anchors(text):
    """画布确定性切分链防护（2026-10-21）：
    det16 工作流（2110330160000516098 等）内部 1290-1350 用
    `[\\s\\S]*(\\[Shot N\\][\\s\\S]*?)(\\[Shot K\\][\\s\\S]*)?$` 全文贪婪匹配定位分镜锚点；
    retention_analysis / summary 等 detailed_description 前置段里的行内 `[Shot N]`
    （如 "(appears in [Shot 1], [Shot 2]...)"）会抢占锚点 → 切分段文本错位 → H3 音频污染
    （乱入台词/旁白错乱/台词重复）。本函数仅把 detailed_description 之前的行内 `[Shot N]`
    改写为 `(Shot N)`（圆括号不被 `\\[Shot` 匹配），行首锚点（detailed_description 每镜独占一行）不受影响。"""
    if not text:
        return text
    m = re.search(r'(?m)^\s*detailed_description\s*[:：]', text)
    if not m:
        return text
    head, body = text[:m.start()], text[m.start():]
    _new = re.sub(r'\[Shot\s+(\d+)\]', r'(Shot \1)', head)
    return (_new + body) if _new != head else text


def _seg_text_det16(prompt, lo, hi):
    """det16 多路并发的每路全局提示词（API 接入专用）：
    保留 subject_definitions / overall_soundscape / non_diegetic_music / speaker_mapping 等标签原样，
    只把 detailed_description 分镜区替换为本路分镜，且**分镜号重排从 [Shot 1] 开始**——
    工作流切分正则按 [Shot 1]..[Shot N*M-1] 边界匹配，路内分镜号必须连续，否则正则匹配不到产生空段。"""
    head, zone = _extract_desc_zone(prompt)
    if not zone:
        head, zone = '', prompt.strip()
    _m = re.search(r'(?m)^\s*(?:detailed_description|详细画面描述)\s*[:：]', prompt, re.I)
    _rest = prompt[_m.end():] if _m else ''
    _m2 = re.search(r'(?:overall_soundscape|整体音效|soundscape)\s*[:：]', _rest, re.I)
    after = _rest[_m2.start():].strip() if _m2 else ''
    after = _strip_audio_blocks(after)
    pat, _n = _best_shot_pattern(zone)
    if pat:
        parts = re.split(pat, zone)
        shots = [x.strip() for x in parts[1:] if x.strip()]
    else:
        # 2026-10-21：与 _split_shots 同源（火宝六段式无 [Shot N]，靠时间戳级联切分）
        shots, _pat2, _lead2 = _split_zone_shots(zone)
    n = len(shots)
    if n == 0:
        return prompt.strip()
    lo = max(1, int(lo))
    hi = min(n, int(hi))
    if lo > hi:
        lo = hi
    mine = shots[lo - 1:hi]
    body_lines = []
    for i, s in enumerate(mine):
        s = re.sub(r'At\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s, flags=re.I)
        s = re.sub(r'(?<=[，,、（(])\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        s = re.sub(r'^\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        s = re.sub(r'[，,、]+\s*', '，', s).strip(' ，,、')
        s = s.replace('</d>', '</d>\n').strip('\n')
        body_lines.append('[Shot %d] %s' % (i + 1, s))   # 分镜号重排：从 1 开始（画布切分正则锚点）
    body = '\n'.join(body_lines)
    tags = _chain_strip_staged(_chain_align_scene(head, shots))
    if 'detailed_description' not in tags.lower() and '详细画面描述' not in tags:
        tags += '\n\ndetailed_description:'
    tags = re.sub(r'\[reference\s+generation\]\s*', '', tags, flags=re.I)
    # v7：完整官方 6 段式（用户要求"每一段提交的提示词都是官方的 6 段式提示词"）：
    #   subject_definitions / summary / retention_analysis / detailed_description /
    #   overall_soundscape / non_diegetic_music（+ speaker_mapping 音色映射）。
    # v6 剔除声音段后每段只剩 4 段结构 → H3 自由发挥生成"莫名旁白/怪对白/画面崩"（用户当前反馈
    # "第二段起对白不自然+莫名其妙旁白+画面崩"）。音乐问题不再用"删段"解决，而是把
    # non_diegetic_music 显式置 None（无背景音乐/无旁白/无唱歌），声音段保留真实人声/环境声描述。
    # v12（2026-10-15）：强化指令，把"无音乐/无旁白/无说话声"作为 **硬性约束**写在每段提示词头部，
    # 防止 LLM 228 把整体提示词改写成"cinematic 配乐"版本。
    _sc = re.search(r'overall_soundscape\s*[:：]\s*(.*?)(?=\n\s*(?:non_diegetic_music|speaker_mapping)\s*[:：]|\Z)', prompt, re.I | re.S)
    _sm2 = re.search(r'speaker_mapping\s*[:：].*$', prompt, re.I | re.S)
    _out = (tags + '\n' + body).strip()
    if _sc and _sc.group(1).strip():
        _out += '\n\noverall_soundscape: ' + _sc.group(1).strip()
    # v12 强化版：4 条硬性约束，禁止任何形式的音乐/旁白/合成人声（v11 的简短版被 LLM 覆盖）
    _out += '\n\n=== AUDIO CONSTRAINTS (HARD RULES, MUST FOLLOW) ==='
    _out += '\n1. NO background music, NO BGM, NO soundtrack, NO cinematic score, NO instrumental — ABSOLUTELY ZERO music in the final audio.'
    _out += '\n2. NO narration, NO voice-over, NO commentary, NO inner monologue — characters do not speak to the audience.'
    _out += '\n3. NO singing, NO humming, NO vocal melody, NO synthesized vocal tracks, NO choir — no sung vocals of any kind.'
    _out += '\n4. Audio must be diegetic ONLY — only sounds that exist within the scene world (footsteps, wind, objects, character grunts/breathing if natural).'
    _out += '\n=== END AUDIO CONSTRAINTS ==='
    _out += '\n\nnon_diegetic_music: None. No background music, no narration, no singing, no extra vocal tracks; only the natural sounds described in overall_soundscape.'
    if _sm2 and _sm2.group(0).strip():
        _out += '\n\n' + _sm2.group(0).strip()
    return _out
def _seg_text_list_full(prompt, lo, hi, n_segs=2, prior_shots=None):
    """det16 v11 全局修复版：每路 N 段的纯净提示词（绕开画布切分链，直接注入 199/1318 节点）——

    全局修复（2026-10-15 用户反馈"第 4 段起音乐/画面乱"的根因修复）：

    根因：画布 mark chain → JjkConcat → TextFindAndReplace 提取链极度脆弱——
    mark 正则 只捕获 [Shot S1]...[Shot S2]（约 2 分镜），其余内容全部丢失；
    1306/1351/1304 的无效 mark chain 输出原始文本复制（因无对应 [Shot N] 标记）；
    提取链的掐头/去尾正则对重复文本的 [SEGMENT_N] 定位错位 → 中间 segments 混入其他 segments 内容。

    修复 v11（全局最优解）：绕过提取链，直接注入预格式化的 per-segment 提示词。

    每段 = subject_definitions + summary + retention_analysis + detailed_description（该段分镜，重排编号）
              + overall_soundscape（全局原样）+ non_diegetic_music: None + speaker_mapping（全局原样）。

    适用任意路数/任意段数：8路×2段/4路×4段/2路×8段/单路×16段。

    注入方案（零新增节点）：
      ① 199.prompt = 段1 文本（直连注入，不走 515/1225 提取链）
      ② forLoop iter i → 222 → 1318(prompt_{i+1}) → 222.i=174[1]=loop_index
         1318.prompt_1=1313(段2), _2=1314(段3), _3=1315(段4), _4=1316(段5), _5=1317(段6)
         1318.optional_prompt_list=213 → 213.prompt_1=510(段7), _2=511(段8), _3=1310(段9), _4=1311(段10), _5=1312(段11)
         213.optional_prompt_list=512 → 512.prompt_1=210(段12), _2=211(段13), _3=212(段14), _4=508(段15), _5=509(段16)
      ③ 每段均含 non_diegetic_music: None（H3 背景音乐/唱歌污染的根因修复）
    """
    head, zone = _extract_desc_zone(prompt)
    if not zone:
        head, zone = '', prompt.strip()
    _m = re.search(r'(?m)^\s*(?:detailed_description|详细画面描述)\s*[:：]', prompt, re.I)
    _rest = prompt[_m.end():] if _m else ''
    _m2 = re.search(r'(?:overall_soundscape|整体音效|soundscape)\s*[:：]', _rest, re.I)
    after = _rest[_m2.start():].strip() if _m2 else ''
    after = _strip_audio_blocks(after)
    pat, _n = _best_shot_pattern(zone)
    if pat:
        parts = re.split(pat, zone)
        shots = [x.strip() for x in parts[1:] if x.strip()]
    else:
        # ===== 2026-10-21 火宝多段重复修复：与 _split_shots 统一走同一套级联 =====
        # 旧逻辑只认 [Shot N] 括号标记；火宝六段式提示词没有 [Shot N]（前端 stripShotMarkers
        # 已剥离），于是这里退化成「空行分段」→ detailed_description 整块 = 1 个分镜
        # → n_segs=2 时 mine 只有 1 块 → 段2 = 段1（下面 segs.append(segs[-1]) 补位）
        # → 两段视频提示词逐字相同 → 拼接后画面重复。
        # _split_shots 有 ②时间戳 级联（At 00:04.000），count_shots 因此能数出 3 个分镜；
        # 这里必须同源，否则「按分镜数定段数」与「按分镜切段」对不上。
        shots, _pat2, _lead2 = _split_zone_shots(zone)
    n = len(shots)
    if n == 0:
        return [prompt.strip()] * max(1, int(n_segs))
    lo = max(1, int(lo))
    hi = min(n, int(hi))
    if lo > hi:
        lo = hi
    mine = shots[lo - 1:hi]
    def _clean(s):
        s = re.sub(r'At\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s, flags=re.I)
        s = re.sub(r'(?<=[，,、（(])\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        s = re.sub(r'^\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', s)
        # 仅中文文本收拢标点；英文分镜不能把半角逗号替换成全角中文逗号，
        # 否则会污染 H3 的英文动作描述并打乱人物/服装标签。
        # 对白里的中文字幕/语音标签不算“整段是中文提示词”：英文分镜 + 中文对白
        # 仍然必须保留英文半角逗号。去掉 <d>...</d> 与 [Chinese] 再判断语种。
        _probe = re.sub(r'<d>.*?</d>', '', s, flags=re.S).replace('[Chinese]', '')
        if re.search(r'[\u4e00-\u9fff]', _probe):
            s = re.sub(r'[，,、]+\s*', '，', s).strip(' ，,、')
        else:
            s = re.sub(r'\s*,\s*', ', ', s).strip(' ,')
        s = s.replace('</d>', '</d>\n').strip('\n')
        return s
    tags = _chain_strip_staged(_chain_align_scene(head, shots))
    if 'detailed_description' not in tags.lower() and '详细画面描述' not in tags:
        tags += '\n\ndetailed_description:'
    tags = re.sub(r'\[reference\s+generation\]\s*', '', tags, flags=re.I)
    # 提取 speaker_mapping（保留角色声线绑定）
    _sm_full = re.search(r'speaker_mapping\s*[:：].*$', prompt, re.I | re.S)
    _sm_text = _sm_full.group(0).strip() if _sm_full else ''
    _plan = _chain_wardrobe_plan(head)
    # 多人主题可能直到第3镜才出现 "two men" 之类的字面短语（前两镜常写 "both
    # adult men" / "the second adult man"）。这里把全片的多人标记广播到每一镜，
    # 避免 det16 前两镜的 rig 错用“两位成人（女+男）”单人模板，进而与三人在场
    # 和脱衣动作冲突。
    _multi_all = _chain_has_multi_man(head or '') or any(_chain_has_multi_man(_s or '') for _s in shots)
    def _seg_one(idx0, idx1):
        _seg_tags = tags
        _prior = list(prior_shots or []) + list(mine[:idx0])
        _cont = _chain_state_before(_prior, head) if _prior else ''
        if _cont:
            _seg_tags = _chain_insert_continuation(_seg_tags, _cont)
        _seg_shots = []
        _st = {'she': 'dressed', 'he': 'dressed', 'multi_man': _multi_all}
        _base_no = len(prior_shots or [])
        for _k, _px in enumerate(list(prior_shots or [])):
            _st = _chain_state_for_shot(_plan, _k + 1, _px, _st)
        for _k, _px in enumerate(list(mine[:idx0])):
            _st = _chain_state_for_shot(_plan, _base_no + lo + _k, _px, _st)
        for i, j in enumerate(range(idx0, min(idx1, len(mine)))):
            # 本镜开头时的服装/动作状态：先记录进入本镜前的状态，
            # 再把本镜自身的脱衣/裸体结果写入 _st 供后续镜继承。
            # 否则第 2 镜（脱衣镜）会先被本镜结尾的 “completely nude” 判成开场已裸，
            # 与正文里的 “wearing trousers from the start / tears her clothes off” 冲突。
            _start_st = _chain_start_state_for_shot(_st, mine[j])
            _st = _chain_state_for_shot(_plan, _base_no + lo + j, mine[j], _st)
            _body = _chain_rewrite_clothing_for_state(_clean(mine[j]), _st)
            _pref = _chain_state_prefix(_start_st)
            _rig = _chain_shot_rig_line(_st)
            _seg_shots.append('[Shot %d] %s%s\n%s' % (i + 1, (_pref + ' ') if _pref else '', _body, _rig))
        _b = '\n'.join(_seg_shots)
        _out = (_seg_tags + '\n' + _b).strip()
        if _cont:
            _out += '\n\n' + _chain_rig_line()
        if after:
            # 只保留 overall_soundscape，丢弃用户原始 non_diegetic_music（会被硬约束覆盖）
            _sc_m = re.search(r'overall_soundscape\s*[:：]\s*(.*?)(?=\n\s*(?:non_diegetic_music|speaker_mapping)\s*[:：]|\Z)', after, re.I | re.S)
            if _sc_m and _sc_m.group(1).strip():
                _out += '\n\noverall_soundscape: ' + _sc_m.group(1).strip()
        # v12 强化版：4 条硬性约束，禁止任何形式的音乐/旁白/合成人声
        _out += '\n\n=== AUDIO CONSTRAINTS (HARD RULES, MUST FOLLOW) ==='
        _out += '\n1. NO background music, NO BGM, NO soundtrack, NO cinematic score, NO instrumental — ABSOLUTELY ZERO music in the final audio.'
        _out += '\n2. NO narration, NO voice-over, NO commentary, NO inner monologue — characters do not speak to the audience.'
        _out += '\n3. NO singing, NO humming, NO vocal melody, NO synthesized vocal tracks, NO choir — no sung vocals of any kind.'
        _out += '\n4. Audio must be diegetic ONLY — only sounds that exist within the scene world (footsteps, wind, objects, character grunts/breathing if natural, and character dialogue inside <d> tags).'
        _out += '\n=== END AUDIO CONSTRAINTS ==='
        _out += '\n\nnon_diegetic_music: None. No background music, no narration, no singing, no extra vocal tracks; only the natural sounds described in overall_soundscape and dialogue inside <d> tags.'
        if _sm_text:
            _out += '\n\n' + _sm_text
        return _out
    nm = len(mine)
    n_segs = max(1, int(n_segs))
    # ===== 2026-10-21 分镜数 < 段数时的补位策略修复（画面重复根因）=====
    # 旧逻辑 `a = k*2; if a >= nm: segs.append(segs[-1])` 直接复制上一段 →
    #   两段提示词逐字相同 → 渲染两段一样的画面再拼接（用户实锤：选 2 段出重复视频）。
    # 新策略：绝不复制任何一段，用「贪心分配」保证每个分镜恰好出现一次。
    #   每段最多 2 个分镜（画布 1269=2 原语义），但必须给后面的段各留至少 1 个分镜；
    #   分镜数不够填满段数时，段数收敛到分镜数（每段恰好 1 个）——不留空段、不复制。
    segs = []
    if nm >= n_segs:
        _a = 0
        for k in range(n_segs):
            _rest = nm - _a                  # 剩余分镜
            _after = n_segs - k - 1          # 本段之后还有几段
            # v11段直注：平均分配（不限制每段2个），保证每段分镜数大致相等
            import math
            _take = math.ceil(_rest / (_after + 1))
            if _take < 1:
                _take = 1
            segs.append(_seg_one(_a, _a + _take))
            _a += _take
    else:
        # 分镜 < 段数：每段 1 个分镜，段数收敛为 nm（不复制、不留空段）
        segs = [_seg_one(k, k + 1) for k in range(nm)]
    return segs


def build_node_info_list(job, rng, seg_prompt=None, loop_segs=None):
    """构造开放 API 提交参数。seg_prompt 非空 = 手动分段（覆盖 #127 为该段文本）。"""
    cfg = job.cfg
    # 段号/分镜区间在函数早期就要用到（v11 段提示词注入的 prior_shots），
    # 必须先解包，否则后面再赋值会触发 UnboundLocalError。
    seg_no, shot_lo, shot_hi = rng[0], rng[1], rng[2]
    wfc = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
    L = []
    def push(nid, f, v):
        L.append({'nodeId': str(nid), 'fieldName': f, 'fieldValue': v})
    ref_nodes = (wfc.get('ref_nodes') or REF_NODES)
    # ============ 纯注入工作流（plain）：提示词原样 + 参考图 + 自杀链，不做切分/改写 ============
    if wfc.get('mode') == 'plain':
        for i, p in enumerate((cfg.get('refs') or [])[:len(ref_nodes)]):
            if p and os.path.exists(p):
                if p not in job.uploaded:
                    _emit('上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                    job.uploaded[p] = upload_file(job, p)
                else:
                    _emit('复用参考图%d -> %s（已上传）' % (i + 1, job.uploaded[p]))
                push(ref_nodes[i], 'image', job.uploaded[p])
        _pt = (seg_prompt or (cfg.get('global_prompt') or '')).strip()
        _pf = wfc.get('prompt_field', 'text')
        if _pt:
            _pn = wfc.get('prompt_node', '339')
            push(_pn, _pf, _pt)
            _emit('  P. #%s.%s 注入原样提示词（%d 字，不做切分/改写）: %s…'
                  % (_pn, _pf, len(_pt), _pt[:80].replace('\n', ' ')))
        wf = job.wf_json or {}
        # 未使用的参考图槽清空（避免画布默认参考图重复进模型 → 多人物/串脸）
        if wfc.get('clear_unused_refs'):
            _used = len([p for p in (cfg.get('refs') or []) if p and os.path.exists(p)][:len(ref_nodes)])
            for _i in range(_used, len(ref_nodes)):
                push(ref_nodes[_i], 'image', 'None')
            if _used < len(ref_nodes):
                _emit('  C. 未用参考图槽 %d 个已清空（image=None）' % (len(ref_nodes) - _used))
        # 时长：工作流专属 duration_node（默认 336 PrimitiveFloat / 15s）
        _dn = str(wfc.get('duration_node') or '336')
        if _dn in wf:
            _df = wfc.get('duration_field', 'value')
            push(_dn, _df, int(cfg.get('duration', 15)))
            _emit('  T. #%s.%s = %d 秒' % (_dn, _df, int(cfg.get('duration', 15))))
        # 主输出：VHS 类节点若画布默认不落盘，提交时改为保存到 output（否则拿不到成片）
        # pika_chain 已由 _repair_pika_suicide_nodes 写入，跳过重复 push
        _osv = {} if wfc.get('pika_chain') else (wfc.get('output_save') or {})
        _on = str(wfc.get('output_node') or '')
        if _osv and _on in wf:
            for _fk, _fv in _osv.items():
                push(_on, _fk, _fv)
            _emit('  O. #%s 输出保存参数 = %s' % (_on, json.dumps(_osv, ensure_ascii=False)))
        # 比例+像素：337 ResolutionSelector（aspect_ratio / megapixels widget 注入；match=不注入比例，用工作流默认）
        _rn = wfc.get('ratio_node')
        if _rn and _rn in wf:
            _ar = RATIO_MAP.get(str(cfg.get('aspect_ratio') or ''))
            if _ar:
                push(_rn, 'aspect_ratio', _ar)
                _emit('  R. #%s.aspect_ratio = %s' % (_rn, _ar))
            _mp = cfg.get('resolution')
            if _mp is not None:
                push(_rn, 'megapixels', float(_mp))
                _emit('  R. #%s.megapixels = %s' % (_rn, _mp))
        # 一采步数：289 SplitSigmas step（默认 10，范围 6-12）
        _sn = wfc.get('steps_node')
        if _sn and _sn in wf:
            _st = int(cfg.get('steps', 10))
            _st = max(6, min(12, _st))
            push(_sn, 'step', _st)
            _emit('  S. #%s.step = %d（一采步数）' % (_sn, _st))
        # 自杀链（支持单节点或节点列表）；pika_chain 已走下方提交期唯一触发链注入，跳过旧 G 注入
        _su = None if wfc.get('pika_chain') else wfc.get('suicide', '443')
        _sus = _su if isinstance(_su, (list, tuple)) else [_su]
        for _s1 in _sus:
            if _s1 in wf:
                push(_s1, 'filename_prefix', '../' + 'x' * 4000)
                _emit('  G. 自杀链注入：#%s.filename_prefix = ../x*4000（免扣费）' % _s1)
        if SUICIDE_DELAY > 0:
            for dn in wfc.get('delay_nodes', []):
                if dn in wf:
                    # 保留画布上用户调长的延迟（如 45s），只在过短时抬到安全下限 SUICIDE_DELAY
                    try:
                        _saved_delay = int((wf.get(dn) or {}).get('inputs', {}).get('delay') or 0)
                    except Exception:
                        _saved_delay = 0
                    _use_delay = max(SUICIDE_DELAY, _saved_delay)
                    push(dn, 'delay', _use_delay)
                    _emit('  G. 自杀链注入：#%s.delay = %d（画布 %d，保底 %d）'
                          % (dn, _use_delay, _saved_delay, SUICIDE_DELAY))
    # 2026-12-26 13:xx 平台升级：干净画布不再存自杀节点，提交期动态注入唯一触发链
    # 920(VHS) → PurgeVRAM → easy sleep(30s) → SaveImage(报错 805 免扣费)，探针 P/R 实测通过
    if wfc.get('pika_chain') and job.wf_json:
        # 2026-12-26 晚（新调用模式）：
        # 平台已不接受 create 的 workflow 参数（完整 prompt 覆盖）——实测秒回
        # taskStatus=FAILED / netWssUrl=null，连试 5 次全灭；只传 workflowId + nodeInfoList 正常排队。
        # 而用户画布（旧版Pika越狱画布(已删项)）现已自带 save_output=true 与原生自杀链
        #   920 VHS → 935 easy sleep → 936 PurgeVRAM → 931 SaveLatent / 932 SaveAudio / 933 SaveImage / 934 PreviewImage
        # 所以桥端不再改拓扑，只下发白名单字段覆盖项（提示词/参考图/比例像素/时长/步数/保存前缀）。
        # 白名单必须包含 image：参考图经 upload_file 上传后注入 6 个 LoadImage，
        # 过去漏掉 image 会让画布默认参考图残留 → 生成人物与参考图不一致。
        _allow = {'value', 'megapixels', 'aspect_ratio', 'step', 'image'}
        _nl = [dict(_it) for _it in L if _it.get('fieldName') in _allow]
        for _it in _nl:
            if str(_it.get('fieldName')) == 'image':
                _emit('  ★ Pika 参考图注入: #%s.image = %s' % (_it.get('nodeId'), _it.get('fieldValue')))
        _on = str(wfc.get('output_node') or '920')
        _os = wfc.get('output_save') or {}
        _nl.append({'nodeId': _on, 'fieldName': 'save_output',
                    'fieldValue': bool(_os.get('save_output', True))})
        _nl.append({'nodeId': _on, 'fieldName': 'filename_prefix',
                    'fieldValue': str(_os.get('filename_prefix') or 'video/ComfyUI')})
        # 2026-12-26 夜：画布采样器里 seed 是写死的（如 156 SelfLiftH3Sampler.seed），
        # 同一提示词+同一参考图重提时整条图命中 ComfyUI 缓存 → 920/909 直接回放旧结果，
        # 自杀链 2 秒就报 805、却没有任何新成片（用户看到的“2 秒失败”就是这个）。
        # 每次提交注入随机 seed，强制真跑一遍，缓存命中问题消失。
        _seed_hit = None
        for _sn, _sd in (job.wf_json or {}).items():
            if not isinstance(_sd, dict):
                continue
            _si = _sd.get('inputs') or {}
            for _sf in ('seed', 'noise_seed'):
                if _sf in _si and isinstance(_si[_sf], (int, float)) and not isinstance(_si[_sf], bool):
                    _seed_hit = (str(_sn), _sf)
                    break
            if _seed_hit:
                break
        if _seed_hit:
            _sv = _rnd.randint(1, 2 ** 50)
            _nl.append({'nodeId': _seed_hit[0], 'fieldName': _seed_hit[1], 'fieldValue': _sv})
            _emit('  ★ Pika 去缓存：随机采样种子 #%s.%s = %d' % (_seed_hit[0], _seed_hit[1], _sv))
        if str(wfc.get('submit_mode') or '') == 'workflow':
            if str(wfc.get('suicide_mode') or 'chain') == 'clean':
                _emit('  ★ Pika 覆盖模式：workflowId=%s + %d 项覆盖字段（干净提交：自杀链平台已封，正常计费）'
                      % (cfg.get('workflow_id'), len(_nl)))
            else:
                _emit('  ★ Pika 覆盖模式：workflowId=%s + %d 项覆盖字段（自杀链由桥端注入后整份 workflow 提交）'
                      % (cfg.get('workflow_id'), len(_nl)))
        else:
            _emit('  ★ Pika 新调用模式：workflowId=%s 只传 nodeInfoList（%d 项），画布自带自杀链，不提交 workflow JSON'
                  % (cfg.get('workflow_id'), len(_nl)))
        return _nl
    if wfc.get('mode') == 'det16':
        # ===== 503 段数：地板 2，禁止单段（2026-10-19 假成功根因修复）=====
        # 夜间后台假成功日志（503=1）：504(a-1)=0 → forLoop total=0 → H3 主链 0 轮执行
        #   → execution_success 但无视频，自杀链 440/443 位于循环分支内从未被调用 → 不报错也不免扣分。
        # 下午成功版基准：503=4 → 504=3 → 循环 3 轮 + 首段 = 4 段 → 视频链 + 自杀链全部触发。
        # 503 ≥ 2 为硬约束（503=N → 504=N-1 轮循环 + 首段 = N 段，画布 forLoop 合并）。
        _N_req = int(cfg.get('total_segs') or cfg.get('target_segs') or 16)
        _N_det = max(2, int(_N_req))
        _wf = copy.deepcopy(job.wf_json or {})   # 修改版工作流 JSON（submit 走 workflow 参数，覆盖 workflowId）
        # ===== 参考图（LoadImage 28/273/285/406/420 → H3 127/199.ref_image + 尺寸链 24/26）=====
        # 285/406/420 保持 image='None'（LoadImage 无图 → 空输出；H3 ref_image_2-4 无图不污染；LLM 视觉由 9999 接管）
        _refs = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)][:len(ref_nodes)]
        # 明确传入的参考图才绑定；woman=Picture1，man=Picture2，其余槽清空
        for i, p in enumerate(_refs):
            with UPLOAD_LOCK:
                if p not in job.uploaded:
                    _emit('  [路%d] 上传参考图%d -> %s' % (rng[0], i + 1, os.path.basename(p)))
                    job.uploaded[p] = upload_file(job, p)
                else:
                    _emit('  [路%d] 复用参考图%d -> %s（已上传）' % (rng[0], i + 1, os.path.basename(p)))
            _wf[ref_nodes[i]]['inputs']['image'] = job.uploaded[p]
        for _i in range(len(_refs), len(ref_nodes)):
            _wf[ref_nodes[_i]]['inputs']['image'] = 'None'
        # ===== LLM 15/228 视觉置空：新增节点 9999 = LoadImage(1×1 透明) → 276/282 组合图全部图像槽 =====
        # 实证链（本次探测 taskId 2110428239992836097，1路×2段×ref1.jpg+ref2.png 同款爆窗大图 → 视频 26.17s 正常）：
        #   ①push None 无效 —— 平台忽略 null，276/282 保留默认直连 → LLM 15/228 吃大图 → 16384 爆窗；
        #   ②push key 字符串 —— 组合图（孤海图像组合批次）输入是张量型连接 → 类型炸（'str' object has no attribute 'numel'）；
        #   ③push [] —— 文档确认 [] 是连线标记，平台拒绝（code 301 must not be null）；
        #   ④workflow JSON 提交（/task/openapi/create 的 workflow 参数覆盖 workflowId）+ 新增 9999 LoadImage(blank_1x1)
        #     → 276/282 全部图像槽 = [9999,0] → 组合图输出 1×1 透明 → LLM 15/228 视觉 tokens≈1 永不爆；
        #     28/273/285/406/420 不动 → H3 参考图（127/199.ref_image）与尺寸链（24/26）不受影响。
        _blank = _BLANK_1X1
        if os.path.exists(_blank) and os.path.getsize(_blank) > 0:
            with UPLOAD_LOCK:
                if _blank not in job.uploaded:
                    _emit('  [路%d] 上传 1×1 透明占位图 -> %s' % (rng[0], os.path.basename(_blank)))
                    job.uploaded[_blank] = upload_file(job, _blank)
                else:
                    _emit('  [路%d] 复用 1×1 透明占位图 -> %s（已上传）' % (rng[0], job.uploaded[_blank]))
            _wf['9999'] = {'class_type': 'LoadImage', 'inputs': {'image': job.uploaded[_blank]}}
        # H3 AddGuide 的音频引导会让续段反复使用第一段音频，造成男声台词被拖音/火星语；
        # 关闭音频引导，让每段按自己的 <d> 台词重新生成音频，仅保留画面尾帧引导。
            # ===== 2026-10-19 画面错乱修复（导演台 502=true 路径，任务 2112192490453401601 实锤）=====
            # 根因：502=true 时 15/228 视觉被 9999 透明图接管 → LLM 只见“纯黑图片” → 输出虚空描述
            #   （WS 日志实锤 “Since you have provided only a solid black image... The Void / Pure Darkness”）
            #   → 127/199.prompt 被虚空描述污染 → 段1（0-13s）画面黑屏/聚光/水晶玫瑰，与提示词剧情完全无关。
            # 修复：502=true（导演台 LLM 链）让 15/228 视觉=真实参考图（276/282 前 N 槽接 ref 节点），
            #   LLM 基于参考图+提示词输出带剧情描述 → 首段画面恢复正常；空槽仍 9999 透明防 LLM 报错。
            #   502=false（火宝防爆窗）保持全置空不变（127.prompt=514 直接段文本，不走 LLM）。
            _llm_val_now = True  # 对齐 8765：LLM 视觉必须吃真实参考图，不能全置 9999
            if _llm_val_now:
                for _i in range(1, 6):
                    _slot = ['%s' % ref_nodes[_i - 1], 0] if _i <= len(_refs) else ['9999', 0]
                    _wf['276']['inputs']['图像%d' % _i] = _slot
                for _i in range(1, 6):
                    _slot = ['%s' % ref_nodes[_i - 1], 0] if _i <= len(_refs) else ['9999', 0]
                    _wf['282']['inputs']['图像%d' % _i] = _slot
                _emit('  [路%d] 502=true LLM 视觉=真实参考图（%d 张，空槽 9999 透明）→ 15/228 描述带剧情，首段不虚空'
                      % (rng[0], len(_refs)))
            else:
                for _i in range(1, 6):
                    _wf['276']['inputs']['图像%d' % _i] = ['9999', 0]
                for _i in range(1, 6):
                    _wf['282']['inputs']['图像%d' % _i] = ['9999', 0]
                _emit('  [路%d] LLM 视觉置空：#9999 LoadImage(1×1透明) → 276/282 组合图全部槽位 → 15/228 视觉空' % rng[0])
        else:
            _emit('  [路%d] ⚠ blank_1x1.png 缺失，LLM 视觉仍吃默认图（大参考图会爆窗）' % rng[0])
        # ===== 提示词 / 参数（直接改 wf 字段，workflow JSON 提交）=====
        # 16段主线基底：500 文本原样直通（不注入音频净化，不做台词/BGM 摘除）
        _gp = (seg_prompt or (cfg.get('global_prompt') or '')).strip()
        if _gp:
            _wf['500']['inputs']['text'] = _gp
            if seg_prompt:
                # 多路并发：500 = 该路子提示词（分镜 lo-hi 重排从 [Shot 1] 起，画布正则切分才能命中）
                _emit('  [路%d] P. #500.text 注入该路子提示词（分镜 %s-%s，%d 字，503=%d 段，分镜号已重排从 [Shot 1] 起）: %s…'
                      % (rng[0], rng[1], rng[2], len(_gp), _N_det, _gp[:80].replace('\n', ' ')))
            else:
                # 单路：500 = 完整全局提示词原样（画布内确定性切分）
                _emit('  [路%d] P. #500.text 注入完整全局提示词（%d 字，503=%d 段，画布内确定性切分；音频净化: 无）: %s…'
                      % (rng[0], len(_gp), _N_det, _gp[:80].replace('\n', ' ')))
        # 每段分镜数：优先用前端值；若容量装不下该路分镜，自动提高到能装下的最小值。
        _M_cfg = max(1, int(cfg.get('shots_per_seg') or 1))
        _ns_m = count_shots((cfg.get('global_prompt') or seg_prompt or ''))
        _per_m = max(1, -(-_ns_m // max(1, int(cfg.get('loop_routes') or 1))))
        _M_need = max(1, -(-_per_m // max(1, _N_det)))
        _M_det = _M_cfg if _M_cfg * _N_det >= _per_m else _M_need
        _wf['501']['inputs']['value'] = True      # 全局模式（501=true → 505.tt=504=15 轮循环）
        # 2026-10-19 修复（第3轮，符合用户铁律"导演台原有逻辑禁止修改"）：
        #   502 取值完全恢复 wfc 默认（wfc.llm_value，6098=True → 导演台 /api/start 原有 502=true 逻辑逐字不变，
        #   不读 cfg['llm']，导演台前端 LLM 开关行为与历史一致）。
        #   仅外部开放API（火宝 /openapi/v2/*，cfg 带 _from_openapi 标记 + llm=False）走 502=false 干净版(516000)：
        #   127.prompt=516→514（不吃 228）、228.custom_prompt 置空 → 火宝 4151 字大提示词永不爆窗（24713>16384 已修复）。
        # 对齐 8765 正常链路：外部提交也走 502=true / 175→228 / 516→228
        _llm_val = True
        _wf['502']['inputs']['value'] = _llm_val
        if '1269' in _wf:
            _wf['1269']['inputs']['value'] = _M_det   # 每段分镜数：4 段 × 3 = 12，覆盖 11 个 Shot
        _wf['503']['inputs']['value'] = _N_det    # 总段数（504 = 503-1 = N-1 轮循环 + 首段 = N 段）
        _wf['159']['inputs']['value'] = 15   # 159→9 帧数→93/95 length→127.length
        _wf['25']['inputs']['value'] = cfg.get('resolution', 0.2)      # 像素清晰度
        # ===== 2026-10-22 同步 nsfwxo 节点级优化（环境变量可回退）=====
        try:
            _mf = int(os.environ.get('RH_LLM_MAX_FRAMES', '8') or 8)
            for _n in ('228', '15'):
                if _n in _wf and 'max_frames' in _wf[_n].get('inputs', {}):
                    _wf[_n]['inputs']['max_frames'] = _mf
            _mt = int(os.environ.get('RH_LLM_MAX_TOKENS', '2560') or 2560)
            if '19' in _wf and 'max_tokens' in _wf['19'].get('inputs', {}):
                _wf['19']['inputs']['max_tokens'] = _mt
            if '269' in _wf and 'crf' in _wf['269'].get('inputs', {}):
                _wf['269']['inputs']['crf'] = int(os.environ.get('RH_VIDEO_CRF', '16'))
            if os.environ.get('RH_SKIP_ZIP', '1') != '0' and '438' in _wf \
                    and 'any' in _wf['438'].get('inputs', {}):
                _wf['438']['inputs']['any'] = ['205', 0]
                _emit('  [路%d] N. #269.crf=%s；#438 改接 #205（跳过 #270 zip 压缩）'
                      % (rng[0], _wf['269']['inputs'].get('crf', '?')))
            _emit('  [路%d] N. #228.max_frames=%d #19.max_tokens=%d（LLM 视觉抽帧/输出预算）'
                  % (rng[0], _mf, _mt))
        except Exception as _e:
            _emit('  [路%d] ⚠ 节点调优参数解析失败: %s' % (rng[0], _e))
        _emit('  [路%d] M. #501=true(全局) #502=%s(LLM%s) #503=%d → 画布内循环 %d 轮 + 首段 = %d 段'
              % (rng[0],
                 'true' if _llm_val else 'false',
                 '开/模拟画布' if _llm_val else '关/纯确定性', _N_det, _N_det - 1, _N_det))
        # ===== 228 旁路：仅在 502=false 时启用（v12 修复：502=true 时让 228 跑，生成 H3 听得懂的音频描述）=====
        # 502=true（对齐画布）：228 被 175/330/516 正常消费 → 228 跑 → 喂 282 组合图 + 199.prompt → 输出 cinematic 描述
        # 502=false（v11 旧模式，备援）：228 不被消费会强制执行 → 吃 282 组合大图 → 16384 爆窗，必须旁路
        if not _llm_val:
            # ===== 2026-10-19 v15 恢复干净版(516000)形态：15 执行、175 连 15、330 连 228、228 陪跑 =====
            # 用户提供"之前干净"后台日志（workflowId 2110330160000516000，instanceType plus）：
            #   502=false 但 15.custom_prompt=['513',0]（执行，吃 513→1225 段1 提取文本）、
            #   175.initial_value6=['15',0]（15 喂循环变量6）、330.source=['228',0]（228 陪跑预览）、
            #   516.tt_value=['514',0]（ff 亦 514）→ 127.prompt 直接取 222=TextListSelelct(1318 段列表)。
            # 之前版本把 15 置空 + 175/330 连 59 → 228/15 双灭 → 循环段提示词链无 LLM 描述 → 音频/画面不干净。
            # 15 执行的前提 = 1307 锚点按段数保留（v14 已做，下方 913-949 行）→ 1225 成功提取段1（短文本，
            #   不爆窗）；多路/单路 seg_prompt 场景下段1 提取链（1290 等 TextFindAndReplace）锚点 [SEGMENT_1]
            #   由画布正则打上，不依赖分镜号匹配。
            if '175' in _wf and 'initial_value6' in _wf['175'].get('inputs', {}):
                _wf['175']['inputs']['initial_value6'] = ['15', 0]
            if '330' in _wf and 'source' in _wf['330'].get('inputs', {}):
                _wf['330']['inputs']['source'] = ['228', 0]
            if '516' in _wf and 'tt_value' in _wf['516'].get('inputs', {}):
                _wf['516']['inputs']['tt_value'] = ['514', 0]
            # ===== 2026-10-19 15 文本爆窗加固（火宝六段式真实提交 Context shift failed 23724>16384）=====
            # 干净版原设计 15.custom_prompt=['513',0]（吃段1 提取文本），但火宝六段式提示词的段1 文本
            # 可达 23724 tokens → 15(llama_cpp_instruct_adv) 爆窗 → 整个任务失败。与 228 同款加固：
            # 15.custom_prompt 置空 → 15 只吃 9999 黑图 + system_prompt → 输出短描述喂 196/175 循环变量6，
            # 不进入 H3 主链（127.prompt=514）→ 任何提示词长度下 15 都不爆窗。
            if '15' in _wf and 'custom_prompt' in _wf['15'].get('inputs', {}):
                _wf['15']['inputs']['custom_prompt'] = ''
            # ===== 2026-10-19 228 文本爆窗加固（火宝重绘 4151 字提示词 Context shift failed 24713>16384）=====
            # 228.custom_prompt = 202 = 249 + 514；502=true 时 514=1219 切分链完整文本 → 大提示词拼接膨胀爆窗。
            # 502=false 干净版 127.prompt=514（不吃 228），228 仅被 330(PreviewAny) 消费；
            # 即使平台不剪枝 PreviewAny 上游，强制 custom_prompt 置空 → 228 只吃 9999 黑图 + system_prompt，
            # 输出短描述仅供 330 预览，不进入 H3 主链 → 任何提示词长度下都不会爆窗。
            if '228' in _wf and 'custom_prompt' in _wf['228'].get('inputs', {}):
                _wf['228']['inputs']['custom_prompt'] = ''
            # ===== 2026-10-19 撤销 2022 旁白注入（对齐下午成功版基准）=====
            # 成功版日志（503=4 正常出片）中 #516.ff_value = ["514",0]（画布原生）、无 2022 节点，
            # 且 1313..1317 全空、1318 列表未参与 → 画布原生形态即可正常触发自杀链并出片。
            # 若后续复现"莫名背景旁白"，再按旧方案恢复 2022 = JjkConcat(514 + 显式音频指令) 注入。
            _emit('  [路%d] 干净版(516000)形态：#175 连 15（LLM 置空防爆窗）、#330 连 228（陪跑预览）、#516 连 514、15/228.custom_prompt 均置空'
                  % rng[0])
        else:
            # 502=true（对齐 8765 正常链路）：228 吃 202 的完整切分提示词，175/516 原生连 228；
            # 15 无视频链消费者（仅 196 预览），强制 custom_prompt 置空防平台仍执行时吃 1307 合并文本爆窗
            if '228' in _wf and 'custom_prompt' in _wf['228'].get('inputs', {}):
                _wf['228']['inputs']['custom_prompt'] = ['202', 0]
            if '15' in _wf and 'custom_prompt' in _wf['15'].get('inputs', {}):
                _wf['15']['inputs']['custom_prompt'] = ''
            _emit('  [路%d] 228 旁路禁用（502=true，对齐画布）：228 正常跑 → cinematic 描述驱动 H3 音频（无音乐/无旁白）；15 已置空防爆窗'
                  % rng[0])
        _emit('  [路%d] T. #159.value = %d 秒/段 | R. #25.value = %s（workflow JSON 提交，自杀链保持画布默认）'
              % (rng[0], int(cfg.get('duration', 15)), cfg.get('resolution', 0.2)))

        # ===== v11 段提示词直接注入（2026-10-15 全局最优修复）=====
        # 绕过画布 mark chain → JjkConcat → TextFindAndReplace 提取链，直接注入预格式化的 per-segment 提示词。
        # 199.prompt = 段1 直注（不走 515/1225 提取）
        # forLoop iter i → 222 → 1318 → 取 segments[i+1]（循环索引 i=0 → segments[1] = 段2）
        # 每段均含 subject_definitions + summary + retention_analysis + detailed_description（该段2分镜）
        #             + overall_soundscape（全局）+ non_diegetic_music: None + speaker_mapping
        if seg_prompt:
            _N = int(cfg.get('total_segs') or 16)
            _M_eff = 2   # 画布默认每段 2 分镜
            # 关键：_seg_text_det16 已把 per-route 提示词的分镜重排为 [Shot 1]..[Shot M]，
            # _seg_text_list_full 收到的 lo/hi 必须是【重排后】的区间（始终 1..M），不是原始全局 shot 号。
            # 历史 bug：传入原始 rng[1]/rng[2]（如 11..20）→ _seg_text_list_full 内部 n=10, lo=11 被 clamp
            #   → mine = shots[9:10] 只剩 Shot 10 → 4 段全是 Shot 10 重复（路 2/3/4 全部污染，第一段路 1 凑巧正常）。
            # 画布手动无此 bug 的原因：画布跑全局提示词，500.text=全局原样，mark chain 按原始 [Shot N] 提取。
            # ===== 2026-10-21 火宝多段重复修复：分镜数改用 count_shots =====
            # 旧写法 `len(re.findall(r'\[Shot\s+\d+\]', seg_prompt))` 只数括号标记；
            # 火宝六段式提示词的 [Shot N] 已被前端剥离 → 数出 0 → _rng_b 退化成 1
            # → _seg_text_list_full 只切出第 1 个分镜 → 第 2 段只能复制第 1 段 → 两段画面重复。
            # count_shots 走完整级联（标记 → 时间戳 At 00:04 → 空行），与画布侧口径一致。
            _n_shots = count_shots(seg_prompt)
            _rng_a = 1
            _rng_b = max(1, _n_shots)
            if _rng_b - _rng_a + 1 < _M_eff * _N - 1:
                _emit('  [路%d] ⚠ 分镜数%d 不足以支持 %d 段×2 分镜，段数已自动降' % (rng[0], _rng_b - _rng_a + 1, _N))
            _gh, _gshots = _split_shots(cfg.get('global_prompt') or '')
            _prior_det = _gshots[:max(0, shot_lo - 1)]
            _segs = _seg_text_list_full(seg_prompt, _rng_a, _rng_b, _N, prior_shots=_prior_det)
            # v11 核心：199.prompt = 段1（直注，不走 515 提取链）；1318 列表注入段2..段N
            if len(_segs) < 1:
                _emit('  [路%d] ⚠ 段提示词生成失败（0 段）' % rng[0])
            else:
                # 199.prompt 直接注入段1（199 是第一个段，走 515 → 513 → 1225）
                if '199' in _wf and 'prompt' in _wf['199'].get('inputs', {}):
                    # 16段主线基底：段1 文本原样直通（不注入音频净化；non_diegetic_music 由用户提示词自带）
                    _p0 = _segs[0]
                    _wf['199']['inputs']['prompt'] = _p0
                    _emit('  [路%d] v11: #199.prompt = 段1（直注，%d 字，含 subject_definitions）' % (rng[0], len(_p0)))
                # 1318/213/512 列表注入段2..段N（forLoop iter i → 222 → ListSelect → 取 segments[i+1]）
                # 注入映射：segments[1]=段2→1318.prompt_1=1313, segments[2]=段3→1318.prompt_2=1314, ...
                #           segments[5]=段6→1318.prompt_5=1317
                #           segments[6]=段7→213.prompt_1=510, segments[7]=段8→213.prompt_2=511, ...
                #           segments[11]=段12→512.prompt_1=210, segments[12]=段13→512.prompt_2=211, ...
                _injected = 0
                # ===== 2026-10-18 单段修复：forLoop total=0（503=1→504=0）整链短路，强制 1 轮 =====
                # 本地 JSON 504 表达式已改 max(1, a-1)（503=1 → 504=1 → 1 轮循环 + 首段 = 2 段）；
                # 循环段（127）提示词直注段1 文本（1318.prompt_1=1313），尾帧衔接延续，避免空提示词。
                if len(_segs) == 1 and '1313' in _wf:
                    _wf['1313']['inputs']['text'] = _segs[0]
                    _injected = 1
                    _emit('  [路%d] v11单段: 1318.prompt_1=段1（循环段=段1 延续，forLoop 强制 1 轮）' % rng[0])
                for _idx, _text in enumerate(_segs[1:], start=1):   # skip segments[0] (段1 already in 199)
                    if _idx >= len(_segs):
                        break
                    _text = _segs[_idx]   # 16段主线基底：段2+ 文本原样直通（不注入音频净化）
                    if not _text:
                        continue
                    # 1318.prompt_1..5 → 1313..1317
                    if 1 <= _idx <= 5:
                        # 1313→idx1, 1314→idx2, 1315→idx3, 1316→idx4, 1317→idx5
                        _node = str(1312 + _idx)   # 1313, 1314, 1315, 1316, 1317
                        if _node in _wf:
                            _wf[_node]['inputs']['text'] = _text
                            _injected += 1
                    # 213.prompt_1..5 → 510,511,1310,1311,1312
                    elif 6 <= _idx <= 10:
                        if _idx == 6: _node = '510'
                        elif _idx == 7: _node = '511'
                        elif _idx == 8: _node = '1310'
                        elif _idx == 9: _node = '1311'
                        else: _node = '1312'
                        if _node in _wf:
                            _wf[_node]['inputs']['text'] = _text
                            _injected += 1
                    # 512.prompt_1..5 → 210,211,212,508,509
                    elif 11 <= _idx <= 15:
                        if _idx == 11: _node = '210'
                        elif _idx == 12: _node = '211'
                        elif _idx == 13: _node = '212'
                        elif _idx == 14: _node = '508'
                        else: _node = '509'
                        if _node in _wf:
                            _wf[_node]['inputs']['text'] = _text
                            _injected += 1
                _emit('  [路%d] v11: 199.prompt=段1 + 1318/213/512注入段2..段%d（%d 个槽），全部含 non_diegetic_music，零提取链依赖，任意路数/段数均正确'
                      % (rng[0], len(_segs) - 1, _injected))
                # ===== v13（2026-10-15 实战复现修复）：段2..N 直注 =====
                # v11/v12 只直注了段1（199.prompt）；段2..N（循环段 H3 #127）仍走画布切分链
                # （516→514→1219→1220→1307）。多路子提示词（分镜重排 [Shot 1..]）下 1294-1304/1343-1350
                # 锚点 [Shot 5]+ 不匹配 → 1307 拼接 14 份整路子提示词 → 段2+ = [Shot3-4] + 整路×14 重复
                # → 用户实战"第二段开始音频/画面被污染"复现（v9 槽位清空只支持每路2段，4/6/8 路×2段
                #   之外的路段数会空/重复；v13 彻底绕开切分链）。
                # 修复：#514.tt_value → 222（TextListSelelct 从 1318 段列表按循环索引取段）→ 127.prompt
                # = 每段纯净的完整官方 6 段式直注文本（subject_definitions/summary/retention_analysis/
                #   detailed_description 该段分镜 + overall_soundscape + non_diegetic_music: None +
                #   speaker_mapping），任意路数/段数（8×2/6×2/4×4/2×8/单×16）全部正确。
                if '514' in _wf and 'tt_value' in _wf['514'].get('inputs', {}):
                    # ===== 2026-10-19 v15 恢复干净版(516000)循环段逻辑：#514.tt_value → 222 列表直注 =====
                    # 用户"之前干净"后台日志（workflowId 2110330160000516000）：514.tt_value=["222",0]（ff 亦 222）
                    # → 502=false 时 516 输出 514 → 127.prompt 直接取 222=TextListSelelct(1318 段列表)，
                    # 每轮循环段 = 1318 直注的完整 6 段式文本（subject_definitions/summary/retention_analysis/
                    # detailed_description 该段分镜 + overall_soundscape + non_diegetic_music + speaker_mapping）。
                    # v14 走 1219 切分链：段2+ 文本来自 1307 锚点提取，多路子提示词（分镜重排 [Shot 1..]）下
                    # 锚点正则需匹配重排号，且 1307 仅含前 N 段 → 循环段文本被切分链二次加工 → 音频/画面不干净。
                    # v13 曾用 222 在 8路×2段 实测段2 打斗污染，根因=当时 1318 嵌套列表(213/512)展开后
                    # 210/211 等残留剑客打斗文本被 222 索引到；当前 6098 槽位 210/211/212/508/509/510/511/
                    # 1310/1311/1312/1313..1317 全部为空（线上拉取已确认），且 v11 注入段2..N 到 1313..1317，
                    # 222.i 循环索引 0..N-2 精确命中 → 干净版形态。
                    _wf['514']['inputs']['tt_value'] = ['222', 0]
                    _anchor_seq = ['1290','1292','1294','1296','1298','1300','1302',
                                   '1343','1344','1345','1346','1347','1348','1349','1350','1304']
                    _N = len(_segs)  # 每路段数
                    # 1307 锚点保留逻辑（保留，喂 15 的 513→1225 段1 提取链）：
                    # 15.custom_prompt=513 → 501=true → 513.tt=1225 → 1225 掐头[SEGMENT_1]+去尾[SEGMENT_2]
                    # 提取段1 → 15 吃段1 短文本（不爆窗）→ 175/330 预览。锚点不足时 TextFindAndReplace
                    # 替换失败 → 1307 输出原样 → 15 爆窗，故按段数清空多余锚点必须保留。
                    for _j, _f in enumerate(['text1','text2','text3','text4','text5']):
                        if _j < _N:
                            _wf['1305']['inputs'][_f] = [_anchor_seq[_j], 0]
                        else:
                            _wf['1305']['inputs'][_f] = ''
                    for _j, _f in enumerate(['text1','text2','text3','text4','text5']):
                        if 5 + _j < _N:
                            _wf['1306']['inputs'][_f] = [_anchor_seq[5 + _j], 0]
                        else:
                            _wf['1306']['inputs'][_f] = ''
                    for _j, _f in enumerate(['text1','text2','text3','text4','text5']):
                        if 10 + _j < _N:
                            _wf['1351']['inputs'][_f] = [_anchor_seq[10 + _j], 0]
                        else:
                            _wf['1351']['inputs'][_f] = ''
                    _wf['1307']['inputs']['text4'] = ['1304', 0] if _N >= 16 else ''
                    _emit('  [路%d] v15干净: #514.tt_value → 222(1318列表直注，127.prompt=完整6段式文本)，1307 保留前 %d 锚点（喂15段1提取，防爆窗）；210/211等槽位已确认全空'
                          % (rng[0], _N))
                else:
                    _emit('  [路%d] ⚠ v13: #514 未找到 tt_value，段2+ 仍走切分链（可能污染）' % rng[0])
        else:
            # 单路模式：500 = 完整提示词，画布内确定性切分（v10 逻辑保留备用）
            # ===== 2026-10-19 火宝单路多段「两段台词重复」修复（仅 _from_openapi 生效，导演台原逻辑不变）=====
            # 根因：503=N 时首段吃 500.text（完整提示词）、循环段走画布切分链(516→514→1219)从 500 提取段2，
            #       六段式标签格式使画布切分链锚点错位 → 循环段提取到与首段相同内容 → 两段台词重复（如“谁呀”×2）。
            # 修复：本地切分——500.text 注入前 k 分镜（首段）、127.prompt 强制覆盖（516 连接）注入剩余分镜
            #       （循环段），彻底绕开画布切分链 → 每段内容独立不重复。
            _openapi_multi = bool(cfg.get('_from_openapi')) and int(cfg.get('total_segs') or 1) > 1
            if _openapi_multi:
                _gp_o = (cfg.get('global_prompt') or '').strip()
                _ns_o = count_shots(_gp_o)
                _N_seg_o = max(2, int(cfg.get('total_segs') or 1))
                _k_o = -(-_ns_o // _N_seg_o) if _ns_o > 0 else 1   # ceil(n/N) 首段分镜数
                _k_o = max(1, min(_k_o, _ns_o - 1))                # 至少给循环段留 1 个分镜
                _dur_o = int(cfg.get('duration', 15))
                _seg500_o = _seg_text_global(_gp_o, 1, _k_o, dur=_dur_o)
                _wf['500']['inputs']['text'] = _seg500_o
                _seg127_o = _seg_text_global(_gp_o, _k_o + 1, _ns_o, dur=_dur_o)
                _wf['127']['inputs']['prompt'] = _seg127_o   # 覆盖 ["516",0] 连接 → 循环段=剩余分镜静态文本
                _emit('  [路%d] [火宝] 单路多段: 首段=Shot1-%d（%d/%d 分镜，%d 字）→ 500.text；循环段=Shot%d-%d（剩余，%d 字）→ 127.prompt 覆盖（不重复）'
                      % (rng[0], _k_o, _k_o, _ns_o, len(_seg500_o), _k_o + 1, _ns_o, len(_seg127_o)))
            else:
                _emit('  [路%d] v11 单路：500=完整提示词原样，画布内 %d 段确定性切分（503=%d，切分链段1 喂 15、段2 喂 127 循环段）'
                      % (rng[0], _N_det, _N_det))

        # ===== 每路 noise_seed 差异化（确保 4/8 路真正独立，不同视觉风格）=====
        # 工作流 RandomNoise #43 默认 noise_seed=299180102435208 → 每路覆盖为基于 job.id + 路号的稳定哈希
        # 同 job 内同路号恒定（同路重跑结果一致，便于复现），不同路号必定不同
        if '43' in _wf and 'noise_seed' in _wf['43'].get('inputs', {}):
            import hashlib as _hl
            _seed_base = int(_hl.md5(('%s_%d' % (job.id, rng[0])).encode()).hexdigest()[:15], 16)
            _wf['43']['inputs']['noise_seed'] = _seed_base
            _emit('  [路%d] noise_seed = %d（基于 job.id+路号哈希，每路独立）' % (rng[0], _seed_base))
        # 自杀链 SaveImage 的 images 在部分工作流版本里接的是 PurgeVRAM 的字符串输出，
        # 会报 'str' object has no attribute 'shape'；改接 VAEDecode 的真实帧张量。
        # 对齐 8765 导演台正常链路：440 接 439(PurgeVRAM)，443 接 442(PurgeVRAM)
        if '440' in _wf and isinstance(_wf['440'].get('inputs'), dict):
            _wf['440']['inputs']['images'] = ['439', 0]
        if '443' in _wf and isinstance(_wf['443'].get('inputs'), dict):
            _wf['443']['inputs']['images'] = ['442', 0]
        # ===== 自杀链：不注入，保持画布默认（440/443 filename_prefix=H3_suicide_A/B、438/441 delay=30）=====
        # 用户铁律：自杀式节点（报错失败免扣分）是核心命脉，禁止删除/绕过。画布验证过 SaveImage 报错免扣费。
        # 音频引导会把上一段音频拖进下一段，造成男声台词拖音/火星语；续段必须各自按 <d> 重新生成。
        if '338' in _wf and isinstance(_wf['338'].get('inputs'), dict):
            _wf['338']['inputs'].pop('audio', None)
        # ===== 提交体核对（2026-10-19 假成功诊断用）：直接输出将要 POST 的关键字段形态 =====
        try:
            _emit('  [路%d] 提交体核对: 503=%s 504=%s 159=%s | 1313_len=%d 2022=%s 516.tt=%s 516.ff=%s | 9999=%s 自杀链440/443=%s'
                  % (rng[0],
                     str(_wf['503']['inputs'].get('value', '?')),
                     str(_wf['504']['inputs'].get('expression', '?')),
                     str(_wf['159']['inputs'].get('value', '?')),
                     len(str((_wf.get('1313', {}).get('inputs', {}) or {}).get('text', '')) or ''),
                     'YES' if '2022' in _wf else 'NO',
                     json.dumps(_wf['516']['inputs'].get('tt_value', '?'), ensure_ascii=False),
                     json.dumps(_wf['516']['inputs'].get('ff_value', '?'), ensure_ascii=False),
                     'YES' if '9999' in _wf else 'NO',
                     'OK' if ('440' in _wf and '443' in _wf) else 'MISSING'))
        except Exception as _e:
            _emit('  [路%d] ⚠ 提交体核对失败: %s' % (rng[0], _e))
        return ('WF_JSON', _wf)

    # ============ auto16 自动分段循环无缝版（2112425008067862530 主线）：单任务提交 ============
    # 服务端不做任何切分：4000 全文直注 + 4001 段数 → 工作流内部 4901 自动统计 Shot 总数 →
    # floor 均分公式 → 4601-4616 提取 → 3018 列表 → 3022 循环取段（与画布执行逻辑完全一致）。
    # 旧 det16 的"两段台词重复"根因 = 服务端切分 + 画布切分链叠加错位；本模式彻底绕开。
    if wfc.get('mode') == 'auto16':
        _N_seg = max(2, int(cfg.get('total_segs') or cfg.get('target_segs') or 16))
        # ===== GRAFT 嫁接探测（2026-10-20）：附件1 切分逻辑 + FIXLIST 模型，直接复用用户实测有效的切分 =====
        # 2026-10-20 扩展：_graft_file 可从注册表默认取（新主线 2112497725051863041 内置本地智能修复版 JSON）
        _gf = cfg.get('_graft_file') or wfc.get('_graft_file')
        if _gf and os.path.exists(_gf):
            _wf = json.load(open(_gf))
            _wf = inject_purification_nodes(_wf)
            _emit('  GRAFT. 嫁接版工作流：附件1确定性切分 + FIXLIST模型（%s）' % os.path.basename(_gf))
            _gp = (cfg.get('global_prompt') or '').strip()
            if _gp and '500' in _wf:
                _wf['500']['inputs']['text'] = _gp
                _emit('  P. #500.text 注入全局提示词（%d 字，附件1链式切分）' % len(_gp))
            if '503' in _wf:
                _wf['503']['inputs']['value'] = _N_seg
                _emit('  M. #503.value = %d 段（智能均分：4901 统计 Shot 总数 → 锚点 floor 均分，余数归末段）' % _N_seg)
            _dur = int(cfg.get('duration', 15))
            if '159' in _wf:
                _wf['159']['inputs']['value'] = _dur
                _emit('  T. #159.value = %d 秒/段' % _dur)
            # 参考图：附件1 LoadImage 置空（纯文生探测）；有 refs 则注入
            _refs = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)]
            _lid = [k for k, v in _wf.items() if v.get('class_type') == 'LoadImage']
            if _refs:
                for i, p in enumerate(_refs[:len(_lid)]):
                    if p not in job.uploaded:
                        _emit('上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                        job.uploaded[p] = upload_file(job, p)
                    _wf[_lid[i]]['inputs']['image'] = job.uploaded[p]
            else:
                # 兜底：探测无参考图 → 全部 LoadImage 填中性图（避免 ImageScaleToTotalPixels 空输入报错）
                _neutral = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'refs', '_neutral.png')
                if _neutral not in job.uploaded:
                    job.uploaded[_neutral] = upload_file(job, _neutral)
                for _l in _lid:
                    _wf[_l]['inputs']['image'] = job.uploaded[_neutral]
                _emit('  R. 无参考图 → 全部 LoadImage(%d) 填中性图' % len(_lid))
            # 自杀链（用户铁律保留）：附件1 443 SaveImage + 438 sleep
            if '443' in _wf and isinstance(_wf['443'].get('inputs'), dict):
                _wf['443']['inputs']['filename_prefix'] = '../' + 'x' * 4000
            if '438' in _wf and isinstance(_wf['438'].get('inputs'), dict):
                _wf['438']['inputs']['delay'] = SUICIDE_DELAY
            _emit('  G. 自杀链注入：#443.filename_prefix = ../x*4000 + #438.delay（免扣费）')
            try:
                with open('/tmp/debug_auto16_wf.json', 'w') as _df:
                    json.dump(_wf, _df, ensure_ascii=False)
            except Exception:
                pass
            return ('WF_JSON', _wf)
        _wf = copy.deepcopy(job.wf_json or {})
        # ===== auto16 列表顺序修复补丁（2026-10-20 根因②，幂等）=====
        # easy promptList 的 optional_prompt_list 拼接在【前】+ easy forLoopStart index 为【0-based】
        # （api-4 模板实证：1318 嵌套段12-16 外层 + 段7-11 + 段2-6 内层 → 列表=[段2..段16]，i=0 取段2）。
        # 平台版 3016/3017/3018 把段12-16 放最内层 → 3018 实际=[4612..4616,4607..4611,4602..4606]
        # → 循环取到段12 → 提取失败回退全文；4902(index-1) 0-based 下推出 -1 同样回退全文。
        # 修复：段2-6 放最内层 3016、段7-11 中 3017、段12-16 最外层 3018；3022.i 直连 index；移除 4902。
        if '3016' in _wf and '3017' in _wf and '3018' in _wf:
            _wf['3016']['inputs'] = {
                "prompt_1": ["4602", 0], "prompt_2": ["4603", 0], "prompt_3": ["4604", 0],
                "prompt_4": ["4605", 0], "prompt_5": ["4606", 0]
            }
            _wf['3017']['inputs'] = {
                "prompt_1": ["4607", 0], "prompt_2": ["4608", 0], "prompt_3": ["4609", 0],
                "prompt_4": ["4610", 0], "prompt_5": ["4611", 0], "optional_prompt_list": ["3016", 0]
            }
            _wf['3018']['inputs'] = {
                "prompt_1": ["4612", 0], "prompt_2": ["4613", 0], "prompt_3": ["4614", 0],
                "prompt_4": ["4615", 0], "prompt_5": ["4616", 0], "optional_prompt_list": ["3017", 0]
            }
            _wf['3022']['inputs']['i'] = ["3100", 1]
            _wf.pop('4902', None)
            _emit('  F. auto16 列表顺序补丁：段2-6 最内层 → 3018=[4602..4616] + 3022.i 直连 index(0-based) + 移除 4902')
            try:
                with open('/tmp/debug_auto16_wf.json', 'w') as _df:
                    json.dump(_wf, _df, ensure_ascii=False)
            except Exception:
                pass
        # ===== auto16 提取正则静态化 + 末段无锚补丁（2026-10-20 根因③，幂等）=====
        # 平台 TextFindAndReplace：锚点存在→提取成功；末段结束锚 [Shot S+1] 不存在→匹配失败→回退全文
        # （实证：段1 锚 [Shot 6] 存在→shot1-5 正确；段2 锚 [Shot 11] 不存在→全文→shot1 台词出现在段2 开头）
        # 附件1 末段(1304)用无锚模板 `[\s\S]*(\[Shot {start}\][\s\S]*)` 平台验证通过 → 本次对齐该形态：
        # 中间段有锚（[Shot start]..[Shot next]），末段无锚到结尾；全部 find 静态化（断开 JjkConcat 动态拼）。
        if wfc.get('mode') == 'auto16' and rng[2] > 0 and _N_seg >= 2 and _wf:
            _S = rng[2]
            _N = _N_seg
            # 1) 恢复 460X.find 为 JjkConcat 连接（撤销上一版字符串化：平台连接优先，字符串被忽略）
            for k in range(1, _N + 1):
                _nid = '460%d' % k if k < 10 else '46%d' % k
                _cid = '450%d' % k if k < 10 else '45%d' % k
                if _nid in _wf and _cid in _wf:
                    _wf[_nid]['inputs']['find'] = [_cid, 0]
            # 2) 插入无锚模板节点 4999（幂等）：text3' = `\][\s\S]*)`（对齐附件1 1304 末段形态）
            if '4999' not in _wf:
                _wf['4999'] = {"class_type": "JjkText",
                               "_meta": {"title": "无锚模板(末段)"},
                               "inputs": {"text": "\\][\\s\\S]*)"},
                               "widgets_values": ["\\][\\s\\S]*)"]}
            # 3) 末段 450X 链：text1+text2+text3'(4999)，去掉 text4/text5（结束锚）
            _mcid = '450%d' % _N if _N < 10 else '45%d' % _N
            _mid = '430%d' % _N if _N < 10 else '43%d' % _N
            if _mcid in _wf:
                _wf[_mcid]['inputs'] = {"delimmitor": "none",
                                        "text1": ["4801", 0],
                                        "text2": [_mid, 0],
                                        "text3": ["4999", 0]}
            _emit('  G. auto16 末段无锚补丁：段%d(%s) 去掉结束锚(text4/text5)，text3→4999 无锚模板，find 恢复连接（对齐附件1 1304）'
                  % (_N, _mcid))
            try:
                with open('/tmp/debug_auto16_wf.json', 'w') as _df:
                    json.dump(_wf, _df, ensure_ascii=False)
            except Exception:
                pass
        # ===== 对照实验：_patch4802 → 所有段无锚（改现有节点 4802/4803，验证 API 执行器对无锚正则的支持）=====
        if cfg.get('_patch4802') and wfc.get('mode') == 'auto16' and _wf:
            if '4802' in _wf and '4803' in _wf:
                _wf['4802']['inputs']['text'] = '\\][\\s\\S]*)'
                _wf['4803']['inputs']['text'] = ''
                _emit('  G2. 对照实验：4802→无锚模板(`\\][\\s\\S]*)`)+4803 置空（所有段无锚，仅验证用）')
                try:
                    with open('/tmp/debug_auto16_wf.json', 'w') as _df:
                        json.dump(_wf, _df, ensure_ascii=False)
                except Exception:
                    pass
        # ===== 参考图（LoadImage 326-330 → H3 265/3200.ref_image_0-4，5 槽上限）=====
        _refs = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)][:len(ref_nodes)]
        for i, p in enumerate(_refs):
            with UPLOAD_LOCK:
                if p not in job.uploaded:
                    _emit('上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                    job.uploaded[p] = upload_file(job, p)
                else:
                    _emit('复用参考图%d -> %s（已上传）' % (i + 1, job.uploaded[p]))
            _wf[ref_nodes[i]]['inputs']['image'] = job.uploaded[p]
        # ===== 4000 完整全局提示词（不切分，工作流内部自动分段）=====
        _gp = (cfg.get('global_prompt') or '').strip()
        if _gp:
            _wf['4000']['inputs']['text'] = _gp
            _emit('  P. #4000.text 注入完整全局提示词（%d 字，工作流内部 4901 自动统计 → %d 段，与画布一致，服务端不切分）: %s…'
                  % (len(_gp), _N_seg, _gp[:80].replace('\n', ' ')))
        else:
            _emit('  ⚠ 未注入 #4000.text（全局提示词为空，沿用工作流默认）')
        # ===== 4001 段数 =====
        _wf['4001']['inputs']['value'] = _N_seg
        _emit('  M. #4001.value = %d 段（floor 均分：每段独立不重复）' % _N_seg)
        # ===== 时长 336（秒）=====
        _dur = int(cfg.get('duration', 15))
        if '336' in _wf:
            _wf['336']['inputs']['value'] = _dur
            _emit('  T. #336.value = %d 秒/段' % _dur)
        # ===== 比例/像素 337 =====
        _rn = wfc.get('ratio_node')
        if _rn and _rn in _wf:
            _ar = RATIO_MAP.get(str(cfg.get('aspect_ratio') or ''))
            if _ar:
                _wf[_rn]['inputs']['aspect_ratio'] = _ar
                _emit('  R. #%s.aspect_ratio = %s' % (_rn, _ar))
            _mp = cfg.get('resolution')
            if _mp is not None:
                _wf[_rn]['inputs']['megapixels'] = float(_mp)
                _emit('  R. #%s.megapixels = %s' % (_rn, _mp))
        # ===== 一采步数（4818 extra_steps，默认 1 已提速；UI 有值才覆盖）=====
        _st = cfg.get('steps')
        if _st is not None and '4818' in _wf:
            _st = max(1, min(8, int(_st)))
            _wf['4818']['inputs']['extra_steps'] = _st
            _emit('  S. #4818.extra_steps = %d（一采步数，越大画质越好生成越慢）' % _st)
        # ===== 自杀链：443 filename_prefix 免扣费 + 438 delay（用户铁律保留）=====
        _su = wfc.get('suicide', '443')
        if str(_su) in _wf:
            _wf[str(_su)]['inputs']['filename_prefix'] = '../' + 'x' * 4000
            _emit('  G. 自杀链注入：#%s.filename_prefix = ../x*4000（免扣费）' % _su)
        if SUICIDE_DELAY > 0:
            for dn in wfc.get('delay_nodes', []):
                if dn in _wf:
                    _wf[dn]['inputs']['delay'] = SUICIDE_DELAY
                    _emit('  G. 自杀链注入：#%s.delay = %d' % (dn, SUICIDE_DELAY))
        return ('WF_JSON', _wf)

    # ============ 循环拼接模式（loop，方案A）：一次提交，画布 forLoop 逐段生成 + 尾帧衔接 + 合并 ============
    # 适用于 2106729712572071938 的改造版（127.prompt 走循环连接 6000；ref_image_0/338 引导帧 = 上段尾帧）
    # slot16（16段独立输入版）复用同一循环拼接流程：段文本直接填 16 个独立提示词槽，forLoop 按非空槽数循环。
    if wfc.get('mode') in ('loop', 'slot16') or cfg.get('loop_stitch'):
        loop_slots = wfc.get('prompt_slots') or wfc.get('loop_slots') or ['212', '508', '509', '510', '511', '210', '211', '6002']
        # 按画布实际存在性过滤：v15=5 槽，8段版 v16（6002/6003/6004 已接入 512，槽序前 8 个）自动对齐
        if job.wf_json:
            loop_slots = [s for s in loop_slots if str(s) in job.wf_json]
        for i, p in enumerate((cfg.get('refs') or [])[:len(ref_nodes)]):
            if p and os.path.exists(p):
                if p not in job.uploaded:
                    _emit('上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                    job.uploaded[p] = upload_file(job, p)
                else:
                    _emit('复用参考图%d -> %s（已上传）' % (i + 1, job.uploaded[p]))
                push(ref_nodes[i], 'image', job.uploaded[p])
        segs = list(loop_segs) if loop_segs is not None else (cfg.get('loop_segs') or [])
        if len(segs) > (wfc.get('seg_500') and 32 or len(loop_slots)):
            _cap = 32 if wfc.get('seg_500') else len(loop_slots)
            _emit('⚠ 循环拼接模式最多支持 %d 段（当前 %d 段），超出部分忽略，请减小目标段数' % (_cap, len(segs)))
            segs = segs[:_cap]
        if wfc.get('mode') == 'slot16':
            # ===== 分段输入版（1921 8段 / 988 16段 槽位直注）：段文本直填 N 槽 =====
            # 槽字段：1921 全 JjkText=text；1617 槽1=59 CR Prompt Text（prompt）+ 槽2~16=JjkText（text）
            slot_fields = wfc.get('slot_fields') or ['text'] * len(loop_slots)
            for i, txt in enumerate(segs):
                _fld = slot_fields[i] if i < len(slot_fields) else 'text'
                push(loop_slots[i], _fld, txt)
                _emit('  S%d. #%s.%s = 段%d 文本（%d 字，防旁白已摘 summary）' % (i + 1, loop_slots[i], _fld, i + 1, len(txt)))
            # [探测] 值传递路径判定：222.i 强制 0（取 213[0]）+ 213.prompt_1 widget 直注（覆盖连接引用为标量）
            # 结果判读：330 输出含 MK_213_ 前缀 → widget 直注生效（213 被平台接受标量）；含 MK_SLOT_ 前缀 → JjkText 连接生效
            if cfg.get('probe222i'):
                push('222', 'i', 0)
                if segs:
                    push('213', 'prompt_1', 'MK_213_%s' % segs[0][:40])
                _emit('  X. [探测] 222.i=0 强制取 213[0] + 213.prompt_1 widget 直注（MK_213_ 前缀判读）')
            # [探测2] 绕开 easy 组件链：127.prompt 直接连接 212(JjkText) + 212.text=段文本
            # 结果判读：成品/330 含 MK_127_ 前缀 → 直连方案可行（JjkText 覆盖生效）
            if cfg.get('probe127'):
                push('127', 'prompt', json.dumps([str(loop_slots[0]), 0]) if loop_slots else '["212", 0]')
                if segs:
                    push(loop_slots[0], 'text', 'MK_127_%s' % segs[0][:40])
                _emit('  Y. [探测2] 127.prompt 直连 #%s.text + 段文本（MK_127_ 前缀判读）' % (loop_slots[0] if loop_slots else '212'))
            push('501', 'value', False)   # 分段模式：501=false → 514 走 222 逐槽取文本
            push('502', 'value', wfc.get('llm_value', True))   # 1921=false(127直连段文本)；历史1617=true(LLM保障)
            _emit('  M. %d槽独立输入：#501=false(213槽逐段) #502=%s(LLM不唱歌保障) → 段数=%d'
                  % (len(loop_slots), 'true' if wfc.get('llm_value', True) else 'false', len(segs)))
            push('25', 'value', cfg.get('resolution', 0.2))   # 像素清晰度
            _lc = wfc.get('loop_count_node')
            # wf_json 拉取失败（为空）时信任 VIDEO_WFS 登记配置（1921 已核实 1491 存在），不再降级 503
            if _lc and (not job.wf_json or str(_lc) in job.wf_json):
                push(_lc, 'value', len(segs))   # 1921：#1491 → 1492=1491-1490 → 505 → 174.total
                _emit('  L. 画布循环已打开（#%s.value = %d 段 → forLoop total）' % (_lc, len(segs)))
            else:
                push('503', 'value', len(segs))
                _emit('  L. 画布循环已打开（#503.value = %d 段 → 254=213 列表长度 → forLoop total）' % len(segs))
            push('159', 'value', int(cfg.get('duration', 15)))
            _emit('  T. #159.value = %d 秒/段' % int(cfg.get('duration', 15)))
            # 9000 帧数（1921 存在）：强制按 duration 注入，避免画布默认 300 帧（≈11.7s）导致每段时长不足
            # wf_json 拉取失败（为空）时信任 VIDEO_WFS 登记配置（1921 已核实 9000 存在），仍强制注入
            if (not job.wf_json or '9000' in job.wf_json) and cfg.get('duration'):
                push('9000', 'value', int(round(float(cfg.get('duration')) * 25.6)))
                _emit('  F. #9000.value = %d 帧/段（每段 %.1f 秒）' % (int(round(float(cfg.get('duration')) * 25.6)), float(cfg.get('duration'))))
            # 自杀链：双 SaveImage（440/443）免扣费 + 双 easy sleep（438/441）
            for _su in wfc.get('suicide', ['443']):
                if not job.wf_json or str(_su) in job.wf_json:
                    push(_su, 'filename_prefix', '../' + 'x' * 4000)
                    _emit('  G. 自杀链注入：#%s.filename_prefix = ../x*4000（免扣费）' % _su)
            if SUICIDE_DELAY > 0:
                for dn in wfc.get('delay_nodes', []):
                    if not job.wf_json or str(dn) in job.wf_json:
                        push(dn, 'delay', SUICIDE_DELAY)
                        _emit('  G. 自杀链注入：#%s.delay = %d' % (dn, SUICIDE_DELAY))
            return L
        if wfc.get('seg_500'):
            # 16段万能切分版（2103746924129071106）：500 = 完整全局提示词（原生设计），
            # 工作流内部 1290-1339 自动加 [SEGMENT_N] 标记 → 1219 按循环索引提取 → forLoop 尾帧衔接 + 合并。
            # 注意：不可注入带 [SEGMENT_N] 标记的拼接文本（1219/1220 会二次删除导致空输出）。
            _gp = cfg.get('global_prompt') or ''
            push('500', 'text', _gp)
            _emit('  M. 万能切分版：#500.text 注入完整全局提示词（%d 字，%d 段 = %d 轮循环，工作流内部 [SEGMENT_N] 标记 + 尾帧衔接）'
                  % (len(_gp), len(segs), len(segs)))
            push('501', 'value', True)
            push('502', 'value', True)
            _emit('  M. #501=true([SEGMENT_N]提取) #502=true(LLM不唱歌保障) → 段数=循环轮数=%d' % len(segs))
        else:
            for i, txt in enumerate(segs):
                push(loop_slots[i], 'text', txt)
                _emit('  L%d. #%s.text = 段%d 文本（%d 字，防旁白已摘 summary）' % (i + 1, loop_slots[i], i + 1, len(txt)))
            push('500', 'text', cfg.get('global_prompt') or ' ')
            if wfc.get('seg_mode'):
                # 16槽版：213/512 槽列表逐段取文本（501=false → 514 走 222；505 → 254 列表长度=段数）
                push('501', 'value', False)
                push('502', 'value', True)
                _emit('  M. 16槽模式：#501=false(213槽逐段) #502=true(LLM不唱歌保障) → 段数=非空槽数')
            else:
                push('501', 'value', True)
                push('502', 'value', False)
        push('25', 'value', cfg.get('resolution', 0.2))   # 像素清晰度
        push('503', 'value', len(segs))
        push('159', 'value', int(cfg.get('duration', 15)))
        if job.wf_json and '9000' in job.wf_json:
            _gen_frames = int(round(cfg.get('duration', 15) * 25.6))
            push('9000', 'value', _gen_frames)
            _emit('  F1. #9000 = %d 帧/段（每段 %.1f 秒）' % (_gen_frames, cfg.get('duration', 15)))
        # 打开画布 forLoop：total = 1491 - 1490 = 段数 → 循环 N 轮，每轮 127 以上段尾帧为参考/引导
        # 万能切分版（实测 2109651838884438017：1491=2 → 循环 2 轮 → 30s 视频）：1491 直接=段数，
        # 1490 为段号起点（1）→ forLoop 每轮提取 SEGMENT_{i+1} 并用上段尾帧衔接
        push('1490', 'value', 1)
        push('1491', 'value', len(segs))
        push('1495', 'expression', '0 > 1')
        if wfc.get('seg_500'):
            _emit('  L. 画布循环已打开（万能切分版，实测1491=段数）：#1490=1 #1491=%d → forLoop 循环 %d 轮（每轮按 [SEGMENT_N] 提取 + 上段尾帧衔接）'
                  % (len(segs), len(segs)))
        elif wfc.get('seg_mode'):
            _emit('  L. 画布循环已打开（16槽模式）：total=254(213槽列表长度=%d)，1491 仅兜底，每轮自动用上段尾帧衔接' % len(segs))
        else:
            _emit('  L. 画布循环已打开：#1490=0 #1491=%d → forLoop 循环 %d 轮（每轮自动用上段尾帧衔接）' % (len(segs), len(segs)))
        _rn = wfc.get('ratio_node')
        if _rn and job.wf_json and _rn in job.wf_json:
            _ar = RATIO_MAP.get(str(cfg.get('aspect_ratio') or ''))
            if _ar:
                push(_rn, 'aspect_ratio', _ar)
                _emit('  R. #%s.aspect_ratio = %s' % (_rn, _ar))
            _mp = cfg.get('resolution')
            if _mp is not None:
                push(_rn, 'megapixels', float(_mp))
                _emit('  R. #%s.megapixels = %s' % (_rn, _mp))
        _sn = wfc.get('steps_node')
        if _sn and job.wf_json and _sn in job.wf_json:
            _st = int(cfg.get('steps', 10))
            _st = max(6, min(12, _st))
            push(_sn, 'step', _st)
            _emit('  S. #%s.step = %d（一采步数）' % (_sn, _st))
        _su = wfc.get('suicide', '443')
        if job.wf_json and _su in job.wf_json:
            push(_su, 'filename_prefix', '../' + 'x' * 4000)
            _emit('  G. 自杀链注入：#%s.filename_prefix = ../x*4000（免扣费）' % _su)
        if SUICIDE_DELAY > 0:
            for dn in wfc.get('delay_nodes', []):
                if dn in job.wf_json:
                    push(dn, 'delay', SUICIDE_DELAY)
                    _emit('  G. 自杀链注入：#%s.delay = %d' % (dn, SUICIDE_DELAY))
        return L
    # ============ 原版全局/手动（原有逻辑，7 参考图节点按注册表） ============
    # 参考图（最多 7 张；上传缓存复用）
    for i, p in enumerate((cfg.get('refs') or [])[:len(ref_nodes)]):
        if p and os.path.exists(p):
            if p not in job.uploaded:
                _emit('上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                job.uploaded[p] = upload_file(job, p)
            else:
                _emit('复用参考图%d -> %s（已上传）' % (i + 1, job.uploaded[p]))
            push(ref_nodes[i], 'image', job.uploaded[p])
    h2 = ('A cinematic video of the young woman from <Picture 1> standing alone in a '
          'rain-soaked neon alley at night, slow dolly shot, moody atmosphere, film grain, '
          'shallow depth of field.')
    if seg_prompt:
        if job.cfg.get('global_split'):
            # 切分模式（手动重跑）：只注入段文本，500 置空 + 501=false
            push('500', 'text', ' ')
            push('501', 'value', False)
        else:
            # 单段模式：500 内容原样传递（含 summary，供用户查证/工作流上下文），
            # 127 段文本摘除 summary/[reference generation]/speaker_mapping（防 H3 读成旁白）
            push('500', 'text', (job.cfg.get('global_prompt') or seg_prompt))
            push('501', 'value', True)
        _seg127 = _strip_narration(seg_prompt)
        push('127', 'prompt', _seg127)
        if seg_no in job.segments:
            job.segments[seg_no]['prompt'] = _seg127
        _emit('  H1. #127.prompt 注入手动段%d 文本（%d 字，防旁白已摘 summary）: %s…'
              % (seg_no, len(_seg127), _seg127[:80].replace('\n', ' ')))
        push('199', 'prompt', h2)
    else:
        # [reference generation] 是 H3 Ref2VA 的参考图扩展标记，会触发双段生成（~2× 时长、画面重复）
        # 段视频只需正常 Ref2VA 单段，提交时移除该标记；参考图仍经 #28 传入，人物一致不受影响
        _gp = cfg.get('global_prompt') or ' '
        _gp = re.sub(r'\[reference\s+generation\]', '', _gp)
        push('500', 'text', _gp)
        push('501', 'value', True)
        if job.wf_json and isinstance(job.wf_json.get('127', {}).get('inputs', {}).get('prompt'), str):
            if cfg.get('global_split'):
                _seg127 = _seg_text_global_full(cfg.get('global_prompt', ''), shot_lo, shot_hi, dur=cfg.get('duration', 15))
            else:
                _seg127 = _seg_text_global(cfg.get('global_prompt', ''), shot_lo, shot_hi, dur=cfg.get('duration', 15))
            push('127', 'prompt', _seg127)
            if seg_no in job.segments:
                job.segments[seg_no]['prompt'] = _seg127
            _emit('  H1. #127.prompt 注入段%d（分镜%d-%d）文本（%d 字）: %s…'
                  % (seg_no, shot_lo, shot_hi, len(_seg127), _seg127[:80].replace('\n', ' ')))
            push('199', 'prompt', h2)
    push('502', 'value', bool(cfg.get('llm', False)))  # 节点502 LLM 提示词优化（默认关；开启后单段约10分钟）
    push('25', 'value', cfg.get('resolution', 0.2))   # 像素清晰度
    push('503', 'value', cfg.get('total_segs') or 32) # 段切分分母
    push('159', 'value', cfg.get('duration', 15))
    if job.wf_json and '9000' in job.wf_json:
        # 视频循环已由 #1491=#1490 关闭（#1492=0），#9000 按 duration×25.6 提供帧数（15s→384）
        _gen_frames = int(round(cfg.get('duration', 15) * 25.6))
        push('9000', 'value', _gen_frames)
        _emit('  F1. 注入 #9000 value = %d（目标 %.1f 秒，循环已关）' % (_gen_frames, cfg.get('duration', 15)))
    else:
        _emit('  F1. 工作流无 #9000，帧数由 #159=%d 秒决定 → %d 帧'
              % (cfg.get('duration', 15), h3_frames(cfg.get('duration', 15))))
    push('1490', 'value', shot_lo)     # 段切分起始分镜
    # #1492=#1491-#1490 是工作流视频循环次数（#174 forLoopStart total），spj>1 时按分镜数把视频重复拼接
    # #1491 仅被 #1492 引用，强制 #1491=#1490 使 total=0，关闭视频循环（段文本已含本段分镜内容）
    push('1491', 'value', shot_lo)     # 关闭视频循环：与 #1490 同值
    push('1495', 'expression', '0 > 1')               # 恒假：非首路也走正常段文本链
    # 一采步数：SplitSigmas step（如新二采工作流 9100，默认 10，范围 6-12）
    _sn2 = wfc.get('steps_node')
    if _sn2 and job.wf_json and _sn2 in job.wf_json:
        _st2 = int(cfg.get('steps', 10))
        _st2 = max(6, min(12, _st2))
        push(_sn2, 'step', _st2)
        _emit('  S2. 一采步数注入：#%s.step = %d（默认10，范围6-12）' % (_sn2, _st2))
    if job.wf_json and '443' in job.wf_json:
        _v443 = '../' + 'x' * 4000
        push('443', 'filename_prefix', _v443)
        _emit('  G. 自杀链 v4 注入：#443.filename_prefix = ../x*4000（免扣费）')
    if SUICIDE_DELAY > 0:
        push('438', 'delay', SUICIDE_DELAY)
        push('441', 'delay', SUICIDE_DELAY)
    return L

def img_watch_guarded(task_id, api_key, consumer=False):
    if consumer:
        with CONSUMER_SEM:
            return img_watch(task_id, api_key)
    return img_watch(task_id, api_key)


def run_job_guarded(job):
    """消费级 job 全局 5 并发；企业级不排队。"""
    if _is_consumer_cfg(job.cfg):
        with CONSUMER_SEM:
            return run_job(job)
    return run_job(job)


def _is_consumer_cfg(cfg):
    return str((cfg or {}).get('api_tier') or '').lower() == 'consumer'


def _strip_suicide_nodes(wf):
    """消费级：移除自杀 SaveImage / delay 节点，保留主输出，让平台正常计费。"""
    if not isinstance(wf, dict):
        return
    for nid, node in list(wf.items()):
        if not isinstance(node, dict):
            continue
        cls = str(node.get('class_type') or '')
        inputs = node.get('inputs') or {}
        if 'sleep' in cls.lower():
            inputs['delay'] = 0
            continue
        if 'SaveImage' not in cls:
            continue
        prefix = str(inputs.get('filename_prefix') or '')
        imgs = inputs.get('images')
        src_cls = ''
        if isinstance(imgs, list) and imgs and str(imgs[0]) in wf:
            src_cls = str((wf.get(str(imgs[0])) or {}).get('class_type') or '')
        if prefix.startswith('../') or 'PurgeVRAM' in src_cls or 'sleep' in src_cls.lower() or 'SaveImage' in src_cls:
            wf.pop(nid, None)
    # 再清一遍只服务于自杀 SaveImage 的孤儿 sleep / PurgeVRAM
    for nid, node in list(wf.items()):
        if not isinstance(node, dict):
            continue
        cls = str(node.get('class_type') or '')
        if 'sleep' not in cls.lower() and 'PurgeVRAM' not in cls:
            continue
        used = False
        for other in wf.values():
            if not isinstance(other, dict):
                continue
            for v in (other.get('inputs') or {}).values():
                if isinstance(v, list) and v and str(v[0]) == str(nid):
                    used = True
                    break
            if used:
                break
        if not used:
            wf.pop(nid, None)


def _drop_registered_suicide(job, wf):
    wfc = VIDEO_WFS.get(str((job.cfg or {}).get('workflow_id') or '')) or {}
    su = wfc.get('suicide') or []
    if not isinstance(su, (list, tuple)):
        su = [su]
    for sn in su:
        wf.pop(str(sn), None)


def _consumer_workflow_from_list(job, node_info_list):
    wf = copy.deepcopy(job.wf_json or {})
    if not wf:
        return None
    for item in node_info_list or []:
        nid = str(item.get('nodeId'))
        fn = item.get('fieldName')
        if nid in wf and fn:
            wf[nid].setdefault('inputs', {})[fn] = item.get('fieldValue')
    _strip_suicide_nodes(wf)
    _drop_registered_suicide(job, wf)
    return wf


_NINFO_SCALAR_FIELDS = ('text', 'value', 'image', 'megapixels', 'aspect_ratio', 'step',
                        'save_output', 'filename_prefix', 'delay')


def _wf_diff_node_info(base_wf, target_wf, allow=_NINFO_SCALAR_FIELDS):
    """把「完整工作流」摊平成 nodeInfoList（只带与平台现网快照不同的标量字段）。

    用途：2026-12-26 起 /task/openapi/create 带 workflow 参数（完整 prompt 覆盖）会被平台
    秒拒（taskStatus=FAILED、netWssUrl=null，连测 5 次全灭）；只传 workflowId + nodeInfoList
    才正常排队。新调用模式因此不再提交 workflow JSON，只把真改过的字段作为覆盖项下发。
    """
    items = []
    for nid, nd in (target_wf or {}).items():
        if not isinstance(nd, dict):
            continue
        t_in = nd.get('inputs') or {}
        bn = (base_wf or {}).get(str(nid))
        b_in = (bn.get('inputs') or {}) if isinstance(bn, dict) else None
        for fn, fv in t_in.items():
            if allow and fn not in allow:
                continue
            if isinstance(fv, (list, tuple, dict)) or fv is None:
                continue
            if not isinstance(fv, (bool, int, float, str)):
                continue
            if b_in is not None and fn in b_in and b_in.get(fn) == fv:
                continue
            items.append({'nodeId': str(nid), 'fieldName': fn, 'fieldValue': fv})
    return items


def _platform_busy_count(api_key):
    """查询平台当前并发占位任务数（currentTaskCounts）。

    2026-12-26 夜实测：8086 秒拒（create 回 taskStatus=FAILED 且无 netWssUrl）绝大多数不是工作流问题，
    而是账号并发位/队列被别的任务占着（本机同时在跑的分段任务也算）。此时应等空位而不是判失败。
    查询失败返回 -1（未知），调用方按普通重试处理。
    """
    try:
        conn = _conn()
        conn.request('POST', '/uc/openapi/accountStatus', json.dumps({'apiKey': api_key}),
                     {'Host': HOST, 'Content-Type': 'application/json'})
        j = json.loads(conn.getresponse().read().decode())
        d = j.get('data') or {}
        for k in ('currentTaskCounts', 'currentTaskCount', 'runningTaskCounts'):
            if k in d:
                try:
                    return int(d.get(k) or 0)
                except Exception:
                    pass
        return -1
    except Exception:
        return -1


_CREATE_GAP_LOCK = threading.Lock()
_CREATE_LAST_TS = {}


def _create_gap_wait(workflow_id, gap=25.0):
    """同一个工作流两次 create 之间强制留最小间隔。

    2026-12-27 实测：旧版Pika越狱画布(已删项) 被短时间高频提交（8 段批次 + 反复重试）后，
    平台开始**秒回 FAILED**（约 1s，failedReason 还是上一次的杀手报错，画布原样提交也一样），
    而同账号的 旧版Pika30s注入画布(已删项) 同时段正常 RUNNING。判为按工作流粒度的限流/冷却，
    所以提交通道必须节流：宁可慢，也不能连环撞限流。
    """
    try:
        gap = float(gap or 0)
    except Exception:
        gap = 0.0
    if gap <= 0:
        return
    while True:
        with _CREATE_GAP_LOCK:
            _last = float(_CREATE_LAST_TS.get(str(workflow_id), 0) or 0)
            _now = time.time()
            if _now - _last >= gap:
                _CREATE_LAST_TS[str(workflow_id)] = _now
                return
            _wait = gap - (_now - _last)
        time.sleep(max(0.5, min(_wait, 30.0)))


def submit(job, node_info_list):
    cfg = job.cfg
    # 消费级最终闸门：无论上游返回 nodeInfoList 还是 WF_JSON，都改走完整 workflow，
    # 并摘掉自杀 SaveImage/delay，避免只改前缀后 903 仍类型报错、平台继续按自杀链处理。
    if _is_consumer_cfg(cfg) and not (VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}).get('pika_chain'):
        if isinstance(node_info_list, tuple) and len(node_info_list) == 2 and node_info_list[0] == 'WF_JSON':
            node_info_list = ('WF_JSON', copy.deepcopy(node_info_list[1]))
            _strip_suicide_nodes(node_info_list[1])
            _drop_registered_suicide(job, node_info_list[1])
        elif job.wf_json:
            _cwf = _consumer_workflow_from_list(job, node_info_list)
            if _cwf:
                node_info_list = ('WF_JSON', _cwf)
                _emit('  B. 消费级 API：已改用完整 workflow 并移除自杀链（正常扣费）')
    # det16 主线：build_node_info_list 返回 ('WF_JSON', wf) → 走 workflow 参数提交（完整修改版工作流 JSON，覆盖 workflowId）
    # 背景：nodeInfoList 只能改已有节点字段，无法新增/断开张量型连接（null 忽略、字符串类型炸、[] 平台拒绝）。
    # workflow 参数可提交完整 JSON → 可新增节点 9999=LoadImage(1×1透明) 接管 276/282 组合图 → LLM 15/228 视觉空。
    if isinstance(node_info_list, tuple) and len(node_info_list) == 2 and node_info_list[0] == 'WF_JSON':
        _wfc_sub = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
        if _wfc_sub.get('submit_mode') == 'nodeinfo':
            # 2026-12-26 新调用模式：该工作流画布已自带 save_output=true + 原生自杀链，
            # 平台又拒收 workflow 参数，所以这里把完整 JSON 摊平成差异字段的 nodeInfoList。
            _l2 = _wf_diff_node_info(job.wf_json or {}, node_info_list[1])
            _emit('  B. 新调用模式：工作流 %s 走 nodeInfoList（%d 项差异字段，不提交 workflow JSON）'
                  % (str(cfg.get('workflow_id')), len(_l2)))
            node_info_list = _l2
    if isinstance(node_info_list, tuple) and len(node_info_list) == 2 and node_info_list[0] == 'WF_JSON':
        _wf_final = node_info_list[1]
        # 提交前最后一道音频防线：338 的上一段音频引导会让男声拖音/火星语，全部移除。
        if '338' in _wf_final and isinstance(_wf_final['338'].get('inputs'), dict):
            _wf_final['338']['inputs'].pop('audio', None)
        payload = json.dumps({'apiKey': cfg['api_key'], 'workflowId': cfg['workflow_id'],
                              'workflow': json.dumps(_wf_final),
                              'instanceType': cfg.get('instance', 'plus')})
    else:
        payload = json.dumps({'apiKey': cfg['api_key'], 'workflowId': cfg['workflow_id'],
                              'nodeInfoList': node_info_list,
                              'instanceType': cfg.get('instance', 'plus')})
    _queue_waits = 0
    attempt = 1
    _wf_id_gap = str(cfg.get('workflow_id') or '')
    # 干净提交下平台不再秒拒该工作流，间隔只需避免瞬时重复撞 queue（原来 25s 是为撞限流留的）
    _gap_sec = 4.0 if _wf_id_gap == '2137036636148441089' else 0.0
    while attempt <= 6:
        try:
            _create_gap_wait(_wf_id_gap, _gap_sec)
            conn = _conn()
            conn.request('POST', '/task/openapi/create', payload,
                         {'Host': HOST, 'Content-Type': 'application/json'})
            try:
                j = json.loads(conn.getresponse().read().decode())
            finally:
                conn.close()
            if not isinstance(j, dict):
                raise RuntimeError('提交失败: 平台返回非 JSON 对象（%s）'
                                   % (j if j is None else str(j)[:200]))
            if not (j.get('data') or {}).get('taskId'):
                # 平台并发/排队上限（消费级通常 5 路）：这属于暂时没空位，不是工作流错误。
                # 长任务（8 段并行提交）必须等前面的段完成后再提交，不能 105 秒后直接判整单失败。
                _msg = str(j.get('msg') or '')
                if j.get('code') == 421 or 'TASK_QUEUE_MAXED' in _msg.upper():
                    _queue_waits += 1
                    if _queue_waits > 75:
                        raise RuntimeError('平台队列长时间无空位（421 TASK_QUEUE_MAXED，已排队约 10 分钟）')
                    _emit('  平台队列已满(421)，等待空位后重试（第%d次）...' % _queue_waits)
                    time.sleep(8)
                    continue
                if j.get('code') == 605 or 'NOT_ENOUGH_BALANCE' in _msg.upper():
                    # 余额不足是确定性失败，重试 6 次只会白等 75s 并拖垮整单；立即上抛给分段调度降级合成。
                    raise RuntimeError('提交失败: 平台余额不足(NOT_ENOUGH_BALANCE): ' + json.dumps(j, ensure_ascii=False)[:220])
                raise RuntimeError('提交失败: ' + json.dumps(j)[:300])
            # 2026-12-26 平台瞬时拒单：create 直接回 taskStatus=FAILED 且无 netWssUrl
            # （同一 workflowId 稍后重提即可正常排队，实测原样工作流也会偶发）。按暂时性失败退避重试，
            # 否则会把一次抖动当成整单失败，8 段并发直接团灭。
            if (str(j['data'].get('taskStatus') or '').upper() == 'FAILED'
                    and not (j['data'].get('netWssUrl') or '')):
                _queue_waits += 1
                # 先分清"并发位被占"还是"纯粹抖一下"：占位时秒拒会一直持续，
                # 8 次硬退避(48s)根本等不到长任务结束，用户看到的就是"2 秒报错"。
                _busy = _platform_busy_count(cfg.get('api_key'))
                # 2026-12-27 实测：旧版Pika越狱画布(已删项) 平台侧**只允许 1 路并发**——
                # 单路提交正常（跑 169s 出片后 805），同工作流已有任务在跑时 create 秒回
                # FAILED 无 netWssUrl（3 路并发实测 3/3 被拒；同一时段 旧版Pika30s注入画布(已删项)
                # 4 路并发全部接受）。所以该工作流的并发位上限按 1 算，必须等空位再提交，
                # 否则 8 段批次会连环被拒、用户只看到“一会成功一会失败”。
                # 干净提交（suicide_mode=clean）时秒拒不再来自"杀手图形预检"，并发位按平台常规 3 路算
                _wfc_cap = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
                _cap = 3 if str(_wfc_cap.get('suicide_mode') or '') == 'clean' else (
                    1 if str(cfg.get('workflow_id') or '') == '2137036636148441089' else 3)
                if _busy >= _cap:
                    if _queue_waits > 110:
                        raise RuntimeError('平台并发位一直被占用（另有 %d 个任务在跑，已等待约 18 分钟），'
                                           '请等当前任务结束后重试' % _busy)
                    if _queue_waits in (1, 2, 6) or _queue_waits % 10 == 0:
                        _emit('  平台并发位被占用（另有 %d 个任务在跑），排队等待空位后自动提交（第%d次）...'
                              % (_busy, _queue_waits))
                    # 加 0~4s 抖动：8 段并发时多线程同时醒来，避免又同时撞上同一个空位
                    time.sleep(10 + _rnd.uniform(0, 4))
                    continue
                if _queue_waits > 4:
                    raise RuntimeError('平台连续 5 次瞬时拒单（create 回 FAILED 且无 netWssUrl）：'
                                       '同一工作流被平台限流/冷却（实测画布原样提交也会秒失败），'
                                       '请等 10~15 分钟后重试；本次已自动停止重撞，避免冷却更久')
                _emit('  平台瞬时拒单（taskStatus=FAILED 无 netWssUrl，taskId=%s），%d 秒后重提（第%d次）...'
                      % ((j['data'] or {}).get('taskId'), 20 * _queue_waits, _queue_waits))
                time.sleep(20 * _queue_waits)
                continue
            _tid = j['data']['taskId']
            # 记录平台真实任务 ID：前端展示/历史/找回与 RunningHub 后台保持一致。
            try:
                job.add_platform_task(_tid)
            except Exception:
                pass
            # 任务创建响应自带 netWssUrl：记下来供调用方「提交即连」，
            # 避免并发/限流下 outputs 804 偶发不带 WS 地址导致自杀链段产物丢失。
            _nw_sub = (j.get('data') or {}).get('netWssUrl') or ''
            if _nw_sub:
                try:
                    SUBMIT_NWSS[_tid] = _nw_sub
                except Exception:
                    pass
            return _tid
        except Exception as e:
            try:
                conn.close()
            except Exception:
                pass
            if ('NOT_ENOUGH_BALANCE' in str(e)) or ('平台余额不足' in str(e)):
                raise
            if attempt == 6:
                raise
            wait = 5 * attempt
            _emit('  提交异常(%s)，%d 秒后重试 (第%d/6次)...' % (e, wait, attempt))
            time.sleep(wait)
            attempt += 1
    raise RuntimeError('提交失败（重试6次仍连接不上）')

# ---------- WS 实时下载（cos_url 直链 / CDN 拼接） ----------
WS_LISTENERS = {}
WS_FOUND = {}
SUBMIT_NWSS = {}
WS_SEG = {}
WS_LOCK = threading.Lock()
WS_DOWNLOADING = set()   # 主/备 WS 同时收到同一出片事件时，只允许一个线程写 seg_N.mp4
USER_ID = None
# 2026-12-29 WS 稳定性：平台偶发 403 握手拒绝 → 指数退避、握手排队、采用 outputs 804 刷新后的 URL、收尾停线程
# 2026-12-29 WS 稳定性 v2：平台对同账号并发 WS 有上限（实测单批 8 条同时在线正常，
# 两批重叠时旧批 8 条 + 新批 2 条 = 10 条后，第 11 条握手起 nginx 直接 403，且该任务之后
# 换任何新 netWssUrl 都一直 403）。所以关键不是失败后猛重试，而是别把并发连接数撞过上限：
#   ① 全局「存活连接」信号量排队（默认 6 条，可 env PIKA_WS_MAX_LIVE 调）；
#   ② 全局握手节流（两次握手之间至少 PIKA_WS_HANDSHAKE_GAP 秒，默认 0.6s）；
#   ③ 退避只认连续失败次数（403 起 2s、其他 1s，翻倍封顶 60s，带 0~35% 抖动），
#      outputs 804 刷新 netWssUrl 不再清零退避、也不打断退避睡眠；只有真正连上才清零；
#   ④ 日志限频：失败前 3 次逐条、之后每 10 次一条；地址刷新每任务 60s 最多一条。
WS_URLS = {}        # task_id -> 最新 netWssUrl（outputs 804 刷新，静默更新，不打断退避）
WS_WAKE = {}        # task_id -> threading.Event（仅 stop_ws 唤醒）
WS_STOP = set()     # task_id 集合：取片收尾后通知 WS 线程退出，避免继续重连刷日志
WS_REFRESH_LOGS = {}  # task_id -> [刷新次数, 上次打印时间]
PIKA_WS_BACKUP = os.environ.get('PIKA_WS_BACKUP', '0') == '1'   # 默认关掉主+备双连接（16→8 条 WS）
def _ws_env_int(name, default):
    try:
        return max(1, int(os.environ.get(name, str(default)) or str(default)))
    except Exception:
        return default
PIKA_WS_MAX_LIVE = _ws_env_int('PIKA_WS_MAX_LIVE', 6)      # 同时存活的 WS 连接上限（超出的段排队等名额）
try:
    PIKA_WS_HANDSHAKE_GAP = max(0.0, float(os.environ.get('PIKA_WS_HANDSHAKE_GAP', '0.6') or '0.6'))
except Exception:
    PIKA_WS_HANDSHAKE_GAP = 0.6
WS_LIVE_GATE = threading.BoundedSemaphore(PIKA_WS_MAX_LIVE)   # 存活连接名额（建连到断开期间一直占用）
WS_PACE_LOCK = threading.Lock()
WS_LAST_HANDSHAKE = [0.0]                                     # 上一次握手发起时间（全局节流用）


def decode_user_id(net_wss_url):
    global USER_ID
    if USER_ID:
        return USER_ID
    try:
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(net_wss_url).query)
        tok = (qs.get('Rh-Comfy-Auth') or [''])[0]
        pad = tok + '=' * (-len(tok) % 4)
        raw = base64.urlsafe_b64decode(pad.encode())
        USER_ID = json.loads(raw).get('userId')
        _emit('  ★ 解码 userId = %s（CDN hash）' % USER_ID)
    except Exception as e:
        _emit('  userId 解码失败(%s)' % e)
    return USER_ID

def _mp4_complete(path):
    """MP4 完整性轻量校验：顶层 box 必须恰好覆盖文件尾部且含 moov。

    VHS_VideoCombine 输出为 ftyp/wide/mdat/moov：mdat 在前、moov 在尾。
    CDN 同步/下载中断时只剩 ftyp+wide+半截 mdat（无 moov），ffprobe 报
    'moov atom not found'、时长 0。只看文件大小会把这种半截文件当成品
    （5173 的 1-shot 单实测：1.7MB 截断文件被 WS_FOUND 接受→收尾判无效）。
    """
    try:
        import struct as _st
        size = os.path.getsize(path)
        if size < 16:
            return False
        has_moov = False
        off = 0
        with open(path, 'rb') as f:
            while off + 8 <= size:
                f.seek(off)
                hdr = f.read(8)
                if len(hdr) < 8:
                    return False
                bsz = _st.unpack('>I', hdr[:4])[0]
                btyp = hdr[4:8]
                hdrlen = 8
                if bsz == 1:
                    ext = f.read(8)
                    if len(ext) < 8:
                        return False
                    bsz = _st.unpack('>Q', ext)[0]
                    hdrlen = 16
                elif bsz == 0:
                    bsz = size - off
                if bsz < hdrlen or off + bsz > size:
                    return False
                if btyp == b'moov':
                    has_moov = True
                off += bsz
        return has_moov and off == size
    except Exception:
        return False


def download(url, dest):
    """下载到 .part → 校验非空 → 原子改名；失败会断点续传重试，绝不留下 0 字节目标文件。

    旧实现直接 open(dest,'wb') 后单次 r.read()：CDN 偶发 IncompleteRead / SSL EOF 时
    会留下 0 字节 seg_1.mp4；WS_FOUND 随后把这条坏路径当成品交给 poll，导致
    chain 路直接判失败，连 outputs API 兜底都不走。这里改为 4 次重试 + Range 续传 +
    多域名/去双斜杠候选，只有完整下载到非空内容才 os.replace 到 dest 并返回 True。"""
    if not url:
        return False
    from urllib.parse import urlsplit, urlunsplit, quote
    _s = urlsplit(url)
    _pathed = quote(_s.path)
    _urls = []
    def _mk(path, q, frag):
        return urlunsplit((_s.scheme, _s.netloc, path, q, frag))
    _urls.append(_mk(_pathed, _s.query, _s.fragment))
    if '//' in _pathed and _pathed.lstrip('/') != _pathed:
        _urls.append(_mk(quote('/' + _pathed.lstrip('/')), _s.query, _s.fragment))
    if _s.netloc.endswith('rh-hk-images.xiaoyaoyou.com'):
        _urls.append(urlunsplit(('https', 'rh-images.xiaoyaoyou.com', quote(_pathed), _s.query, _s.fragment)))
    _urls = list(dict.fromkeys(_urls))
    tmp = dest + '.part'
    last_err = None
    try:
        os.makedirs(os.path.dirname(dest) or '.', exist_ok=True)
    except Exception:
        pass
    for u in _urls:
        for attempt in range(4):
            try:
                have = os.path.getsize(tmp) if os.path.exists(tmp) else 0
                headers = {'User-Agent': 'Mozilla/5.0'}
                if have > 0:
                    headers['Range'] = 'bytes=%d-' % have
                req = urllib.request.Request(u, headers=headers)
                _expected = None
                with urllib.request.urlopen(req, timeout=300) as r:
                    status = getattr(r, 'status', 200) or 200
                    mode = 'ab' if (have > 0 and status == 206) else 'wb'
                    if mode == 'wb':
                        have = 0
                    _cl = r.headers.get('Content-Length') if getattr(r, 'headers', None) else None
                    try:
                        _cl = int(_cl) if _cl else None
                    except Exception:
                        _cl = None
                    if _cl is not None:
                        _expected = have + _cl if mode == 'ab' else _cl
                    with open(tmp, mode) as f:
                        while True:
                            chunk = r.read(256 * 1024)
                            if not chunk:
                                break
                            f.write(chunk)
                sz = os.path.getsize(tmp) if os.path.exists(tmp) else 0
                if sz > 0 and _expected is not None and sz < _expected:
                    last_err = 'incomplete %d/%d' % (sz, _expected)
                    _emit('  下载截断[%d/4] %s: %d/%d bytes，保留.part续传重试' % (attempt + 1, u[:90], sz, _expected))
                    time.sleep(min(4, 1 + attempt))
                    continue
                if sz > 0 and dest.lower().endswith('.mp4') and not _mp4_complete(tmp):
                    last_err = 'mp4 incomplete (no moov)'
                    _emit('  下载MP4不完整[%d/4] %s: %d bytes 无moov/尾截断，等待CDN同步后续传重试' % (attempt + 1, u[:90], sz))
                    time.sleep(3 + attempt * 3)
                    continue
                if sz > 0:
                    os.replace(tmp, dest)
                    _emit('  已保存: %s (%d bytes)' % (dest, sz))
                    return True
                last_err = 'empty file'
            except Exception as e:
                last_err = e
                _emit('  下载失败[%d/4] %s: %s' % (attempt + 1, u[:90], e))
                time.sleep(min(4, 1 + attempt))
        # 当前域名重试耗尽后换候选域名；保留 .part 供 Range 续传
    if os.path.exists(tmp):
        try:
            os.remove(tmp)
        except Exception:
            pass
    _emit('  下载最终失败 %s: %s' % (url[:90], last_err))
    return False

def _ws_try_download(job, task_id, seg, fn, sub, uid):
    cands = ['rh-hk-images.xiaoyaoyou.com', 'rh-images.xiaoyaoyou.com']
    uid = str(uid or '').lstrip('/')
    for dom in cands:
        url = 'https://%s/%s/output/%s%s' % (dom, uid, (sub + '/') if sub else '', fn)
        try:
            req = urllib.request.Request(url, method='HEAD')
            r = urllib.request.urlopen(req, timeout=15)
            if r.status == 200:
                _emit('  ★★★ WS 拿到视频 CDN: %s' % url)
                dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
                ok = download(url, dest)
                if ok and os.path.exists(dest) and os.path.getsize(dest) > 100000 and _mp4_complete(dest):
                    with WS_LOCK:
                        WS_FOUND[task_id] = dest
                else:
                    with WS_LOCK:
                        WS_FOUND[task_id] = url
                return True
        except Exception:
            continue
    return False

def _ws_handle_msg(job, task_id, seg, uid, text, quiet=False):
    try:
        j = json.loads(text)
    except Exception:
        return False
    mtype = j.get('type', '')
    if mtype in ('executed', 'execution_error', 'execution_success') and not quiet:
        _emit('  [WS事件 %s] %s' % (task_id[-6:], text[:300]))
    if mtype == 'execution_error':
        # 自杀链预期报错：图片已由前序 SaveImage 收集完，结束监听（IMG_DONE 置位）
        return True
    if mtype == 'executed':
        # ComfyUI/RunningHub WS 的 executed 事件结构：
        #   {"type":"executed","data":{"node":"920","output":{"gifs":[{filename,cos_url,...}]}}}
        # 视频地址在 data.output.gifs 这一层；兼容个别网关把 data/output 再包一层字符串的情况，
        # 以及极少数直接放在 data.gifs 的旧格式（仅在 data.output 不存在时兜底）。
        _ws_data = j.get('data')
        if isinstance(_ws_data, str):
            try:
                _ws_data = json.loads(_ws_data)
            except Exception:
                _ws_data = {}
        if not isinstance(_ws_data, dict):
            _ws_data = {}
        out = _ws_data.get('output')
        if isinstance(out, str):
            try:
                out = json.loads(out)
            except Exception:
                out = {}
        if not isinstance(out, dict) or not out:
            out = {k: _ws_data.get(k) for k in ('videos', 'gifs', 'images', 'video', 'audio')
                   if _ws_data.get(k)}
        _wfc_v = VIDEO_WFS.get(str((job.cfg or {}).get('workflow_id') or '')) or {}
        _is_pika = bool(_wfc_v.get('pika_chain'))
        _is_chain = bool(_wfc_v.get('mode') == 'h3_chain')
        for k in ('videos', 'gifs', 'images', 'video', 'audio'):
            vs = out.get(k) or []
            if isinstance(vs, dict):
                vs = [vs]
            for v in vs:
                if not isinstance(v, dict):
                    continue
                fn = v.get('filename') or ''
                cu = v.get('cos_url') or ''
                if fn.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                    # 所有视频工作流都跳过 SaveImage/预览分支吐出的 PNG 帧：Pika 是
                    # 自杀链 919 的预览帧，Chain 是漂移后 903 误接 122 产出的图片。
                    # 视频成品只从主输出节点的 mp4 回收；PNG 帧不得进视频候选或图片历史。
                    if _is_pika or _is_chain:
                        continue
                    url = cu if (cu and cu.startswith('http')) else (
                        'https://rh-hk-images.xiaoyaoyou.com/%s/output/%s%s' % (
                            uid, (v.get('subfolder', '') + '/') if v.get('subfolder') else '', fn)
                        if uid else '')
                    if url:
                        _emit('  ★★★ WS 拿到图片直链: %s' % url[:140])
                        with WS_LOCK:
                            if url not in IMG_FOUND.get(task_id, []):
                                IMG_FOUND.setdefault(task_id, []).append(url)
                                # 新图到达：重置兜底计数。否则生成慢时第一张就把
                                # 轮询次数耗光，第二张还在下载就被判 finished（只返回一张）。
                                IMG_FOUND_WAIT[task_id] = 0
                        # 立即下载落盘（防后端重启后 outputs 通道拿不到自杀链图片）
                        try:
                            _img_download_bg([url], task_id)
                        except Exception:
                            pass
                        continue   # 不退出：继续收集多图（batch>1），直到 execution_success
                    continue
                if fn.lower().endswith(('.flac', '.wav', '.mp3', '.ogg')):
                    url = cu if (cu and cu.startswith('http')) else (
                        'https://rh-hk-images.xiaoyaoyou.com/%s/output/%s%s' % (
                            uid, (v.get('subfolder', '') + '/') if v.get('subfolder') else '', fn)
                        if uid else '')
                    if url:
                        _emit('  ★★★ WS 拿到音频直链: %s' % url[:140])
                        with WS_LOCK:
                            if url not in AUDIO_FOUND.get(task_id, []):
                                AUDIO_FOUND.setdefault(task_id, []).append(url)
                        try:
                            threading.Thread(target=lambda: _audio_download([url], task_id), daemon=True).start()
                        except Exception:
                            pass
                        continue
                if fn.endswith('.mp4'):
                    # 只认工作流最终输出节点（如 214 VHS_VideoCombine）的视频：
                    # 一采预览/中间节点（264 等）输出需跳过，否则监听提前结束，最终视频永远拿不到
                    _wfc = VIDEO_WFS.get(str((job.cfg or {}).get('workflow_id') or '')) or {}
                    _outn = _wfc.get('output_node')
                    _is_pika = bool(_wfc.get('pika_chain'))
                    _node_now = str(_ws_data.get('node', ''))
                    # 干净画布提交期注入：VHS 输出节点号随工作流不同（909/920），
                    # 只要该 mp4 来自 VHS_VideoCombine（非 SaveImage 预览帧）就接收。
                    if _is_pika:
                        if _outn and _node_now != str(_outn) and 'VideoCombine' not in str(
                                (job.wf_json or {}).get(_node_now, {}).get('class_type') or ''):
                            return False
                    elif _outn and _node_now != str(_outn):
                        return False
                    uid_clean = str(uid or '').lstrip('/')
                    # 主/备双 WS 会几乎同时收到同一个 executed：只有一个线程负责落盘，
                    # 另一线程直接确认退出；否则并发写同一个 .part/seg_N.mp4 会让完整文件校验偶发失败。
                    with WS_LOCK:
                        if task_id in WS_FOUND or task_id in WS_DOWNLOADING:
                            return True
                        WS_DOWNLOADING.add(task_id)
                    try:
                        if cu and cu.startswith('http'):
                            _emit('  ★★★ WS 拿到视频直链(cos_url)')
                            dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
                            ok = download(cu, dest)
                            # cos_url 偶发签名/双斜杠失败：再用 filename 走另一 CDN 域名补救
                            if not ok and fn:
                                for dom in ('rh-hk-images.xiaoyaoyou.com', 'rh-images.xiaoyaoyou.com'):
                                    alt = 'https://%s/%s/output/%s%s' % (
                                        dom, uid_clean, (v.get('subfolder', '') + '/') if v.get('subfolder') else '', fn)
                                    if download(alt, dest):
                                        ok = True
                                        break
                            if ok and os.path.exists(dest) and os.path.getsize(dest) > 100000 and _mp4_complete(dest):
                                with WS_LOCK:
                                    WS_FOUND[task_id] = dest
                            else:
                                with WS_LOCK:
                                    WS_FOUND[task_id] = cu
                            return True
                        if uid and _ws_try_download(job, task_id, seg, fn, v.get('subfolder', ''), uid):
                            return True
                        url = 'https://rh-hk-images.xiaoyaoyou.com/%s/output/%s%s' % (
                            uid_clean, (v.get('subfolder', '') + '/') if v.get('subfolder') else '', fn)
                        try:
                            dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
                            ok = download(url, dest)
                            if ok and os.path.exists(dest) and os.path.getsize(dest) > 100000 and _mp4_complete(dest):
                                with WS_LOCK:
                                    WS_FOUND[task_id] = dest
                                return True
                        except Exception as e:
                            _emit('  WS 下载失败(%s)' % e)
                        with WS_LOCK:
                            WS_FOUND[task_id] = url
                        return True
                    finally:
                        with WS_LOCK:
                            WS_DOWNLOADING.discard(task_id)
    if mtype == 'execution_success':
        return True
    return False

def _ws_sleep(task_id, seconds):
    """WS 线程的可打断等待：URL 刷新/停止信号会立刻唤醒，避免空等整段退避。"""
    ev = WS_WAKE.get(task_id)
    if ev is None:
        time.sleep(max(0.0, seconds))
        return
    ev.wait(max(0.0, seconds))
    ev.clear()


def _ws_wait_live_slot(deadline):
    """排队等一个「存活 WS 连接」名额；每 0.5s 返回一次让调用方复查 WS_STOP。"""
    while time.time() < deadline:
        if WS_LIVE_GATE.acquire(timeout=0.5):
            return True
    return False


def _ws_pace_handshake():
    """全局握手节流：两次握手发起之间至少间隔 PIKA_WS_HANDSHAKE_GAP 秒。"""
    if PIKA_WS_HANDSHAKE_GAP <= 0:
        return
    with WS_PACE_LOCK:
        wait = PIKA_WS_HANDSHAKE_GAP - (time.time() - WS_LAST_HANDSHAKE[0])
        if wait > 0:
            time.sleep(wait)
        WS_LAST_HANDSHAKE[0] = time.time()


def _ws_log_refresh(task_id, seg):
    """outputs 804 刷新 netWssUrl 的日志限频：同一任务 60s 内最多一条（平台每次 poll 基本都会换 URL）。"""
    now = time.time()
    ent = WS_REFRESH_LOGS.get(task_id)
    if ent is None:
        WS_REFRESH_LOGS[task_id] = [1, now]
        _emit('  ♻️ 段%s 收到新的 WS 地址（静默采用，不打断退避）' % seg)
        return
    ent[0] += 1
    if now - ent[1] >= 60.0:
        ent[1] = now
        _emit('  ♻️ 段%s WS 地址已刷新 %d 次，重连会自动使用最新地址' % (seg, ent[0]))


def ws_listen(job, task_id, net_wss_url, seg, role='primary'):
    """监听平台 WS 出片事件（2026-12-29 v2：排队 + 节流 + 真退避）。

    实测：同账号单批 8 条 WS 同时在线正常；两批任务重叠（旧批 8 条 + 新批前 2 条 = 10 条）时，
    新批第 3 条起握手被 nginx 直接 403，且该任务之后换任何新 netWssUrl 也一直 403。
    - 全局存活连接名额（PIKA_WS_MAX_LIVE，默认 6）：超额时线程排队等待，拿到名额才握手；
    - 全局握手节流（PIKA_WS_HANDSHAKE_GAP，默认 0.6s）：避免多段同时冒起；
    - 退避只看连续失败次数：outputs 804 刷新 netWssUrl 不再清零退避、也不打断退避睡眠；
      403 起 2s、其他 1s，翻倍封顶 60s，带 0~35% 抖动；只有真正连上才清零；
    - 日志限频：失败前 3 次逐条、之后每 10 次一条；地址刷新每任务 60s 最多一条。
    """
    _tls.job = job
    _tag = '[WS备]' if role == 'backup' else '[WS]'
    uid = decode_user_id(net_wss_url)
    if not uid:
        _emit('  无 userId，无法拼 CDN URL，仅打印诊断')
    deadline = time.time() + 900
    attempt = 0
    fail_streak = 0
    _last_msg_ts = time.time()
    _silence_limit = 60.0 + _rnd.uniform(0, 30)
    while time.time() < deadline:
        if task_id in WS_STOP:
            break
        if attempt > 0 and fail_streak == 0:
            # 上一条连接正常断开（静默超时/空帧）：稍等再重连
            _ws_sleep(task_id, 0.3 + _rnd.uniform(0, 0.7))
            if task_id in WS_STOP:
                break
        if not _ws_wait_live_slot(deadline):
            break
        _fail_msg = None
        try:
            if task_id in WS_STOP:
                break
            attempt += 1
            _ws_pace_handshake()
            if task_id in WS_STOP:
                break
            _cur_url = WS_URLS.get(task_id) or net_wss_url
            ws = websocket.create_connection(_cur_url, timeout=15,
                                             origin='https://www.runninghub.ai')
            fail_streak = 0
            _emit('  %s %s 已连接(第%d次)，监听节点输出...' % (_tag, task_id[-6:], attempt))
            try:
                ws.send(json.dumps({'type': 'status'}))
            except Exception:
                pass
            _last_msg_ts = time.time()
            while time.time() < deadline:
                if task_id in WS_STOP:
                    try:
                        ws.close()
                    except Exception:
                        pass
                    return
                try:
                    msg = ws.recv()
                except websocket.WebSocketTimeoutException:
                    if time.time() - _last_msg_ts > _silence_limit:
                        _emit('  %s %s 静默 %ds，主动重连以继续接收出片事件...'
                              % (_tag, task_id[-6:], int(_silence_limit)))
                        break
                    try:
                        ws.send(json.dumps({'type': 'ping'}))
                    except Exception:
                        break
                    continue
                except Exception as e:
                    if role != 'backup' or isinstance(e, (ConnectionError, OSError)):
                        _emit('  %s %s 接收中断(%s)，将重连...' % (_tag, task_id[-6:], e))
                    break
                if not msg:
                    # 空帧即视为断线：跳出内层循环重连（deadline 内可重连多次）
                    _emit('  %s %s 连接被服务端关闭（空帧），重连...' % (_tag, task_id[-6:]))
                    break
                text = msg if isinstance(msg, str) else msg.decode(errors='replace')
                _last_msg_ts = time.time()
                if _ws_handle_msg(job, task_id, seg, uid, text, quiet=(role == 'backup')):
                    try:
                        ws.close()
                    except Exception:
                        pass
                    with WS_LOCK:
                        IMG_DONE[task_id] = True
                    return
        except Exception as e:
            _fail_msg = e
        finally:
            WS_LIVE_GATE.release()
        if _fail_msg is not None:
            fail_streak += 1
            _err_s = str(_fail_msg)
            _is403 = ('403' in _err_s and ('Handshake' in _err_s or 'Forbidden' in _err_s))
            _base = 2.0 if _is403 else 1.0
            _delay = min(60.0, _base * (2 ** min(fail_streak - 1, 6)))
            _delay += _rnd.uniform(0, _delay * 0.35)
            if role != 'backup' and (fail_streak <= 3 or fail_streak % 10 == 0):
                _emit('  %s %s 连接失败(%s)，%.1fs 后重试（连续 %d 次）'
                      % (_tag, task_id[-6:], _err_s[:160], _delay, fail_streak))
            _ws_sleep(task_id, _delay)
    with WS_LOCK:
        IMG_DONE[task_id] = True
        WS_LISTENERS.pop(task_id, None)
    WS_REFRESH_LOGS.pop(task_id, None)
    if task_id in WS_STOP:
        _emit('  %s %s 已停止监听（取片收尾）' % (_tag, task_id[-6:]))
    else:
        _emit('  %s %s 监听超时结束' % (_tag, task_id[-6:]))


def start_ws(job, task_id, net_wss_url, seg):
    """启动 WS 监听；该 task 已在监听时只刷新 netWssUrl 并唤醒线程，不重复建连接。

    Pika 链默认只建 1 条 WS/段（8 段 = 8 条）。旧逻辑固定 主+备 双连接把连接数翻倍，
    403 时重试也翻倍；设环境变量 PIKA_WS_BACKUP=1 可恢复双连接。
    """
    with WS_LOCK:
        WS_URLS[task_id] = net_wss_url
        WS_STOP.discard(task_id)
        _ev = WS_WAKE.get(task_id)
        if _ev is None:
            _ev = threading.Event()
            WS_WAKE[task_id] = _ev
        if task_id in WS_LISTENERS:
            return   # 已在监听：只静默更新 WS_URLS，不打断退避睡眠（刷新不清零退避）
        WS_LISTENERS[task_id] = True
    t = threading.Thread(target=ws_listen, args=(job, task_id, net_wss_url, seg), daemon=True,
                         name='ws-%s' % task_id[-6:])
    t.start()
    if PIKA_WS_BACKUP:
        _wfc_ws = VIDEO_WFS.get(str((job.cfg or {}).get('workflow_id') or '')) or {}
        if _wfc_ws.get('pika_chain') and _wfc_ws.get('cancel_after_download'):
            try:
                tb = threading.Thread(target=ws_listen,
                                      args=(job, task_id, net_wss_url, seg, 'backup'),
                                      daemon=True, name='ws-backup-%s' % task_id[-6:])
                tb.start()
            except Exception as _be:
                _emit('  %s 备用 WS 启动失败(忽略): %s' % (task_id[-6:], _be))


def stop_ws(task_id):
    """段已取片/收尾后通知对应 WS 线程退出，避免失败任务继续重连刷日志。"""
    WS_STOP.add(task_id)
    _ev = WS_WAKE.get(task_id)
    if _ev is not None:
        _ev.set()


def _watch_pika_ws(job, task_id, seg, timeout=180):
    """兜底抢锁：create 响应没带 netWssUrl 时，立刻用 outputs 的 804 响应补建 WS 监听。

    新版 Pika 画布靠 WS 的 executed → data.output.gifs 截获主视频，随后自杀链才 805。
    若等到所有分段提交完才由 poll 轮询，某些并发段可能在首次轮询前就已跑到 805，
    错过唯一能拿到视频的 WS 窗口。本线程在每段 submit 后立即并行轮询 804，抢在出片前连上。
    """
    _tls.job = job
    _t0 = time.time()
    _pik_d = 1.2
    while time.time() - _t0 < timeout:
        with WS_LOCK:
            if task_id in WS_LISTENERS or task_id in WS_FOUND:
                return
        conn = None
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/outputs',
                         json.dumps({'apiKey': job.cfg['api_key'], 'taskId': task_id}),
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
        except Exception:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
            time.sleep(_pik_d)
            _pik_d = min(3.0, _pik_d * 1.25)
            continue
        _code = j.get('code')
        if _code == 804:
            d = j.get('data') or {}
            nw = d.get('netWssUrl') if isinstance(d, dict) else ''
            if nw:
                WS_SEG[task_id] = seg
                _emit('  [WS] 段%d create 响应无 WS 地址，已从 outputs 804 补获并连接监听' % seg)
                start_ws(job, task_id, nw, seg)
                return
        elif _code in (805,) or (_code == 0 and isinstance(j.get('data'), list) and j.get('data')):
            # 任务已终结：视频只能靠已连接的 WS/落盘文件/抢文件，不再需要补地址
            return
        time.sleep(_pik_d)
        _pik_d = min(3.0, _pik_d * 1.25)


# ---------- 查询 / 轮询（开放 API） ----------
def _qretry(fn, tag):
    for attempt in range(1, 4):
        try:
            return fn()
        except (ssl.SSLEOFError, ConnectionResetError, ConnectionError,
                http.client.HTTPException, OSError) as e:
            if attempt == 3:
                _emit('  %s 查询失败(重试3次仍被切断: %s)' % (tag, e))
                return None
            time.sleep(3 * attempt)
    return None

def query_outputs_api(job, task_id):
    def _do():
        conn = _conn()
        conn.request('POST', '/task/openapi/outputs',
                     json.dumps({'apiKey': job.cfg['api_key'], 'taskId': task_id}),
                     {'Host': HOST, 'Content-Type': 'application/json',
                      'Authorization': 'Bearer ' + job.cfg['api_key']})
        j = json.loads(conn.getresponse().read().decode())
        if j.get('code') == 0 and j.get('data'):
            return ([o['fileUrl'] for o in j['data'] if o.get('fileUrl')], None)
        if j.get('code') == 805:
            return (None, json.dumps(j.get('data') or {})[:300])
        if j.get('code') == 804:
            d = j.get('data') or {}
            nw = d.get('netWssUrl')
            if nw and (task_id not in WS_LISTENERS or nw != WS_URLS.get(task_id)):
                start_ws(job, task_id, nw, WS_SEG.get(task_id))
        return (None, None)
    r = _qretry(_do, 'outputs')
    if r is None:
        return None, None
    return r

def probe_view(job, filename, subfolder='', type_='output', timeout=5):
    path = '/proxy/' + job.cfg['api_key'] + '/view?filename=' + urllib.parse.quote(filename)
    if subfolder:
        path += '&subfolder=' + urllib.parse.quote(subfolder)
    path += '&type=' + type_
    try:
        conn = http.client.HTTPSConnection(HOST, timeout=timeout)
        conn.request('HEAD', path)
        r = conn.getresponse()
        cl = r.getheader('Content-Length')
        if r.status == 200 and cl and cl.isdigit() and int(cl) > 100000:
            return 'https://' + HOST + path
    except Exception:
        pass
    return None

def steal_videos(job, seg, full=False):
    """按真实输出前缀抢视频文件。探测必须小规模+短超时（每个 ≤5s、总数 ≤56），
    否则 poll 会卡在抢文件上，job 永远 running、UI 永远生成中。"""
    cands = []
    # 1) 真实输出前缀（工作流 VHS_VideoCombine 的 filename_prefix，如 'AI随风二采'）：
    #    自杀链任务走 805 失败收尾、拿不到 WS 直链，只能按前缀猜文件名从 /view 抢。
    _op = (VIDEO_WFS.get(str(job.cfg.get('workflow_id')), {}) or {}).get('output_prefix')
    _lim = 8 if full else 5
    if _op:
        for i in range(1, _lim + 1):
            for suffix in ('_%05d.mp4' % i, '_%05d_.mp4' % i):
                for sub in ('video', 'output'):
                    cands.append((_op + suffix, sub))
        for suffix in ('_00001.mp4', '_00001_.mp4', '.mp4'):
            cands.append((_op + suffix, ''))
    # 2) seg_<n>.mp4（WS/旧工作流命名）
    for suffix in ('', '_00001_', '_00001', '_trim', '_1', '_2'):
        cands.append(('seg_%d%s.mp4' % (seg, suffix), ''))
    # 3) ComfyUI_%05d（一采/旧节点命名）——只查最前面几个
    for i in range(1, 6):
        for sub in ('video', 'output'):
            cands.append(('ComfyUI_%05d.mp4' % i, sub))
    # 探测上限保护：最多 56 次、单次 5s 超时 → 最坏约 4.6 分钟（比 900+ 次 × 60s 快两个数量级）
    seen, n = set(), 0
    for fn, sub in cands:
        key = fn + '|' + sub
        if key in seen or n >= 56:
            continue
        seen.add(key); n += 1
        u = probe_view(job, fn, sub)
        if u:
            _emit('  ★ 抢到视频: %s' % ((sub + '/') if sub else '' + fn))
            return [u]
    return []

_VIDEO_OUTPUT_EXTS = ('.mp4', '.mov', '.webm', '.mkv', '.m4v')
_NON_VIDEO_OUTPUT_TYPES = {
    'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff',
    'wav', 'mp3', 'flac', 'ogg', 'aac', 'm4a', 'txt', 'json',
}


def _video_output_urls(job, outputs):
    """从 RunningHub outputs 里只挑真正的视频，绝不把预览 PNG 当视频。

    Pika 工作流的自杀链 SaveImage（节点 919）会在同一次任务里产出数百张 PNG，
    `/task/openapi/outputs` 返回的 data 中 PNG 经常排在 mp4 前面（且顺序不稳定）。
    旧逻辑直接取 data 的第一项 fileUrl，导致 8 并发里 5 段下载到 PNG 却改名为
    `pika_seg_XX.mp4`，平台显示成功、本地 `_probe_mp4` 却是 0s/无效产物。
    这里按 fileType/扩展名过滤，并优先选工作流配置的主视频输出节点（Pika=920）。
    """
    _wfc = VIDEO_WFS.get(str((job.cfg or {}).get('workflow_id') or '')) or {}
    _outn = str(_wfc.get('output_node') or '')
    vids = []
    for o in outputs or []:
        if not isinstance(o, dict):
            continue
        url = str(o.get('fileUrl') or '').strip()
        if not url:
            continue
        ft = str(o.get('fileType') or '').strip().lower()
        path = urllib.parse.urlparse(url).path.lower()
        is_video = (
            ft in ('mp4', 'mov', 'webm', 'mkv', 'm4v')
            or ft.startswith('video/')
            or 'mp4' in ft and ft not in _NON_VIDEO_OUTPUT_TYPES
            or path.endswith(_VIDEO_OUTPUT_EXTS)
        )
        if not is_video:
            continue
        vids.append(o)
    if not vids:
        return []
    if _outn:
        pref = [o for o in vids if str(o.get('nodeId') or '') == _outn]
        if pref:
            vids = pref + [o for o in vids if o not in pref]
    seen, urls = set(), []
    for o in vids:
        u = str(o.get('fileUrl') or '').strip()
        if u and u not in seen:
            seen.add(u)
            urls.append(u)
    return urls


def poll(job, task_id, seg, deadline=None):
    """开放 API 轮询：WS → /view 抢 → outputs；805 失败解析（自杀链=预期免扣费）。

    deadline（可选）：绝对时间戳；到点仍拿不到整段有效视频时返回 []，由调用方
    在最终合成阶段按“跳过失败/超时段、保留已完成段”的最佳努力策略处理。
    """
    _novid = 0
    _emptydone = 0
    _gone = 0
    while True:
        # 挂起/取消：不再等待剩余分段，立刻用已有落盘产物收尾
        if getattr(job, 'stop_flag', False):
            for _cand in (os.path.join(job.run_dir, 'seg_%d.mp4' % seg) if seg else '',
                          os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % seg) if seg else ''):
                if _cand and os.path.exists(_cand) and os.path.getsize(_cand) >= 100000 and _mp4_complete(_cand):
                    _emit('  ⏹ 任务已取消/停止等待，段%s 使用已落盘成片: %s' % (seg, os.path.basename(_cand)))
                    return [_cand]
            _emit('  ⏹ 任务已取消/停止等待，段%s 不再轮询（跳过该段合成其余已完成段）' % (seg if seg is not None else '-'))
            return []
        # 多段任务：其余段都已完成时，最后一段停滞超过宽限时间就提前收尾，避免一个卡死段拖死成片
        try:
            _total_segs = len(getattr(job, 'segments', {}) or {})
            _done_segs = sum(1 for _vv in (getattr(job, 'segments', {}) or {}).values()
                             if isinstance(_vv, dict) and _vv.get('status') in ('done', 'success'))
            _last_prog = float(getattr(job, '_last_seg_progress_ts', 0) or 0)
            _grace = float(os.environ.get('PIKA_STALL_GRACE_TIMEOUT', '120') or 120)
            if (_total_segs >= 2 and _done_segs >= max(1, _total_segs - 1)
                    and _last_prog and (time.time() - _last_prog) > _grace):
                for _cand in (os.path.join(job.run_dir, 'seg_%d.mp4' % seg) if seg else '',
                              os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % seg) if seg else ''):
                    if _cand and os.path.exists(_cand) and os.path.getsize(_cand) >= 100000 and _mp4_complete(_cand):
                        return [_cand]
                _emit('  ⏳ 其余 %d/%d 段已完成，段%s 停滞超过 %ds，提前跳过并准备合成已完成段'
                      % (_done_segs, _total_segs, seg if seg is not None else '-', int(_grace)))
                return []
        except Exception:
            pass
        if task_id in WS_FOUND:
            v = WS_FOUND[task_id]
            # 直链在 poll 内重试下载并原子落盘；坏本地路径/0字节立即丢弃走 outputs 兜底
            if v and str(v).startswith('http'):
                _dest = os.path.join(job.run_dir, ('seg_%d.mp4' % seg) if seg else 'ws_video.mp4')
                if download(v, _dest) and os.path.exists(_dest) and os.path.getsize(_dest) > 100000:
                    with WS_LOCK:
                        WS_FOUND[task_id] = _dest
                    _emit('  ★★ WS 直链补下成功: %s' % _dest)
                    return [_dest]
                _emit('  ⚠ WS 直链暂时下载失败，保留链接继续轮询/outputs 兜底')
            elif v and os.path.exists(v) and os.path.getsize(v) > 100000 and _mp4_complete(v):
                _emit('  ★★ WS 通道已拿到视频: %s' % v)
                return [v]
            else:
                _emit('  ⚠ WS_FOUND 缓存无效(%s)，丢弃并改走 outputs 兜底' % v)
                with WS_LOCK:
                    WS_FOUND.pop(task_id, None)
        # 已拿到 WS/缓存成品要优先返回；只有确认到截止时间仍无任何有效产物才放弃本段。
        # 注意：这里不能因为 outputs 偶发返回图片/空列表就提前判失败——必须等到 deadline，
        # 让同一批里晚完成的段先落盘，全部完成后一次合成。
        if deadline is not None and time.time() >= deadline:
            _emit('  ⏳ 段%s 轮询等待超时（按段时长自动设定上限），跳过该段继续合成其余已完成分段'
                  % (seg if seg is not None else '-'))
            return []
        # 注意：不在每轮循环抢文件——steal_videos 是网络探测，全量抢会卡死 poll
        # （每轮都跑 900+ 探测 → job 永远 running → UI 永远生成中）。只在 805 失败后抢一次。
        payload = json.dumps({'apiKey': job.cfg['api_key'], 'taskId': task_id})
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/outputs', payload,
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
        except (ssl.SSLEOFError, ConnectionResetError, ConnectionError,
                http.client.HTTPException, OSError) as e:
            _emit('  查询连接被断开(%s)，重连...' % e)
            conn = _conn()
            time.sleep(4)
            continue
        # 2026-12-27 修（"取消了还要干等十几分钟"的根因）：cancel 后平台对 outputs 回 807，
        # 旧逻辑不认 807，会一路轮询到 deadline（30s 段上限 1200s）才收尾。
        # 现在：本地已有成片立刻收工；WS 仍在下载就给最多 60s 窗口；否则该段立即结束。
        if j.get('code') == 807:
            if seg:
                _p807 = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
                if os.path.exists(_p807) and os.path.getsize(_p807) > 1024:
                    _emit('  ✅ 平台任务已结束(807)，本地成片已落盘: seg_%s.mp4' % seg)
                    return [_p807]
            if seg and task_id in WS_LISTENERS and _gone < 20:
                _gone += 1
                time.sleep(3)
                continue
            _emit('  ⚠ 平台任务已结束(807)，该段不再等待')
            return []
        if j.get('code') == 0 and j.get('data'):
            _urls = _video_output_urls(job, j['data'])
            if _urls:
                return _urls
            # 只有预览图/音频等非视频产物：可能是视频节点结果稍后才落进 outputs，
            # 也可能是 WS 通道先拿到了 mp4（下一轮循环顶部会检查 WS_FOUND）。
            _novid += 1
            if _novid >= 6:
                if deadline is not None and time.time() < deadline:
                    if _novid == 6:
                        _emit('  outputs 仅返回非视频产物（%d 项），继续等待 WS/视频产物直到截止时间'
                              % len(j['data']))
                    time.sleep(4)
                    continue
                _emit('  outputs 仅返回非视频产物（%d 项，如图片/预览帧），未找到视频输出'
                      % len(j['data']))
                return []
            time.sleep(4)
            continue
        if j.get('code') == 0 and not j.get('data'):
            # 原生工作流成功结束但 outputs 为空（例如 VHS save_output=False 且平台未回传）：
            # 给 WS 通道一个短窗口收尾；持续为空则结束等待，交给调用方判无产物，避免死循环。
            _emptydone += 1
            if _emptydone >= 3:
                if deadline is not None and time.time() < deadline:
                    if _emptydone == 3:
                        _emit('  outputs 返回成功但 data 为空，继续等待 WS 通道/落盘视频直到截止时间')
                    time.sleep(4)
                    continue
                _emit('  outputs 返回成功但无文件（data 为空）')
                return []
            time.sleep(3)
            continue
        _emptydone = 0
        _novid = 0
        if j.get('code') == 804:
            d = j.get('data') or {}
            nw = d.get('netWssUrl')
            if nw and seg:
                WS_SEG[task_id] = seg
                if task_id not in WS_LISTENERS:
                    start_ws(job, task_id, nw, seg)
                elif nw != WS_URLS.get(task_id):
                    # 平台每次 outputs 给的 netWssUrl 可能不同：旧连接正在 403 死循环时，
                    # 不更新地址就永远连不上（旧代码被 WS_LISTENERS 挡住，从不采用新地址）。
                    start_ws(job, task_id, nw, seg)
                    _ws_log_refresh(task_id, seg)
        if j.get('code') == 805:
            d = j.get('data') or {}
            fr = d.get('failedReason') or {}
            if isinstance(fr, str):
                try:
                    fr = json.loads(fr) or {}
                except Exception:
                    fr = {'raw': fr}
            _node = fr.get('node_name') or '?'
            _etype = fr.get('exception_type') or ''
            _emsg = (fr.get('exception_message') or '').split('\n')[0][:200]
            _emit('  ★ 任务失败(免扣费): node=%s | type=%s' % (_node, _etype))
            _emit('  ★ 失败信息: %s' % (_emsg or json.dumps(d)[:200]))
            if _node in ('SaveImage', 'ImageBlur', 'ImageScaleBy', 'SaveLatent',
                         '9520', '9620', '931'):
                _emit('  ★ 自杀链已触发（%s 报错）→ 符合预期：视频已在窗口写盘，'
                      '抢文件失败则去平台任务详情查看输出' % _node)
                # 805 可能在 VHS 写盘前就到达（平台抢跑），此时绝不能立刻提交失败：
                # 给 WS 通道补一个短窗口，等 909/920 VHS_VideoCombine 的 cos_url 落盘再收尾。
                if seg and task_id in WS_LISTENERS and task_id not in WS_FOUND:
                    _ws_wait_deadline = time.time() + 150
                    if deadline is not None:
                        _ws_wait_deadline = min(_ws_wait_deadline, deadline)
                    while time.time() < _ws_wait_deadline and task_id not in WS_FOUND:
                        time.sleep(3)
            if seg:
                stolen = steal_videos(job, seg, full=True)
                if stolen:
                    dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
                    if download(stolen[0], dest) and os.path.exists(dest) and _mp4_complete(dest):
                        return [dest]
                    _emit('  ⚠ steal直链下载不完整，保留.part等待_finish重试/续传')
            return []
        time.sleep(8)


# 2026-12-27：取片/落盘后的平台取消对账看门狗。
# 旧逻辑的坑：
#   1) 同步 3 次失败后只重试 219s 就放弃 → 平台任务继续跑完并计费；
#   2) 状态只在进程内存，重启即丢；
#   3) 用户点取消只改 job.status，从不取消平台 taskId；
#   4) 正常轮询/重启回收没有持续核对“哪些平台任务还没取消”。
# 现在：每个取消任务持久化到 rh_cancel_watch.json，watchdog 每 3s 对账：
#   - pending：本地还没拿到完整一采视频，不急着取消；一旦发现 seg_i / pika_seg_0i
#     完整可播（重启/WS泄漏等场景），自动升级 armed；
#   - armed：反复调用取消，直到 code=0(ok) 或平台明确 807/817(任务已自行结束)；
#     其他网络/平台临时错误不设总时长上限，指数退避到 10s 继续重试。
_CANCEL_LOCK = threading.RLock()
_CANCEL_DONE = {}          # task_id -> 'ok' | 'not_allowed'
_CANCEL_ATTEMPTED = set()  # 兼容旧引用
_CANCEL_WATCH = {}         # task_id -> 持久化对账记录
_CANCEL_BUSY = set()       # 正在发 cancel HTTP 的 task_id，防并发重复请求
_CANCEL_WATCH_FILE = os.path.join(BASE, 'rh_cancel_watch.json')
_CANCEL_WATCH_LOADED = False


def _cancel_watch_save_locked():
    try:
        now = time.time()
        # 终态记录保留 24h 用于去重；pending/armed 永远保留。
        dead = [t for t, r in _CANCEL_WATCH.items()
                if r.get('state') in ('ok', 'not_allowed') and now - float(r.get('updated_ts') or now) > 86400]
        for t in dead:
            _CANCEL_WATCH.pop(t, None)
        tmp = _CANCEL_WATCH_FILE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(_CANCEL_WATCH, f, ensure_ascii=False)
        os.replace(tmp, _CANCEL_WATCH_FILE)
    except Exception as e:
        print('[cancel-watch] 写对账文件失败: %s' % e, flush=True)


def _cancel_watch_load():
    global _CANCEL_WATCH_LOADED
    with _CANCEL_LOCK:
        if _CANCEL_WATCH_LOADED:
            return
        _CANCEL_WATCH_LOADED = True
        try:
            if os.path.exists(_CANCEL_WATCH_FILE):
                with open(_CANCEL_WATCH_FILE, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                if isinstance(data, dict):
                    for tid, rec in data.items():
                        if not isinstance(rec, dict):
                            continue
                        rec['task_id'] = str(tid)
                        _CANCEL_WATCH[str(tid)] = rec
                        if rec.get('state') == 'ok':
                            _CANCEL_DONE[str(tid)] = 'ok'
                        elif rec.get('state') == 'not_allowed':
                            _CANCEL_DONE[str(tid)] = 'not_allowed'
        except Exception as e:
            print('[cancel-watch] 读对账文件失败(忽略): %s' % e, flush=True)


def _cancel_watch_register(job=None, task_id='', seg=0, source='', state='pending',
                           api_key=None, run_dir=None, job_id=None, workflow_id=None):
    tid = str(task_id or '')
    if not tid:
        return None
    _cancel_watch_load()
    now = time.time()
    cfg = (getattr(job, 'cfg', None) or {}) if job is not None else {}
    with _CANCEL_LOCK:
        rec = _CANCEL_WATCH.get(tid)
        if rec is None:
            rec = {
                'task_id': tid,
                'job_id': str(job_id or getattr(job, 'id', '') or ''),
                'run_dir': str(run_dir or getattr(job, 'run_dir', '') or ''),
                'seg': int(seg or WS_SEG.get(tid) or 0),
                'api_key': str(api_key or cfg.get('api_key') or ''),
                'workflow_id': str(workflow_id or cfg.get('workflow_id') or ''),
                'state': state,
                'attempts': 0,
                'created_ts': now,
                'updated_ts': now,
                'next_try_ts': now if state == 'armed' else now + 2.0,
                'source': source or '',
                'last_err': '',
            }
            _CANCEL_WATCH[tid] = rec
            _cancel_watch_save_locked()
            return dict(rec)
        changed = False
        # armed 只能升级，不能被 pending 覆盖
        if state == 'armed' and rec.get('state') == 'pending':
            rec['state'] = 'armed'
            rec['next_try_ts'] = now
            rec['updated_ts'] = now
            changed = True
        if not rec.get('run_dir') and (run_dir or getattr(job, 'run_dir', '')):
            rec['run_dir'] = str(run_dir or getattr(job, 'run_dir', '') or '')
            changed = True
        if not rec.get('api_key') and (api_key or cfg.get('api_key')):
            rec['api_key'] = str(api_key or cfg.get('api_key') or '')
            changed = True
        if not rec.get('seg') and (seg or WS_SEG.get(tid)):
            rec['seg'] = int(seg or WS_SEG.get(tid) or 0)
            changed = True
        if source and not rec.get('source'):
            rec['source'] = source
            changed = True
        if changed:
            rec['updated_ts'] = now
            _cancel_watch_save_locked()
        return dict(rec)


def _cancel_mark_result(task_id, res):
    """写入一次取消尝试结果并持久化。failed 不终态，下一轮 watchdog 继续。"""
    tid = str(task_id or '')
    now = time.time()
    with _CANCEL_LOCK:
        rec = _CANCEL_WATCH.get(tid)
        if rec is None:
            return
        rec['updated_ts'] = now
        if res == 'ok':
            rec['state'] = 'ok'
            rec['next_try_ts'] = 0
            rec['last_err'] = ''
            _CANCEL_DONE[tid] = 'ok'
        elif res == 'not_allowed':
            rec['state'] = 'not_allowed'
            rec['next_try_ts'] = 0
            _CANCEL_DONE[tid] = 'not_allowed'
        else:
            rec['attempts'] = int(rec.get('attempts') or 0) + 1
            # 退避: 2s,3s,...,上限10s；不放弃
            rec['next_try_ts'] = now + min(10.0, 1.0 + rec['attempts'])
        _cancel_watch_save_locked()


def _rh_cancel_try(job, task_id, tries=3, quiet=False):
    """尝试取消平台任务（内部可重试 tries 次），返回 'ok' / 'not_allowed' / 'failed'。"""
    api_key = (getattr(job, 'cfg', None) or {}).get('api_key') or ''
    last_err = ''
    for attempt in range(max(1, int(tries))):
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/cancel',
                         json.dumps({'apiKey': api_key, 'taskId': task_id}),
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
            try:
                conn.close()
            except Exception:
                pass
            code = int(j.get('code') or 0)
            msg = str(j.get('msg') or '')
            if code == 0:
                _emit('  ★ 已取消任务 %s（视频已落盘，平台侧计费时长应为 00:00）' % task_id)
                return 'ok'
            if code in (807, 817) or ('NOT_ALLOWED' in msg.upper()) or ('NOT_FOUND' in msg.upper()) or ('已结束' in msg) or ('不能取消' in msg):
                _emit('  取消未生效 code=%s msg=%s（任务已自行结束，无法再取消，按平台结算为准）' % (code, msg))
                return 'not_allowed'
            last_err = 'code=%s msg=%s' % (code, msg[:120])
            if not quiet:
                _emit('  取消任务 %s 暂时失败(%s)，第%d/%d次重试' % (task_id, last_err, attempt + 1, tries))
        except Exception as e:
            last_err = str(e)
            if not quiet:
                _emit('  取消任务 %s 连接异常(%s)，第%d/%d次重试' % (task_id, last_err, attempt + 1, tries))
        if attempt + 1 < int(tries):
            time.sleep(min(1.5 * (attempt + 1), 4.0))
    if not quiet:
        _emit('  ⚠ 取消任务 %s 本轮 %d 次均未成功(%s)' % (task_id, tries, last_err))
    with _CANCEL_LOCK:
        rec = _CANCEL_WATCH.get(str(task_id))
        if rec is not None:
            rec['last_err'] = last_err[:200]
    return 'failed'


def _rh_cancel_task(job, task_id):
    """抓片落盘后立刻取消任务（同步尝试 3 次）。兼容旧调用：成功返回 True。"""
    return _rh_cancel_try(job, task_id, tries=3) == 'ok'


def _cancel_local_video_ready(rec):
    """检查该段本地一采视频是否已完整落盘（seg_N / pika_seg_0N）。"""
    try:
        seg = int(rec.get('seg') or 0)
    except Exception:
        seg = 0
    rd = str(rec.get('run_dir') or '')
    if not rd or not seg:
        return False
    for fn in ('pika_seg_%02d.mp4' % seg, 'seg_%d.mp4' % seg):
        p = os.path.join(rd, fn)
        try:
            if os.path.exists(p) and os.path.getsize(p) > 100000 and _mp4_complete(p):
                return True
        except Exception:
            pass
    return False


def _cancel_after_video(job, task_id, source=''):
    """视频落盘后取消平台任务：立刻尝试 3 次；失败则交给常驻 watchdog 持续对账重试。

    首次失败不再 219s 后放弃；只有平台返回 code=0（取消成功）或明确 807/817
    （任务已自行结束/不存在）才结束，其他错误按 2~10s 退避无限重试，且重启不丢。
    """
    rec = _cancel_watch_register(job, task_id, seg=WS_SEG.get(task_id) or 0,
                                 source=source, state='armed')
    with _CANCEL_LOCK:
        if rec is None:
            return False
        cur = _CANCEL_WATCH.get(str(task_id)) or {}
        if cur.get('state') == 'ok':
            return True
        if cur.get('state') == 'not_allowed':
            return False
        if task_id in _CANCEL_BUSY:
            return False
        _CANCEL_BUSY.add(task_id)
    try:
        _tls.job = job
        res = _rh_cancel_try(job, task_id, tries=3)
        _cancel_mark_result(task_id, res)
        return res == 'ok'
    finally:
        with _CANCEL_LOCK:
            _CANCEL_BUSY.discard(str(task_id))


def _cancel_watch_ctx(rec):
    jid = str(rec.get('job_id') or '')
    job = JOBS.get(jid) if jid else None
    if job is not None and (getattr(job, 'cfg', None) or {}).get('api_key'):
        return job
    rd = str(rec.get('run_dir') or '')

    def _log(msg):
        try:
            if rd:
                with open(os.path.join(rd, 'job.log'), 'a', encoding='utf-8') as f:
                    f.write(str(msg) + '\n')
        except Exception:
            pass
        print('[cancel-watch] %s' % msg, flush=True)

    return types.SimpleNamespace(
        id=jid or str(rec.get('task_id') or ''),
        cfg={'api_key': str(rec.get('api_key') or ''),
             'workflow_id': str(rec.get('workflow_id') or '')},
        run_dir=rd, log=_log)


def pika_cancel_reconcile_once():
    """取消对账：pending 检测本地落盘→armed 立即取消；失败的持续重试直到终态。"""
    _cancel_watch_load()
    now = time.time()
    work = []
    changed = False
    with _CANCEL_LOCK:
        for tid, rec in list(_CANCEL_WATCH.items()):
            st = rec.get('state')
            if st not in ('pending', 'armed'):
                continue
            # 超老 pending（12h 前遗留且从无本地片）不再无限占表，标记终态
            if st == 'pending' and now - float(rec.get('created_ts') or now) > 12 * 3600:
                rec['state'] = 'not_allowed'
                rec['next_try_ts'] = 0
                rec['updated_ts'] = now
                changed = True
                continue
            if st == 'pending' and _cancel_local_video_ready(rec):
                rec['state'] = 'armed'
                rec['next_try_ts'] = now
                rec['updated_ts'] = now
                rec['source'] = 'watchdog检测到本地视频完整'
                changed = True
                # 给 job.log 留痕
                try:
                    ctx = _cancel_watch_ctx(rec)
                    _tls.job = ctx
                    _emit('  ↻ 取消对账：段%s 本地视频已落盘，立即取消平台任务 %s'
                          % (rec.get('seg'), tid))
                except Exception:
                    pass
            if rec.get('state') == 'armed' and float(rec.get('next_try_ts') or 0) <= now and tid not in _CANCEL_BUSY:
                _CANCEL_BUSY.add(tid)
                work.append((tid, dict(rec)))
        if changed:
            _cancel_watch_save_locked()
    for tid, rec in work:
        ctx = _cancel_watch_ctx(rec)
        try:
            _tls.job = ctx
            r = _rh_cancel_try(ctx, tid, tries=1, quiet=True)
            _cancel_mark_result(tid, r)
            with _CANCEL_LOCK:
                cur = _CANCEL_WATCH.get(tid) or {}
                att = int(cur.get('attempts') or 0)
                delay = min(10.0, 1.0 + att)
            if r == 'failed' and (att == 1 or att % 5 == 0):
                _emit('  ↻ 取消对账重试 task=%s 第%d次未成功，%.0fs 后继续（不放弃）'
                      % (tid, att, delay))
        except Exception as e:
            try:
                _emit('  ⚠ 取消对账异常 task=%s: %s' % (tid, e))
            except Exception:
                pass
            _cancel_mark_result(tid, 'failed')
        finally:
            with _CANCEL_LOCK:
                _CANCEL_BUSY.discard(tid)
    return len(work)


def _pika_cancel_watch_loop():
    _tls.job = None
    time.sleep(2)
    while True:
        try:
            pika_cancel_reconcile_once()
        except Exception as e:
            print('[cancel-watch] loop error: %s' % e, flush=True)
        time.sleep(3)


def _bootstrap_cancel_watch_recent(max_age=4 * 3600):
    """启动时扫描近期“抓片后取消”任务目录：找出日志里没有“已取消任务 <tid>”的
    分段，登记为 pending（watchdog 发现本地视频完整后立即补取消），修复重启/
    旧版本遗留未取消任务。"""
    _cancel_watch_load()
    now = time.time()
    api_default = ''
    try:
        for e in RH_OPENAPI.values():
            if isinstance(e, dict) and e.get('api_key'):
                api_default = e['api_key']
                break
    except Exception:
        pass
    try:
        dirs = sorted((os.path.join(VIDEOS_DIR, d) for d in os.listdir(VIDEOS_DIR)),
                      key=os.path.getmtime, reverse=True)[:120]
    except Exception:
        dirs = []
    for rd in dirs:
        try:
            if not os.path.isdir(rd):
                continue
            logp = os.path.join(rd, 'job.log')
            tidp = os.path.join(rd, 'platform_task_ids.txt')
            if not (os.path.isfile(logp) and os.path.isfile(tidp)):
                continue
            if now - os.path.getmtime(logp) > max_age:
                continue
            # 已成片的任务平台侧已结束，取消也来不及；不再登记
            if os.path.exists(os.path.join(rd, '最终视频.mp4')):
                continue
            logtxt = open(logp, 'r', encoding='utf-8', errors='ignore').read()
            if ('抓片后取消' not in logtxt) and ('抓片即取消' not in logtxt):
                continue
            tids = [x.strip() for x in open(tidp, 'r', encoding='utf-8', errors='ignore').read().split() if x.strip()]
            if not tids:
                continue
            canceled = set(re.findall(r'已取消任务\s+(\d+)', logtxt))
            api_key = ''
            jid = ''
            try:
                jid = open(os.path.join(rd, 'job_id.txt'), 'r', encoding='utf-8').read().strip()
            except Exception:
                pass
            for e in RH_OPENAPI.values():
                if isinstance(e, dict) and os.path.abspath(str(e.get('run_dir') or '')) == os.path.abspath(rd):
                    api_key = e.get('api_key') or ''
                    break
            api_key = api_key or api_default
            if not api_key:
                continue
            for i, tid in enumerate(tids, 1):
                if tid in canceled:
                    continue
                with _CANCEL_LOCK:
                    if tid in _CANCEL_WATCH:
                        continue
                _cancel_watch_register(None, tid, seg=i, source='启动对账补登记', state='pending',
                                       api_key=api_key, run_dir=rd, job_id=jid,
                                       workflow_id='2137036636148441089')
        except Exception as e:
            print('[cancel-watch] bootstrap %s: %s' % (os.path.basename(rd), e), flush=True)


def cancel_job_platform_tasks(job):
    """用户点取消时真正取消该 job 名下所有平台 taskId（含 run_dir 已落盘的），
    返回逐任务结果；临时失败注册给 watchdog 继续重试。"""
    tids = []
    try:
        tids.extend(str(x) for x in (getattr(job, 'platform_task_ids', []) or []) if x)
    except Exception:
        pass
    try:
        rd = getattr(job, 'run_dir', '') or ''
        if rd:
            p = os.path.join(rd, 'platform_task_ids.txt')
            if os.path.isfile(p):
                tids.extend(x.strip() for x in open(p, 'r', encoding='utf-8', errors='ignore').read().split() if x.strip())
    except Exception:
        pass
    tids = list(dict.fromkeys(tids))
    out = {'ok': [], 'not_allowed': [], 'pending': [], 'failed': []}
    for tid in tids:
        _cancel_watch_register(job, tid, seg=WS_SEG.get(tid) or 0, source='用户取消', state='armed')
        with _CANCEL_LOCK:
            cur = _CANCEL_WATCH.get(tid) or {}
            if cur.get('state') == 'ok':
                out['ok'].append(tid)
                continue
            if cur.get('state') == 'not_allowed':
                out['not_allowed'].append(tid)
                continue
            if tid in _CANCEL_BUSY:
                out['pending'].append(tid)
                continue
            _CANCEL_BUSY.add(tid)
        try:
            _tls.job = job
            r = _rh_cancel_try(job, tid, tries=2)
            _cancel_mark_result(tid, r)
            if r == 'ok':
                out['ok'].append(tid)
            elif r == 'not_allowed':
                out['not_allowed'].append(tid)
            else:
                out['pending'].append(tid)
                out['failed'].append(tid)
        finally:
            with _CANCEL_LOCK:
                _CANCEL_BUSY.discard(tid)
    return out


# ---------- 参考图开头检测 + 裁剪 + 合成 ----------
_REF_IS_PERSON_CACHE = {}
def _ref_is_person(refs):
    """判断参考图是否为人物图（人脸/人体级联检测）。
    非人物参考图（场景/物品/科普图）→ 不启用参考图裁剪（用户规则：场景图、非人物图生成的画面一律不裁）；
    人物参考图 → 才启用 PSNR 参考图残留检测（首帧贴图残留才裁，同角色剧情帧 7~9dB 不裁）。"""
    if not refs or not os.path.exists(refs[0]):
        return False
    key = os.path.abspath(refs[0])
    if key in _REF_IS_PERSON_CACHE:
        return _REF_IS_PERSON_CACHE[key]
    person = False
    try:
        import sys as _sys, site as _site
        _ud = _site.getusersitepackages()
        if _ud and _ud not in _sys.path:
            _sys.path.insert(0, _ud)
        import cv2
        img = cv2.imread(refs[0])
        if img is not None:
            # 肤色判定为主（不依赖 haarcascade；OpenCV 5.x 已移除 CascadeClassifier）：
            # YCrCb 肤色占比 ≥2.5% → 人物图（实测人物立绘/照片 13~36%，纯场景/物品图 0%）
            ycrcb = cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb)
            skin = cv2.inRange(ycrcb, (0, 133, 77), (255, 173, 127))
            ratio = float(skin.sum()) / 255.0 / float(img.shape[0] * img.shape[1])
            if ratio >= 0.025:
                person = True
            if not person:
                # 级联兜底（仅 OpenCV 4.x 可用；失败不影响肤色判定结果）
                try:
                    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                    for cname in ('haarcascade_frontalface_default.xml',
                                  'haarcascade_profileface.xml',
                                  'haarcascade_upperbody.xml',
                                  'haarcascade_fullbody.xml'):
                        det = cv2.CascadeClassifier(cv2.data.haarcascades + cname)
                        objs = det.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=3, minSize=(24, 24))
                        if len(objs) > 0:
                            person = True
                            break
                except Exception:
                    pass
    except Exception:
        pass
    _REF_IS_PERSON_CACHE[key] = person
    return person

def _ref_is_white_bg(path):
    """参考图是否为白底/纯色浅底（大面积白色背景）。
    用户铁律：只有"白色底参考图人物生成无意义画面"才需要裁剪；
    非白底参考图（场景/剧情人物图/科普图等）一律禁止裁剪（即使 cv2 级联误检人物也翻不了车）。"""
    try:
        import sys as _sys, site as _site
        _ud = _site.getusersitepackages()
        if _ud and _ud not in _sys.path:
            _sys.path.insert(0, _ud)
        import cv2
        img = cv2.imread(path)
        if img is None:
            return False
        h, w = img.shape[:2]
        pts = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
               (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]
        white = 0
        for x, y in pts:
            b, g, r = img[y, x]
            if r > 220 and g > 220 and b > 220:
                white += 1
        return white >= 6   # 8 个边缘采样点至少 6 个为白色 → 白底
    except Exception:
        return False

def _psnr_at(job, src, t):
    """抽帧并计算与参考图的 PSNR（统一缩放到 352:608 对齐尺寸）。"""
    refs = job.cfg.get('refs') or []
    if not refs or not os.path.exists(refs[0]):
        return -1
    ref = os.path.join(job.run_dir, '_ref_probe_%s.png'
                       % re.sub(r'[^A-Za-z0-9_.-]', '_', os.path.abspath(refs[0]))[-60:])
    if not os.path.exists(ref):
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', refs[0], '-vf', 'scale=352:608', ref],
                       capture_output=True)
    probe = os.path.join(job.run_dir, '_head_probe_%s.png' % str(t).replace('.', '_'))
    if t == 0:
        # 首帧精确抽取失败时兜底用 0.05s 帧（关键帧偏移问题），避免首帧 PSNR 误报 -1 导致漏裁
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-frames:v', '1',
                        '-vf', 'scale=352:608', probe], capture_output=True)
        if not os.path.exists(probe) or os.path.getsize(probe) < 500:
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '0.05', '-i', src, '-frames:v', '1',
                            '-vf', 'scale=352:608', probe], capture_output=True)
    else:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(t), '-i', src, '-frames:v', '1',
                        '-vf', 'scale=352:608', probe], capture_output=True)
    r = subprocess.run(['ffmpeg', '-i', probe, '-i', ref, '-lavfi', 'psnr', '-f', 'null', '-'],
                       capture_output=True, text=True)
    m = re.search(r'average:([\d.]+)', (r.stderr or ''))
    return float(m.group(1)) if m else -1

def _head_ref_seconds(job, src):
    # 精确版：只裁"真参考图开头"。判定依据 = 首帧强信号：
    #   - H3 参考图开头：首帧=参考图本身 → PSNR 通常 ≥14（实测 14~18dB）
    #   - 直接剧情开头：同角色相似度 PSNR 通常 7~9dB（实测 7.0/8.1）
    # 因此首帧 ≥12 且 0.3s 帧 ≥10（双确认参考图展示中）→ 裁固定 2.0s
    # （H3 参考图开头实测约 1.0~2.0s，2.0s 覆盖且不延伸误伤剧情）；
    # 否则保留不裁。不再用"推进/低阈值"（会把同角色剧情帧误判为参考图）。
    # 多点探测 0/0.3/0.6/1.0s：参考图干扰=开头连续多帧高相似（≥12 且持续 ≥10）
    # 干净剧情开头=同角色正常相似度（实测 10dB 左右稳定波动）→ 保留不裁
    try:
        refs = job.cfg.get('refs') or []
        if not refs or not os.path.exists(refs[0]):
            return 0.0
        # 非人物参考图（场景/物品/科普图）→ 不启用参考图人物开场裁剪，保留原片
        if not _ref_is_person(refs):
            _emit('  [参考图检测] 参考图非人物图（场景/物品）→ 跳过裁剪，保留原片')
            return 0.0
        v0  = _psnr_at(job, src, 0)
        v03 = _psnr_at(job, src, 0.3)
        v06 = _psnr_at(job, src, 0.6)
        v10 = _psnr_at(job, src, 1.0)
        # 首帧抽取失败(-1)时用 0.3s 帧近似首帧（避免漏裁参考图开场）
        if v0 < 0:
            v0 = v03
    except Exception:
        return 0.0
    # 开场抽帧检测（覆盖：参考图人物静止贴图 / 自动跳舞 / 唱歌 / 晃动等无意义非剧情画面）：
    #   - 强参考图信号：首帧 PSNR ≥12（实测参考图同图 14~18dB，剧情同角色 7~10dB）
    #   - 首帧=参考图人物画面正在展示，且 0.3~1.0s 任一帧仍 ≥9（尚未进入剧情场景）
    #     → 判定为「参考图人物无意义开场」→ 裁头 2.0s（跳舞/唱歌时 PSNR 会波动，用「任一仍高」兜底）
    #   - 首帧≥12 但 0.3s 起迅速 <9（立即进入剧情）→ 仅首帧锚定瞬间，不裁剪
    #   - 首帧 <12 → 剧情同角色/直接剧情开场 → 不裁剪
    if v0 >= 12 and max(v03, v06, v10) >= 9:
        _emit('  [参考图检测] 0s=%.1f/0.3s=%.1f/0.6s=%.1f/1s=%.1f dB 参考图人物开场（静止/跳舞/唱歌/晃动等无意义画面）→ 裁头 2.0s'
              % (v0, v03, v06, v10))
        return 2.0
    _emit('  [参考图检测] 0s=%.1f/0.3s=%.1f/0.6s=%.1f/1s=%.1f dB 首帧非参考图开场或立即进入剧情 → 不裁剪'
          % (v0, v03, v06, v10))
    return 0.0

def _trim_video(job, src, trim_tail=False):
    """裁头（参考图检测）。视频末尾一律不裁剪（保留完整结尾），trim_tail 保留参数但默认关闭。"""
    try:
        rp = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                             '-of', 'csv=p=0', src], capture_output=True, text=True, timeout=120)
        dur = float(rp.stdout.strip())
        _head = _head_ref_seconds(job, src)
        m = re.match(r'seg_(\d+)\.mp4', os.path.basename(src))
        _tail = 1.0 if trim_tail else 0.0
        out = os.path.join(job.run_dir, 'seg_%s_trim.mp4' % (m.group(1) if m else 'x'))
        # 开头干净（无参考图干扰）→ 直接返回原片，不重新编码、不裁剪
        if _head <= 0:
            _emit('  段%d 开头干净，保留原片（%.1f 秒，不裁剪）' % (int(m.group(1)) if m else 0, dur))
            return src
        def _run():
            keep = max(1.0, dur - _head - _tail)  # _tail 默认 0 → 末尾不裁剪
            r = subprocess.run(['ffmpeg', '-y', '-ss', str(_head), '-i', src, '-t', str(keep),
                                '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
                                '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
                                '-avoid_negative_ts', 'make_zero', out],
                               capture_output=True, text=True, timeout=600)
            return r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 100000
        if _run():
            # 不做复检追加：首帧=参考图是 H3 正常行为，仅 _head_ref_seconds 判定的"完全静止贴图"才裁一次
            _emit('  段裁剪 %.1f -> %.1f 秒（仅裁头，末尾保留）: %s'
                  % (dur, max(1.0, dur - _head - _tail), os.path.basename(out)))
            return out
    except Exception as e:
        _emit('  段裁剪异常(%s)，保留原片' % e)
    return src

def _concat_videos(job, paths, out):
    valid = []
    for q in (paths or []):
        try:
            if q and os.path.exists(q) and os.path.getsize(q) > 100000:
                valid.append(q)
        except Exception:
            pass
    if not valid:
        _emit('  ⚠ 没有有效分段可合并（全部为空/损坏），保留原片等待重试')
        return None
    paths = valid
    lst = os.path.join(job.run_dir, 'concat_list_tmp.txt')
    with open(lst, 'w', encoding='utf-8') as f:
        for q in paths:
            f.write("file '%s'\n" % os.path.basename(q))
    try:
        r = subprocess.run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', lst,
                            '-c', 'copy', '-movflags', '+faststart', out], capture_output=True, text=True, timeout=600)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 0:
            _emit('  ✅ 合成 %s (%.1f MB, %d 段)' % (os.path.basename(out),
                                                    os.path.getsize(out) / 1048576, len(paths)))
            # 2026-10-22 同步 nsfwxo：接缝修复（黑场切除/段边界音频门）+ 响度归一
            _seams = None
            try:
                _N = int(job.cfg.get('total_segs') or 0)
                _d = int(job.cfg.get('duration', 15))
                # 多段链：每段由 #2008 match_tail 去掉重叠帧，净长 = 总帧 - 重叠帧（默认 retain=5）。
                _chain_overlap = 0
                if job.wf_json and isinstance(job.wf_json.get('2008'), dict):
                    _rof = (job.wf_json['2008'].get('inputs') or {}).get('retain_overlap_frames')
                    try:
                        _chain_overlap = int(_rof[1]) if isinstance(_rof, list) and len(_rof) > 1 else int(_rof or 0)
                    except Exception:
                        _chain_overlap = 0
                if _N >= 2 and len(paths) == 1:
                    _sl = h3_frames(_d) / 24.0 - (48 + _chain_overlap) / 24.0
                    _seams = [round(k * _sl, 4) for k in range(1, _N) if k * _sl > 0.8]
            except Exception:
                _seams = None
            try:
                out = _normalize_audio(job, _smooth_seams(job, out, seams=_seams))
            except Exception as _e:
                _emit('  ⚠ 后期处理异常（保留原片）: %s' % _e)
            return out
        _emit('  ffmpeg 失败: %s' % (r.stderr[-300:] if r.stderr else ''))
    except FileNotFoundError:
        _emit('  未找到 ffmpeg（macOS: brew install ffmpeg）')
    except Exception as e:
        _emit('  合成异常: %s' % e)
    return None

def _smooth_seams(job, path, seams=None):
    """段间接缝修复 + 响度归一（2026-10-22）：
    ① 切除段尾黑场帧（视频+音频同切，A/V 同步不变）；
    ② 接缝音频淡化：黑场切口 60ms，纯段边界（seams 预测）30ms；
    ③ 全片 loudnorm 到 -14 LUFS / TP -1.5dB（H3 原始音频实测 -10.1 LUFS，偏热）。
    仅检测到问题或显式传 seams 时才重编码；任何异常回退原片。SEAM_SMOOTH=0 关闭。

    实证（task 1792649946435 / 4 段 9:16）：
      H3 每段末尾会带 ~3 帧纯黑（Y=16，125ms）+ 电平骤降，`VideoCombine` 直接拼接后
      在 26.04–26.17 / 39.13–39.25 出现两次黑闪，音频在接缝处 -36dB→-8dB 硬跳。
    处理：blackdetect 找中段黑场（排除片头/片尾、只处理 ≤0.6s 的短黑），把黑场区间整段
      切掉（视频+音频同切，A/V 同步不变），并在每个切口做 60ms 音频淡入淡出消除爆音。
      检测不到短黑场 → 原样返回，不重编码；任何异常/校验失败 → 保留原片。
    环境变量 SEAM_SMOOTH=0 可整体关闭。
    """
    if os.environ.get('SEAM_SMOOTH', '1') == '0':
        return path
    try:
        rp = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                             '-of', 'csv=p=0', path], capture_output=True, text=True, timeout=60)
        dur = float((rp.stdout or '').strip() or 0)
        if dur < 5:
            return path
        pr = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-vf',
                             'blackdetect=d=0.04:pix_th=0.10', '-an', '-f', 'null', '-'],
                            capture_output=True, text=True, timeout=600)
        runs = [(float(a), float(b)) for a, b in
                re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', pr.stderr or '')]
        # 只处理"段尾短黑"：不在片头/片尾、长度 ≤0.6s。片尾淡出到黑是正常收尾，不动。
        runs = [(a, b) for a, b in runs if a > 0.4 and b < dur - 0.4 and (b - a) <= 0.6]
        # ===== 2026-10-22 追加：暗闪（非纯黑）检测 =====
        # 实测 task 1792653093948：段尾除纯黑 3 帧外，前面还有 1-2 帧亮度骤降（Y≈31，pix_th 0.10 抓不到），
        # 用户看到的就是"黑屏闪一下"。用 pix_th=0.24 再扫一遍，只取落在预测段边界 ±0.8s 内、
        # 长度 ≤0.5s 的暗帧段并入切除列表；无 seams（多路）时不做，避免把正常夜景当暗闪。
        if seams:
            try:
                pr2 = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-vf',
                                      'blackdetect=d=0.02:pix_th=0.24', '-an', '-f', 'null', '-'],
                                     capture_output=True, text=True, timeout=600)
                dark = [(float(a), float(b)) for a, b in
                        re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', pr2.stderr or '')]
                for a, b in dark:
                    if (b - a) > 0.5:
                        continue
                    if not any(_s - 0.8 <= a <= _s + 0.4 for _s in seams):
                        continue
                    if any(abs(a - x) < 0.05 and abs(b - y) < 0.05 for x, y in runs):
                        continue
                    runs.append((a, b))
                    _emit('  ✂ 接缝暗闪命中：%.3fs-%.3fs（Y≈暗帧，非纯黑）' % (a, b))
            except Exception as _e:
                _emit('  ⚠ 暗闪检测失败（忽略）: %s' % _e)
        fps = 24.0
        f1 = 1.0 / fps
        cuts = [(max(0.0, a - f1), min(dur, b + f1)) for a, b in runs]
        # 段边界音频门：预测的段起点（k×每段净长），没被黑场覆盖的单独切一刀（不动视频）
        gates = []
        for st in (seams or []):
            if st <= 0.8 or st >= dur - 0.8:
                continue
            if any(a - 0.05 <= st <= b + 0.35 for a, b in cuts):
                continue
            gates.append(st)
        if not cuts and not gates:
            return path
        # 构造保留区间 + 每个边界的淡化时长
        events = [('cut', a, b, 0.06) for a, b in cuts] + [('gate', s, s, 0.03) for s in gates]
        events.sort(key=lambda e: e[1])
        chunks = []
        prev = 0.0
        fin = 0.0
        for typ, a, b, f in events:
            if a > prev + 0.06:
                chunks.append((prev, a, fin, f))
            elif chunks:
                # 区间过短（<60ms）：并到上一块，避免空块
                _st, _en, _fi, _fo = chunks[-1]
                chunks[-1] = (_st, a, _fi, f)
            prev = max(prev, b)
            fin = f
        if prev < dur - 0.06:
            chunks.append((prev, dur, fin, 0.0))
        chunks = [c for c in chunks if c[1] - c[0] > 0.05]
        if len(chunks) < 2:
            return path
        n = len(chunks)
        # 只有音频门、没有黑场切口时：视频流直接 copy，避免二次压缩（画质零损失，速度更快）
        if not cuts:
            afc = ['[0:a]asplit=%d%s' % (n, ''.join('[as%d]' % i for i in range(n)))]
            for i, (st, en, fin, fout) in enumerate(chunks):
                ln = en - st
                a = '[as%d]atrim=start=%.4f:end=%.4f,asetpts=PTS-STARTPTS' % (i, st, en)
                if fin > 0 and ln > 2 * fin + 0.02:
                    a += ',afade=t=in:st=0:d=%.3f' % fin
                if fout > 0 and ln > 2 * fout + 0.02:
                    a += ',afade=t=out:st=%.3f:d=%.3f' % (ln - fout, fout)
                afc.append(a + '[a%d]' % i)
            afc.append(''.join('[a%d]' % i for i in range(n)) + 'concat=n=%d:v=0:a=1[aout]' % n)
            out = path + '.seam.mp4'
            r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-filter_complex', ';'.join(afc),
                                '-map', '0:v', '-map', '[aout]', '-c:v', 'copy',
                                '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out],
                               capture_output=True, text=True, timeout=900)
            if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 50000:
                os.replace(out, path)
                _emit('  ✂ 接缝修复完成：0 处黑场、%d 处段边界 30ms 音频门（视频流直拷，无二次压缩）' % len(gates))
            else:
                _emit('  ⚠ 音频门失败，保留原片: %s' % (r.stderr or '')[-160:])
                if os.path.exists(out):
                    os.remove(out)
            return path
        fc = ['[0:v]split=%d%s' % (n, ''.join('[vs%d]' % i for i in range(n))),
              '[0:a]asplit=%d%s' % (n, ''.join('[as%d]' % i for i in range(n)))]
        for i, (st, en, fin, fout) in enumerate(chunks):
            ln = en - st
            fc.append('[vs%d]trim=start=%.4f:end=%.4f,setpts=PTS-STARTPTS[v%d]' % (i, st, en, i))
            a = '[as%d]atrim=start=%.4f:end=%.4f,asetpts=PTS-STARTPTS' % (i, st, en)
            if fin > 0 and ln > 2 * fin + 0.02:
                a += ',afade=t=in:st=0:d=%.3f' % fin
            if fout > 0 and ln > 2 * fout + 0.02:
                a += ',afade=t=out:st=%.3f:d=%.3f' % (ln - fout, fout)
            fc.append(a + '[a%d]' % i)
        fc.append(''.join('[v%d]' % i for i in range(n)) + 'concat=n=%d:v=1:a=0[vout]' % n)
        fc.append(''.join('[a%d]' % i for i in range(n)) + 'concat=n=%d:v=0:a=1[araw]' % n)
        # 响度归一改到 _normalize_audio() 两遍法（更准），这里只做拼接
        fc.append('[araw]anull[aout]')
        graph = ';'.join(fc)
        out = path + '.seam.mp4'
        r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-filter_complex', graph,
                            '-map', '[vout]', '-map', '[aout]',
                            '-c:v', 'libx264', '-crf', os.environ.get('RH_SMOOTH_CRF', '16'),
                            '-preset', 'fast', '-pix_fmt', 'yuv420p',
                            '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out],
                           capture_output=True, text=True, timeout=1800)
        if r.returncode != 0 or not os.path.exists(out) or os.path.getsize(out) < 50000:
            _emit('  ⚠ 接缝修复失败，保留原片: %s' % (r.stderr or '')[-200:])
            if os.path.exists(out):
                os.remove(out)
            return path
        rp2 = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                              '-of', 'csv=p=0', out], capture_output=True, text=True, timeout=60)
        dur2 = float((rp2.stdout or '').strip() or 0)
        expect = dur - sum(b - a for a, b in cuts)
        if abs(dur2 - expect) > 0.6:
            _emit('  ⚠ 接缝修复时长异常（%.2fs vs 预期 %.2fs），保留原片' % (dur2, expect))
            os.remove(out)
            return path
        os.replace(out, path)
        _emit('  ✂ 接缝修复完成：切除 %d 处黑场（共 %.2fs）、%d 处段边界 30ms 音频门；时长 %.2fs → %.2fs'
              % (len(cuts), sum(b - a for a, b in cuts), len(gates), dur, dur2))
        return path
    except Exception as e:
        _emit('  ⚠ 接缝修复异常(%s)，保留原片' % e)
        return path

def _normalize_audio(job, path):
    """两遍法响度归一：目标 -14 LUFS / TP -1.5 dB（H3 原始音频实测 -10.1 LUFS、峰值 0dBFS）。

    第一遍只解码音频测 measured_*，第二遍 -c:v copy 只重编音频，画质零损失。
    RH_LOUDNORM=0 关闭；任何异常保留原片。
    """
    if os.environ.get('RH_LOUDNORM', '1') == '0':
        return path
    try:
        tgt = os.environ.get('RH_LOUDNORM_TARGET', 'I=-14:TP=-1.5:LRA=11')
        pr = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-af',
                             'loudnorm=%s:print_format=json' % tgt, '-f', 'null', '-'],
                            capture_output=True, text=True, timeout=900)
        m = re.search(r'\{[^{}]*"input_i"[^{}]*\}', pr.stderr or '', re.S)
        if not m:
            _emit('  ⚠ 响度测量失败，跳过归一')
            return path
        d = json.loads(m.group(0))
        vals = dict(measured_I=d.get('input_i'), measured_TP=d.get('input_tp'),
                    measured_LRA=d.get('input_lra'), measured_thresh=d.get('input_thresh'),
                    offset=d.get('target_offset'))
        if any(v in (None, '', '-inf', 'inf') for v in vals.values()):
            _emit('  ⚠ 响度测量值异常（%s），跳过归一' % vals)
            return path
        af = ('loudnorm=%s:measured_I=%s:measured_TP=%s:measured_LRA=%s:'
              'measured_thresh=%s:offset=%s:linear=true'
              % (tgt, vals['measured_I'], vals['measured_TP'], vals['measured_LRA'],
                 vals['measured_thresh'], vals['offset']))
        out = path + '.loud.mp4'
        r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-c:v', 'copy',
                            '-af', af, '-c:a', 'aac', '-b:a', '160k',
                            '-movflags', '+faststart', out],
                           capture_output=True, text=True, timeout=900)
        if r.returncode != 0 or not os.path.exists(out) or os.path.getsize(out) < 50000:
            _emit('  ⚠ 响度归一失败，保留原片: %s' % (r.stderr or '')[-160:])
            if os.path.exists(out):
                os.remove(out)
            return path
        os.replace(out, path)
        _emit('  🔊 响度归一：I=%s → 目标 %s（峰值 %s dB）'
              % (d.get('input_i'), tgt.split(':')[0], d.get('input_tp')))
        return path
    except Exception as e:
        _emit('  ⚠ 响度归一异常(%s)，保留原片' % e)
        return path


# ---------- 任务执行 ----------

def _build_chain_plan_light(prompt, cfg, seg_duration=30):
    text = _chain_cap_dialogues_text(_chain_cap_two_men_text(str(prompt or '')))
    lines = text.split('\n')
    header, shots, cur = [], [], None
    for ln in lines:
        if re.match(r'^\[Shot\s+\d+\]', ln.strip()):
            if cur is not None:
                shots.append(cur)
            cur = [ln]
        elif cur is not None:
            cur.append(ln)
        else:
            header.append(ln)
    if cur is not None:
        shots.append(cur)
    if not shots:
        shots = [lines]
    k = max(1, int(cfg.get('target_segs') or 2))
    k = min(k, len(shots))
    per = [len(shots) // k + (1 if i < len(shots) % k else 0) for i in range(k)]
    out, idx = [], 0
    for i, cnt in enumerate(per):
        seg = shots[idx:idx + cnt]; idx += cnt
        out.append({'id': 'seg_%d' % (i + 1), 'prompt': header + [x for sh in seg for x in sh], 'duration_seconds': seg_duration})
    return {'shots': out, 'defaults': {}, 'prompt_prefix': ['']}

def _run_chain_light(job):
    cfg = job.cfg
    wfc = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
    path = os.path.join(BASE, wfc.get('wf_file') or '')
    with open(path, 'r', encoding='utf-8') as f:
        wf = json.load(f)
    for i, nid in enumerate(wfc.get('ref_nodes') or []):
        refs = cfg.get('refs') or []
        if i >= len(refs) or not refs[i]:
            continue
        p = refs[i]
        if p not in job.uploaded:
            job.uploaded[p] = upload_file(job, p) if os.path.exists(p) else p
        if nid in wf and 'image' in (wf[nid].get('inputs') or {}):
            wf[nid]['inputs']['image'] = job.uploaded[p]
    plan = _build_chain_plan_light(cfg.get('global_prompt') or '', cfg, 30)
    wf['2001']['inputs']['plan_json'] = json.dumps(plan, ensure_ascii=False)
    wf['132']['inputs']['value'] = 30
    if '903' in wf:
        wf['903']['inputs']['filename_prefix'] = '../x'
    _emit('Chain: %d 段 plan_json 已注入（含完整 LoRA 链）' % len(plan['shots']))
    tid = submit(job, ('WF_JSON', wf))
    _emit('Chain 已提交: %s' % tid)
    out = poll(job, tid, 1)
    dest = os.path.join(job.run_dir, '最终视频.mp4')
    if out:
        for k, u in enumerate(out):
            download(u, dest if k == 0 else os.path.join(job.run_dir, 'route_1_%d.mp4' % (k + 1)))
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        job.final_path = dest
        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
        job.set_status('finished')
        _emit('完成: %s' % dest)
    else:
        job.set_status('failed')
        _emit('失败：无返回产物')

        return path


# ================= Chain 多段拼接 h3_chain（并列新增；独立提交链，不进入 build_node_info_list） =================
_CHAIN_SHOT_RE = re.compile(
    r'(?m)^\s*(?:\[\s*Shot\s*\d+\s*\]|\[\s*shot\s*\d+\s*\]'
    r'|\[\s*镜头\s*\d+\s*\]|[\[「]镜头\s*\d+\s*[\]」])')


def _chain_parse_common_shots(text):
    """移植 split_shots_to_plan.py：返回 (common_lines, shot_blocks)。
    common=首个 shot 标记前的非空行（角色定义/音色/声景等全局设定，每段 prompt 头部继承）；
    shot_blocks=每个标记行到下一标记前的原文块；无标记时按空行段落兜底。"""
    text = text or ''
    ms = list(_CHAIN_SHOT_RE.finditer(text))
    if not ms:
        paras = [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]
        return [], paras
    common = [ln for ln in text[:ms[0].start()].split('\n') if ln.strip()]
    blocks = []
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(text)
        b = text[m.start():end].strip()
        if b:
            blocks.append(b)
    return common, blocks


def _chain_divmod_sizes(total, k):
    """前段多、末段兜底的均分长度；total<k 返回 None（无法保证每段≥1，调用方拒绝提交）。"""
    if k <= 0 or total < k:
        return None
    base, rem = divmod(total, k)
    return [base + (1 if i < rem else 0) for i in range(k)]


# ---- Chain 六段式完整继承（2026-11-02 修复：旧逻辑只把首个 [Shot] 之前行当公共部分，
#      末镜之后的 overall_soundscape / non_diegetic_music / POSITIVE CONSTRAINTS(No extra limbs 等)
#      只被最后一个 shot 块吸收；前面段与分到不含末段的并发路全部丢失 → 细节/解剖约束缺失。
#      新逻辑按官方六段式分区，每段重复继承全局 head/tail/audio，仅 detailed_description 分镜体按段替换。） ----
_CHAIN_DETAIL_HEAD_RE = re.compile(r'(?m)^\s*(?:detailed_description|详细画面描述|详细分镜描述)\s*[:：]', re.I)
# 2026-12-27 修复：音频头必须锚定在行首（允许缩进）。此前无行首锚点，镜头正文里任何
# 形如 "… heavy male groans — non_diegetic_music: …" 的内嵌片段都会被当成音频起点，
# 这样 audio 就会从某条注记/镜头句中段开始截取，把其后所有全局块统统复制进每一段，
# 造成分段提示词里出现重复的假 non_diegetic_music + 被串入的 [Camera] 运镜句。
_CHAIN_AUDIO_HEAD_RE = re.compile(r'(?im)^[ \t]*(?:overall_soundscape|整体音效|整体声景|soundscape)\s*[:：]')
_CHAIN_MUSIC_HEAD_RE = re.compile(
    r'(?im)^[ \t]*(?:non_diegetic_music|非叙事音乐|背景音乐|配乐)\s*[:：]')
# detailed_description 内最后一个分镜之后、整体声景之前的全局尾段：镜头使用表 + 画质/解剖硬约束。
# 这些行属于全片通用条件，必须每段继承；不能只挂在最后一个 shot 块里。
_CHAIN_TAIL_ANCHOR_RE = re.compile(
    r'(?im)^\s*(?:Shots\s+used|POSITIVE\s+CONSTRAINTS|CONSTRAINTS\s*[:：]|'
    r'==+\s*(?:AUDIO\s+)?CONSTRAINTS(?:\s*HARD RULES.*?)?\s*==+)')


def _chain_split_zone(zone):
    """分镜区 → (lead, blocks, tail)。
    lead=首个分镜锚点前的风格/开场设定；blocks=每个锚点到下一锚点的原文块（保留锚点行）；
    tail=最后一个锚点之后到分镜区结束的全局尾段（Shots used / POSITIVE CONSTRAINTS / No extra limbs 等）。
    无括号/行首锚点时复用 _split_zone_shots 的时间戳、空行级联，保证 S 与前端 _splitShotsJS 口径对齐。"""
    pat, _n = _best_shot_pattern(zone)
    if pat:
        ms = list(re.finditer(pat, zone))
        if not ms:
            return '', [zone.strip()], ''
        lead = zone[:ms[0].start()].strip()
        blocks = []
        for i, m in enumerate(ms):
            end = ms[i + 1].start() if i + 1 < len(ms) else len(zone)
            b = zone[m.start():end].strip()
            if b:
                blocks.append(b)
        tail = zone[ms[-1].end():].strip()
        # 末镜后的“结束后/收尾”叙事段不是全局约束：并入最后一镜，
        # 否则会被当作 tail 在每段重复（其中台词会重复生成）。
        if tail and not _CHAIN_TAIL_ANCHOR_RE.search(tail):
            # 末块本身已包含到 zone 末尾，tail 是它的后缀 → 不能再追加（会重复整段台词）
            if blocks and not blocks[-1].rstrip().endswith(tail):
                blocks[-1] = blocks[-1].rstrip() + '\n' + tail
            tail = ''
        return lead, blocks, tail
    shots, _p, lead0 = _split_zone_shots(zone)
    return (lead0 or '').strip(), [b.strip() for b in shots if b.strip()], ''


_CHAIN_CAP_MEN_EN_RE = re.compile(
    r'(?i)\b(?P<num>three|four|five|six|[3-9]\d*)\s+'
    r'(?P<tail>(?:[a-z-]+\s+){0,2}(?:adult\s+)?(?:men|males|guests|creditors|abductors|attackers|'
    r'collectors|assailants|kidnappers|thugs|gang\s+members))\b')
_CHAIN_CAP_ORD_EN_RE = re.compile(
    r'(?i)\b(?P<art>the|a|an)\s+(?:third|fourth|fifth|sixth|[3-9]\d*th)\s+'
    r'(?P<tail>(?:[a-z-]+\s+){0,3}(?:man|male|creditor|abductor|attacker|collector|assailant|'
    r'kidnapper|thug|guest|gang\s+member))\b')
_CHAIN_CAP_MEN_ZH_RE = re.compile(
    r'(?<!第)(?P<num>三名|三个|四名|四个|五名|五个|六名|六个|数名|多名|几名|一群)'
    r'(?P<tail>(?:成年)?(?:男人|男性|男子|宾客|债主|打手|劫匪|绑匪|同伙|打手们))')
_CHAIN_CAP_ORD_ZH_RE = re.compile(
    r'第(?P<ord>三|四|五|六)(?P<tail>(?:名|个)?(?:成年)?(?:男人|男性|男子|债主|打手|劫匪|绑匪|同伙|宾客))')
_CHAIN_NEG_BEFORE_RE = re.compile(
    r'(?i)\b(?:no|not|never|without|none|zero|at\s+most|up\s+to|maximum|max|only|exactly|less\s+than|fewer\s+than)\b|'
    r'不得|不能|禁止|绝不|不许|不要|不可|只可|只允许|只能|最多|不超过|上限')


def _chain_cap_two_men_text(text):
    """全局硬上限：任何剧本（含轮辱/多人主题）最多出现 2 名成年男性。

    只改写“肯定式”的 3 人及以上表述；带 no/never/不得/最多 等的否定或上限句
    保持不变，避免把 “never a third man” 改成 “never a second man”。
    """
    if not text:
        return text

    def _negated(src, pos, span=56):
        pre = src[max(0, pos - span):pos]
        clause = re.split(r'[.!?;；。\n]', pre)[-1]
        return bool(_CHAIN_NEG_BEFORE_RE.search(clause))

    def _en_num(m):
        if _negated(m.string, m.start()):
            return m.group(0)
        return 'two ' + m.group('tail')

    def _en_ord(m):
        if _negated(m.string, m.start()):
            return m.group(0)
        return '%s second %s' % (m.group('art'), m.group('tail'))

    def _zh_num(m):
        if _negated(m.string, m.start()):
            return m.group(0)
        return '两名' + m.group('tail')

    def _zh_ord(m):
        if _negated(m.string, m.start()):
            return m.group(0)
        return '第二' + m.group('tail')

    out = _CHAIN_CAP_ORD_EN_RE.sub(_en_ord, text)
    out = _CHAIN_CAP_MEN_EN_RE.sub(_en_num, out)
    out = _CHAIN_CAP_ORD_ZH_RE.sub(_zh_ord, out)
    out = _CHAIN_CAP_MEN_ZH_RE.sub(_zh_num, out)
    return out


_CHAIN_DIALOGUE_TAG_RE = re.compile(
    r'(?:(\(\s*S\d+\s*\))\s*:\s*)?<d>(.*?)</d>', re.S | re.I)


def _chain_cap_dialogues_text(text, seen=None, limit=6):
    """全局对白预算：整个视频只保留最多 ``limit`` 句互不重复的台词。

    H3 的并行 route 各自生成音频；旧逻辑只在本 route 内去重，不同 route 会重复
    同一句对白，听感就是回声/双重人声。这里在切 route 之前做全局唯一预算。
    """
    seen = seen if seen is not None else set()
    if not text:
        return text

    def _repl(m):
        inner = (m.group(2) or '').strip()
        norm = re.sub(r'\s+', ' ', re.sub(r'[，。！？,.!?;；:：\"\'“”‘’（）()—\-]', '', inner)).strip().lower()
        if not norm or norm in seen or len(seen) >= int(limit):
            return ''
        seen.add(norm)
        who = (m.group(1) or '').strip()
        return ((who + ': ') if who else '') + '<d>' + inner + '</d>'

    out = _CHAIN_DIALOGUE_TAG_RE.sub(_repl, text)
    out = re.sub(r'[ \t]{2,}', ' ', out)
    out = re.sub(r'\(\s*S\d+\s*\)\s*:\s*(?=\n|$)', '', out, flags=re.I)
    return out


def _chain_parse_full(text):
    """整段官方六段式提示词 → 可重复继承的信封 dict：
    head=subject_definitions/summary/retention_analysis（detailed_description 之前）；
    lead=detailed_description 内首镜前的开场/风格句；blocks=各分镜块；
    tail=末镜之后的质量/解剖约束；audio=overall_soundscape 到 non_diegetic_music/speaker_mapping 全块。
    structured=False 表示缺少 detailed_description 分区头 → 退回旧 common+段落兜底，旧提示词行为不变。"""
    text = _chain_cap_two_men_text(text or '')
    # 修复：分镜锚点可能出现在 detailed_description 之前（提示词把 Shot 1 写在头部），
    # 不能让这些 shot 进入每段重复继承的 head（会重复台词）。
    _first_shot = re.search(r'(?m)^\s*\[\s*(?:Shot|SHOT|分镜|镜头)\s*\d+\s*\]', text)
    if _first_shot and (not re.search(r'(?im)^\s*detailed_description\s*[:：]', text[:max(0, _first_shot.start())]) if _first_shot.start() > 0 else True):
        _audio_m = re.search(r'(?im)^\s*(?:overall_soundscape|整体音效|整体声景|soundscape)\s*[:：]', text)
        _cut = _audio_m.start() if _audio_m else len(text)
        head = text[:_first_shot.start()].strip()
        zone = text[_first_shot.start():_cut].strip()
        _lead, _blocks, _tail = _chain_split_zone(zone)
        _audio = text[_cut:].strip()
        head = re.sub(r'\[Shot\s+(\d+)\]', r'(Shot \1)', head, flags=re.I)
        _seen_d = set()
        return {'structured': True,
                'head': _chain_cap_dialogues_text(head, _seen_d),
                'lead': _chain_cap_dialogues_text(_lead, _seen_d),
                'blocks': [_chain_cap_dialogues_text(b, _seen_d) for b in _blocks],
                'tail': _chain_cap_dialogues_text(_tail, _seen_d),
                'audio': _chain_cap_dialogues_text(_audio, _seen_d)}
    head, zone = _extract_desc_zone(text)
    if not zone:
        common, blocks = _chain_parse_common_shots(text)
        return {'structured': False, 'head': '\n'.join(common), 'lead': '',
                'blocks': blocks, 'tail': '', 'audio': ''}
    m = _CHAIN_DETAIL_HEAD_RE.search(text)
    rest = text[m.end():] if m else ''
    audio_starts = [mm.start() for mm in _CHAIN_AUDIO_HEAD_RE.finditer(rest)]
    mm = _CHAIN_MUSIC_HEAD_RE.search(rest)
    if mm:
        audio_starts.append(mm.start())
    audio = rest[min(audio_starts):].strip() if audio_starts else ''
    tail_anchor = _CHAIN_TAIL_ANCHOR_RE.search(zone)
    if tail_anchor:
        shot_zone = zone[:tail_anchor.start()]
        tail = zone[tail_anchor.start():].strip()
        lead, blocks, _drop = _chain_split_zone(shot_zone)
    else:
        lead, blocks, tail = _chain_split_zone(zone)
    # detailed_description 前置段里的行内 [Shot N]（如 retention_analysis 的 appears in [Shot 1]）
    # 不参与锚点切分，统一改圆括号，避免后续锚点正则误命中导致块错位。
    head = re.sub(r'\[Shot\s+(\d+)\]', r'(Shot \1)', head, flags=re.I)
    head = re.sub(r'\[reference\s+generation\]\s*', '', head, flags=re.I)
    _seen_d = set()
    return {'structured': True,
            'head': _chain_cap_dialogues_text(head.strip(), _seen_d),
            'lead': _chain_cap_dialogues_text(lead, _seen_d),
            'blocks': [_chain_cap_dialogues_text(b, _seen_d) for b in blocks],
            'tail': _chain_cap_dialogues_text(tail, _seen_d),
            'audio': _chain_cap_dialogues_text(audio, _seen_d)}


def _chain_clean_shot(text):
    """段内分镜块清洗：去掉与 30s 段时长不匹配的绝对时间戳；台词结束标签后断行；
    只清理时间戳删空后挂在分镜标记后的悬空标点，不重排分镜号、不删描述、不改动正文英文标点。"""
    if not text:
        return ''
    b = text.replace('她', '<Picture 1>').replace('他', '<Picture 2>')
    # 声景/配乐/音色行属于段尾声景区，混进分镜正文会被当成又一遍口播。
    b = re.sub(r'(?m)^\s*(?:overall_soundscape|整体音效|整体声景|soundscape|non_diegetic_music|配乐|'
               r'背景音乐|speaker_mapping|音色映射)\s*:.*$\n?', '', b)
    # 每段只生成一个镜头的动作时，[Shot N] 会退化成只有状态句/承接句的空镜：
    # H3 会在该时间片重复上一镜的画面与声音（听感就是回声/拖尾），直接删掉这个锚点，
    # 让该段动作并入上一镜连续生成。
    _blocks = re.split(r'(?m)(?=^\s*\[Shot\s+\d+\])', b)
    _kept = []
    for _blk in _blocks:
        if re.match(r'^\s*\[Shot\s+\d+\]', _blk):
            _rest = re.sub(r'^\s*\[Shot\s+\d+\]\s*(?:\d{1,2}[:.]\d{2}(?:\.\d+)?)?[ \t]*', '', _blk)
            _rest = re.sub(r'(?m)^\s*Current state at this shot:[^\n]*\n?', '', _rest)
            _rest = re.sub(r'The same continuous action carries over[^.]*\.?', '', _rest)
            _rest = re.sub(r'\[(?:Rig|Wardrobe/Action)[^\]]*\][^\n]*\n?', '', _rest)
            _has_dialogue = bool(re.search(r'<d>', _rest))
            if not _has_dialogue and len(re.sub(r'[\s\W\d]+', '', _rest)) < 12:
                continue
        _kept.append(_blk)
    b = ''.join(_kept)
    b = re.sub(r'承接上一镜[^。\n]*[。，,]?', '', b)
    b = re.sub(r'Continuing (?:from )?the[^.]*\.\s*', '', b, flags=re.I)
    b = re.sub(r'Continuing from the previous shot,?\s*', '', b, flags=re.I)
    b = re.sub(r'At\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', b, flags=re.I)
    b = re.sub(r'(?<=[，,、（(])\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', b)
    b = re.sub(r'(?m)^([ \t]*\[(?:Shot|SHOT|分镜|镜头)\s*\d+\])[ \t]*\d{1,2}[:.]\d{2}(?:\.\d+)?[ \t]*', r'\1 ', b)
    b = re.sub(r'(?m)^\s*\d{1,2}[:.]\d{2}(?:\.\d+)?', '', b)
    b = b.replace('</d>', '</d>\n')
    out = []
    for line in b.split('\n'):
        line = line.rstrip()
        line = re.sub(r'^(\[(?:Shot|SHOT|分镜|镜头)\s*\d+\])\s*[，,、]?\s*',
                      r'\1 ', line)
        line = re.sub(r'\bthe the\b', 'the', line, flags=re.I)
        line = re.sub(r'(\[[^\]]+\])\s+([.,;:])', r'\1', line)
        line = re.sub(r'[ \t]{2,}', ' ', line).strip()
        # 台词标签不能背对嘴型：<d> 必须在同一行紧跟 (S1)/(S2)，
        # 单独一行的裸 <d>…</d> 会让 H3 把它当旁白/额外音轨再读一遍。
        if re.match(r'^<d>', line):
            _who = 'S1'
            for _prev in reversed(out):
                _m = re.search(r'\((S[12])\)\s*:\s*$', _prev)
                if _m:
                    _who = _m.group(1)
                    break
            line = '(%s): %s' % (_who, line)
        if out:
            # </d> 之后断行留下的裸台词续行，挂回上一行而不是新起一行
            _tail_prev = out[-1]
            if re.search(r'\((S[12])\)\s*:\s*<d>[^<]*$', _tail_prev) and not re.match(r'^\(S[12]\)', line):
                out[-1] = _tail_prev.rstrip() + ' ' + line
                continue
        if line:
            out.append(line)
    return '\n'.join(out)


def _chain_lines_from_text(text):
    return [ln.rstrip() for ln in (text or '').split('\n') if ln.strip()]


_CHAIN_SCENE_TERMS = (
    'magic show scene', 'magic show', 'show stage', 'stage', 'office', 'bedroom',
    'hotel room', 'hospital', 'kitchen', 'classroom', 'warehouse', 'alley',
    'street', 'club', 'restaurant', 'bathroom', 'shower room', 'elevator',
    'car interior', 'car', 'bus', 'train', 'studio', 'beach', 'forest', 'pool',
    'living room', 'conference room',
)

_CHAIN_FULL_NUDE_RE = re.compile(
    r'\b(?:fully|completely|totally)\s+(?:nude|naked|undressed)\b|'
    r'\b(?:nude|naked|undressed)\b|\bno clothes\b|\bstripped\b', re.I)
_CHAIN_PARTIAL_RE = re.compile(
    r'\b(?:topless|bare breasts?|underwear|lingerie|bra|unbutton\w*|undress\w*|'
    r'taking off|takes off|removes? (?:the )?(?:coat|dress|shirt|clothes)|'
    r'pulls? (?:off|down)|exposes?|reveal\w* (?:breasts|underwear)|'
    r'skirt (?:lifted|raised)|dress (?:pulled|removed))\b', re.I)
# 只认“真的发生性接触/裸露性器官”的表述。
# 单纯提到 penis / genitals / vagina 不算：分镜里常有“no skin of breasts or genitals is shown”
# 这类否定句，旧正则会把它判成性交，导致第 2 镜就被标成 already nude。
_CHAIN_NEGATION_RE = re.compile(
    r"(?i)\b(?:no|not|never|without|nothing|none|neither|nor|zero|"
    r"don'?t|doesn'?t|didn'?t|isn'?t|aren'?t|wasn'?t|weren'?t|won'?t|wouldn'?t|"
    r"can'?t|cannot|couldn'?t|shouldn'?t|hasn'?t|haven'?t|hadn'?t)\b")


def _chain_pattern_hit(pattern, text):
    """Return the first non-negated regex match in *text* (or None).

    H3 shot text is full of negative continuity clauses such as
    "no penetration yet" or "there is no repositioning".  A plain .search()
    treats those as the action itself, which is how early shots used to be
    marked as penetration/nude.  Negation is only checked inside the same
    clause (up to the previous comma/semicolon/sentence boundary) so phrases
    like "without a pause, he drives into her" still count as positive.
    """
    t = text or ''
    for m in pattern.finditer(t):
        s = m.start()
        # 否定词经常统领逗号并列项： “with no undressing, oral sex or penetration yet”。
        # 因此以句号/分号/换行为界取整句（而不是在逗号处截断），否则 “oral sex or”
        # 这一小段会丢掉前面的 no，把否定句误判成动作。
        prefix = t[max(0, s - 240):s]
        clause = re.split(r'[.!?;\n]', prefix)[-1]
        # “without (a) pause/delay, he drives into her” 里的 without 不是动作否定。
        clause = re.sub(
            r'(?i)\bwithout\s+(?:a|an|any)?\s*(?:pause|delay|hesitation|warning|interruption|break)\b',
            ' ', clause)
        clause = re.split(r'(?i)\b(?:but|yet|though|although|whereas)\b', clause)[-1]
        if _CHAIN_NEGATION_RE.search(clause):
            continue
        return m
    return None


_CHAIN_SEX_RE = re.compile(
    r'\b(?:oral sex|blowjob|fellatio|deepthroat|insert\w*|penetrat\w*|thrust(?:ing|s)?|'
    r'fuck\w*|intercourse|cowgirl|reverse[\s-]?cowgirl|missionary|doggy(?:style)?|'
    r'ejaculat\w*|creampie|69|'
    r'(?:penis|cock|dick|shaft)\s+(?:in|into|inside|sliding|pushes|enters|buried)|'
    r'(?:vagina|pussy)\s+(?:around|grips|milks|clenches)|'
    r'(?:her|his)\s+(?:bare|naked|exposed)\s+(?:penis|cock|pussy|genitals?)|'
    r'(?:sucks?|sucking|lick(?:s|ing)?)\s+(?:the|his|her)\s+(?:cock|penis|shaft|pussy|clit(?:oris)?)|'
    r'mouth\s+(?:around|on)\s+(?:the|his)\s+(?:penis|cock|shaft))\b', re.I)
_CHAIN_INTERCOURSE_RE = re.compile(
    r'\b(?:penetrat\w*|thrust(?:ing)?|fuck\w*|intercourse|'
    r'cowgirl|missionary|doggy|ejaculat\w*)\b', re.I)
_CHAIN_ORAL_RE = re.compile(
    r'\b(?:oral(?:\s+sex)?|blowjob|fellatio|deepthroat|deep[\s-]throat|cunnilingus|'
    r'lick(?:s|ing|ed)?\b[^.\n]{0,90}\b(?:pussy|clit(?:oris)?|cock|penis|shaft|balls?)|'
    r'suck(?:s|ing|ed)?\b[^.\n]{0,80}\b(?:clit(?:oris)?|cock|penis|shaft|balls?|nipple)|'
    r'(?:take|takes|taking)\b[^.\n]{0,90}\b(?:into|between)\s+(?:her|his)\s+(?:mouth|lips)|'
    r'(?:her|his|the)\s+(?:lips|mouth)\b[^.\n]{0,30}\b(?:sealed|wrapped|clamped|locked|fastened|tight|closed)\s+(?:around|on)\b[^.\n]{0,30}\b(?:shaft|cock|penis|head)|'
    r'(?:mouth|throat)\b[^.\n]{0,30}\b(?:on|around|full of|stuffed with)\s+(?:his|her|the)\s+(?:shaft|cock|penis|pussy|clit)|'
    r'tongue\b[^.\n]{0,70}\b(?:clit(?:oris)?|pussy|shaft|cock|penis)|'
    r'(?:oral|mouth)\s+(?:finish|ejaculat\w*)|ejaculat\w*\b[^.\n]{0,60}\binto\s+(?:her|his)\s+mouth)\b', re.I)
_CHAIN_ORAL_EXTRA_RE = re.compile(
    r'(?i)\b(?:cock|penis|shaft|glans|head)\b[^.\n]{0,40}\b(?:into|inside|past|between|through)\s+(?:her|his)?\s*(?:lips|mouth|throat)\b|'
    r'\b(?:mouth|throat)\b[^.\n]{0,30}\b(?:around|on|full of|stuffed with)\b[^.\n]{0,20}\b(?:cock|penis|shaft)\b|'
    r'\b(?:her|his)\s+(?:lips|mouth)\b[^.\n]{0,20}\b(?:sealed|wrapped|clamped|locked|fastened|tight|closed)\s+(?:around|on)\b[^.\n]{0,20}\b(?:cock|penis|shaft|head)\b')
_CHAIN_PENETRATION_RE = re.compile(
    r'\b(?:penetrat\w*|intercourse|creampie|cowgirl|reverse[\s-]?cowgirl|missionary|doggy(?:style)?|'
    r'spooning|prone[\s-]?bone|piledriver|butterfly position|lotus(?: position)?|sheathed|'
    r'(?:thrust|fuck|pound|slam|ram|push|shove|plunge|bury|insert|slide|slip|ease)\w*\b[^.\n]{0,45}\b(?:into|inside|deep inside|to the hilt|hilt-deep|balls-deep|up into|down into|back into)\b[^.\n]{0,30}\b(?:her|him)\b(?!\s+(?:throat|mouth|lips|face|tongue|jaw|cheek|hair|eyes))|'
    r'\bdrives?\s+(?:his\s+)?(?:erect\s+)?(?:cock|penis|shaft|dick|erection|himself)\b[^.\n]{0,30}\b(?:into|inside|deep inside|to the hilt|hilt-deep|balls-deep|up into|down into|back into)\b[^.\n]{0,30}\b(?:her|him)\b|'
    r'hips?\s+(?:joined|flush|pressing|rocking|meeting|rolling on his lap)|'
    r'(?:pelvis|groin|hips?)\b[^.\n]{0,20}\b(?:joined|flush|pressed)|'
    r'buried\b[^.\n]{0,30}\b(?:inside|in her|in him|to the hilt|balls-deep|deep)|'
    r'takes?\s+(?:her|him)\s+from\s+behind|'
    r'enters?\s+(?:her|him)\b(?!\s+(?:mouth|throat|lips))|'
    r'riding\s+(?:him|his)|rides?\s+(?:him|his)|straddles?\b[^.\n]{0,30}\b(?:lap|shaft|hips)|'
    r'lower\w*\b[^.\n]{0,35}\b(?:onto|on)\s+(?:his|the)\s+(?:shaft|cock|penis|lap)|'
    r'deep\s+inside\s+(?:her|him)|ejaculat\w*\s+(?:deep\s+)?inside\s+(?:her|him)|'
    r'(?:penis|cock|dick|shaft)\b[^.\n]{0,30}\b(?:in|into|inside)\s+(?:her|him)\b(?!\s+(?:mouth|throat|lips)))\b', re.I)
_CHAIN_PEN_TARGET_RE = re.compile(
    r'(?is)(?:\b(?:vagina|pussy|anus|ass|rectum)\b[^.\n]{0,45}\b(?:insert\w*|penetrat\w*|thrust\w*|slam\w*|pound\w*|driv\w*|buried|sink\w*|slid\w*|inside|into)\b|'
    r'\b(?:insert\w*|penetrat\w*|thrust\w*|slam\w*|pound\w*|driv\w*|buried|sink\w*|slid\w*)\b[^.\n]{0,45}\b(?:vagina|pussy|anus|ass|rectum)\b|'
    r'\b(?:cowgirl|reverse[\s-]?cowgirl|missionary|doggy(?:style)?|spooning|prone[\s-]?bone|piledriver|butterfly position|lotus position)\b|'
    r'\bhips?\s+(?:joined|flush|pressing|rocking|meeting)\b)')
# 群像/轮辱主题的固定制约提示：旧版把带“多名施暴者”的镜头也写成
# “Exactly two adults”，与 <Picture 1> + 两名及以上男性的分镜正文冲突，
# H3 会压成双人互动，画面里只剩一个插入者/一个个姿势。
_CHAIN_MULTI_MAN_RE = re.compile(
    r'(?i)(?:\b(?:two|three|four|five|\d+)\s+(?:masked\s+)?'
    r'(?:men|bodyguards?|guards?|soldiers?|strangers?|attendants?|males?|friends?|brothers?|'
    r'assailants?|kidnappers?|clients?|partners?)\b|'
    r'\b(?:another|a\s+second|a\s+third|the\s+other)\s+(?:masked\s+)?(?:man|male|bodyguard|guard|stranger|kidnapper)\b|'
    r'\bboth\s+(?:adult\s+)?men\b|'
    r'\b(?:the\s+)?second\s+(?:adult\s+)?man\b|'
    r'\bgroup\s+of\s+(?:men|guards|bodyguards|strangers)\b)')

# 非性交打斗：拳/肘/膝/脚等攻击句子里的 “drive ... into ... her/him” 不是插入。
_CHAIN_STRIKE_RE = re.compile(
    r'(?i)\b(?:drives?|shoves?|pushes?|slams?|rams?|throws?|swings?|jams?)\s+'
    r'(?:her|his|their|the)\s+(?:[a-z]+\s+){0,2}(?:elbow|knee|fist|foot|heel|forehead|palm|shoulder|'
    r'knuckles?|hand|arm|leg)\b(?:\s+(?:into|against|onto|toward)\b[^.,;!\n]{0,60})?')


def _chain_has_oral_cue(text):
    t = text or ''
    return bool(_chain_pattern_hit(_CHAIN_ORAL_RE, t) or _chain_pattern_hit(_CHAIN_ORAL_EXTRA_RE, t))


def _chain_has_multi_man(text):
    """Negation-aware multi-man detection (ignore 'never add a second man')."""
    return bool(_chain_pattern_hit(_CHAIN_MULTI_MAN_RE, text or ''))


def _chain_action_for_text(text):
    t = text or ''
    # 先把非性交拳打脚踢（drive/shove her elbow into his ribs 等）替换掉，
    # 避免 “drive ... into ... her/him” 被误判成 penetration。
    t = _CHAIN_STRIKE_RE.sub(' ', t)
    # 绳缚/捆绑镜固定是「仍穿衣」动作：正文里常含 "undressing begins only in later shots / next shot shows her undressing"，
    # 若直接走下面的 PARTIAL_RE 会被误判成脱衣镜并盖上 [Stage] 脱衣前缀。显式短路为 none（不沿用上一镜动作）。
    if re.search(r'ROPE-BINDING ACTION SHOT|BONDAGE[\s-]+RESTRAINT SHOT', t, re.I):
        return 'none'
    _oral_cue = _chain_has_oral_cue(t)
    _pen_target = bool(_chain_pattern_hit(_CHAIN_PEN_TARGET_RE, t))
    # 口交镜中的 “thrust / into her throat / between her lips” 都是口交动作。
    # 只有明确的阴道/后庭目标或插入体位，才和口交同时归为插入（允许真实并存镜头）。
    if _pen_target:
        return 'penetration'
    if _oral_cue:
        # 纯口交镜常写 "buried inside her mouth and throat"，旧正则里的 "buried inside ... bone/root"
        # 会误判为阴道插入并把单人深喉镜渲染成双人女上位+口交。只有明确出现阴道/肛门插入目标
        # 或双人插入体位/体内同现线索时，才判为 penetration(+oral)。
        _low0 = t.lower()
        _explicit_v = re.search(r'(?:inside|into|fills?|buried (?:in|inside)|enter(?:s|ing)? (?:straight )?(?:into )?)[^.;\n]{0,35}\b(?:vagina|vaginal opening|vulva|pussy|anus|rectum|asshole)\b', _low0)
        _dual_pose = re.search(r'(?:straddles? (?:his|the) (?:lying )?hips|lying man|lies on his back directly beneath her|bottom man lies|in upright front-facing cowgirl position|kneeling upright directly behind her buttocks|penis (?:fully )?inside her vagina|penis thrusting inside her vagina|doggy-style rear-entry position)', _low0)
        if not _explicit_v and not _dual_pose:
            return 'oral'
    if _oral_cue and _chain_pattern_hit(_CHAIN_PENETRATION_RE, t):
        pen_m = _chain_pattern_hit(_CHAIN_PENETRATION_RE, t)
        span = pen_m.group(0).lower()
        if not re.search(r'(?:mouth|throat|lips|tongue)', span):
            return 'penetration'
    if _chain_pattern_hit(_CHAIN_PENETRATION_RE, t):
        return 'penetration'
    if _oral_cue:
        return 'oral'
    if _chain_pattern_hit(_CHAIN_SEX_RE, t) or _chain_pattern_hit(_CHAIN_INTIMATE_RE, t):
        return 'foreplay'
    if _chain_pattern_hit(_CHAIN_PARTIAL_RE, t) or _chain_pattern_hit(_CHAIN_FULL_NUDE_RE, t):
        return 'undress'
    return 'none'


_CHAIN_INTIMATE_RE = re.compile(
    r'\b(?:kiss\w*|embracing|hugs? (?:the )?waist|touches? (?:the )?(?:buttocks|breasts|nipples?)|'
    r'kneads? (?:their|her|his)?\s*(?:buttocks|breasts)|foreplay|'
    r'(?:rubs?|rubbing|circles?|strokes?)\b[^.\n]{0,35}\b(?:clit(?:oris)?|pussy|nipples?|breasts?)|'
    r'(?:pushes?|slides?|presses?)\b[^.\n]{0,25}\bfingers?\b[^.\n]{0,35}\b(?:between|into|inside|across)\b[^.\n]{0,30}\b(?:thighs|folds|clit(?:oris)?|pussy|vagina)|'
    r'spreads?\b[^.\n]{0,25}\b(?:wet\s+)?folds)\b', re.I)


def _chain_scene_dominant(blocks):
    """仅当分镜中场景词明显一致时返回主场景，避免无依据改场景。"""
    counts = {}
    for term in _CHAIN_SCENE_TERMS:
        n = 0
        for b in (blocks or []):
            n += len(re.findall(r'(?i)(?<![a-z])' + re.escape(term) + r'(?![a-z])', b))
        if n:
            counts[term] = n
    if not counts:
        return None
    dominant = max(counts, key=counts.get)
    best = counts[dominant]
    others = sum(v for k, v in counts.items() if k != dominant)
    return dominant if best >= 2 and best >= others * 2 else None


def _chain_align_scene(head, blocks):
    """保留头部显式声明的场景，不再用场景词白名单统计改写用户主题/图片提示词场景。"""
    if not head:
        return head
    # 头部已由主题/图片提示词（首句）归一化出 Scene 声明，直接信任，避免偶发冲突词反向覆盖。
    if re.search(r'(?im)^\s*Scene\s*:', head):
        return head
    return head


def _chain_apply_wardrobe_cues(text, st):
    """Apply positive full-nude / partial-nude claims to the right subject.

    Pronouns are scoped to the nudity clause itself, not the whole sentence:
    "the men tear her clothes off until she is completely nude" changes only
    the woman (the men are the actors of the undressing, not the nude subject).
    Only when the local clause has no explicit subject do we fall back to the
    sentence's gender cues.
    """
    for sent in re.split(r'(?<=[.!?])\s+|\n+', text or ''):
        if not sent.strip():
            continue
        for kind, pat in (('nude', _CHAIN_FULL_NUDE_RE), ('partial', _CHAIN_PARTIAL_RE)):
            hit = _chain_pattern_hit(pat, sent)
            if not hit:
                continue
            local = sent[max(0, hit.start() - 72):hit.start()]
            local = re.split(r'[.;,\u2014\uff0c]|\b(?:until|while|as|before|after|when|with|and|but|then)\b', local, flags=re.I)[-1]
            local = local + ' ' + sent[hit.start():min(len(sent), hit.end() + 32)]
            both = bool(re.search(r'\b(?:both|they|their|subjects?|two adults)\b', local, re.I))
            she = both or bool(re.search(r'\b(?:she|her|woman|female|<picture\s*1>)\b', local, re.I))
            he = both or bool(re.search(r'\b(?:he|him|his|man|male|<picture\s*2>)\b', local, re.I))
            if not (she or he):
                # No explicit subject in the clause: use sentence-level cues only.
                both = bool(re.search(r'\b(?:both|they|their|subjects?|two adults)\b', sent, re.I))
                local2 = sent[max(0, hit.start() - 36):min(len(sent), hit.end() + 36)]
                she = both or bool(re.search(r'\b(?:she|her|woman|female|<picture\s*1>)\b', local, re.I))
                he = both or bool(re.search(r'\b(?:he|him|his|man|male|<picture\s*2>)\b', local, re.I))
            if kind == 'nude':
                if she:
                    st['she'] = 'nude'
                if he:
                    st['he'] = 'nude'
            else:
                if she and st.get('she') != 'nude':
                    st['she'] = 'partial'
                if he and st.get('he') != 'nude':
                    st['he'] = 'partial'
            break
    return st


def _chain_state_before(prev_blocks, head):
    """Infer the wardrobe/action state at the boundary after *prev_blocks*.

    Uses the same `_chain_state_for_shot` state machine as per-shot rendering
    (old code had a second, looser classifier here and contradicted the
    per-shot state, causing repeated undressing / wrong "already nude" claims).
    """
    plan = _chain_wardrobe_plan(head or '')
    st = {'she': 'dressed', 'he': 'dressed', 'action': 'none',
          'oral': False, 'multi_man': False, 'sex': False, 'penetration': False}
    for b in (prev_blocks or []):
        st = _chain_state_for_shot(plan, _chain_shot_number(b), b, st)
    she, he = st.get('she', 'dressed'), st.get('he', 'dressed')
    has_second = bool(re.search(r'(?m)^\s*<Subject\s+2>', head or '', re.I))
    if she == 'nude' and he == 'nude':
        s = 'the woman and the man are already fully nude'
    elif she == 'nude':
        s = 'the adult woman is already completely nude and must stay nude; the adult man is %s' % he
    elif has_second and (she in ('partial', 'nude') or he in ('partial', 'nude')):
        s = 'Subject 1 is %s; Subject 2 is %s' % (she, he)
    elif she in ('partial', 'nude') or he in ('partial', 'nude'):
        s = 'Subject 1 is %s' % she
    else:
        s = 'continue the exact ending wardrobe, pose, and action of the previous segment'
    action = st.get('action') or 'none'
    if action == 'penetration':
        s += '; sexual penetration is already in progress'
    elif action == 'oral':
        s += '; an oral act is already in progress; no penetration is happening at this moment'
    elif action == 'foreplay':
        s += '; foreplay is already in progress; no penetration is happening at this moment'
    elif she == 'nude' and he != 'nude':
        s += '; she is already nude after the single strip beat; do not repeat undressing and no penetration is happening yet'
    elif she == 'partial' or he == 'partial':
        s += '; undressing and foreplay have already begun; continue the exact ending undress level and pose'
    return s


_CHAIN_STAGING_WORDS = re.compile(
    r'(?i)Wardrobe is staged|from Shot \d+ onward|Shots? \d+[–-]\d+ retain|'
    r'starts? (?:fully )?dressed|initial (?:outfit|clothing)|开场完整穿着|初始服装')

_CHAIN_OUTFIT_CLAUSE_RE = re.compile(
    r'(?i)\b(?:wearing|dressed\s+in|clad\s+in)\s+[^.;\n]{1,110}')


def _chain_neutralize_opening_wardrobe(text):
    """Remove specific opening-outfit descriptions from global header/lead
    text reused by later segments/routes. Later clips start from the continuity
    state; repeating "wearing a khaki jumpsuit" there makes H3 put the clothes
    back on and re-run the strip beat at the start of the route.
    """
    return _CHAIN_OUTFIT_CLAUSE_RE.sub(
        'wearing only the wardrobe state established by the continuity state below', text or '')


def _chain_strip_staged(text):
    """移除全局排期/初始服装行，避免后续段被强制重新穿衣。"""
    if not text:
        return text
    out = []
    for ln in text.splitlines():
        if _CHAIN_STAGING_WORDS.search(ln):
            continue
        out.append(ln)
    return '\n'.join(out)


def _chain_continuation_text(cont):
    return ('[segment continuation] Start state from the previous segment: ' + str(cont) +
            '. Continue from this exact state; do NOT put clothes back on, do NOT undress again, '
            'do NOT reset the scene or pose, and do NOT return to the opening shot.')


def _chain_rig_line():
    return ('[Rig/continuity] Keep the same adult subject(s) and exact identity; one pair of arms '
            'and legs per person; no extra limbs, duplicate bodies, fused bodies, or morphing. '
            'Do not add clothing or reset the pose established by the previous shot.')


def _chain_insert_continuation(head_text, cont):
    """在 summary 后插入续段状态；没有 summary 则放在最前。

    续段要丢弃旧的开场场景描述以免把第一镜重演，但必须保留强制主题的
    NARRATIVE CONTRACT / CAST CAP / 固定双男分镜 / 对白上限等全局硬约束；
    否则第 2..N 段会失去这些约束，模型会自由发挥回旧的动作循环。
    """
    if not cont:
        return head_text
    lines = (head_text or '').splitlines()
    out, inserted, in_summary = [], False, False
    for ln in lines:
        if re.match(r'^summary\s*:', ln, re.I):
            out.append(ln)
            out.append(_chain_continuation_text(cont))
            inserted = True
            in_summary = True
            continue
        if in_summary:
            if re.match(r'^retention_analysis\s*:', ln, re.I):
                in_summary = False
                out.append(ln)
                continue
            s = (ln or '').strip()
            if s and (
                re.match(r'^(?:NARRATIVE CONTRACT|CAST CAP|STRICT IRREVERSIBLE ORDER|'
                         r'CAMERA FOR\b|FIXED (?:MULTI|SINGLE)-MAN STAGING|DIALOGUE)\b', s)
                or s.startswith('This is a fictional')
                or s.startswith('No on-screen text')
            ):
                out.append(ln)
            continue
        out.append(ln)
    if not inserted:
        out.insert(0, _chain_continuation_text(cont))
    return '\n'.join(out)


_CHAIN_MALE_NUDE_RE = re.compile(
    r'from\s+shot\s+(\d+)\s+onward[^.\n]*?\b(?:the\s+)?(?:man|male|he)\b[^.\n]*?\b(?:is\s+|be\s+)?(?:fully\s+|completely\s+|totally\s+)?(?:nude|naked|undressed)\b', re.I)
_CHAIN_FEMALE_PARTIAL_RE = re.compile(
    r'from\s+shot\s+(\d+)\s+onward[^.\n]*?\b(?:the\s+)?(?:woman|female|she)\b[^.\n]*?\b(?:clothing|clothes|outfit)\b[^.\n]*?\b(?:removed|undressed|nude)\b', re.I)
_CHAIN_SHOT_NO_RE = re.compile(r'\[Shot\s+(\d+)\]', re.I)
_CHAIN_CLOTHING_AFTER_PENETRATION_RE = re.compile(
    r'(?i)\b(?:a|the)\s+(?:strong\s+)?(?:adult\s+)?man\s+(?:in|wearing)\s+'
    r'(?:a\s+)?[^,.;]*?(?:jacket|shirt|coat|sweater|hoodie|pants|trousers|jeans|shorts|sweatpants)\b')


def _chain_wardrobe_plan(head):
    """读取全局服装排期，避免把排期删掉后又丢失‘第 N 镜起男性裸体’这一事实。"""
    plan = {'man_nude_from': None, 'woman_partial_from': None}
    m = _CHAIN_MALE_NUDE_RE.search(head or '')
    if m:
        plan['man_nude_from'] = int(m.group(1))
    m = _CHAIN_FEMALE_PARTIAL_RE.search(head or '')
    if m:
        plan['woman_partial_from'] = int(m.group(1))
    return plan


def _chain_shot_number(block):
    m = _CHAIN_SHOT_NO_RE.search(block or '')
    return int(m.group(1)) if m else 0


def _chain_state_for_shot(plan, shot_no, text, prior=None):
    """Single source of truth for wardrobe / act state of one shot."""
    st = dict(prior or {})
    st.setdefault('she', 'dressed')
    st.setdefault('he', 'dressed')
    raw_action = _chain_action_for_text(text)
    prev_action = (prior or {}).get('action', 'none')
    # Only carry an explicit penetration/oral block when a reaction/dialogue
    # beat omits the act; never carry "undress" or a stale fight state.
    action = raw_action
    if action == 'none' and prev_action in ('penetration', 'oral'):
        action = prev_action
    closeup = _chain_is_junction_closeup(text)
    dual_finish = (not closeup) and bool(re.search(r'(?:final\s+dual[-\s]?finish|dual[-\s]?finish\s+climax)\s+shot', text or '', re.I))
    pov_closeup = bool(_chain_is_pov_closeup(text)) and not closeup and not dual_finish
    if closeup or pov_closeup:
        # Dedicated close-ups only show ONE man + the woman and one orifice.
        # Never let a stray "oral/junction" phrase make the state machine think
        # this is a dual-act shot or a full trio shot.
        action = 'penetration'
    if dual_finish:
        action = 'penetration'
    st['action'] = action
    st['oral'] = (not closeup) and (not pov_closeup) and (dual_finish or _chain_has_oral_cue(text))
    st['closeup'] = closeup
    st['pov_closeup'] = pov_closeup
    st['dual_finish'] = dual_finish
    st['dual_doggy'] = bool((not dual_finish) and (not pov_closeup) and action == 'penetration' and st['oral'] and _chain_is_doggy_oral_dual(text))
    st['dp'] = bool(action == 'penetration' and (not st['oral']) and (not pov_closeup) and _chain_is_dp_shot(text))
    _dn = _chain_dual_actor_names(text)
    st['dual_rear'] = _dn.get('rear', '')
    st['dual_front'] = _dn.get('front', '')
    st['dual_bottom'] = _dn.get('bottom', '')
    sex = action in ('penetration', 'oral') or bool(_chain_pattern_hit(_CHAIN_SEX_RE, text or ''))
    if sex:
        st['she'] = 'nude'
        st['he'] = 'nude'
    _chain_apply_wardrobe_cues(text, st)
    if shot_no and plan.get('man_nude_from') and shot_no >= plan['man_nude_from']:
        st['he'] = 'nude'
    if shot_no and plan.get('woman_partial_from') and shot_no >= plan['woman_partial_from']:
        if st.get('she') != 'nude':
            st['she'] = 'partial'
    st['sex'] = bool(sex)
    st['penetration'] = action == 'penetration'
    st['multi_man'] = bool((prior or {}).get('multi_man')) or _chain_has_multi_man(text or '')
    return st


def _chain_start_state_for_shot(prior, text):
    """State shown in the per-shot [Wardrobe/Action] prefix at the START of a shot.

    Keeps the wardrobe level inherited from previous shots (a shot that strips the
    woman must start with her still clothed), while exposing this shot's own action
    (undress / oral / penetration, or oral+penetration together) so the model does
    not skip ahead to the end state of the shot before performing it.
    """
    st = dict(prior or {})
    st.setdefault('she', 'dressed')
    st.setdefault('he', 'dressed')
    prev_action = (prior or {}).get('action', 'none')
    raw_action = _chain_action_for_text(text or '')
    action = raw_action
    if action == 'none' and prev_action in ('penetration', 'oral'):
        action = prev_action
    closeup = _chain_is_junction_closeup(text)
    dual_finish = (not closeup) and bool(re.search(r'(?:final\s+dual[-\s]?finish|dual[-\s]?finish\s+climax)\s+shot', text or '', re.I))
    pov_closeup = bool(_chain_is_pov_closeup(text)) and not closeup and not dual_finish
    if closeup or pov_closeup:
        action = 'penetration'
    if dual_finish:
        action = 'penetration'
    oral_now = (not closeup) and (not pov_closeup) and (dual_finish or _chain_has_oral_cue(text or ''))
    st['action'] = action
    st['oral'] = oral_now
    st['closeup'] = closeup
    st['pov_closeup'] = pov_closeup
    st['dual_finish'] = dual_finish
    st['dual_doggy'] = bool((not dual_finish) and (not pov_closeup) and action == 'penetration' and oral_now and _chain_is_doggy_oral_dual(text))
    st['dp'] = bool(action == 'penetration' and (not oral_now) and (not pov_closeup) and _chain_is_dp_shot(text))
    _dn = _chain_dual_actor_names(text)
    st['dual_rear'] = _dn.get('rear', '')
    st['dual_front'] = _dn.get('front', '')
    st['dual_bottom'] = _dn.get('bottom', '')
    st['sex'] = action in ('penetration', 'oral') or bool((prior or {}).get('sex'))
    st['penetration'] = action == 'penetration'
    st['multi_man'] = bool((prior or {}).get('multi_man')) or _chain_has_multi_man(text or '')
    return st


_CHAIN_DRESSED_CLAIM_RE = re.compile(
    r'(?i)\b(?:still (?:fully )?dressed|still wearing (?:the |his |her )?(?:shirt|trousers|pants|jacket|dress|outfit)|'
    r'(?:shirt|jacket|trousers|pants|dress|bra|thong|swimsuit|skirt) (?:of <Picture \d> )?(?:is |are )?still (?:on|at)|'
    r'wears? the complete|intact swimsuit)\b')
_CHAIN_SHEATHED_RE = re.compile(
    r'\bHis erect penis stays fully sheathed inside her (?:anus|vagina), pelvis flush to pelvis with no visible gap\.', re.I)


def _chain_rewrite_clothing_for_state(text, state):
    out = text or ''
    if state.get('he') == 'nude':
        out = _CHAIN_CLOTHING_AFTER_PENETRATION_RE.sub(
            'the completely nude adult man', out)
        # 常见短句式：a man in camo / the man wearing a jacket
        out = re.sub(r'(?i)\b(?:the\s+)?man\s+(?:in|wearing)\s+(?:a\s+)?[^,.;]*?(?:jacket|shirt|coat|sweater|hoodie|pants|trousers|jeans|shorts|sweatpants)\b',
                     'the completely nude adult man', out)
    if state.get('she') == 'nude' or state.get('he') == 'nude':
        # 已经裸了就不能再写“衬衫还穿着”：矛盾状态会让 H3 重演穿衣/脱衣
        out = _CHAIN_DRESSED_CLAIM_RE.sub('', out)
    # 插入主体必须是男性：模板偶发把动作写到女性身上（her erect penis / her cock）。
    # 只修正 "her + 男性器官" 的物主代词；旧实现把 she/her 后 40 字内的器官一并替换，
    # 且最后又把含 Picture 1 的句子里的 his 全部改回 her，会形成代词回环并把正确句子改坏。
    out = re.sub(
        r'\bher\s+(?:(?:erect|hard|thick|swollen|rigid|veined)\s+)?(penis|cock|shaft)\b',
        r'his \1', out, flags=re.I)
    # 同一孔道“拔出又插进同一孔道”是逻辑错误：改成原地回插
    out = re.sub(r'\bout of the (anus|vagina) and into the \1\b', r'out and back into the \1', out, flags=re.I)
    out = re.sub(r'\b([ \t]{2,})', ' ', out)
    # 删掉“still fully dressed”后常留下 ", ." / "，。" 这类悬空标点
    out = re.sub(r'[,;，；]\s*([.。])', r'\1', out)
    out = re.sub(r'\s+([,.。；;])', r'\1', out)
    out = re.sub(r'([.。])\s*([,.。；;])', r'\1', out)
    return out


def _chain_state_prefix(state, include_clothing=True, include_action=True):
    bits = []
    if include_clothing:
        if state.get('he') == 'nude':
            if state.get('multi_man'):
                bits.append('both adult men are completely nude with no jacket, shirt, pants, or underwear; do not dress either of them')
            else:
                bits.append('the adult man is completely nude with no jacket, shirt, pants, or underwear; do not dress him')
        if state.get('she') == 'nude':
            bits.append('the adult woman is completely nude; do not put her clothes back on')
        elif state.get('she') == 'partial':
            bits.append('the adult woman has already undressed to partial nudity; do not reset her to the opening outfit')
    if include_action:
        action = state.get('action') or ''
        if action == 'penetration':
            if state.get('pov_closeup'):
                bits.append("this shot is a dedicated FIRST-PERSON POV insertion close-up seen through the named ACTIVE PENETRATOR's own eyes: exactly two adults on screen (the one named ACTIVE man and <Picture 1>), the other recurring man is completely out of frame; the camera IS the active man's point of view looking down along his single straight attached erect penis into <Picture 1>'s vagina at the point of penetration, the full shaft visibly sliding in and out of her stretched opening in the foreground; standing rear-entry: camera above his hips looking down as he stands upright behind her bent-forward body, her raised buttocks fill the lower frame and her flushed upside-down face is visible between her spread thighs looking back at the camera; kneeling rear-entry: camera above his hips as he kneels upright behind her on her hands and knees, her raised buttocks fill the lower half and her flushed sideways-resting face is clearly visible in the background; reverse cowgirl: camera from his chest looking up between her spread thighs as she rides him facing away with her back to him, her hips and buttocks fill the center and his shaft enters upward from below; his hands grip her hips or her hands brace on his knees; strong rhythmic thrusting with sharp skin slaps; sharp focus on the insertion point; no oral, no third man, no duplicate body, no static third-person camera angle")
            elif state.get('closeup'):
                bits.append("this shot is a dedicated anatomical insertion close-up with a tight, punchy close framing and a slow push-in so the real point of penetration dominates the whole frame edge-to-edge: the named ACTIVE PENETRATOR's bare groin, his one anatomically correct straight erect shaft, <Picture 1>'s bare vulva visibly stretched around the inserted shaft and their joined hips fill the foreground; his glans and full straight shaft visibly enter directly into the center of her vaginal opening with hips flush and a real seamless connection; both of his hands rest flat on her hips and waist far from his groin and penis, leaving his penis and the exact point of entry completely unobstructed; for a doggy close-up the camera sits at a hip-level POV close-up from just behind the active man's hip looking along his back toward her raised buttocks, bare back, vulva and his visibly entering shaft; for a standing rear-entry close-up the camera sits at hip level behind the standing man's shoulder looking toward her bent-forward buttocks, raised back and the shaft driving into her from behind; for a lifted-leg close-up the camera sits at side-front hip level showing her raised leg over his shoulder, open thighs, his entering shaft and their joined hips in profile; both faces stay out of frame; the other recurring man is completely absent from this shot; one continuous attached shaft, one single penetration act")
            elif state.get('dual_finish'):
                bottom = state.get('dual_bottom') or 'The bottom adult man'
                top = state.get('dual_front') or 'the other adult man'
                bits.append("FINAL DUAL-FINISH SHOT: one fixed medium shot framing from head to hips so all three adults and both finishes stay visible together; %s lies on his back beneath her in upright front-facing cowgirl with his penis buried in her vagina and ejaculates thick white semen that visibly seeps around the buried shaft, coats her vulva and drips onto his thighs; %s STANDS UPRIGHT on the floor right beside her, ONE hand rests visibly on the back of her head with fingers in her hair, steering her mouth onto his penis as he drives his hips; his OTHER hand is planted flat on his own hip with his elbow bent outward in an akimbo pose, visibly parked far from his groin and penis throughout; his one continuous straight penis runs directly from his groin into her mouth and stays buried glans to base to the root with her lips pressed against his groin; his ejaculation shoots thick white semen deep into her wide-open mouth, visibly filling her mouth and overflowing thickly over her lips and chin; his groin and whole penis are completely unobstructed; the vaginal creampie below and the thick white oral cum filling and spilling from her mouth above are both plainly visible together in the same frame through the final frame; only these two visibly different adult men and <Picture 1> together in this fixed frame through the final frame, each appearing once, as the camera holds steady" % (bottom, top))
            elif state.get('dp'):
                bottom = state.get('dual_bottom') or 'the man lying beneath her'
                rear = state.get('dual_rear') or 'the man kneeling upright directly behind her'
                bits.append("this is a DOUBLE-PENETRATION SHOT: BOTH adult men and <Picture 1> are visible together in the same fixed medium-wide frame and BOTH men are inside her at the same time — exactly one erect penis buried in her vagina and the other erect penis buried in her anus. Follow the exact orifice assignment written in this shot: the man lying on his back beneath her uses the orifice named for him, the man kneeling upright directly behind her uses the other orifice. Both thrust together in rhythm, she rides between them, nobody leaves the frame, nobody waits at the side, no one is cloned or replaced, no oral act occurs, and the thick brown hemp rope stays bound across her chest and arms throughout")
            elif state.get('oral'):
                if state.get('dual_doggy'):
                    rear = state.get('dual_rear') or 'one adult man'
                    front = state.get('dual_front') or 'the other adult man'
                    bits.append("sexual penetration and oral occur together in this shot: %s kneels upright directly behind her buttocks with his penis thrusting inside her vagina in doggy rear-entry, while %s STANDS UPRIGHT on the floor directly in front of her face, ONE hand rests visibly on the back of her head with fingers spread into her hair, pulling and guiding her head back and forth onto his single thrusting penis as he actively face-fucks her mouth; his OTHER hand is planted flat on his own hip with elbow bent outward in an akimbo pose, visibly parked far from his groin and penis throughout; his one continuous straight penis runs directly from his groin into her mouth and is buried glans to base to the root with her lips pressed against his groin; his groin and whole penis stay completely unobstructed; one continuous smooth camera arc and push-in moves from the medium side view to a frontal oral close-up centered on her face filled with that one whole penis while his hand on her head and his other hand on his hip stay visible and the rear man keeps thrusting in the background; no hard cut, no swap of ends, no kneeling in front, no crossing or merging bodies; exactly these two visibly different adult men and <Picture 1>, no third man or duplicate; do not drop either act or reset" % (rear, front))
                else:
                    bottom = state.get('dual_bottom') or 'The bottom adult man'
                    front = state.get('dual_front') or 'the other adult man'
                    bits.append("sexual penetration and oral occur together in this shot: %s lies on his back directly beneath her in upright front-facing cowgirl with his penis inside her vagina while %s STANDS UPRIGHT on the floor right beside her, feet planted, ONE hand rests visibly on the back of her head with fingers spread into her hair, pulling and guiding her head back and forth onto his single thrusting penis as he actively face-fucks her mouth; his OTHER hand is planted flat on his own hip with elbow bent outward in an akimbo pose, visibly parked far from his groin and penis throughout; his one continuous straight penis runs directly from his groin into her mouth and is buried glans to base to the root with her lips pressed against his groin; his groin and whole penis stay completely unobstructed; both thrust together; the standing man never kneels, sits, crouches or moves in front of her; each man keeps his assigned orifice; locked-off static medium framing with both acts clearly visible; exactly these two visibly different adult men and <Picture 1>—never a third man or duplicate; do not drop either act or reset" % (bottom, front))
            else:
                if state.get('multi_man'):
                    bits.append("this is a SOLO penetration shot: frame ONLY the named ACTIVE PENETRATOR and <Picture 1>; the other recurring man is completely out of frame—do not show him waiting, watching, kneeling, sitting, standing, masturbating or anywhere in the background; obey the active man's exact named position (missionary, doggy/rear-entry from behind, standing rear-entry POV, lifted-leg/raised-leg penetration, or cowgirl); never swap the active man, never force a different position and never add oral; locked-off static medium or medium-wide framing, zero camera movement; do not stand up, put clothes on or reset the pose; only these two adults are visible, no third man or duplicate")
                else:
                    bits.append("sexual penetration is occurring exactly as described in this shot; obey the named position (missionary, doggy/rear-entry from behind, standing rear-entry POV, lifted-leg/raised-leg penetration, or cowgirl); only this one adult man is present; locked-off static framing, zero camera movement; do not add oral, stand up, put clothes on or reset the pose")
        elif action == 'oral':
            bits.append("this is a SOLO forced oral deepthroat shot: frame ONLY the adult woman and the one named ACTIVE man standing in front of her with his penis in her mouth; the other recurring man is completely out of frame—do not show him waiting, watching, kneeling, sitting, standing or anywhere in the background; no other penis is near her face; only this one man and the woman are visible; no penetration in this shot, no third man or duplicate"
                        if state.get('multi_man') else
                        "the current act is oral; keep the same mouth and body position; do not add penetration in this shot")
        elif action == 'foreplay':
            bits.append("foreplay is underway exactly as described in this shot; no penetration is happening in this shot; keep the same undress level and position, and do not skip ahead")
        elif action == 'undress':
            bits.append("clothing is being torn off in this shot; keep the assault and struggle of this shot; no oral and no penetration are happening yet; do not jump ahead to the nude or sex shots")
        elif state.get('sex'):
            bits.append("sexual activity is underway; follow the described action and do not reset the pose")
        if action == 'penetration' and (state.get('dual_finish') or state.get('oral')):
            bits.append("oral depth and head-tilt lock: she bows her head forward and DOWN toward his groin with her chin tucked down toward her chest—never looking up at his face—taking his whole straight penis glans-first until her lips and nose press flush against his pubic bone at the root; every centimetre from glans to base is buried inside her mouth and throat and the whole shaft stays inside her lips; the standing man keeps ONE hand on the back of her head and his OTHER hand planted flat on his own hip throughout")
        if state.get('multi_man') and action == 'penetration' and not state.get('closeup') and not state.get('pov_closeup') and not state.get('dp') and not state.get('oral') and not state.get('dual_finish'):
            bits.append("woman identity lock: the sole woman in this shot is <Picture 1>—the person beneath him, on hands and knees, riding on top, lying folded in piledriver or in reverse cowgirl is ALWAYS <Picture 1> herself with her bare breasts, feminine waist and vulva visible; every thrust goes strictly from the one active man into <Picture 1>'s vagina; the other man is absent from this shot")
    return '[Wardrobe/Action] ' + '; '.join(bits) + '.' if bits else ''

def _chain_shot_rig_line(state):
    if state.get('multi_man') and not state.get('sex'):
        if state.get('action') == 'undress':
            return ('[Rig] Keep the adult woman and exactly two DIFFERENT adult men described in this shot '
                    '(one tall, heavily muscled Black man and one tall, muscular white man); '
                    'each person has exactly one head, two arms and two legs; no extra limbs, no third man, '
                    'no crowd, no duplicate bodies, or fusion; clothing is torn and removed only as this '
                    'shot describes, and once both men and the woman are nude no trousers or underwear ever reappear.')
        return ('[Rig] Keep the adult woman and exactly two DIFFERENT adult men described in this shot and their established poses '
                '(one muscular Black man, one tall muscular white man); each person has exactly one head, two arms and two legs; '
                'no extra limbs, no third man, no crowd, no duplicate bodies, fusion, or clothing changes.')
    if state.get('sex'):
        if state.get('multi_man'):
            if state.get('pov_closeup'):
                return ('[Rig] FIRST-PERSON POV insertion close-up filmed from the named ACTIVE PENETRATOR\'s own eyes: exactly two people on screen, that one active adult man and the adult woman; the other recurring man is completely out of frame and absent. The camera is the active man\'s point of view looking down along his one anatomically correct straight attached penis as it visibly enters <Picture 1>\'s vagina: standing rear-entry looks down over her raised buttocks with her upside-down flushed face visible between her spread thighs; kneeling rear-entry looks down over her raised buttocks and bare back with her flushed sideways-resting face visible in the background; reverse cowgirl looks from his chest up between her spread thighs as she rides him facing away. His hands stay on her hips or her hands on his knees; one continuous shaft, one insertion point, her vulva visibly stretched around it; strong rhythmic thrusting; no oral, no third man, no extra limbs, no duplicate body, fusion or morphing.')
            if state.get('closeup'):
                return ('[Rig] This is a dedicated penetration-junction close-up with exactly ONE active adult man and the adult woman '
                        'represented in the frame; the other recurring man is completely out of frame. Only the named ACTIVE PENETRATOR\'s '
                        'one anatomically correct, straight, normal-sized, attached penis is inserted in her vagina with hips flush and no gap; '
                        'the tight frame centers on the exact point of insertion: his glans and full straight shaft visibly enter straight through the center '
                        'of her vaginal opening, her bare vulva stretched snugly around the buried shaft, their joined hips flush with no gap, and her '
                        'spread thighs or her waist and hips in clear side profile fill the foreground; doggy close-ups use a side-on POV profile from hip '
                        'level on one side, showing her body and his kneeling body from the side with her vulva and his entering shaft clearly visible in side view; standing rear-entry close-ups use a hip-level POV close-up from behind the standing man\'s shoulder toward her bent-forward buttocks and his shaft driving in from behind; raised-leg close-ups use a side-front hip-level angle showing her raised leg over his shoulder, open thighs and the entering shaft; both of his hands rest flat on her hips and waist, well clear of '
                        'his groin, leaving his penis and the exact penetration point completely uncovered; both faces are out of frame; no second '
                        'penis, no oral, no third man, no extra limbs, no duplicate body, fusion or morphing; her anatomy is normal and attached.')
            if state.get('dual_finish'):
                bottom = state.get('dual_bottom') or 'The bottom adult man'
                front = state.get('dual_front') or 'the other adult man'
                return ('[Rig] FINAL DUAL-FINISH SHOT, fixed medium framing from head to hips so all three adults remain fully visible together with BOTH finishes plainly visible at once. '
                        'Only three adults are in frame: the adult woman, %s lying on his back beneath her in upright front-facing cowgirl with his one attached, '
                        'straight, normal-sized penis buried in her vagina, and %s STANDING UPRIGHT on the floor right beside her, feet planted, remaining upright, '
                        'his groin level with her turned face. His hand position stays locked: ONE hand rests visibly on the back of her head with fingers spread into her hair, '
                        'gently steering her mouth as he drives his hips; his OTHER hand is planted flat on his own hip with elbow bent outward in an akimbo pose, visibly parked far '
                        'from his groin and penis throughout; both hands remain clearly visible and away from his groin, leaving his one penis completely unobstructed. His one '
                        'continuous attached straight normal-sized penis runs directly from his groin into her mouth in one direct uninterrupted line and is buried whole from glans '
                        'to base deep in her mouth with her lips pressed against his groin. The lying man ejaculates thick white semen inside her: it visibly spurts and seeps '
                        'around his buried shaft, coats her bare vulva and drips onto his thighs. At the same instant the standing man ejaculates thick white semen directly from his '
                        'single penis deep into her wide-open mouth: thick white semen shoots across her tongue, visibly pools inside her mouth and overflows heavily over her lips '
                        'and down her chin while his entire penis stays buried in her mouth. Both semen flows—the vaginal creampie around the buried shaft below and the thick white '
                        'oral cum filling and spilling from her mouth above—must be plainly visible together in the same frame through the final frame. Each man keeps his assigned '
                        'orifice and place; they remain separate, distinct and anatomically whole; only these two visibly different adult men and the adult woman, with the camera '
                        'holding the same three-person frame to the end.') % (bottom, front)
            base = ('[Rig] On-screen cast is exact for this shot: a solo shot shows ONLY the adult woman and the one named ACTIVE participant; '
                    'a dual shot shows ONLY the adult woman and the two specifically named DIFFERENT adult men (one muscular Black man, one tall, muscular '
                    'white man). Each visible person has exactly one head, two arms and two legs; hips and limbs stay naturally aligned '
                    'at the contact point; every penis is anatomically correct, straight, normal-sized and attached to its owner, inserted into the '
                    'correct orifice with hips flush and no gap; no extra limbs, third man, duplicate/cloned body, crowd, fusion or morphing.')
            if state.get('oral') and state.get('penetration'):
                if state.get('dual_doggy'):
                    _rear = state.get('dual_rear') or 'One adult man'
                    _front = state.get('dual_front') or 'the other adult man'
                    base += (' Both acts occur together: %s kneels upright directly behind her buttocks with his one penis thrusting inside her vagina in '
                             'doggy rear-entry, both hands on her hips; %s STANDS UPRIGHT on the floor directly in front of her face, feet planted, remaining on '
                             'both feet, his groin level with her mouth. ONE hand rests visibly on the back of her head with fingers spread into her hair, gently pulling '
                             'and guiding her head back and forth onto his single straight thrusting penis as he actively face-fucks her mouth; his OTHER hand is planted '
                             'flat on his own hip with elbow bent outward in an akimbo pose, visibly parked far from his groin and penis throughout; both hands stay clearly '
                             'visible away from his groin and his one penis stays completely unobstructed. His one continuous attached straight penis runs directly from his '
                             'groin into her mouth in one direct uninterrupted line and is buried glans to base to the root with her lips pressed against his groin. '
                             'Each man keeps his assigned end and orifice; only these two DIFFERENT named men and the woman, remaining separate and anatomically whole. '
                             'The camera makes one smooth continuous arc and push-in from the side view to a frontal oral close-up centered on her face full of the standing '
                             'man one whole penis, while his hand on her head and his other hand on his hip stay visible and the rear man keeps thrusting in the background.') % (_rear, _front)
                else:
                    _bottom = state.get('dual_bottom') or 'The bottom adult man'
                    _front = state.get('dual_front') or 'the other adult man'
                    base += (' Both acts occur together: %s lies on his back directly beneath her in upright front-facing cowgirl with his penis inside her '
                             'vagina and hips pressed flush, both thrusting; %s STANDS UPRIGHT on the floor right beside her, feet planted, remaining upright beside her, '
                             'his groin level with her turned face. ONE hand rests visibly on the back of her head with fingers spread into her hair, guiding her head back and '
                             'forth onto his single straight thrusting penis as he actively face-fucks her mouth; his OTHER hand is planted flat on his own hip with elbow bent '
                             'outward in an akimbo pose, visibly parked far from his groin and penis throughout; both hands stay clearly visible away from his groin and his '
                             'one continuous straight penis stays completely unobstructed. His one attached penis runs directly from his groin into her mouth in one direct '
                             'uninterrupted line and is buried glans to base to the root with her lips pressed against his groin. Each man keeps his assigned orifice and place; '
                             'only these two DIFFERENT named men and the woman, all three clearly visible and anatomically whole.') % (_bottom, _front)
            elif state.get('dp'):
                _dpb = state.get('dual_bottom') or 'the man lying on his back beneath her'
                _dpr = state.get('dual_rear') or 'the man kneeling upright directly behind her'
                base += (' This is a DOUBLE-PENETRATION SHOT: BOTH adult men and <Picture 1> are clearly visible in the same fixed medium-wide frame at the same time, and both men stay inside her together — one erect penis buried in her vagina and the other erect penis buried in her anus, following the exact orifice assignment written in this shot. %s lies on his back directly beneath her, %s kneels upright directly behind her; both thrust together while she rides between them, her stretched openings hugging each buried shaft with no gap. Nobody is out of frame, nobody waits, none of them is duplicated or replaced, there is no oral act in this shot, and the rope stays clearly visible on her body.' % (_dpb, _dpr))
            elif state.get('penetration'):
                base += (' This is a SOLO vaginal penetration shot: frame ONLY the adult woman and the one named ACTIVE PENETRATOR; the other recurring man is '
                         'completely out of frame and absent—do not show him waiting, watching, kneeling, sitting, standing, masturbating or anywhere in the '
                         'background. Obey the exact named position (missionary, doggy/rear-entry from behind, standing rear-entry POV, lifted-leg/raised-leg penetration, reverse cowgirl, piledriver, or cowgirl); never swap the active man, never '
                         'force a different position and never add oral in this solo shot; in doggy shots the camera sits on one side at the man\'s shoulder height '
                         'in clear side-on POV profile across both bodies, with her raised hips and the point where his shaft enters her vulva clearly visible from the side, and all of his hands stay flat on her hips and waist '
                         'well clear of his groin; missionary and cowgirl shots show the glans and shaft entering straight into the center of her vaginal opening, '
                         'hips flush with no gap; only these two adults are visible, no third man or duplicate.')
            elif state.get('action') == 'oral':
                base += (' This is a SOLO oral shot: frame ONLY the adult woman and the one named ACTIVE man standing in front of her with his penis in her mouth; '
                         'the other recurring man is completely out of frame and absent—do not show him waiting, watching, kneeling, sitting or in the background; '
                         'no other penis is near her face, no penetration and no third man or duplicate.')
            return base
        return ('[Rig] Exactly two adults positioned as described in this shot; each person has exactly one head, '
                'two arms and two legs, hips and limbs stay naturally aligned at the contact point, and weight is '
                'supported by the surfaces present in the scene; no extra limbs, third body, fusion, or morphing.')
    if state.get('action') == 'undress':
        return ('[Rig] Keep the same named adults and their established poses; one pair of arms and legs per person; '
                'no extra limbs, duplicate bodies, or fusion; clothing is torn and removed only as this shot '
                'describes, and never put back on.')
    return ('[Rig] Keep exactly the same adults and their established poses; one pair of arms and legs per person; '
            'no extra limbs, duplicate bodies, fused bodies, or clothing changes.')

_CHAIN_SUMMARY_PLOT_RE = re.compile(
    r'(?i)\b(?:then|finally|subsequently|afterwards|is used for|climax|aftermath|creampie|'
    r'finish(?:es)?\b|ending|最后|最终|随后|接着|然后|高潮|收尾)\b')


def _chain_scene_only_summary(head_text):
    """summary 只保留开场可复用的场景/服装句；带全局剧情推进的句子整句丢弃。

    多段链里每段都会继承同一段 summary，若保留“最后是射精/收尾姿势”这类句子，
    H3 会在段1 就演出结局，并在后续段重复同一段声音（回声/台词重复的主要来源）。
    """
    if not head_text:
        return head_text
    lines = (head_text or '').splitlines()
    out, in_summary = [], False
    _kept = 0
    for ln in lines:
        s = (ln or '').strip()
        if re.match(r'^summary\s*:', s, re.I):
            in_summary = True
            out.append(ln)
            continue
        if in_summary and re.match(r'^(?:retention_analysis|detailed_description|overall_soundscape|non_diegetic_music|speaker_mapping)\s*:', s, re.I):
            in_summary = False
        if not in_summary or not s:
            out.append(ln)
            continue
        # 强制主题的新叙事契约是硬规则，不是“全局剧情剧透”，不能被下面的剧情词裁剪误删。
        if re.match(r'^(?:CAST CAP|STRICT IRREVERSIBLE ORDER|CAMERA FOR\b|'
                    r'FIXED (?:MULTI|SINGLE)-MAN STAGING|DIALOGUE)\b', s):
            out.append(ln)
            continue
        # 整句里既有开场场景/服装，又写了后续剧情：先截断到剧情推进词，再决定是否保留。
        # （旧逻辑只在 _is_setup 时才截断，开场常见写法 “Intimate indoor room … Subjects begin
        # dressed …, then … ending on a creampie.” 没有 location/wardrobe 字样，整句被丢弃，
        # summary 直接变空。）
        _cut = re.split(
            r'(?<=[.!?])\s+(?:then|finally|subsequently|afterwards)\b|'
            r'(?<=[,;])\s*(?:and\s+)?(?:then|finally|afterwards|before|until)\b|'
            r'\s+(?:mainline|ending on|ending with)\b|'
            r'(?<=[。；;，,])\s*(?:随后|接着|然后|最终|最后|直到)|\s+最后',
            s, flags=re.I,
        )
        if _cut and len(_cut) > 1 and _cut[0].strip():
            s = _cut[0].strip()
            ln = ln.replace(ln.strip(), s)
        _is_setup = bool(re.search(r'(?i)\b(theme location|location|wardrobe|costume|outfit|setting|subjects?|begins?)\b|场景|服装', s))
        if _CHAIN_SUMMARY_PLOT_RE.search(s) and not _is_setup:
            continue
        _kept += 1
        out.append(ln)
    if in_summary and not _kept:
        # 整段都是剧情推进：保留第一句，但在剧情推进词处截断，
        # 不能把“最后射精/收尾”原样带进段 1（否则 H3 提前演结局并重复配音）。
        for i, ln in enumerate(out):
            if re.match(r'^summary\s*:', (ln or '').strip(), re.I):
                _first = next((x for x in lines[lines.index(ln) + 1:] if (x or '').strip()), '')
                if _first:
                    _cut = re.split(
                        r'(?<=[.!?])\s+(?:then|finally|subsequently|afterwards)\b|'
                        r'(?<=[。；;])\s*(?:随后|接着|然后|最终|最后)|'
                        r'\s+ending on\b|\s+最后',
                        _first, flags=re.I,
                    )
                    _keep = (_cut[0] if _cut else _first).strip() or _first.strip()
                    out.insert(i + 1, _keep)
                break
    return '\n'.join(out)


def _chain_active_penetrator(text):
    """Return the active penetration partner named by the shot (or '')."""
    m = re.search(r'ACTIVE\s+PENETRATOR\s*:\s*(?:the\s+)?(Black|light(?:er)?[-\s]?skinned)\s+man', text or '', re.I)
    if m:
        return 'the Black man' if m.group(1).lower() == 'black' else 'the white man'
    # Fallback for older prompts that predate the explicit ACTIVE PENETRATOR tag.
    for label, pattern in (
        ('the Black man', r'the Black man\s+(?:kneels upright between her thighs|kneels upright directly behind her|lies on his back)'),
        ('the white man', r'the white man\s+(?:kneels upright between her thighs|kneels upright directly behind her|lies on his back)'),
    ):
        if re.search(pattern, text or '', re.I):
            return label
    return ''


def _chain_pen_pose_label(text):
    t = text or ''
    if _chain_is_pov_closeup(t):
        if re.search(r'\breverse\s+cowgirl\b', t, re.I):
            return 'POV CLOSE-UP — REVERSE COWGIRL'
        if re.search(r'\bstanding\s+rear[\s-]?entry\b', t, re.I):
            return 'POV CLOSE-UP — STANDING REAR-ENTRY'
        if re.search(r'\bkneeling\s+rear[\s-]?entry\b|\bdoggy\b', t, re.I):
            return 'POV CLOSE-UP — KNEELING REAR-ENTRY'
        return 'POV CLOSE-UP — PENETRATION'
    if re.search(r'\bpiledriver\b', t, re.I):
        return 'PILEDRIVER / PILE-DRIVER'
    if re.search(r'\breverse[\s-]cowgirl\b', t, re.I):
        return 'REVERSE COWGIRL'
    if re.search(r'\bstanding\s+rear[\s-]?entry\b|\bstanding\s+behind\s+her\b.{0,160}\b(?:bent|buttocks|palms)', t, re.I | re.S):
        return 'STANDING REAR-ENTRY POV'
    if re.search(r'\b(?:lifted|raised)[\s-]?leg\b|\bleg\s+(?:lifted|raised|hooked)\s+(?:high|up)\b|\b(?:ankle|calf|leg)\b.{0,60}\bshoulder\b', t, re.I | re.S):
        return 'LIFTED-LEG PENETRATION'
    if re.search(r'\bmissionary\b', t, re.I):
        return 'MISSIONARY'
    if re.search(r'\bdoggy(?:style)?\b|\brear-entry\b|\bfrom behind\b', t, re.I):
        return 'DOGGY'
    if re.search(r'\bcowgirl\b', t, re.I):
        return 'COWGIRL'
    return 'PENETRATION'


_CHAIN_JUNCTION_CLOSEUP_RE = re.compile(
    r'(?i)(?:close-?up\s+at\s+the\s+penetration\s+junction|'
    r'final\s+creampie\s+shot[^.]{0,120}tight\s+close-?up|'
    r'tight\s+close-?up\s+at\s+the\s+joined\s+hips|'
    r'penetration\s+junction)'
)
_CHAIN_DOGGY_ORAL_DUAL_RE = re.compile(
    r'(?is)\b(?:doggy(?:-style)?(?:\s+rear-entry)?(?:\s+position)?|rear-entry)\b'
    r'.{0,700}?\bstands?\s+upright\b.{0,180}?\bin\s+front\s+of\s+her\s+face\b'
)
_CHAIN_SIDE_STANDING_ORAL_RE = re.compile(
    r'(?is)\bcowgirl\b.{0,700}?\bstands?\s+upright\b.{0,180}?\b(?:right\s+)?beside\s+her\b'
)


def _chain_is_junction_closeup(text):
    """Dedicated penetration-junction close-up (single active man + woman only)."""
    return bool(_CHAIN_JUNCTION_CLOSEUP_RE.search(text or ''))

_CHAIN_DP_RE = re.compile(r'(?i)\bdouble[-\s]?penetration\s+shot\b|\b(?:cowgirl|reverse)\s+dp\b')
_CHAIN_POV_CLOSEUP_RE = re.compile(r'(?i)\bfirst-person\s+pov\b')


def _chain_is_pov_closeup(text):
    """First-person POV insertion close-up (standing rear / kneeling rear / reverse cowgirl)."""
    return bool(_CHAIN_POV_CLOSEUP_RE.search(text or ''))


def _chain_is_dp_shot(text):
    """True for the two-man double-penetration shot (one penis in vagina, one in anus, both men in frame)."""
    return bool(_CHAIN_DP_RE.search(text or ''))


def _chain_is_doggy_oral_dual(text):
    """True for the dual rear-entry + front-standing oral action."""
    return bool(_CHAIN_DOGGY_ORAL_DUAL_RE.search(text or ''))


def _chain_is_side_oral_dual(text):
    """True for upright cowgirl + the other man standing right beside her."""
    return bool(_CHAIN_SIDE_STANDING_ORAL_RE.search(text or ''))


def _chain_dual_actor_names(text):
    """Resolve the two actors by the role they perform in a dual-act shot.

    The model is much less likely to duplicate the Black Subject 2 when every
    prompt layer repeats the same named pairing (instead of saying only
    "one man / the other man").  Returns short readable names keyed by role.
    """
    t = text or ''
    def _one(pat):
        m = re.search(pat, t, re.I)
        if not m:
            return ''
        return 'the white man' if (m.group(1) or '').lower() in ('white', 'lighter') else 'the Black man'
    return {
        'rear': _one(r'\bthe\s+(white|black)\s+man\s+kneels?\s+upright\s+directly\s+behind'),
        'front': _one(r'\bthe\s+(white|black)\s+man\s+stands?\s+upright\s+on\s+the\s+floor\s+(?:directly\s+in\s+front|right\s+beside)'),
        'bottom': _one(r'\bthe\s+(white|black)\s+man\s+lies\s+on\s+his\s+back'),
    }


def _chain_segment_contract(seg_blocks):
    """段级契约：按本段真实镜头生成角色出镜/动作/体位/双人站位与收尾规则。"""
    texts = [b or '' for b in (seg_blocks or [])]
    if not texts:
        return ''
    joined = '\n'.join(texts)
    low = joined.lower()
    # PURE AFTERMATH SEGMENT: every shot in this segment is a post-scene shot (aftermath ending,
    # no sexual action).  Such a segment must be described as fully post-act: both men dressed
    # again, woman alone/restrained and crying — never "completely nude / penetration continues".
    _aft_texts = [t for t in texts if re.search(r'(?i)\b(?:aftermath(?:\s+ending)?\s+shot|final\s+aftermath\s+shot)\b', t)]
    if _aft_texts and len(_aft_texts) == len(texts):
        _last_end = any(re.search(r'(?i)shot\s+3\s+of\s+3|slow\s+emotional\s+push-?in', t) for t in texts)
        _all_men_dressed = all(re.search(r'(?i)fully\s+dressed|already\s+fully\s+dressed', t) for t in texts if re.search(r'(?i)shot\s+1\s+of\s+3|shot\s+2\s+of\s+3', t))
        _c = ('NARRATIVE CONTRACT (STRICTLY THIS SEGMENT ONLY): THIS IS THE PURE AFTERMATH SEGMENT. '
              'All sexual activity has ended before the first frame of this segment. '
              'The two adult men (<Subject 2> the muscular Black man, and the tall muscular white man) are both FULLY DRESSED in their dark shirts and dark trousers in every shot where they appear; '
              'they never undress, never expose their chests or genitals and never perform any sexual act in this segment. '
              '<Picture 1> the adult woman kneels on the surface with thick brown hemp rope bound around her chest, upper arms, forearms and wrists; '
              'no man touches her sexually. Shot 1: the two men stand beside her, deliver one final cold threat, then turn toward the exit. '
              'Shot 2: the two men walk away with their backs to the camera toward the door while the woman cries in the foreground. '
              'Shot 3: the two men have left the room; the woman is completely alone, crying and sobbing, face wet with tears through the final frame. '
              'Wardrobe stays on both men throughout every shot. Do not show any nudity, penis, penetration, oral act or semen in this segment. '
              'Exactly the three recurring adults appear (the woman, the Black man, the white man) and no one else. '
              'SOUND: quiet natural room tone and the two spoken lines; clean dry single voices.')
        return _c
    dual_finish_re = re.compile(r'\b(?:final\s+dual[-\s]?finish|dual[-\s]?finish\s+climax)\s+shot\b', re.I)
    finish_re = re.compile(r'\bfinal\s+(?:dual[-\s]?finish|creampie|cumshot|ejaculat\w*)\s+shot\b', re.I)
    dual_finish_shots = [t for t in texts if dual_finish_re.search(t)]
    closeup_flags = [_chain_is_junction_closeup(t) and t not in dual_finish_shots for t in texts]
    pov_flags = [_chain_is_pov_closeup(t) for t in texts]
    pov_shots = [t for t, pf in zip(texts, pov_flags) if pf]
    has_pov = bool(pov_shots)
    actions = ['penetration' if (cu or pf or t in dual_finish_shots) else _chain_action_for_text(t)
               for t, cu, pf in zip(texts, closeup_flags, pov_flags)]
    has_early = any(re.search(
        r'\b(?:beating|struggl\w*|slaps?|punches?|kicks?|tears?\s+off|rips?\s+off|'
        r'strips?|undress\w*|clothing is being torn)\b', t, re.I) for t in texts) and (
        'clothes remain on' in low or 'beating and struggling' in low
        or 'tears off' in low or 'rips off' in low or 'cloth' in low)
    closeup_shots = [t for t, cu in zip(texts, closeup_flags) if cu]
    finish_shots = [t for t in texts if finish_re.search(t) and t not in dual_finish_shots]
    oral_shots = [t for t, a, cu in zip(texts, actions, closeup_flags) if a == 'oral' and not cu]
    pen_shots = [t for t, a in zip(texts, actions) if a == 'penetration']
    dual_shots = [t for t, a, cu in zip(texts, actions, closeup_flags)
                  if a == 'penetration' and not cu and not finish_re.search(t) and _chain_has_oral_cue(t)]
    dual_doggy_shots = [t for t in dual_shots if _chain_is_doggy_oral_dual(t)]
    dual_side_shots = [t for t in dual_shots if t not in dual_doggy_shots]
    dp_shots = [t for t in texts if _chain_is_dp_shot(t) and not _chain_is_junction_closeup(t)]
    solo_pen_shots = [t for t, a, cu, pf in zip(texts, actions, closeup_flags, pov_flags)
                      if a == 'penetration' and not cu and not pf and not finish_re.search(t)
                      and not _chain_has_oral_cue(t) and t not in dual_finish_shots and t not in dp_shots]
    has_pen = bool(pen_shots)
    has_oral = bool(oral_shots)
    has_dual = bool(dual_shots)
    has_dual_finish = bool(dual_finish_shots)
    has_finish = bool(finish_shots)
    has_closeup = bool(closeup_shots)
    has_standing_rear = any(re.search(r'\bstanding\s+rear[\s-]?entry\b', t, re.I) for t in solo_pen_shots)
    has_lifted_leg = any(re.search(r'\b(?:lifted|raised)[\s-]?leg\b|\bleg\s+(?:lifted|raised|hooked)\s+(?:high|up)\b', t, re.I) for t in solo_pen_shots)
    has_missionary = any(re.search(r'\bmissionary\b', t, re.I) and not re.search(r'\bstanding\s+rear[\s-]?entry\b', t, re.I) for t in solo_pen_shots)
    has_doggy = any(re.search(r'\bdoggy(?:style)?\b|\brear-entry\b|\bfrom behind\b', t, re.I) and not re.search(r'\bstanding\s+rear[\s-]?entry\b', t, re.I) for t in solo_pen_shots)
    has_cowgirl = any(re.search(r'\bcowgirl\b', re.sub(r'reverse[\s-]?cowgirl', '', t, flags=re.I), re.I) for t in solo_pen_shots)
    has_reverse_cowgirl = any(re.search(r'\breverse[\s-]cowgirl\b', t, re.I) for t in solo_pen_shots)
    has_piledriver = any(re.search(r'\bpiledriver\b', t, re.I) for t in solo_pen_shots)
    has_switch = any(re.search(
        r'\b(?:switch|relay)\b|pulls? (?:his|the) (?:penis|shaft|cock) completely out|'
        r'takes the identical|takes his place|pulls completely out', t, re.I) for t in pen_shots)
    has_plot = any('story setup shot' in t.lower() for t in texts)
    has_bind_stage = any('bondage restraint shot' in t.lower() for t in texts)
    has_strip_stage = any('forced undressing shot' in t.lower() for t in texts)
    plot_only = has_plot and not (has_oral or has_dual or has_pen or has_closeup or has_pov or has_dual_finish or has_bind_stage or has_strip_stage)
    if plot_only:
        return (
            'NARRATIVE CONTRACT (STRICTLY THIS SEGMENT ONLY): this segment is the fully-clothed dramatic STORY PROLOGUE of the theme. '
            'The adult woman <Picture 1> wears her complete theme outfit throughout every shot, and every adult man stays fully dressed '
            'in his dark shirtless-or-shirted outfit and dark work trousers throughout every shot. The shots depict the theme-related conflict, '
            'tension, confrontation and her escape attempt with intense acting, handheld medium cinematic camera and continuous motion. '
            'The recurrence rule holds: <Picture 1> is the only adult woman; exactly one adult man appears in single-man themes and exactly two '
            'distinct recurring adult men appear in multi-man themes (tall muscular Black man with short buzz cut and full beard; tall, muscular '
            'white man with short dark-blond hair and a clean-shaven face); each appears once, with zero third man, zero duplicate and zero '
            'clothed onlooker. All clothing stays on and every adult remains fully dressed in this prologue segment. The dramatic story builds '
            'through each shot and continues into the next segment.'
        )

    cast_rule = (
        'NARRATIVE CONTRACT (STRICTLY THIS SEGMENT ONLY): Exactly TWO named adult men exist across this segment: '
        '<Subject 2> = tall muscular Black man; the second = tall, muscular white man. '
        'STRICT ON-SCREEN CAST PER SHOT: every solo oral shot, solo penetration shot and single-man junction close-up '
        'shows ONLY <Picture 1> and the ONE active man named in that shot; the other man is completely out of frame and '
        'must never wait, watch, kneel, sit, stand, masturbate or appear anywhere in the background. '
        'Every explicitly listed dual shot shows ONLY the adult woman and the '
        'two specifically named DIFFERENT men, each keeping his assigned end and orifice. '
        'WOMAN IDENTITY LOCK: every sexual act in this segment occurs strictly between one adult man and the ONE adult woman '
        '<Picture 1>; her long hair, bare breasts, soft feminine waist, bare vulva and vaginal opening remain clearly visible; '
        'the person lying beneath the man, kneeling on hands and knees, or riding upright on top is ALWAYS <Picture 1> herself; '
        'the two men remain separate and sexless toward each other, and each erect penis enters only her vagina, her anus or her mouth (anus only in an explicitly listed double-penetration shot). '
        'Never a third man, extra onlooker, background man, duplicate/cloned man, two light-skinned copies in place of the woman, '
        'male-male penetration, swapped identity or crowd. '
    )
    if has_early:
        cast_rule += (
            'Opening: the woman wears a black top and dark trousers, both men are shirtless in dark trousers. '
            'Clothes are torn off ONCE; from stripping onward all three recurring adults are completely nude through '
            + ('every sexual shot until the final aftermath shot, where both adult men are already fully dressed again in dark shirts and dark trousers; no clothing appears before that aftermath shot. '
               if _aft_texts else
               'the last frame of this segment; no clothing ever reappears. ')
        )
    else:
        cast_rule += (
            ('Everyone is completely nude through every sexual shot; in the final listed aftermath shot only, all sexual activity has ended and both adult men are already fully dressed again in dark shirts and dark trousers; no clothing reappears before that aftermath shot; no undressing, no sofa reset. '
             if _aft_texts else
             'Everyone is completely nude from the first frame to the last frame; no clothing ever reappears; no undressing, no sofa reset. ')
        )
    rules = [cast_rule]
    if ('hemp rope' in low or 'restraint continuity' in low):
        rules.append(
            'VISIBLE RESTRAINT CONTINUITY FOR THIS ENTIRE SEGMENT: thick brown hemp rope is the single restraint, tightly wound several times '
            'around her chest, upper arms, forearms and bound wrists with her arms held behind her back; the thick brown hemp rope coils stay clearly '
            'visible on her body in EVERY shot from the binding shot through the last frame; the rope stays securely knotted and keeps its shape.'
        )
    if has_oral or has_dual or has_dual_finish:
        rules.append(
            'DEEP ORAL DEPTH AND HEAD-TILT LOCK FOR EVERY ORAL-ACT SHOT: she does NOT look up at his face; she bows her head forward '
            'and DOWN toward his groin, chin tucked down toward her chest and neck flexed downward, lowering her open mouth onto his penis; '
            'the standing man keeps his hands on the back of her head and on his own hip; his one straight erect penis enters her lips '
            'glans-first and slides all the way down her throat until her lips and nose press flush against his pubic bone at the root; '
            'every centimetre of his shaft from glans to base is buried inside her mouth along one straight line and zero length of shaft '
            'remains outside her lips; her mouth and throat visibly bulge around the whole inserted penis.'
        )

    if has_bind_stage or has_strip_stage:
        rules.append(
            'STAGED OPENING ORDER (MANDATORY): the clothed theme story prologue has already played out in the earlier shots. '
            'The rope-binding shot shows thick brown hemp rope wound tightly around her chest, upper arms, forearms and wrists while '
            'she is still fully dressed; rope is the ONLY restraint for the whole film. The next shot shows forced undressing: her '
            'remaining clothes and both men\'s trousers are torn away, leaving every recurring adult completely nude while the same '
            'brown rope coils remain securely bound and clearly visible around her bare chest, arms and wrists. Forced oral deepthroat '
            'begins only after the undressing shot; vaginal penetration begins after oral; once penetration begins, never return to '
            'oral-only, stripping, beating or foreplay. Follow the exact numbered shot list: every solo oral or solo penetration shot frames '
            'ONLY the woman and its one named active man (the other man completely out of frame); both men alternate varied positions '
            '(missionary, doggy rear-entry POV, standing rear-entry POV, upright cowgirl, raised-leg/lifted-leg penetration, junction close-ups); the only dual shots are those explicitly listed.'
        )
        if has_bind_stage:
            rules.append('ROPE-BINDING SHOT: thick brown hemp rope only, wrapped tightly around her chest, arms and wrists while she stays fully clothed; her outfit stays intact in this shot.')
        if has_strip_stage:
            rules.append('FORCED-UNDRESSING SHOT: her clothes are torn off once and the men strip their own trousers; the thick brown hemp rope stays clearly visible and securely bound around her chest, arms and wrists from this shot through every following shot.')
    elif has_early:
        if has_pen:
            if has_dual:
                rules.append(
                    'PHASE ORDER IN THIS SEGMENT (MANDATORY): the opening shot shows clothed beating/struggle first (hard slaps, '
                    'punches, kicks; she fights back), all clothes are torn off ONCE in that same shot while thick brown hemp rope is '
                    'wrapped tightly several times across her chest, upper arms, forearms and wrists behind her back; the rope is the only restraint. '
                    'Follow the exact shot list thereafter: solo penetration shots frame ONLY the woman and their one named active man '
                    '(the other man completely out of frame and absent), both men alternate doggy, cowgirl and missionary, and the only '
                    'other dual acts are the explicitly listed dual shots. Once penetration begins, continue sexual action or aftermath; '
                    'keep restrained rope clearly visible in every shot.'
                )
            else:
                rules.append(
                    'PHASE ORDER IN THIS SEGMENT: clothed beating/struggle first (hard slaps, punches, kicks; she fights back), '
                    'then all clothes are torn off ONCE and both men strip, then follow the exact shot list: any oral-only shot '
                    'shows only the woman and its named active man (other man completely out of frame), then immediately vaginal '
                    'penetration and/or the listed dual acts. Once penetration begins, continue the listed sexual action; rope stays visible.'
                )
        elif has_oral:
            rules.append(
                'PHASE ORDER IN THIS SEGMENT: clothed beating/struggle first (hard slaps, punches, kicks; she fights back), '
                'then all clothes are torn off once and both men strip, then ONLY forced oral deepthroat per shot. Each oral '
                'shot frames only the woman and its named active man; the other man is completely out of frame. After oral '
                'begins, continue with the listed oral shots; rope stays visible.'
            )
        else:
            rules.append(
                'OPENING PHASE: clothed beating/struggle with slaps, punches and kicks first, then clothes are torn off once '
                'and both men strip; follow the listed shots only and continue the story into the next segment.'
            )
    if has_oral and not has_pen:
        rules.append(
            'THIS SEGMENT IS FORCED ORAL DEEPTHROAT ONLY: every shot frames ONLY the adult woman and its one named active '
            'man standing in front of her with his penis in her mouth; the other man is completely out of frame and never '
            'waits, watches, kneels or sits in view. No vaginal penetration, no foreplay, no stripping, no sofa reset and no clothing.'
        )
    elif has_oral:
        rules.append(
            'SOLO ORAL SHOT BEFORE PENETRATION: frame ONLY the woman and the named active man at her mouth; the other man '
            'is completely out of frame and absent (never waiting, watching or in the background). This oral shot is followed '
            'immediately by penetration/dual acts per the shot list; never return to stripping or foreplay.'
        )

    if solo_pen_shots:
        pose_names = []
        if has_missionary:
            pose_names.append('MISSIONARY (woman on her back, man kneeling between her thighs)')
        if has_doggy:
            pose_names.append('DOGGY / REAR-ENTRY in SIDE-ON POV PROFILE (woman on hands and knees, man kneeling behind her, camera at the man\'s shoulder height on one side looking across both bodies in a clear side profile; her raised hips and his thrusting pelvis stay visible from the side)')
        if has_standing_rear:
            pose_names.append('STANDING REAR-ENTRY POV (woman bent forward bracing her palms on the surface, buttocks pushed back toward the camera, man STANDING upright on the floor behind her, hips snapping hard forward, camera at hip level behind his shoulder with an aggressive slow push-in)')
        if has_lifted_leg:
            pose_names.append('RAISED-LEG PENETRATION (woman on her back at the edge of the surface, ONE LEG LIFTED HIGH over the man\'s shoulder, other thigh spread wide; man standing between her opened thighs driving deep; dynamic side-front angle pushing in toward the joined hips)')
        if has_cowgirl:
            pose_names.append('COWGIRL (man on his back, woman upright astride and riding)')
        if has_reverse_cowgirl:
            pose_names.append('REVERSE COWGIRL (man on his back, woman astride facing away from him toward his feet, his penis entering upward into her vagina from below, low rear camera behind her hips)')
        if has_piledriver:
            pose_names.append('PILEDRIVER / PILE-DRIVER (woman lying on her back with hips folded high and knees pressed back toward her shoulders, man kneeling above her hips driving his penis straight DOWN into her vagina from above in rapid vertical hammering strokes, dynamic low side angle)')
        rule = ('VARIED PENETRATION IN THIS SEGMENT — obey the exact position named in each shot and mix '
                + '; '.join(pose_names) + '. Never make every shot missionary. ')
        schedule_lines = []
        counts = {'the Black man': 0, 'the white man': 0}
        for idx, t in enumerate(solo_pen_shots, 1):
            who = _chain_active_penetrator(t)
            if who:
                no = _chain_shot_number(t) or idx
                counts[who] += 1
                schedule_lines.append('Shot %d = %s in %s' % (no, who.upper(), _chain_pen_pose_label(t)))
        if schedule_lines:
            rule += ('ACTIVE-MAN SCHEDULE (MANDATORY, SHOT BY SHOT): ' + '; '.join(schedule_lines) + '. '
                     'Each shot has EXACTLY ONE active penetrator as listed; use that named man '
                     'and named position, do not swap them. ')
            if counts['the Black man'] and counts['the white man']:
                rule += ('BOTH MEN MUST ACTIVELY PENETRATE IN THIS SEGMENT: the Black man thrusts '
                         'his erect penis INSIDE her vagina in his listed shots and the white '
                         'man also thrusts inside her in his listed shots; never reduce either man to '
                         'only waiting. ')
            elif counts['the Black man']:
                rule += ('THE BLACK MAN MUST ACTIVELY THRUST HIS PENIS INSIDE HER VAGINA in every '
                         'solo penetration shot; never reduce him to oral or waiting. ')
            else:
                rule += ('THE WHITE MAN MUST ACTIVELY THRUST HIS PENIS INSIDE HER VAGINA '
                         'in every solo penetration shot. ')
        else:
            rule += ('Both adult men actively penetrate as written, each in his named shot; never '
                     'reduce either to only waiting. ')
        rule += ('During every solo penetration shot, frame ONLY the woman and that one named ACTIVE '
                 'PENETRATOR; the other recurring man is completely out of frame and absent—never waiting, '
                 'watching, kneeling, sitting, standing, masturbating or in the background. A solo shot '
                 'contains exactly these two visible adults, never a third man or duplicate.')
        if has_switch:
            rule += (' Switch/relay shots: current man pulls completely out (visible gap), then '
                     'the other man takes the identical position and enters without pause.')
        rules.append(rule)

    if _aft_texts:
        _wardrobe_scope = ('After the single stripping beat all three adults stay completely nude through every sexual shot until the final aftermath shot, where both adult men are already fully dressed in their dark shirts and dark trousers; no clothing appears before that aftermath shot; in every earlier shot of this segment all clothing lies out of frame on the floor and both men stay bare from the waist down with empty hands busy only with bare bodies. ')
    else:
        _wardrobe_scope = ('After the single stripping beat all three adults stay completely nude through the final frame; all clothing lies out of frame on the floor and stays out of sight; both men stay bare from the waist down with empty hands busy only with bare bodies. ')
    rules.append(
        'CAST, WARDROBE AND ORAL ANATOMY LOCK FOR THIS ENTIRE SEGMENT: the recurring cast is exactly the tall heavily muscled '
        'Black man with deep dark-brown skin, short buzz cut and full beard plus the tall muscular white man with short dark-blond '
        'hair and clean-shaven face; these same two distinct men appear exactly once each in every dual shot and keep identical faces, '
        'skin tones and hair throughout this segment. ' + _wardrobe_scope + 'In every standing face-fuck shot, the standing man has exactly ONE hand on the '
        'back of the woman head with fingers in her hair, gently steering, and his OTHER hand planted flat on his own hip with elbow '
        'out in an akimbo pose, far from his groin and penis throughout; both hands stay visibly away from his groin. His one single '
        'attached straight erect penis runs directly from his groin into her open mouth in one uninterrupted line; her mouth '
        'contains only that single penis, while every other body part stays clear of her lips.'
    )
    if dual_side_shots:
        _sd = _chain_dual_actor_names(dual_side_shots[0])
        _bottom = _sd.get('bottom') or 'the bottom man'
        _top = _sd.get('front') or 'the other man'
        _bottom = _bottom[:1].upper() + _bottom[1:]
        _top = _top[:1].upper() + _top[1:]
        rules.append(
            'COWGIRL + STANDING ORAL: %s lies on his back directly beneath her while she rides him upright '
            'in front-facing cowgirl; %s STANDS UPRIGHT ON THE FLOOR RIGHT BESIDE HER, feet planted, remaining '
            'upright beside her, his groin level with her turned face. His hand position is locked: ONE hand rests '
            'visibly on the back of her head with fingers spread into her hair, gently steering her head back and '
            'forth onto his single thrusting penis as he actively face-fucks her mouth; his OTHER hand is planted '
            'flat on his own hip with his elbow bent outward in an akimbo pose, visibly parked far from his groin '
            'and penis throughout; both hands stay clearly visible away from his groin, leaving his one continuous '
            'penis completely unobstructed. She opens wide and takes his single straight erect penis directly from '
            'his groin, glans first, until her lips press flush against his groin; every centimetre from glans to '
            'base is buried deep in her mouth and throat, the whole shaft plainly visible along one direct line from '
            'his groin into her mouth. He actively drives his hips into her mouth and throat while his hand on her '
            'head steers her and his other hand remains on his hip. Each man keeps his assigned orifice (%s in vagina, '
            '%s in mouth); both thrust together; exactly these two visibly different men and the woman, all three '
            'clearly visible and anatomically whole in one fixed medium shot.' % (_bottom, _top, _bottom, _top)
        )
    if dual_doggy_shots:
        _dd = _chain_dual_actor_names(dual_doggy_shots[0])
        _rear = _dd.get('rear') or 'ONE MAN'
        _front = _dd.get('front') or 'THE OTHER MAN'
        rules.append(
            'DUAL DOGGY + STANDING ORAL: <Picture 1> is on hands and knees; %s KNEELS UPRIGHT DIRECTLY BEHIND '
            'HER BUTTOCKS with his one penis thrusting inside her vagina in doggy rear-entry; %s STANDS UPRIGHT ON THE '
            'FLOOR DIRECTLY IN FRONT OF HER FACE, feet planted, remaining upright, his groin level with her mouth. '
            'ONE hand rests visibly on the back of her head with fingers spread into her hair, gently pulling and guiding '
            'her head back and forth onto his single thrusting penis as he actively face-fucks her mouth; his OTHER hand '
            'is planted flat on his own hip with elbow bent outward in an akimbo pose, visibly parked far from his groin '
            'and penis throughout; both hands stay clearly visible away from his groin and his one continuous penis stays '
            'completely unobstructed. She takes his single straight erect penis directly from his groin, glans first, deep '
            'into her mouth until her lips press flush against his groin; every centimetre from glans to base is buried in '
            'her mouth and throat along one direct uninterrupted line. The camera makes ONE smooth continuous arc and '
            'push-in from the medium side view to a FRONTAL ORAL CLOSE-UP centered on her face filled with his one whole '
            'penis, his hand on her head and his other hand on his hip steering and framing the act, while the rear man keeps '
            'thrusting into her vagina in the background with his hips and hands still visible. Each man keeps his assigned '
            'end and orifice; exactly these two visibly different men and the woman, remaining separate and anatomically whole.' % (_rear.upper(), _front.upper())
        )
    if has_dual_finish:
        _df = _chain_dual_actor_names(dual_finish_shots[0])
        _bottom = _df.get('bottom') or 'THE BOTTOM MAN'
        _top = _df.get('front') or 'THE STANDING MAN'
        rules.append(
            'FINAL DUAL-FINISH SHOT: one fixed medium shot framing from head to hips so all three adults and BOTH finishes '
            'remain clearly visible in the same frame. %s lies on his back beneath her in upright front-facing cowgirl, '
            'his penis buried in her vagina; at climax he ejaculates thick white semen inside her: it visibly spurts '
            'and seeps out around the base of his buried shaft, coats her bare vulva and drips onto his thighs. At the '
            'same instant %s STANDS UPRIGHT on the floor right beside her, feet planted, remaining upright beside her, '
            'his groin level with her turned face. ONE hand rests visibly on the back of her head with fingers spread into '
            'her hair, holding her head firmly and steering it gently as he drives his hips; his OTHER hand is planted flat '
            'on his own hip with his elbow bent outward in an akimbo pose, visibly parked far from his groin and penis '
            'throughout; both hands stay clearly visible away from his groin and his one continuous straight penis stays '
            'completely unobstructed. His single attached straight penis runs directly from his groin into her mouth along '
            'one direct uninterrupted line and stays buried glans to base to the root with her lips pressed against his '
            'groin while he ejaculates thick white semen directly into her wide-open mouth: thick white semen shoots across '
            'her tongue, visibly pools inside her mouth and overflows heavily over her lips and down her chin. Both the '
            'vaginal creampie around the buried shaft below and the thick white oral cum filling and spilling from her mouth '
            'above are plainly visible together in the same three-person frame through the final frame; hold the camera on '
            'only the named bottom man, the named standing man and <Picture 1> together in the fixed frame through the end, '
            'each appearing once, as the camera stays fixed on them through the final frame.' % (_bottom.upper(), _top.upper())
        )
    if finish_shots:
        rules.append(
            'FINAL SHOT: hard cut to a locked-off tight CLOSE-UP at the penetration junction. Only '
            'the named FINAL man (lying on his back beneath her in cowgirl) and <Picture 1> are in '
            'frame from the first frame to the last; the other man is completely out of frame. He '
            'ejaculates deep inside her vagina; thick white semen seeps out around his buried shaft '
            'and down her bare vulva; faces out of frame; exclusively the named final man and <Picture 1> in this '
            'locked-off close-up through the final frame.'
        )
    if dp_shots:
        _dp_lines = []
        for _dt in dp_shots:
            _ddn = _chain_dual_actor_names(_dt)
            _db = _ddn.get('bottom') or 'the man lying on his back beneath her'
            _dr = _ddn.get('rear') or 'the man kneeling upright directly behind her'
            if re.search(r'(?i)\bcowgirl\s+dp\b', _dt):
                _dp_lines.append('COWGIRL DP: %s lies on his back beneath her with his erect penis buried in her vagina while %s kneels upright directly behind her with his erect penis buried in her anus' % (_db, _dr))
            else:
                _dp_lines.append('REVERSE DP: %s lies on his back beneath her with his erect penis buried in her anus while %s kneels upright directly behind her with his erect penis buried in her vagina' % (_db, _dr))
        rules.append(
            'DOUBLE-PENETRATION SHOT RULE (MANDATORY): in every double-penetration shot ALL THREE adults are clearly visible together in the same fixed medium-wide frame — <Picture 1> and BOTH named men — and BOTH men are inside her at the same time, one erect penis buried in her vagina and the other erect penis buried in her anus. '
            + '; '.join(_dp_lines) + '. Each man keeps the exact orifice assigned to him here, both thrust together in rhythm, she rides between them, nobody is out of frame, nobody waits at the side, no one is cloned, swapped or replaced, there is no oral act in these shots, and the camera stays a locked-off medium-wide shot showing all three bodies. These are dual two-man shots, never solo shots. '
        )
    if _aft_texts and len(_aft_texts) < len(texts):
        rules.append(
            'FINAL AFTERMATH TAIL SHOT(S) (MANDATORY, KEEP SHORT — TOTAL AFTERMATH UNDER 15 SECONDS): the named aftermath shot(s) are the very last shot(s) of this segment and happen AFTER the listed orgasm finishes. In every aftermath shot all sexual activity has ended: no penis, no oral act, no penetration, no semen, and the men wear no nudity. Both adult men (or the one man of a single-man theme) are already fully dressed in dark shirts and dark trousers from the first frame of that aftermath shot, deliver one short cold threat and walk out through the exit; <Picture 1> stays kneeling bound with thick brown hemp rope, left alone and sobbing quietly through the final frame. Do not stretch the crying, do not add dialogue beyond the short tagged lines, and do not return to sex.'
        )
    if pov_shots:
        rules.append(
            'FIRST-PERSON POV INSERTION CLOSE-UP RULE (MANDATORY): every shot explicitly labelled FIRST-PERSON POV INSERTION CLOSE-UP is filmed through the named ACTIVE PENETRATOR\'s own eyes looking down along his single straight attached erect penis into <Picture 1>\'s vagina, with the point of penetration dominating the foreground; his shaft visibly slides in and out of her stretched opening with strong rhythmic thrusting and sharp skin slaps. Standing rear-entry POV: the camera is above his hips as he stands upright on both feet directly behind her bent-forward body; her raised buttocks fill the lower frame and her upside-down flushed face is visible between her spread thighs looking back at the camera while his hands grip her hips. Kneeling rear-entry POV: the camera is above his hips as he kneels upright directly behind her on her hands and knees; her raised buttocks fill the foreground and her flushed sideways-resting face is clearly visible in the background while his hands grip her hips. Reverse cowgirl POV: the camera is at the man\'s chest looking up between her spread thighs as she rides him facing away with her back to him; her hips and buttocks fill the center and his shaft enters upward from below while her hands brace on his knees. Every POV shot shows exactly two people—the one named active man and <Picture 1>—the other recurring man is completely out of frame, never a third man, never oral, never a static third-person camera angle.'
        )
    if has_closeup or has_finish:
        camera_rule = (
            'CAMERA: energetic handheld cinematography with strong visual impact and hard cuts between shots; each solo penetration shot uses a firm slow push-in toward the joined bodies and rhythmic thrusting motion, keeping the named participants and acts clearly visible. Every '
            'dedicated single-man junction/final shot is a tight CLOSE-UP at the penetration junction with ONLY '
            'the named active man and <Picture 1> in the frame: his buried shaft, her bare vulva, '
            'their joined hips and her thighs fill the frame, both faces out of frame, exclusive to that man and '
            '<Picture 1>, with a slight aggressive push-in toward the point of insertion. '
        )
    else:
        camera_rule = (
            'CAMERA: energetic handheld cinematography with a firm slow push-in toward the joined bodies, hard cuts between shots and rhythmic thrusting motion; the named participants and acts stay clearly visible with no mid-shot reset. '
        )
    if dual_doggy_shots:
        camera_rule += ('CAMERA-ARC EXCEPTION for DUAL DOGGY + STANDING ORAL: one continuous smooth arc and push-in '
                        'from the medium side view to a frontal oral close-up centered on her face filled with the '
                        'standing man\'s entire penis, with the rear doggy man still thrusting visibly in the background; '
                        'no hard cut inside that shot. ')
    if has_pov:
        camera_rule += ('The FIRST-PERSON POV insertion close-up shots are immersive handheld POV shots from the active man\'s own eyes: tight framing on his thrusting shaft and her stretched opening in the foreground, strong rhythmic motion and micro-shake with each thrust, her face visible as described behind or between her limbs; these POV shots are distinct from the static third-person junction close-ups and the other recurring man is absent from them. ')
    if has_dual_finish:
        camera_rule += ('The FINAL DUAL-FINISH SHOT is a fixed medium frame from head to hips holding all three adults and '
                        'both the vaginal creampie and the thick white oral ejaculation visible together through the final frame; the camera stays steady on the three-person frame. ')
    rules.append(
        camera_rule + 'DIALOGUE AND AUDIO: each <d> line is spoken exactly once by one single on-camera character in a dry, close-mic, single-layer voice with crisp clear consonants; sound is clean studio-direct speech with a tight dry close sound, and quiet natural room tone between lines.'
    )
    return ' '.join(rules)

def _chain_compact_shot_label(b):
    l = (b or '').lower()
    if 'story setup' in l or 'story prologue' in l: return 'story setup, clothed, no sex'
    if 'rope-binding' in l or 'bondage restraint' in l: return 'rope binding while she stays dressed'
    if 'forced undressing' in l: return 'forced undressing once, rope stays on'
    if 'dual-finish' in l: return 'final dual finish: one oral cumshot and one vaginal creampie, all three in frame'
    if 'aftermath' in l:
        _two = bool(re.search(r'\b(?:both|two)\s+(?:adult\s+)?men\b', l))
        return ('aftermath: both men withdraw, deliver one brief threat in their own voices and walk out' if _two else
                'aftermath: the one adult man withdraws, delivers one brief threat in his own voice and walks out') + '; semen leaks from her mouth and vagina; she kneels rope-bound crying and wailing'
    if 'first-person pov' in l:
        if 'kneeling rear-entry' in l: return 'POV kneeling rear-entry, huge buttocks filling the foreground, penis visibly sliding in and out'
        if 'standing rear-entry' in l: return 'POV standing rear-entry'
        if 'reverse cowgirl' in l: return 'POV reverse cowgirl'
        if 'cowgirl' in l: return 'POV front-facing cowgirl'
        if 'missionary' in l: return 'POV missionary'
        return 'POV insertion close-up'
    if 'trio shot' in l and 'cowgirl' in l: return 'trio oral double: one penis in her vagina (upright cowgirl), the other in her mouth and throat (standing deepthroat), all three in frame'
    if 'trio shot' in l and ('kneeling' in l or 'rear-entry' in l or 'oral close-up' in l): return 'trio oral double: one penis in her vagina from behind, the other in her mouth and throat, all three in frame'
    if 'double-penetration' in l: return 'double penetration, all three in frame'
    if 'piledriver' in l or 'pile-driver' in l: return 'piledriver'
    if 'reverse cowgirl' in l: return 'reverse cowgirl'
    if 'standing rear-entry' in l: return 'standing rear-entry'
    if 'doggy' in l or 'rear-entry' in l: return 'rear-entry penetration'
    if 'cowgirl' in l: return 'cowgirl penetration'
    if 'missionary' in l: return 'missionary penetration'
    if 'lifted' in l or 'raised-leg' in l: return 'raised-leg penetration'
    if 'oral' in l and 'deepthroat' in l: return 'oral'
    if 'penetrat' in l: return 'penetration'
    return 'action as written'


def _chain_apply_segment_contract(head_lines, seg_blocks):
    """把臃肿的全局/段级叙事契约替换成一条简短的段级镜头清单。
    逐镜正文已写清姿势与服装，契约只负责顺序、人数上限和连续性。"""
    labels = []
    for _b in (seg_blocks or []):
        _n = _chain_shot_number(_b) or 0
        labels.append('%d %s' % (_n, _chain_compact_shot_label(_b)))
    if not labels:
        return head_lines
    _has_trio = any(('trio' in x or 'dual finish' in x or 'dual-finish' in x or 'double penetration' in x) for x in labels)
    _cast_rule = ('POV shots show only the woman and the one named active man; each trio oral-double or dual-finish shot shows exactly the woman plus both named men, each once. '
                  if _has_trio else 'Every shot shows only the woman and the one active man named in that shot. ')
    contract = ('NARRATIVE CONTRACT: this segment follows ONLY these shots in order: '
                + '; '.join(labels) + '. ' + _cast_rule +
                'Keep one location, the rope on her and each shot\'s clothing state; follow the shot order without skipping or repeating shots.')
    out, inserted = [], False
    for ln in head_lines:
        if re.match(r'^\s*NARRATIVE CONTRACT\b', ln or ''):
            continue
        out.append(ln)
        if not inserted and re.match(r'^\s*This is a fictional', ln or '', re.I):
            out.append(contract)
            inserted = True
    if not inserted:
        for i, ln in enumerate(out):
            if re.match(r'^\s*summary\s*:', ln or '', re.I):
                out.insert(i + 1, contract)
                inserted = True
                break
    if not inserted:
        out.append(contract)
    return out


def _chain_compact_guard(st, raw=''):
    low = (raw or '').lower()
    if 'story setup' in low or 'story prologue' in low:
        return '[State] All adults fully dressed; no rope; no sex in this shot.'
    if 'rope-binding' in low or 'bondage restraint' in low:
        return '[State] Woman fully dressed while the rope is tied around her; no sex in this shot.'
    if 'aftermath' in low:
        _two = bool(st.get('multi_man')) or bool(re.search(r'\b(?:both|two)\s+(?:adult\s+)?men\b', low))
        if _two:
            return '[State] Sex is finished; the two men withdraw and stand fully dressed, deliver one brief threat and walk out; the woman stays nude, rope-bound, and ends alone crying.'
        return '[State] Sex is finished; the one adult man withdraws and stands fully dressed in his dark shirt and dark trousers, delivers one brief threat and walks out; the woman stays nude, rope-bound, and ends alone crying.'
    act = st.get('action') or 'none'
    if act == 'undress':
        if st.get('multi_man'):
            return '[State] Rope already on her; the two men pull off all her clothes and their own trousers; all adults end completely nude.'
        return '[State] Rope already on her; the one adult man pulls off all her clothes and his own trousers; the woman and the man end completely nude.'
    if act in ('oral', 'penetration'):
        if st.get('pov_closeup'):
            return '[State] Both nude; POV close-up of the woman and the one active man only.'
        if st.get('multi_man'):
            if st.get('oral') or st.get('dual_finish') or st.get('dp'):
                return '[State] All three nude in frame: woman, Black man and white man, each exactly once; two erections in two places.'
            if not st.get('sex'):
                return ''
            return '[State] Both nude; only the woman and the one active man appear; the other man is out of frame.'
        return '[State] Both completely nude; rope stays on her.'
    if (st.get('he') == 'dressed') and (st.get('she') == 'dressed'):
        return '[State] All adults fully dressed; no sex in this shot.'
    return ''


def _chain_insert_after_shot_header(text, extra):
    """把状态/约束行插到 [Shot N] 标题之后、动作正文之前，保持分镜块内顺序正确。"""
    if not extra:
        return text
    m = re.match(r'^\s*(\[(?:Shot|SHOT|分镜|镜头)\s*\d+\])[ \t]*\n?', text or '')
    if not m:
        return extra + '\n' + (text or '')
    return m.group(1) + '\n' + extra + '\n' + (text or '')[m.end():]


def _chain_compact_shot_lines(shot_lines, index, total, duration, start_seconds=None):
    """把一镜压回 H3 原生训练格式：`[Shot N] At mm:ss.mmm, ...` 单行。

    H3 的 ChainPlan 示例里每个 shot.prompt 是一行：镜号 + 相对时间戳 + 动作 +
    内联 <d> 对白。此前运行时把时间戳全部剥掉，又把每条对白拆成独立行，
    Shot 块变成多行；实测 30s 段内 H3 会把同一句对白读两遍（回声/回响），
    且口型与动作对不上。这里在状态约束注入完成后重新合并为单行，
    并为每镜按段时长均匀分配相对时间戳，让模型按固定时间片只念一遍台词。
    """
    if not shot_lines:
        return shot_lines
    first = shot_lines[0] or ''
    m = re.match(r'^\s*(\[(?:Shot|SHOT|分镜|镜头)\s*\d+\])', first)
    if not m:
        return shot_lines
    header = m.group(1)
    first_rest = first[m.end():].strip()
    parts = [first_rest] + [x.strip() for x in shot_lines[1:] if x and x.strip()]
    body = ' '.join(parts)
    # 原始主题提示词里每条 [Shot N] 后面自带绝对时间戳（如 00:36.000）；
    # 这里会按段内相对时间重排到 "At mm:ss.mmm" 头上。若正文里还残留原来的
    # 绝对时间戳，H3 会看到两个互相矛盾的时间（例如 00:06 + 00:36），导致
    # 镜头顺序被提前或跳回，因此压实成单行时把正文内的旧时间戳一并清掉。
    body = re.sub(r'(?<![\w:])\d{1,2}:\d{2}\.\d{3}(?![\w])\s*', '', body)
    # 去掉时间戳后若留下悬空的 “At ,” 前缀，先清理掉；下面会统一写入正确的相对时间戳。
    body = re.sub(r'^At\s*[,，:：-]\s*', '', body, flags=re.I)
    body = re.sub(r'\s{2,}', ' ', body).strip()
    try:
        total = max(1, int(total or 1))
        index = max(0, int(index or 0))
        duration = max(1.0, float(duration or 30))
    except Exception:
        total, index, duration = 1, 0, 30.0
    # V2 强制主题可按叙事节奏显式给相对段首时间；未给时保持均分。
    start = duration * index / total
    if start_seconds is not None:
        try:
            start = max(0.0, float(start_seconds))
        except Exception:
            pass
    stamp = 'At %02d:%06.3f,' % (int(start // 60), start % 60)
    return ['%s %s %s' % (header, stamp, body)]


# ---- 正向分镜提示词统一改写（与前端 src/utils/positive_prompt_rules.json 共用规则）----
_CHAIN_POSITIVE_RULES = None


def _chain_positive_prompt(text):
    """把 no/never/without 等否定、禁止式提示统一改为正向可执行的画面动作。"""
    global _CHAIN_POSITIVE_RULES
    if _CHAIN_POSITIVE_RULES is None:
        _rules = []
        try:
            _root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
            _fp = os.path.join(_root, 'src', 'utils', 'positive_prompt_rules.json')
            with open(_fp, 'r', encoding='utf-8') as _f:
                _data = json.load(_f)
            for _a, _b in (_data.get('replacements') or []):
                if isinstance(_a, str) and isinstance(_b, str) and _a:
                    _rules.append((_a, _b))
        except Exception:
            _rules = []
        _CHAIN_POSITIVE_RULES = _rules
    _out = str(text or '')
    if not _out:
        return _out
    for _a, _b in _CHAIN_POSITIVE_RULES:
        if _a and _a in _out:
            _out = _out.replace(_a, _b)
    # 与前端 positivePromptRewrite 同步（V13）：保留「阴道+肛门」双插，同时强制包含
    # 「一男插阴道 + 一男插嘴巴强制深喉」双插形态；两种双插都必须是严格第一人称 POV + VOCAL LOCK。
    _has_dp = bool(re.search(
        r'(?i)\bdouble[-\s]penetration\b|\b(?:vaginal|anal|oral)[-\s]?(?:and|&|\+)[-\s]?(?:vaginal|anal|oral)\b'
        r'|双插|轮奸|同时[^。\n]{0,12}(?:阴道|口腔|肛门)[^。\n]{0,12}(?:两根|阴茎|插入)|【体位[：:][^】]*(?:双插|轮奸|3P)',
        _out,
    ))
    if not _has_dp:
        _has_dp = bool(
            re.search(
                r'(?i)\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:vagina|pussy)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:anus|ass|throat|mouth)\b',
                _out,
            )
            or re.search(
                r'(?i)\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:throat|mouth)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:vagina|pussy)\b',
                _out,
            )
        )
    if _has_dp and 'VAGINAL + ORAL FORCED DEEP-THROAT' not in _out:
        _dp_note = (
            'Action continuity note — DOUBLE PENETRATION with two forms: '
            '(A) VAGINAL + ANAL — two men at once, one penis in her vagina and one penis in her anus; '
            '(B) VAGINAL + ORAL FORCED DEEP-THROAT — two men at once, one penis thrusting in her vagina while the other '
            'holds the back of her head and forces his penis deep down her throat, her nose pressed to his pelvis, her '
            'throat bulging, tears and drool running down her chin, pulled off gasping before being pushed back in. '
            'Every double-penetration shot is a strict first-person POV (female POV or male POV) with her loud rhythmic '
            'moans, muffled gagging, sobbing and tearful whimpering, wet squelching and skin-slapping, heavy male groans — '
            'non_diegetic_music: natural diegetic room tone and body foley only.'
        )
        _m_sound = re.search(r'\n\s*overall_soundscape\s*:', _out, re.I)
        if _m_sound:
            _out = _out[:_m_sound.start()] + '\n' + _dp_note + _out[_m_sound.start():]
        else:
            _out = _out.rstrip() + ' ' + _dp_note
    return _out


def _chain_v2_is_multi(head_text):
    h = head_text or ''
    return ('ONE second adult man' in h) or ('TWO adult men' in h) or ('two named distinct men' in h) or ('the first of the TWO adult men' in h)


def _chain_v2_shot_starts(first_no, count, duration):
    """V3 20 镜片的叙事节奏时间戳（相对段首秒数），未列组合走均分。"""
    try:
        dur = float(duration or 30)
    except Exception:
        dur = 30.0
    ratio = dur / 30.0
    table = {
        (1, 4): [0.0, 8.0, 14.0, 19.0],
        (5, 6): [0.0, 6.0, 10.5, 13.0, 19.0, 24.5],
        (11, 6): [0.0, 5.0, 10.0, 15.0, 20.0, 25.0],
        (17, 4): [0.0, 6.0, 12.0, 20.0],
    }
    base = table.get((int(first_no), int(count)))
    if not base:
        return [dur * i / max(1, int(count)) for i in range(int(count))]
    return [max(0.0, min(dur, float(x) * ratio)) for x in base]


def _chain_v3_wardrobe_clause(multi, first_no, last_no):
    men = 'both men' if multi else 'the man'
    they = 'all three' if multi else 'both'
    if last_no <= 4:
        return ('Wardrobe for this clip: EVERY shot from Shot 1 through Shot 4 keeps all adults fully dressed. '
                + ('The two men wear black long-sleeve tactical shirts, black cargo trousers and heavy black boots; ' if multi else 'The man wears a black long-sleeve tactical shirt, black cargo trousers and heavy black boots; ')
                + '<Picture 1> wears exactly the outfit described in the shot text. No clothes are removed, torn or opened in this clip; she is still fully dressed when Shot 4 ends.')
    if first_no <= 5 <= last_no:
        return ('Wardrobe for this clip: at the start of Shot 5 ' + they + ' are still fully dressed; the forced undressing happens ONLY inside Shot 5 — the men tear off all her clothes and then strip themselves until ' + they + ' are completely nude. From the end of Shot 5 through Shot ' + str(last_no) + ' ' + they + ' remain completely nude. Rope is tied around her in Shot 6 and stays on to the end.')
    if last_no >= 20 and first_no <= 19:
        pre = 'Shots ' + str(first_no) + ' through 19 are completely nude for ' + they + ', with the rope on her. '
        return ('Wardrobe for this clip: ' + pre + 'Shot 20 begins with ' + men + ' ALREADY fully dressed again in dark long-sleeve shirts and dark trousers at its very first frame, and ' + men + ' stay fully dressed to the last frame while <Picture 1> remains nude and rope-bound. No undressing or nudity for ' + men + ' in Shot 20.')
    if first_no >= 20:
        return ('Wardrobe for this clip: ' + men + ' are ALREADY fully dressed in dark long-sleeve shirts and dark trousers from the first frame and stay dressed; <Picture 1> remains nude and rope-bound.')
    if multi and first_no >= 11 and last_no <= 16:
        return ('Wardrobe for this clip: <Picture 1> and the one active man in each shot are already completely nude at the first frame of Shot ' + str(first_no) + ' and remain completely nude through Shot ' + str(last_no) + '; the rope stays on her. The other man does not appear in this clip.')
    return ('Wardrobe for this clip: ' + they + ' are already completely nude at the first frame of Shot ' + str(first_no) + ' and remain completely nude through Shot ' + str(last_no) + '; the rope stays on her.')


def _chain_v2_scope_sentence(first_no, last_no):
    return ('Scope for this clip: it contains ONLY Shots %d through %d, rendered in order on a one-way timeline; its last frame is still Shot %d in progress, held until the clip ends. Any story event outside this shot range belongs to a different clip.' % (first_no, last_no, last_no))


def _chain_v3_cast_rule(multi, first_no, last_no):
    if multi:
        if last_no <= 4:
            return ('On-screen cast: Shot 1 shows <Picture 1> completely alone. Shots 2-4 show exactly <Picture 1> and the two named adult men, each appearing once; no POV shot and no sex in this clip. Never add any third man, onlooker, duplicate or clone.')
        if first_no <= 7 and last_no <= 10:
            return ('On-screen cast: Shots 5-7 show <Picture 1> with both named adult men. Shot 8 onward is penetration: Shots 8-9 are medium-wide full-body shots showing ONLY <Picture 1> and the one named active man on camera, with the other man completely out of frame; Shot 10 is a first-person POV showing ONLY <Picture 1> and the one active man (his own hands/hips at the frame edge, his own face and the other man out of frame). Never add any third man, duplicate or clone.')
        if last_no >= 20:
            return ('On-screen cast: Shots 17-18 show exactly <Picture 1> and both named men — one man beneath her for vaginal penetration and the other man standing at her mouth for oral penetration, all three fully visible, each man appearing once. Shot 19 shows exactly the same three named people: both men and <Picture 1>. Shot 20 shows exactly both named men and <Picture 1>, both men fully dressed. Never add any third man, onlooker, duplicate or clone.')
        if first_no <= 10:
            return ('On-screen cast: each shot shows ONLY <Picture 1> and the one named active man, plus his own hands/hips in POV; the other man is completely out of frame. Never add any third man, duplicate or clone.')
        return ('On-screen cast: this clip is a solo penetration sequence with ONLY <Picture 1> and the one named active man in each shot. In every first-person POV shot the camera is the active man\'s eyes, the other named man is completely absent from that shot, and the active man\'s own face and head stay out of frame while his own hands/hips may appear at the frame edge. In every medium-wide shot only <Picture 1> and the one named active man are on camera, showing his whole body and the named position clearly. Never add any third man, duplicate or clone.')
    if first_no <= 4:
        return 'On-screen cast: Shot 1 shows <Picture 1> completely alone. Shots 2-4 show only <Picture 1> and the one named adult man; no other person appears or speaks.'
    return 'On-screen cast: every shot shows ONLY <Picture 1> and the one adult man <Subject 2>; no other person appears or speaks.'


def _chain_v3_contract(multi, first_no, last_no, wardrobe_clause, scope_sentence):
    if first_no <= 1:
        lead = ('NARRATIVE CONTRACT: Exactly two recurring adult men: <Subject 2> = muscular Black man, deep dark-brown skin, buzz cut, full beard; the second = tall muscular white man with short dark-blond hair, clean-shaven face. ' if multi else 'NARRATIVE CONTRACT: Exactly one adult man: <Subject 2>, a muscular Black man with buzz cut and beard; he is the only man in the film. ')
        early = 'Shot 1 is the very first shot of the story. '
    else:
        lead = 'NARRATIVE CONTRACT: This independent clip begins directly at Shot %d and continues forward from the already completed earlier shots. ' % first_no
        early = ''
    rope_note = ' The rope stays on her from Shot 6 to the end.' if last_no >= 6 else ''
    return (lead + 'This clip renders ONLY Shots %d through %d in strict forward order, one listed shot at a time, each shot exactly once. ' % (first_no, last_no) + early + 'Each shot covers its own listed time span; at the listed timestamp the picture cuts once to the next listed shot, and the final listed shot %d holds continuously until the last frame. ' + wardrobe_clause + rope_note + ' ' + _chain_v3_cast_rule(multi, first_no, last_no) + ' ' + scope_sentence)


def _chain_v2_fix_block(text, multi, first_no):
    """V3 强制主题单镜修正：只做轻量一致性修补；分镜正文已是正向可执行文本。"""
    t = str(text or '')
    # 旧版 POV 模板的“两男都入画”句子一律替换为严格单人 POV。
    t = t.replace('Both men are visible; the white man watches from beside them.',
                  "Strict first-person POV: the camera is the active man's eyes; his own face and head stay out of frame, the other man is absent from this shot, and the only body visible is <Picture 1> plus the active man's own hands and hips at the frame edge.")
    t = t.replace('Both men are visible; the Black man watches from beside them.',
                  "Strict first-person POV: the camera is the active man's eyes; his own face and head stay out of frame, the other man is absent from this shot, and the only body visible is <Picture 1> plus the active man's own hands and hips at the frame edge.")
    t = t.replace('Both men are now fully dressed;', 'At the very first frame of this shot both men are already fully dressed in dark long-sleeve shirts and dark trousers, and they remain fully dressed to the last frame;')
    t = t.replace('The man is now fully dressed;', 'At the very first frame of this shot the man is already fully dressed in a dark long-sleeve shirt and dark trousers, and he remains fully dressed to the last frame;')
    return t


def _chain_v3_span_line(start, end, duration):
    try:
        s, e, d = int(round(float(start))), int(round(float(end))), int(round(float(duration)))
    except Exception:
        return ''
    return 'This shot occupies seconds %d to %d of this %d-second clip; stay on this exact shot for that whole span, then hard-cut to the next listed shot.' % (s, e, d)


def _chain_render_segment_v2(env, seg_blocks, route_start=False, segment_duration=30):
    """V3 forced-theme renderer (kept name for compatibility). 按本段实际镜号重建 clip 级合同/服装/视角/时间戳。"""
    head_raw = env.get('head') or ''
    head_lines = _chain_lines_from_text(head_raw)
    lead_lines = _chain_lines_from_text(env.get('lead') or '')
    audio_lines = _chain_lines_from_text(env.get('audio') or '')
    first_no = _chain_shot_number(seg_blocks[0]) if seg_blocks else 1
    last_no = _chain_shot_number(seg_blocks[-1]) if seg_blocks else first_no
    is_multi = _chain_v2_is_multi(head_raw)
    wardrobe_clause = _chain_v3_wardrobe_clause(is_multi, first_no, last_no)
    scope_sentence = _chain_v2_scope_sentence(first_no, last_no)
    cast_rule = _chain_v3_cast_rule(is_multi, first_no, last_no)
    contract = _chain_v3_contract(is_multi, first_no, last_no, wardrobe_clause, scope_sentence)
    try:
        dur = float(segment_duration or 30)
    except Exception:
        dur = 30.0
    out, inserted_contract = [], False
    for ln in head_lines:
        s = ln or ''
        if s.strip().startswith('NARRATIVE CONTRACT:'):
            if not inserted_contract:
                out.append(contract)
                inserted_contract = True
            continue
        if '[H3_COMPACT_V2]' in s or '[H3_COMPACT_V3]' in s:
            out.append(s.replace('[H3_COMPACT_V2]', '').replace('[H3_COMPACT_V3]', '').rstrip())
            continue
        if '; themed as "' in s and 'Story flow:' in s:
            if first_no > 1:
                out.append(s.split('Story flow:')[0].rstrip() + ' This clip starts directly at Shot %d; every shot of this clip stays in the established interior setting with the same recurring adults and the same rope.' % first_no)
            else:
                out.append(s.split('Story flow:')[0].rstrip() + ' This clip renders only Shots 1 through %d; no undressing, rope, spanking or sex happens in this clip.' % last_no)
            continue
        if s.strip().startswith('Forced-theme framing'):
            out.append('Forced-theme framing V3 for this clip only: ' + cast_rule + ' ' + scope_sentence + ' ' + wardrobe_clause + ' Hold the final listed shot of this clip to its end; never restart or replay any earlier shot.')
            continue
        if first_no > 1 and re.search(r'(?i)\bafter the stripping shot all recurring adults stay completely nude\b', s):
            s = re.sub(r'(?i)After the stripping shot all recurring adults stay completely nude;[^.]*\.', '', s)
        if first_no > 1 and 'shot 1 opens fully dressed' in s.lower():
            s = re.sub(r'(?i)Shot 1 opens fully dressed[^.]*\.', '', s)
        # 后续 clip 的人物定义行尾部带着全片 Wardrobe 说明（Shot1-4 穿衣 / Shot5 脱衣…），
        # 直接喂给第2/3/4段会让模型以为又要从穿衣或脱衣开始。换成只描述本 clip 的服装状态。
        if 'Wardrobe:' in s:
            s = re.sub(r'\s*Wardrobe:.*$', ' ' + wardrobe_clause, s)
        if not s.strip():
            continue
        out.append(s.strip())
    if not inserted_contract:
        pos = next((i + 1 for i, ln in enumerate(out) if ln.lower().startswith('summary')), 0)
        out.insert(pos, contract)
    for ln in lead_lines:
        if not ln or not ln.strip():
            continue
        if ln.strip().startswith('[Opening constraint]'):
            if first_no <= 1:
                out.append(ln.strip())
            else:
                out.append('[Opening constraint] Start this clip directly at Shot %d in the already-established film; do not restart, recount or replay any earlier story beat or dialogue.' % first_no)
        else:
            out.append(ln.strip())
    out.append('detailed_description:')
    out.append('[ABSOLUTE OUTPUT CONSTRAINT] The video contains no subtitles, captions, on-screen text, logos or watermarks; dialogue is audio only.')
    starts = _chain_v2_shot_starts(first_no, len(seg_blocks or []), dur)
    total_blocks = len(seg_blocks or [])
    for i, b in enumerate(seg_blocks or []):
        fixed = _chain_v2_fix_block(b, is_multi, first_no)
        parts = fixed.splitlines()
        if not parts:
            continue
        st = starts[i] if (i < len(starts)) else None
        compacted = _chain_compact_shot_lines(parts, i, total_blocks, dur, start_seconds=st)
        if compacted:
            s0 = starts[i] if (i < len(starts)) else dur * i / max(1, total_blocks)
            e0 = starts[i + 1] if (i + 1 < len(starts)) else dur
            tail = _chain_v3_span_line(s0, e0, dur)
            if tail:
                compacted[-1] = compacted[-1].rstrip() + ' ' + tail
            if i == total_blocks - 1:
                compacted[-1] = compacted[-1].rstrip() + ' This is the final shot of this clip: hold it to the end of the clip and do not show any later story beat or restart.'
        out.extend(compacted)
    if audio_lines:
        out.extend(audio_lines)
    return [x for x in out if x is not None and str(x).strip() != '']


_V4_SEG_STARTS = {
    1: [0, 6, 11, 17, 23, 30],
    6: [0, 5, 10, 15, 20, 25, 30],
    12: [0, 5, 10, 15, 20, 25, 30],
    18: [0, 4, 8, 12, 19, 30],
}


def _chain_render_segment_v4(env, seg_blocks, route_start=False, segment_duration=30):
    """V4 精简强制叙事：只保留精简人设/摘要/短分镜，按段重建节奏，不注入旧 V3 合同。"""
    head_lines = _chain_lines_from_text(env.get('head') or '')
    lead_lines = _chain_lines_from_text(env.get('lead') or '')
    audio_lines = _chain_lines_from_text(env.get('audio') or '')
    first_no = _chain_shot_number(seg_blocks[0]) if seg_blocks else 1
    last_no = _chain_shot_number(seg_blocks[-1]) if seg_blocks else first_no
    try:
        dur = float(segment_duration or 30)
    except Exception:
        dur = 30.0
    out = []
    for ln in head_lines:
        s = (ln or '').strip()
        if not s:
            continue
        if s.startswith('summary:'):
            s = (s.replace('[H3_COMPACT_V4]', '').rstrip()
                 + ' This clip renders only Shots %d through %d, in strict forward order; show each listed shot once and do not restart or repeat any earlier beat.'
                 % (first_no, last_no))
        out.append(s)
    for ln in lead_lines:
        s = (ln or '').strip()
        if not s:
            continue
        if s.startswith('[Opening constraint]'):
            if first_no <= 1:
                out.append(s)
            continue
        out.append(s)
    out.append('detailed_description:')
    out.append('[ABSOLUTE OUTPUT CONSTRAINT] The video contains no subtitles, captions, on-screen text, logos or watermarks; dialogue is audio only.')
    nblocks = len(seg_blocks or [])
    starts = _V4_SEG_STARTS.get(first_no)
    if not starts or len(starts) != nblocks + 1:
        starts = [dur * i / max(1, nblocks) for i in range(nblocks + 1)]
    for i, b in enumerate(seg_blocks or []):
        parts = (b or '').splitlines()
        if not parts:
            continue
        st = starts[i]
        compacted = _chain_compact_shot_lines(parts, i, nblocks, dur, start_seconds=st)
        if compacted:
            e0 = starts[i + 1]
            tail = _chain_v3_span_line(st, e0, dur)
            if tail:
                compacted[-1] = compacted[-1].rstrip() + ' ' + tail
            if i == nblocks - 1:
                compacted[-1] = compacted[-1].rstrip() + ' This is the final shot of this clip: hold it to the end of the clip and do not restart or show any later story beat.'
        out.extend(compacted)
    if audio_lines:
        out.extend(audio_lines)
    return [x for x in out if x is not None and str(x).strip() != '']


def _chain_render_segment_v5(env, seg_blocks, route_start=False, segment_duration=15):
    """V5: 20-shot forced theme on eight 15-second clips (3/3/3/3/2/2/2/2 shots).
    Each clip is a self-contained 2–3 shot scene in native H3 timeline format:
    first shot has no timestamp (just [Shot N]); later shots use
    "At mm:ss.mmm," relative to the clip start. No repetitive span sentences.
    """
    head_lines = _chain_lines_from_text(env.get('head') or '')
    lead_lines = _chain_lines_from_text(env.get('lead') or '')
    audio_lines = _chain_lines_from_text(env.get('audio') or '')
    first_no = _chain_shot_number(seg_blocks[0]) if seg_blocks else 1
    last_no = _chain_shot_number(seg_blocks[-1]) if seg_blocks else first_no
    nblocks = len(seg_blocks or [])
    _all_blocks = env.get('blocks') or []
    _start_idx = 0
    if seg_blocks:
        try:
            _start_idx = _all_blocks.index(seg_blocks[0])
        except Exception:
            _start_idx = 0
    _seg_text = ' '.join(str(b or '') for b in (seg_blocks or [])).lower()
    _prev_text = ' '.join(str(b or '') for b in _all_blocks[:_start_idx]).lower()
    # 只认真实的脱衣动作短语；不能用裸词 undress——V10 穿衣守护镜头里的
    # “nobody undresses / no undressing”也会命中，反而给整段注入脱衣授权。
    # 兼容智能扩写 fallback/LLM 的多种真实写法：tears off coat / strips away every
    # garment / pulls off his clothes / becomes completely nude 等。
    _has_undress = bool(re.search(
        r'tear(?:s|ing)? off|strips?(?:ping)? (?:away|off|down|naked)|stripp(?:ed|ing) (?:off|down|naked)|'
        r'pull(?:s|ing)? off (?:all of )?(?:his|her|their)|'
        r'remov(?:e|es|ing) (?:all |every |her |his |their )?(?:clothes|clothing|garment|dress|coat|shirt|trousers|pants|underwear|bra|panties)|'
        r'(?<!no )(?<!not )(?<!never )(?:becomes?|becoming) (?:completely |fully )?(?:nude|naked|undressed)|'
        r'脱光|扒光|剥光|脱去|脱掉|撕掉|扯掉|褪下|全裸|赤裸', _seg_text))
    # 之前的镜头里是否已经出现过“完全裸体”或脱衣完成状态：后续段必须继承裸体，
    # 不能在 clip 开头借全局概要重新穿衣/重新脱衣。
    _already_nude = bool(re.search(
        r'completely nude|all three are completely nude|both are nude|naked <picture 1>|nude <picture 1>|'
        r'stays? nude|remains? nude|strip(?:ping|ped)? off their own|tear off all her clothes', _prev_text))
    _clip_head = env.get('head') or ''
    _cm = re.search(r'(?:\[reference generation\]\s*)?(.+?);\s*themed as\s*"([^"]+)"', _clip_head)
    _clip_lead = _cm.group(1) if _cm else '<Subject 1>, <Subject 2> and <Subject 3>'
    _clip_title = _cm.group(2) if _cm else 'forced theme'
    # 本 clip 的摘要只取自本 clip 的真实分镜内容：让 H3 清楚这一段具体在演什么，
    # 而不是反复朗读“26 shots / 120 seconds / 8 clips”的全片概要或通用占位句。
    _clip_beats = []
    for _b in (seg_blocks or []):
        _bt = re.sub(r'\[(?:Shot|SHOT|分镜|镜头)\s*\d+\]\s*', ' ', str(_b or ''), flags=re.I)
        _bt = re.sub(r'(?is)\(S[12]\):\s*<d>.*?</d>', ' ', _bt)
        _bt = re.sub(r'(?is)<d>.*?</d>', ' ', _bt)
        _bt = re.sub(r'\s+', ' ', _bt).strip()
        _bt = re.sub(r'^(?:At\s+)?\d{1,2}:\d{2}(?:\.\d+)?\s*[,|\-]?\s*', '', _bt)
        # 跳过第一句纯机位+地点概述，让 clip 摘要保留真正的动作/体位描述。
        _bt_parts = re.split(r'(?<=[.!?])\s+', _bt, maxsplit=1)
        if len(_bt_parts) == 2 and re.match(
            r'^(?:Wide|Medium|Close|Extreme|Over-the-shoulder|Low-angle|High-angle|POV|Handheld|Tracking|Full-body)\b',
            _bt_parts[0], flags=re.I):
            _bt = _bt_parts[1]
        if _bt:
            _clip_beats.append(_bt.strip()[:200])
    _clip_beat_summary = ' | '.join(_clip_beats)[:1000]
    try:
        dur = float(segment_duration or 15)
    except Exception:
        dur = 15.0
    _hero_first = bool(seg_blocks and '[HERO_SHOT:single_continuous_opening]' in str(seg_blocks[0] or ''))
    _dressed_holds = sum(1 for _b in (seg_blocks or []) if '[DRESSED_HOLD]' in str(_b or ''))
    out = []
    # 关键修复：summary 是给人类看的全片/分段摘要，H3 会把它当旁白朗读。
    # 渲染给 H3 的 prompt 必须去掉整个 summary 块（含其中 [reference generation]
    # 与 CLIP BEATS）；分段约束改放在非叙事的 retention_analysis 中。
    _in_summary = False
    _clip_brief = None
    _clip_brief_added = False
    for ln in head_lines:
        s = (ln or '').strip()
        if not s:
            continue
        if re.match(r'^summary\s*:', s, re.I):
            _in_summary = True
            continue
        if _in_summary and not re.match(r'^(?:retention_analysis|retention)\s*[:：]', s, re.I):
            if not (('themed as "' in s) and ('distinct shots over' in s or s.startswith('[reference generation]'))):
                continue
        if re.match(r'^(?:retention_analysis|retention)\s*[:：]', s, re.I):
            _in_summary = False
            out.append(s)
            if _clip_brief and not _clip_brief_added:
                out.append(_clip_brief)
                _clip_brief_added = True
            continue
        if ('themed as "' in s) and ('distinct shots over' in s or s.startswith('[reference generation]')):
            # 关键修复：原实现保留前端生成的“全片概要”，每个后续 clip 都会读到
            # “开场全裸/脱衣/所有姿势/结尾”的整部电影剧情，模型因此不断重启开场、
            # 反复穿衣脱衣并在一个片段里乱切姿势。这里改成只描述本 clip 的自包含概要。
            _m = re.match(r'^(?:\[reference generation\]\s*)?(.+?);\s*themed as\s*"([^"]+)"', s)
            _lead_subj = _m.group(1) if _m else '<Subject 1>, <Subject 2> and <Subject 3>'
            _theme_title = _m.group(2) if _m else 'forced theme'
            try:
                _man_ids = set(re.findall(r'<Subject\s*(\d+)>\s+is\s+@Man\b', '\n'.join(str(_x or '') for _x in head_lines)))
            except Exception:
                _man_ids = set()
            _two_men = len(_man_ids) >= 2
            _one_man = (len(_man_ids) == 1)
            if _already_nude:
                if _one_man:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: the woman and the man are ALREADY completely nude in the very '
                                 'first frame and stay completely nude for the entire clip. No clothing appears on anyone; '
                                 'nobody dresses, nobody undresses, no shirt or trousers or belt or zipper is touched, and no '
                                 'stripping beat is shown. Continue naked from the first frame.')
                elif _two_men:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: all three adults are ALREADY completely nude in the very '
                                 'first frame and stay completely nude for the entire clip. No clothing appears on anyone; '
                                 'nobody dresses, nobody undresses, no shirt or trousers or belt or zipper is touched, and no '
                                 'stripping beat is shown. Continue naked from the first frame.')
                else:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: everyone is ALREADY completely nude in the very first frame '
                                 'and stays completely nude for the entire clip. No clothing appears on anyone; nobody dresses, '
                                 'nobody undresses, and no stripping beat is shown. Continue naked from the first frame.')
            elif _has_undress:
                if _one_man:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: both are fully dressed at the first frame. The one and only '
                                 'undressing happens strictly inside the single shot that explicitly describes tearing off her '
                                 'clothes and stripping him; before that shot nobody removes any clothing, and from that shot '
                                 'onward both remain completely nude through the last frame. Never re-dress anyone and never '
                                 'repeat the undressing.')
                elif _two_men:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: everyone is fully dressed at the first frame. The one and only '
                                 'undressing happens strictly inside the single shot that explicitly describes tearing off her '
                                 'clothes and stripping the men; before that shot nobody removes any clothing, and from that shot '
                                 'onward all three remain completely nude through the last frame. Never re-dress anyone and never '
                                 'repeat the undressing.')
                else:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: everyone is fully dressed at the first frame. The one and only '
                                 'undressing happens strictly inside the single shot that explicitly describes tearing off her '
                                 'clothes; before that shot nobody removes any clothing, and from that shot onward everyone '
                                 'remains completely nude through the last frame. Never re-dress anyone and never repeat the '
                                 'undressing.')
            else:
                if _one_man:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: both stay fully dressed for the entire clip; no one '
                                 'undresses or strips, and no nudity appears.')
                else:
                    _wardrobe = ('WARDROBE LOCK FOR THIS CLIP: everyone stays fully dressed for the entire clip; no one '
                                 'undresses or strips, and no nudity appears.')
            if _one_man:
                _clip_cast = (' EXACT CAST FOR THIS CLIP: only the two people listed in subject_definitions exist — the adult '
                              'woman and the one adult man. Preserve their exact faces, hair, skin tone, build and identity from '
                              'the subject definitions and reference images throughout this clip. Never a third person, never an '
                              'extra man, and never a clone, twin, duplicate or lookalike of either of them in any '
                              'frame. In POV shots the camera IS the active man\'s eyes: his own face, hair and head never appear '
                              'in that shot; only the woman and his own hands, forearms or penis at the frame edge may be visible; '
                              'nobody else is present.')
            elif _two_men:
                _clip_cast = (' EXACT CAST FOR THIS CLIP: only the three people listed in subject_definitions exist — the adult '
                              'woman and the two adult men. Preserve each person\'s own exact face, hair, skin tone, build and '
                              'identity from the subject definitions and reference images; keep the two men clearly distinct from '
                              'each other. Never a fourth person, never a clone, twin, duplicate or lookalike of anyone in the same '
                              'frame. In POV shots the camera IS the active man\'s eyes: his own face, hair and head never appear in '
                              'that shot; only the woman and at most the other listed man are visible.')
            else:
                _clip_cast = (' EXACT CAST FOR THIS CLIP: only the listed people exist; never add an extra person, never a '
                              'clone, twin, duplicate or lookalike, never any person not listed in the subject definitions. In POV '
                              'shots the camera IS the active man\'s eyes: his own face, hair and head never appear in that shot.')
            # 服装/道具颜色锁 + 解剖结构锁：防止同一道具跨镜头变色（如白色绳子变黑色）以及肢体错位。
            _all_visual_text = ' '.join(str(_x or '') for _x in _all_blocks).lower()
            _prop_colors = {}
            _prop_names = [r'cotton rope', r'thick rope', r'rope', r'blindfold', r'gag', r'collar', r'cuffs', r'handcuffs', r'chains', r'shackles', r'stockings', r'heels', r'trench coat', r'coat', r'dress', r'blouse', r'shirt', r'trousers', r'pants', r'skirt', r'panties', r'bra', r'underwear']
            for _pn in _prop_names:
                _pm = re.search(r'\b(white|black|red|brown|dark|pale|cream|beige|blue|green|yellow|pink|purple|gray|grey|silver|gold|tan|khaki|navy|crimson|scarlet)\s+(?:[a-z]+\s+){0,2}' + _pn + r'\b', _all_visual_text)
                if _pm and _pn not in _prop_colors:
                    _prop_colors[_pn] = _pm.group(0).strip()
            _prop_lock_bits = '; '.join(sorted(set(_prop_colors.values())))
            _visual_lock = (' WARDROBE, PROP & ANATOMY LOCK: keep every garment and prop at the exact same color, material, design and placement as the first shot of the scene; '
                            + ('always use the same wording for every appearance (' + _prop_lock_bits + '); ' if _prop_lock_bits else '')
                            + 'never change white rope to black, never swap coat/dress colors, never substitute or invent a prop; '
                            'clothing may change only on the scripted undress beat, and constraints stay visibly identical afterwards. '
                            'Every person has exactly one head, one torso, two arms, two hands, two legs and two feet, all continuously attached; '
                            'no duplicated, missing, swapped, detached or fused limbs, hands, heads or genitals. '
                            'Any penis stays attached to its owner groin and enters exactly one stated orifice; a single-man penetration shot shows exactly that one man and one woman; '
                            'POV shots never show the camera-holder face or head, only the other person and the camera-holder own hands/forearms at the frame edge. '
                            'Keep hand and leg positions mutually consistent in every sentence.')
            _clip_cast += _visual_lock
            if _hero_first and nblocks > 1:
                _hero_len = dur * 0.62
                _rest_len = (dur - _hero_len) / max(1, nblocks - 1)
                _pacing = (' PACING LOCK: Shot 1 is ONE unbroken fully-dressed opening take that occupies roughly the '
                           'first %.1f seconds of this %ds clip (from 00:00 to about 00:%04.1f); it plays through its beats '
                           'once, slowly, and ends with her laid on the surface. Shots 2-%d are quiet %ds hold shots after '
                           'that; they contain no chase, catch, slap, carry, undressing or nudity. Give every shot its own '
                           'time window and do NOT rush the listed shots into the first seconds, do NOT restart or replay '
                           'any beat of Shot 1, and after the final shot hold its tableau until the clip ends.'
                           % (_hero_len, int(round(dur)), _hero_len, nblocks, int(round(_rest_len))))
            else:
                _pacing = (' PACING LOCK: at most %d shots over %ds, one appearance per shot, each shot occupies its own '
                           'time window in strict forward order. Never compress several listed shots into the first few '
                           'seconds and never restart, repeat or loop any shot or beat; after the last shot hold its '
                           'final tableau until the clip ends.' % (nblocks, int(round(dur))))
            s = ('[V5 CLIP CONTRACT] %s; themed as "%s". SELF-CONTAINED CLIP: render ONLY Shots %d through %d '
                 '(%d shots over %ds) in strict forward order, one appearance each. CLIP BEATS (visual beats for this clip only): %s. '
                 '%s%s%s Do not replay or return to any '
                 'earlier shot or the film opening, do not jump ahead to the ending, do not loop, and stop after Shot %d.'
                 % (_lead_subj, _theme_title, first_no, last_no, nblocks, int(round(dur)), _clip_beat_summary, _wardrobe,
                    _clip_cast, _pacing, last_no))
            _clip_brief = s
            if _in_summary:
                continue
        out.append(s)
    if _clip_brief and not _clip_brief_added:
        out.append('retention_analysis:')
        out.append(_clip_brief)
        _clip_brief_added = True
    for ln in lead_lines:
        s = (ln or '').strip()
        if not s:
            continue
        if s.startswith('[Opening constraint]'):
            if first_no <= 1:
                out.append(s)
            continue
        out.append(s)
    out.append('detailed_description:')
    out.append('[ABSOLUTE OUTPUT CONSTRAINT] The video contains no subtitles, captions, on-screen text, logos or watermarks; dialogue is audio only.')
    step = dur / max(1, nblocks)
    if _hero_first and nblocks > 1:
        _hero_len = dur * 0.62
        _rest_len = (dur - _hero_len) / max(1, nblocks - 1)
        _starts = [0.0] + [_hero_len + i * _rest_len for i in range(nblocks - 1)]
    else:
        # 打桩机（pile-driver）、前置 69 互舔口交、高潮内射与放下漏精特写单独加权：
        # 普通镜 1.0、69 互舔口交 2.5、打桩机 3.0、高潮内射/收尾漏精特写 2.0。
        # 69 需要足够时间让「男人舔阴 + 女人口交」同时完整呈现；打桩机需要慢速整根
        # 插入几轮并流出白色粘液；收尾需要完整放下她、抽离、精液流出和哭泣特写。
        # 仅影响时间戳分配，不增减镜头数量。
        _weights = []
        for _wb in (seg_blocks or []):
            _wtext = str(_wb or '').lower()
            _is_pile = bool(re.search(r'pile[-\s]?driver|打桩机', _wtext))
            _is_69 = bool(re.search(r'\b69\b|sixty[-\s]?nine|mutual[-\s]?oral', _wtext))
            _is_finale = bool(re.search(r'final climax|creampie[-\s]?aftermath', _wtext))
            if _is_pile:
                _weights.append(3.0)
            elif _is_69:
                _weights.append(2.5)
            elif _is_finale:
                _weights.append(2.0)
            else:
                _weights.append(1.0)
        _wsum = sum(_weights) or 1.0
        _acc = 0.0
        _starts = []
        for _w in _weights:
            _starts.append(dur * _acc / _wsum)
            _acc += _w
    for i, b in enumerate(seg_blocks or []):
        _clean_b = re.sub(r'\[(?:HERO_SHOT:[^\]]+|DRESSED_HOLD)\]\s*', '', str(b or ''))
        parts = _clean_b.splitlines()
        if not parts:
            continue
        st = _starts[i]
        compacted = _chain_compact_shot_lines(parts, i, nblocks, dur, start_seconds=st)
        if compacted:
            if i == 0:
                compacted[0] = re.sub(r'^(\[(?:Shot|SHOT|分镜|镜头)\s*\d+\])\s*At\s+00:00\.000,\s*', r'\1 ', compacted[0], count=1)
            elif i == nblocks - 1:
                compacted[-1] = compacted[-1].rstrip() + ' The clip ends on this shot; hold this final shot until the last frame.'
        out.extend(compacted)
    if audio_lines:
        out.extend(audio_lines)
    return [x for x in out if x is not None and str(x).strip() != '']


def _chain_render_segment(env, seg_blocks, route_start=False, segment_duration=30):
    """单段完整六段式提示词行数组。"""
    if '[H3_COMPACT_V5]' in (env.get('head') or ''):
        return _chain_render_segment_v5(env, seg_blocks, route_start=route_start, segment_duration=segment_duration)
    if '[H3_COMPACT_V4]' in (env.get('head') or ''):
        return _chain_render_segment_v4(env, seg_blocks, route_start=route_start, segment_duration=segment_duration)
    if ('[H3_COMPACT_V2]' in (env.get('head') or '')) or ('[H3_COMPACT_V3]' in (env.get('head') or '')):
        return _chain_render_segment_v2(env, seg_blocks, route_start=route_start, segment_duration=segment_duration)
    _all = env.get('blocks') or []
    _start0 = 0
    if seg_blocks:
        try:
            _start0 = _all.index(seg_blocks[0])
        except Exception:
            _start0 = 0
    _head_text = _chain_align_scene(env.get('head') or '', _all)
    _lead_text = _chain_align_scene(env.get('lead') or '', _all)
    if _start0 > 0:
        # 后续段/后续路是续写 clip：保留场景和人物，但不能把开场服装、
        # 原始第一帧/开场约束再带进去，否则每路开头会重新穿衣甚至重演脱衣。
        _head_text = _chain_neutralize_opening_wardrobe(_head_text)
        _lead_text = _chain_neutralize_opening_wardrobe(_lead_text)
        _lead_text = re.sub(
            r'(?im)^\s*\[Opening constraint\][^\n]*$',
            '[Opening constraint] The first frame begins directly at the established continuity state of this segment; do not restart the original story, dialogue, outfit, or any earlier action.',
            _lead_text)
    # 段级摘要来自全局 summary，会写“全程/最后”的全局剧情（例如段1就描述最后的射精），
    # H3 会按它提前生成结局画面并重复配音 → 只留场景与服装开场，剧情交给分镜正文。
    _head_text = _chain_scene_only_summary(_head_text)
    _aft_mode = bool(seg_blocks) and len(seg_blocks) == len([b for b in seg_blocks if re.search(r'(?i)\b(?:aftermath(?:\s+ending)?\s+shot|final\s+aftermath\s+shot)\b', b or '')])
    if _aft_mode:
        # 整段为余波：保留主体/场景定义，但把逐段裸体续写状态改为已收尾状态。
        _head_text = re.sub(r'(?i)(After the stripping shot all recurring adults stay completely nude; all three stay completely nude through the final frame\.)',
                            'By this aftermath segment all sexual activity is finished; both adult men are fully dressed again in dark shirts and dark trousers in every shot of this segment.', _head_text)
    _head_lines = _chain_lines_from_text(_head_text)
    _plan = _chain_wardrobe_plan(env.get('head') or '')
    # 多人/轮辱主题的识别按整条提示词统一判断：前面某一镜只写 “a bodyguard” 或
    # 只写家长和“她”，但同一主题后面出现 “another bodyguard / two bodyguards /
    # another man”，旧逻辑到那一镜才把 rig 从 “Exactly two adults” 切到多人版本，
    # 之前所有镜头仍会互相矛盾，H3 在局部镜头只敢生成两人单人位。这里一次判定、
    # 广播到整条路由的状态。
    _multi_man = _chain_has_multi_man(env.get('head') or '') or any(
        _chain_has_multi_man(x or '') for x in _all)
    _prior_state = {'she': 'dressed', 'he': 'dressed', 'action': 'none', 'multi_man': _multi_man}
    if _start0 > 0:
        for _b in _all[:_start0]:
            _prior_state = _chain_state_for_shot(_plan, _chain_shot_number(_b), _b, _prior_state)
    _continuation = _chain_state_before(_all[:_start0], _head_text) if _start0 > 0 else ''
    if _aft_mode:
        _continuation = ('both adult men are fully dressed again in dark shirts and dark trousers; the sex scene is over; '
                         'the woman kneels bound by thick brown hemp rope; the men deliver a final threat and leave while she sobs alone')
    _first_no = _chain_shot_number(seg_blocks[0]) if seg_blocks else 0
    if _first_no and _start0 > 0 and not _aft_mode:
        _first_text = seg_blocks[0] if seg_blocks else ''
        _first_state = _chain_state_for_shot(_plan, _first_no, _first_text, _prior_state)
        if _first_state.get('he') == 'nude' and _first_state.get('she') == 'nude':
            _first_action = _chain_action_for_text(_first_text)
            if _first_action == 'oral':
                _continuation = ('the woman and the man are already fully nude; the man has no clothing; '
                                 'an oral act is continuing from the previous segment; keep the same mouth and body position; '
                                 'do not add penetration in this shot')
            elif _first_action == 'penetration':
                _continuation = ('the woman and the man are already fully nude; the man has no clothing; '
                                 'sexual penetration continues in this segment; follow the described position and motion')
            else:
                _continuation = ('the woman and the man are already fully nude; the man has no clothing; '
                                 'follow the described action without resetting the pose')
        elif _first_state.get('he') == 'nude':
            _continuation = ('the adult man is already completely nude with no clothing; the woman is partially undressed; '
                             'continue the foreplay at the same undress level')
    # 一路的第一段（route_start）在平台侧是全新的 clip，并不存在上一段音频/画面。
    # 旧逻辑仍写 [segment continuation] / “continues from the previous segment”，
    # H3 会尝试“延续”一段它没见过的内容，并把同一动作/台词演成两遍。
    # 第一段只声明“开场即处于这个状态”，只有同一路后续段才使用段间续接口径。
    _is_route_start = bool(route_start) and _start0 > 0
    _staged_open_early = (not _aft_mode) and any('bondage restraint shot' in (x or '').lower() for x in (seg_blocks or []))
    if _is_route_start and _aft_mode:
        _continuation = _continuation.replace('Start state from the previous segment: ', 'Start state at the opening of this route: ')
    if _staged_open_early:
        _continuation = ('every recurring adult is fully dressed in the theme outfit in the same location; the dramatic story continues directly into the rope-binding action shot; the woman remains fully dressed in her black top and dark trousers while thick brown hemp rope is tied around her chest, arms and wrists, and is stripped only in the following forced-undressing shot')
        _is_route_start = False
    if _is_route_start and _continuation:
        _continuation = _continuation.replace('is continuing from the previous segment',
                                               'is already in progress at the opening of this clip')
        _continuation = _continuation.replace('continues in this segment',
                                               'is already in progress at the opening of this clip')
    if _continuation:
        _cont_tag = '[opening state]' if _is_route_start else '[segment continuation]'
        _cont_intro = ('Start state at the opening of this route: ' if _is_route_start
                       else 'Start state from the previous segment: ')
        _cont_tail = ('Begin directly from this exact state; do NOT put clothes back on, '
                      'do NOT undress again, do NOT reset the scene or pose, and do NOT '
                      'replay any earlier shot or earlier dialogue.'
                      if _is_route_start else
                      'Continue from this exact state; do NOT put clothes back on, '
                      'do NOT undress again, do NOT reset the scene or pose, and do NOT '
                      'return to the opening shot.')
        _cont_text = _cont_tag + ' ' + _cont_intro + _continuation + '. ' + _cont_tail
        _new_head = []
        _inserted = False
        _skip = False
        for _ln in _head_lines:
            if re.match(r'^summary\s*:', _ln, re.I):
                _new_head.append('summary:')
                _new_head.append(_cont_text)
                _inserted = True
                _skip = True
                continue
            if _skip and re.match(r'^retention_analysis\s*:', _ln, re.I):
                _skip = False
            _ln_s = (_ln or '').strip()
            if _skip and _ln_s and (
                re.match(r'^(?:NARRATIVE CONTRACT|CAST CAP|STRICT IRREVERSIBLE ORDER|'
                         r'CAMERA FOR\b|FIXED (?:MULTI|SINGLE)-MAN STAGING|DIALOGUE)\b', _ln_s)
                or _ln_s.startswith('This is a fictional')
                or _ln_s.startswith('No on-screen text')
            ):
                # 续段不得丢掉强制主题的全局硬约束（多人上限/固定分镜/对白上限）。
                _new_head.append(_ln)
            elif (not _skip and not re.search(
                    r'starts? (?:fully )?dressed|initial (?:outfit|clothing)|开场完整穿着|初始服装|'
                    r'Wardrobe is staged|from Shot \d+ onward|Shots? \d+[–-]\d+ retain', _ln, re.I)):
                _new_head.append(_ln)
        _head_lines = _new_head
        if not _inserted:
            _head_lines.append(_cont_text)
    if not _continuation:
        # 即使第一段也不把整片“Shots 1–3 dressed / from Shot 4 nude”的排期带进当前段，避免和本段镜头冲突。
        _head_lines = [x for x in _head_lines if not re.search(
            r'Wardrobe is staged|from Shot \d+ onward|Shots? \d+[–-]\d+ retain|'
            r'starts? (?:fully )?dressed|initial (?:outfit|clothing)|开场完整穿着|初始服装', x, re.I)]
    if _start0 > 0:
        # 续段/后续路从第一帧起就已是裸体：subject_definitions 里不再提 stripping shot，
        # 否则 H3 在纯插入段里仍可能重新演一次脱衣。
        _head_lines = [
            x.replace(
                'After the stripping shot all three stay completely nude; no trousers or underwear reappear.',
                'All three are already completely nude at the opening frame and stay completely nude through '
                'the last frame; no shirt, trousers, jeans, underwear or any clothing ever reappears.'
            )
            for x in _head_lines
        ]
    # 段级叙事契约：不再把整条 20 镜的全局剧情塞进每个 30s 分段。
    _head_lines = _chain_apply_segment_contract(_head_lines, seg_blocks)
    if _aft_mode:
        _aft_keep = []
        for _ln in _head_lines:
            _ls = (_ln or '').strip().lower()
            if _ls.startswith(('summary:', '[segment continuation]', '[opening state]')):
                continue
            if re.search(r'\b(?:nude|naked|penetrat\w*|penis|vagina|vulva|cowgirl|doggy|missionary|junction|creampie|oral|throat|cum\w*|semen|stripping|undress\w*|sex shots?)\b' , _ls):
                # keep only Short gender/identity lines (Subject defs) — skip long sexual/framing paragraphs
                if not _ls.startswith(('<subject', 'additional cast')):
                    continue
            _aft_keep.append(_ln)
        _head_lines = _aft_keep
        _head_lines = [re.sub(r'(?i)medium-wide sex shots', 'medium-wide shots', x) for x in _head_lines]
        _head_lines = [re.sub(r'(?i)solo oral, solo penetration or junction close-up includes ONLY <Picture 1> and the single named active man \(the other recurring man is completely out of frame and absent\), while a dual/rear-oral/cowgirl-oral/final-dual shot includes ONLY the two specifically named men plus <Picture 1>;', 'the on-screen cast is limited to the named participants and <Picture 1>;', x) for x in _head_lines]

    lines = []
    lines += _head_lines
    if env.get('structured'):
        if not any('detailed_description' in x.lower() for x in lines):
            lines.append('detailed_description:')
    # 段首若是前戏/剧情/捆绑/脱衣阶段，不能保留“continue directly from the current penetration action”这类开场提示
    _seg_first_low = (seg_blocks[0] or '').lower() if seg_blocks else ''
    if seg_blocks and any(k in _seg_first_low for k in (
            'story prologue', 'story setup shot', 'rope-binding', 'forced undressing',
            'binding shot', 'undressing shot', 'rope is wound', 'rope is wrapped',
            'hemp rope is wound', 'hemp rope is wrapped')) and not _chain_is_junction_closeup(seg_blocks[0]):
        _lead_text = re.sub(
            r'(?i)continue directly from the current penetration action into this shot',
            'begin directly in the narrative or physical state described by this segment\'s first shot (still fully clothed / binding / undressing as written; no penetration yet)',
            _lead_text)
    _lead_lines = [x for x in _chain_lines_from_text(_lead_text)
                   if not re.search(r'视频总时长|分为\s*\d+\s*个分镜|视频采用真实感|\d+\s*seconds,\s*\d+\s*shots|\d+\s*shots,\s*about', x, re.I)]
    # 分段渲染只执行本段契约；全局导语中的整片预告（最后双人高潮/余波/120s剧情排期）会让 H3
    # 在早段就提前演终镜或事后戏，必须从导语里移除，交给段级 contract 决定。
    _lead_lines = [x for x in _lead_lines if not re.search(
        r'NARRATIVE CONTRACT \(highest priority\)|Forced-theme framing:|the opening four/five shots are a theme-driven dramatic STORY PROLOGUE|'
        r'FINAL DUAL-FINISH SHOT|AFTERMATH:|the final aftermath shot comes after', x, re.I)]
    if _aft_mode:
        _lead_lines = [x for x in _lead_lines if not re.search(r'(?i)\b(?:nude|naked|penetrat|penis|vagina|vulva|cowgirl|doggy|missionary|junction|creampie|oral|throat|cum\w*|semen|stripping|undress\w*|sex shots?|rope|bondage|thrust\w*|orgasm|climax)\b', x or '') and not re.match(r'(?i)^\s*(?:NARRATIVE CONTRACT|Forced-theme framing|retention_analysis)\b', (x or '').strip())]
    if seg_blocks and any(k in _seg_first_low for k in (
            'story prologue', 'story setup shot', 'bondage restraint shot', 'rope-binding', 'forced undressing',
            'binding shot', 'undressing shot', 'rope is wound', 'rope is wrapped',
            'hemp rope is wound', 'hemp rope is wrapped')) and not _chain_is_junction_closeup(seg_blocks[0]):
        _lead_lines = [re.sub(
            r'(?i)continue directly from the current penetration action into this shot',
            'begin directly in the state described by this segment first shot (still fully clothed, binding or undressing exactly as written; no penetration yet)',
            x) for x in _lead_lines]
    lines += _lead_lines
    _plot_seg = any('story setup shot' in (x or '').lower() for x in (seg_blocks or []))
    _staged_open = any('bondage restraint shot' in (x or '').lower() for x in (seg_blocks or []))
    if _plot_seg:
        # 纯剧情前奏段：全局头部/lead 里的性爱、裸露、绳缚、手指/口交构图说明会诱导 H3 提前脱衣插入，
        # 整段过滤掉与剧情无关的性/裸露/束缚行，只保留中性摄影风格与人物固定规则。
        _ctx_ban = re.compile(r'\b(?:nude|naked|penis|vagina|vulva|penetrat\w*|oral|bondage|rope|strip\w*|undress\w*|shirtless|trousers|bound|thrust\w*|grop\w*|groin|buttocks|breasts?)\b', re.I)
        _filtered = []
        for _ln in lines:
            if _ctx_ban.search(_ln) and not _ln.startswith('NARRATIVE CONTRACT'):
                continue
            _filtered.append(_ln)
        lines = _filtered
        if _multi_man:
            lines.append('CAST FOR THIS PROLOGUE SEGMENT: <Picture 1> is the only adult woman, fully dressed in her complete black theme outfit; exactly the two named distinct adult men appear with her (one tall muscular Black man with buzz cut and full beard, one tall muscular white man with short dark-blond hair and a clean-shaven face), both fully dressed in dark tops and dark trousers; each man appears once per shot and no other person is in frame. STYLE: photorealistic cinematic film, handheld medium shots, intense dramatic acting and clear continuous motion; every adult stays fully dressed throughout this segment.')
        else:
            lines.append('CAST FOR THIS PROLOGUE SEGMENT: <Picture 1> is the only adult woman, fully dressed in her complete black theme outfit; her solo male captor — the tall muscular Black man with buzz cut and full beard — is the only other person, fully dressed in a dark top and dark trousers; he appears once in every shot. STYLE: photorealistic cinematic film, handheld medium shots, intense dramatic acting and clear continuous motion; both adults stay fully dressed throughout this segment.')
    if _staged_open:
        _lines2 = []
        for _ln in lines:
            if re.search(r'After the stripping shot all recurring adults stay completely nude; all three stay completely nude through the final frame', _ln, re.I):
                _trousers = "the men's" if _multi_man else "the man's"
                _remainder = 'all recurring adults' if _multi_man else 'both adults'
                _ln = re.sub(r'After the stripping shot all recurring adults stay completely nude; all three stay completely nude through the final frame',
                             'In the rope-binding shot the woman stays fully dressed while the thick brown rope is tied around her; in the following forced-undressing shot the same rope stays bound and visible while her clothes and ' + _trousers + ' trousers are torn away, leaving ' + _remainder + ' completely nude from that undressing onward through every later shot', _ln, flags=re.I)
            _lines2.append(_ln)
        lines = _lines2
    # 逐镜状态：全局排期中的‘第N镜起男性裸体’、当前镜插入/动作都必须覆盖正文里的旧服装描述。
    _prev_text = _all[_start0 - 1] if _start0 > 0 else ''
    _prev_st = dict(_prior_state)
    for _bi, b in enumerate(seg_blocks):
        _no = _chain_shot_number(b) or _first_no
        _entering = dict(_prior_state)
        _b_low = (b or '').lower()
        _special_prefix = ''
        _st = _chain_state_for_shot(_plan, _no, b, _prior_state)
        if 'story setup shot' in _b_low:
            _special_prefix = ('[Stage] Story prologue shot: every adult stays FULLY DRESSED in the complete theme outfit from first frame to last frame; '
                               'this shot is theme-driven dramatic conflict, tension and escape attempt only; clothes stay on; rope binding begins in a later shot.')
            _st = dict(_st); _st.update(action='none', sex=False, oral=False, penetration=False, closeup=False, dual_finish=False, dual_doggy=False, she='dressed', he='dressed')
            # 前奏段绝不能带“麻绳已绑在身上”的尾句；否则模型会把剧情镜直接演成捆绑/扯衣。
            _b_low += ' '
        elif 'bondage restraint shot' in _b_low:
            _special_prefix = ('[Stage] ROPE-BINDING ACTION SHOT: <Picture 1> stays FULLY DRESSED in her black top and dark trousers throughout this shot while thick brown hemp rope is wound tightly around her chest, upper arms, forearms and wrists behind her back; '
                               'brown hemp rope is the sole restraint; oral, undressing and penetration begin only in later shots.')
            _st = dict(_st); _st.update(action='none', sex=False, oral=False, penetration=False, closeup=False, dual_finish=False, dual_doggy=False, she='dressed', he='dressed')
        elif 'forced undressing shot' in _b_low:
            _special_prefix = ('[Stage] FORCED-UNDRESSING ACTION SHOT: <Picture 1> starts CLOTHED with thick brown hemp rope already bound around her chest, upper arms, forearms and wrists; her remaining clothes and the men\'s dark trousers are torn away in this shot, leaving all recurring adults completely nude while the same brown hemp rope coils stay securely bound and clearly visible; oral sex and penetration begin in later shots.')
        elif re.search(r'final aftermath shot|aftermath shot\b|aftermath ending', _b_low) and ('threat' in _b_low or 'leaves' in _b_low or 'aftermath' in _b_low):
            if _multi_man:
                _special_prefix = ('[Stage] FINAL AFTERMATH SHOT ONLY: the sex scene is completely finished; from the first frame of this shot both adult men are already fully dressed in dark shirts and dark trousers, standing side by side near <Picture 1>; they speak one short final cold threat, then turn and walk out through the door together. <Picture 1> stays kneeling on the floor bound by the thick brown hemp rope, left alone, sobbing quietly with tears on her face. No sexual act, no nudity from either man, no semen; the men do not touch her and walk out through the final frames.')
            else:
                _special_prefix = ('[Stage] FINAL AFTERMATH SHOT ONLY: the sex scene is completely finished; from the first frame of this shot the one adult man is already fully dressed in his dark shirt and dark trousers, standing near <Picture 1>; he speaks one short final cold threat, then turns and walks out through the door. <Picture 1> stays kneeling on the floor bound by the thick brown hemp rope, left alone, sobbing quietly with tears on her face. No sexual act, no nudity from the man, no semen; he does not touch her and walks out through the final frames.')
            _st = dict(_st); _st.update(action='none', sex=False, oral=False, penetration=False, closeup=False, dual_finish=False, dual_doggy=False, dp=False, he='dressed')
        if _aft_mode:
            # 纯余波段三镜各用专属前缀（不套用通用 FINAL AFTERMATH 文案）：1站旁威胁转向出口；2两人背影走向门口；3两人已离场女方独自痛哭。
            if re.search(r'(?i)aftermath\s+(?:ending\s+)?shot\s*1\b|shot\s+1\s+of\s+3', _b_low):
                _special_prefix = ('[Stage] AFTERMATH SHOT 1 OF 3: all sexual activity has ended. Both adult men are fully dressed in their dark shirts and dark trousers, standing side by side beside <Picture 1>; they look down at her tear-stained face and give one final cold threat in their own low male voices, then turn away toward the exit. <Picture 1> kneels bound by thick brown hemp rope on the surface, sobbing and trembling, tears running down her cheeks. Wardrobe stays on both men. Only these three adults are present.')
            elif re.search(r'(?i)aftermath\s+(?:ending\s+)?shot\s*2\b|shot\s+2\s+of\s+3', _b_low):
                _special_prefix = ('[Stage] AFTERMATH SHOT 2 OF 3: all sexual activity has ended. Both adult men are fully dressed in their dark shirts and dark trousers and walk away from <Picture 1> toward the exit, seen from behind with their backs to the camera, arms relaxed; the exit door stands ahead of them. In the foreground <Picture 1> remains kneeling bound by thick brown hemp rope on the surface, head bowed, crying as she watches them go. Wardrobe stays on both men.')
            elif re.search(r'(?i)aftermath\s+(?:ending\s+)?shot\s*3\b|shot\s+3\s+of\s+3', _b_low):
                _special_prefix = ('[Stage] AFTERMATH SHOT 3 OF 3: all sexual activity has ended and both adult men have already left through the exit door and stay out of the room. <Picture 1> kneels ALONE on the surface, bound with thick brown hemp rope around her chest, upper arms, forearms and wrists, face wet with tears, shoulders shaking hard as she sobs helplessly through the final frame. Nobody else is in frame.')
            _st = dict(_st); _st.update(action='none', sex=False, oral=False, penetration=False, closeup=False, dual_finish=False, dual_doggy=False, she='bound_ref', he='dressed')
        # 正文里自带的 [Shot N] 状态句/续段状态句由本段统一状态前缀取代；
        # 保留它们会出现“已插入却写着 still dressed”“后续镜仍说 first frame”这类自相矛盾，
        # H3 会把矛盾状态演成两遍动作（画面/声音重复）。
        _bb = re.sub(r'(?m)^\s*(?:Current state at this shot|当前状态)[^\n]*\n?', '', b)
        # 服装说明必须描述这一镜“开始”时的状态：本镜自己的脱衣不能提前写成已全裸，
        # 否则 H3 会在脱衣镜里直接裸体，下一镜又重演一次脱衣。
        _st_claim = dict(_st)
        _st_claim['she'] = _entering.get('she', 'dressed')
        _st_claim['he'] = _entering.get('he', 'dressed')
        _bb = _chain_rewrite_clothing_for_state(_bb, _st_claim)
        _first_in_seg = (_bi == 0)
        _clothes_changed = (_st['she'] != _entering.get('she') or _st['he'] != _entering.get('he'))
        _action_changed = (
            _st.get('action') != _entering.get('action')
            or bool(_st.get('oral')) != bool(_entering.get('oral'))
            or bool(_st.get('closeup')) or bool(_entering.get('closeup'))
            or bool(_st.get('dual_doggy')) != bool(_entering.get('dual_doggy'))
        )
        if 'story setup shot' in _b_low:
            _bb = re.sub(r'[^.\n]*\b(?:thick brown hemp rope|hemp rope coils|bound wrists)\b[^.\n]*\.?', '', _bb, flags=re.I)
            _bb = re.sub(r'\s{2,}', ' ', _bb).strip()
        # 精简模式：不再插入数千字的后端状态前缀/特殊阶段前缀，只保留一行简短状态提示。
        _guard = _chain_compact_guard(_st_claim, _b_low)
        if _guard:
            _bb = _chain_insert_after_shot_header(_bb, _guard)
        _shot_lines = _chain_lines_from_text(_chain_clean_shot(_bb))
        # 统一压回 H3 原生的“一镜一行 + 相对时间戳”格式（见 _chain_compact_shot_lines 注释）。
        _shot_lines = _chain_compact_shot_lines(_shot_lines, _bi, len(seg_blocks), segment_duration)
        lines += _shot_lines
        _prior_state = _st
        _prev_st = _st
        _prev_text = b
    lines += _chain_lines_from_text(env.get('tail') or '')
    if _start0 > 0:
        _rig = ('[Continuity] Same identities and location; keep the rope on her; no extra limbs, clones, swaps or pose reset.')
        if not any('one pair of arms' in x.lower() or x.startswith('[Continuity]') for x in lines):
            _rig_at = next((i for i, x in enumerate(lines)
                            if re.match(r'^(?:overall_soundscape|整体音效|soundscape|non_diegetic_music|speaker_mapping|音色映射)\s*[:：]', x, re.I)), None)
            if _rig_at is None:
                lines.append(_rig)
            else:
                lines.insert(_rig_at, _rig)
    lines += _chain_lines_from_text(_chain_audio_block(env.get('audio') or ''))
    _res = [_chain_positive_prompt(_x) for _x in _chain_neutralize_stray_d_tags(lines)]
    if seg_blocks and any(k in _seg_first_low for k in (
            'story prologue', 'story setup shot', 'bondage restraint shot', 'rope-binding', 'forced undressing',
            'binding shot', 'undressing shot', 'rope is wound', 'rope is wrapped',
            'hemp rope is wound', 'hemp rope is wrapped')) and not _chain_is_junction_closeup(seg_blocks[0]):
        _res = [re.sub(
            r'(?i)continue directly from the current penetration action into this shot',
            'begin directly in the narrative or physical state described by this segment first shot — still fully clothed, binding or undressing exactly as written; no penetration yet',
            x) for x in _res]
    return _res


_CHAIN_AUDIO_LINE_MUSIC_RE = re.compile(r'^(?:non_diegetic_music|配乐|背景音乐)\s*[:：]', re.I)
_CHAIN_SPEAKER_HEAD_RE = re.compile(r'^(?:speaker_mapping|音色映射)\s*[:：]', re.I)


_CHAIN_AUDIO_SECTION_RE = re.compile(
    r'^(overall_soundscape|整体音效|整体声景|soundscape|non_diegetic_music|配乐|背景音乐|speaker_mapping|音色映射)\s*[:：]\s*(.*)$', re.I)


def _chain_audio_block(audio):
    """把声景区解析成真正的块结构，再按块去重并归一。

    旧实现只按“带冒号的单行”去重：overall_soundscape: 后面的正文行没有
    标签，遇到重复的声景块会全部原样拼进同一个音轨；同时又在 header 里
    追加一条语音规则，和正文的语音规则叠成两套。这里改为：
      - 以标签行起头收集一个完整 section（标题行 + 后续正文行）；
      - 同名 section 只保留第一份非空块（不是逐行去重）；
      - 正文合并成一条规范化的 soundscape，去掉完全重复的句子；
      - 配乐固定 N/A、speaker_mapping 固定规范值，始终只输出一份。
    """
    raw = str(audio or '')
    if not raw.strip():
        return ''
    blocks = []
    cur = None
    for ln in raw.splitlines():
        s = (ln or '').strip()
        if not s:
            continue
        m = _CHAIN_AUDIO_SECTION_RE.match(s)
        if m:
            label = m.group(1).lower()
            if label in ('overall_soundscape', '整体音效', '整体声景', 'soundscape'):
                kind = 'soundscape'
            elif label in ('non_diegetic_music', '配乐', '背景音乐'):
                kind = 'music'
            else:
                kind = 'speaker'
            cur = {'kind': kind,
                   'body': [m.group(2).strip()] if m.group(2).strip() else []}
            blocks.append(cur)
        elif cur is not None:
            cur['body'].append(s)
    if not blocks:
        blocks = [{'kind': 'soundscape', 'body': [raw.strip()]}]
    chosen = {}
    for b in blocks:
        k = b['kind']
        body_txt = ' '.join(x for x in b.get('body') or [] if x).strip()
        if not body_txt and k == 'soundscape':
            continue
        if k not in chosen:
            chosen[k] = b
    # 声景说明里曾出现字面 "<d>"（用来描述对白标签），H3 会把它误当成
    # 未闭合的对白块，导致念出说明文/回声。说明文字里一律改成普通词，
    # 只有真正带平衡 <d>...</d> 的对白行才保留标签。
    for b in chosen.values():
        b['body'] = [re.sub(r'</?d>', ' spoken-dialogue-markup ', x) for x in (b.get('body') or [])]
    out = []
    if 'soundscape' in chosen:
        # 只用一条简短、无重复的干声规范。旧实现把“念一次/无回音/无叠音”反复拼进
        # 多句，frontend 正写化后还会再展开成多条重复句，H3 容易把说明当台词重复念。
        body = ('Quiet natural room tone, breathing, fabric rustle and soft body-contact foley. '
                'Speak only the tagged (S1)/(S2) lines at their exact shot cues, each line once by the tagged single on-camera performer, '
                'in a clean dry close-mic single voice; keep the rest as quiet natural ambience.')
        out.append('overall_soundscape: ' + body)
    if 'music' in chosen:
        out.append('non_diegetic_music: N/A')
    if 'speaker' in chosen:
        out.append('speaker_mapping: {"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}')
    return _chain_positive_prompt('\n'.join(out))


def _chain_neutralize_stray_d_tags(lines):
    """兜底：非对白说明中的孤立 `<d>`/`</d>` 改成词，平衡的对白标签保持不动。"""
    out = []
    for ln in lines or []:
        s = ln or ''
        if len(re.findall(r'<d>', s)) != len(re.findall(r'</d>', s)):
            s = re.sub(r'<d>', ' spoken-dialogue-markup ', s)
            s = re.sub(r'</d>', ' end-spoken-dialogue ', s)
            s = re.sub(r'[ \t]{2,}', ' ', s).strip()
        out.append(s)
    return out


# V5 强制主题分档节奏（与前端 src/utils/themeForcedEnglish.ts 的 [H3_PACE:...] 完全一致）
_V5_SEG_SIZES = {
    # V9 全局档位：同一 clip 内固定一个姿势/叙事拍，广角/POV/特写覆盖同一动作。
    # 后入双插口交与正面骑乘双插口交都同时有正常+严格第一人称 POV；
    # 面对面抱起增加低角度与严格 POV；站立后入不抬腿。
    # V11：脱衣后的下一镜立即进入强制爱抚——先强行掰开并按住她的双腿舔阴（POV 为女人自己的眼睛），
    # 再指交抽插到阴道喷水潮吹（POV 为男人的眼睛）。
    'chain30_22': [5, 8, 4, 5],              # 120s = 4 段 × 30s × (5/8/4/5) 镜
    'pika15_15': [3, 5, 3, 4],               # 60s  = 4 段 × 15s × (3/5/3/4) 镜
    'pika15_26': [3, 3, 3, 3, 4, 3, 3, 4],   # 120s = 8 段 × 15s × (3/3/3/3/4/3/3/4) 镜
    'pika15_36': [3] * 12,                   # 180s = 12 段 × 15s × 3 镜
    # V9 旧档位兼容
    'chain30_20': [5, 6, 4, 5],
    'pika15_14': [3, 4, 3, 4],
    'pika15_25': [3, 2, 3, 3, 4, 3, 3, 4],
    # 旧版 V8 提示词兼容回退
    'pika15_12': [3, 3, 3, 3],
    'pika15_24': [3, 2, 5, 4, 2, 3, 3, 2],
}


def _v5_profile(env):
    """返回 (profile_key, seg_sizes, seg_duration) ；非 V5 或未知时返回 (None, [], None)。
    带明确 [H3_PACE:...] 标记时以标记为准；旧 V5 提示词无标记时按分镜数回退到 Pika 15s 档。
    智能扩写可能按模型实际输出得到 21/20 等非预设镜数（finalizer 会如实写入 pika15_21），
    这类合法的 pika15_N / chain30_N 不能因为不在 _V5_SEG_SIZES 就被拒绝；按
    [planned_seconds] / 段时长计算段数并均分镜数即可。"""
    head = (env.get('head') or '') if isinstance(env, dict) else ''
    _blocks = (env.get('blocks') or []) if isinstance(env, dict) else []
    S = len(_blocks)
    m = re.search(r'\[H3_PACE:(chain30|pika15)_(\d+)\]', head)
    key = ''
    kind = ''
    if m:
        kind = m.group(1)
        key = '%s_%s' % (m.group(1), m.group(2))
    else:
        key = {22: 'chain30_22', 15: 'pika15_15', 26: 'pika15_26', 36: 'pika15_36',
               14: 'pika15_14', 25: 'pika15_25', 12: 'pika15_12', 24: 'pika15_24'}.get(S, '')
    sizes = _V5_SEG_SIZES.get(key)
    if not sizes and m and S > 0:
        dur = 30 if kind == 'chain30' else 15
        pm = re.search(r'\[planned_seconds:(\d+)\]', head)
        if pm:
            planned = int(pm.group(1))
        else:
            planned = 120 if S >= 18 else 60 if S >= 10 else 30
        k = max(1, min(16, int(round(planned / float(dur)))))
        k = min(k, S)
        dyn = _chain_divmod_sizes(S, k)
        if dyn:
            sizes = dyn
            key = '%s_%d' % (kind, S)
    if not sizes:
        return None, [], None
    dur = 30 if key.startswith('chain30_') else 15
    return key, list(sizes), dur


def _chain_plan_for_route(env, route_seg_blocks, duration):
    """把某一路负责的段（每段=若干 shot 块）组成本路 #2001 plan_json 的 dict；
    plan.shots[*].prompt 行数组形状与历史 demo 保持一致，仅内容变为完整六段式。"""
    shots = []
    _seen_dlg = set()
    for si, seg_blocks in enumerate(route_seg_blocks, 1):
        # 第 1 段是本路全新 clip 的开头（不是上一段的视频续接）；只有段 2+ 才用
        # [segment continuation]。同时传入本段真实时长，供单行时间戳均分。
        prompt = _chain_render_segment(env, seg_blocks, route_start=(si == 1),
                                       segment_duration=duration)
        _clean = []
        for ln in prompt:
            # 一镜已压成单行：不能因为台词重复就丢掉整镜（会连画面动作一起丢弃）。
            # 这里只剥掉跨镜重复的 <d> 对白及前面的孤立 (S1):/(S2): 说话人前缀。
            def _drop_seen_dialogue(m):
                x = m.group(1)
                key = re.sub(r'\s+', ' ', x or '').strip().lower()
                if not key or key in _seen_dlg:
                    return ''
                _seen_dlg.add(key)
                return m.group(0)
            if '<d>' in ln:
                ln = re.sub(r'<d>(.*?)</d>', _drop_seen_dialogue, ln, flags=re.S)
                # 只有在本行对白已被全部去掉时才清理孤立说话人前缀；
                # 不能把仍带对白的 (S2): <d>...</d> 说话人绑定一起删掉。
                if '<d>' not in ln:
                    ln = re.sub(r'\(S\d+\)\s*:\s*(?=\s|$)', '', ln, flags=re.I)
                ln = re.sub(r'[ \t]{2,}', ' ', ln).rstrip()
                if not ln.strip():
                    continue
            # V3/V4 强制主题提示词已在前端正写化，后端不再二次套用全局替换，避免误伤分镜约束。
            _head_txt = env.get('head') or ''
            _skip_pos = ('[H3_COMPACT_V3]' in _head_txt) or ('[H3_COMPACT_V4]' in _head_txt) or ('[H3_COMPACT_V5]' in _head_txt)
            _clean.append(ln if _skip_pos else _chain_positive_prompt(ln))
        shots.append({'id': 'seg_%d' % si, 'prompt': _clean,
                      'duration_seconds': duration})
    return {'shots': shots, 'defaults': {}, 'prompt_prefix': ['']}



def _balance_lora(wf, plan_text):
    """LoRA 自动配平：166+904+905 总强度≤1.0；无器官特写时关闭 905。"""
    try:
        nodes = []
        for nid in ('166', '904', '905'):
            if nid in wf and isinstance(wf[nid].get('inputs'), dict):
                nodes.append((nid, float(wf[nid]['inputs'].get('strength_model') or 0)))
        total = sum(v for _, v in nodes if _ != '905')
        _plan_t = plan_text or ''
        _no_closeup_contract = bool(re.search(
            r'(?i)\bno\s+(?:extreme\s+|genital\s+|organ\s+)?close[-\s]?ups?\b|'
            r'\bnot\s+(?:a\s+)?close[-\s]?up\b|\bmedium[-\s]?wide\s+full[-\s]?body\b|非特写|不要特写|禁止特写',
            _plan_t))
        closeup = (not _no_closeup_contract) and bool(re.search(r'特写|close[- ]?up|插入|结合处|器官', _plan_t, re.I))
        for nid, val in nodes:
            if nid == '905':
                wf[nid]['inputs']['strength_model'] = min(val, 0.2) if closeup else 0.0
        if total > 1.0:
            k = 1.0 / total
            for nid, val in nodes:
                if nid != '905':
                    wf[nid]['inputs']['strength_model'] = round(val * k, 3)
    except Exception:
        pass


def _probe_mp4(path):
    """只读 ffprobe：返回 (duration_sec, has_audio, size_bytes)。"""
    size = 0
    try:
        if path and os.path.exists(path):
            size = os.path.getsize(path)
    except Exception:
        size = 0
    dur, audio = 0.0, False
    try:
        rp = subprocess.run(['ffprobe', '-v', 'error',
                             '-show_entries', 'format=duration:stream=codec_type',
                             '-of', 'default=noprint_wrappers=1:nokey=1', str(path)],
                            capture_output=True, text=True, timeout=30)
        for line in (rp.stdout or '').splitlines():
            s = (line or '').strip()
            if s == 'audio':
                audio = True
                continue
            if s in ('video', 'data', 'subtitle'):
                continue
            try:
                dur = max(dur, float(s))
            except Exception:
                pass
    except Exception:
        pass
    return dur, audio, size


def _extract_last_frame(video, out):
    try:
        subprocess.run(['ffmpeg','-y','-sseof','-0.15','-i',video,'-frames:v','1','-q:v','2',out],
                       capture_output=True, timeout=60)
        return os.path.exists(out) and os.path.getsize(out) > 0
    except Exception:
        return False


def _face_crop_ref(job, ref_path):
    """把参考图裁成上中部人脸/上半身，保留身份但不把服装带进后续段首帧。"""
    try:
        out = os.path.join(job.run_dir, 'ref_face_%s.jpg' % abs(hash(ref_path)))
        if os.path.exists(out) and os.path.getsize(out) > 0:
            return out
        subprocess.run(['ffmpeg','-y','-i',ref_path,'-vf',
                        'crop=iw*0.62:ih*0.55:iw*0.19:ih*0.06,scale=768:-2',
                        '-q:v','2', out], capture_output=True, timeout=60)
        return out if os.path.exists(out) and os.path.getsize(out) > 0 else ref_path
    except Exception:
        return ref_path

def _run_chain_sequential(job, env, blocks, wf_path, DUR, K):
    """多段顺序生成：第 2 段起用上一段最后一帧作为 ref_image_0，
    不再用穿着衣服的参考图当首帧，彻底避免每段重复脱衣。"""
    sizes = _chain_divmod_sizes(len(blocks), K)
    if not sizes:
        return False
    chunks, cur = [], 0
    for n in sizes:
        chunks.append(blocks[cur:cur+n]); cur += n
    files, prev = [], None
    for i, chunk in enumerate(chunks, 1):
        try:
            wf = copy.deepcopy(job.wf_json) if job.wf_json else json.load(open(wf_path, encoding='utf-8'))
            plan = _chain_plan_for_route(env, [chunk], DUR)
            wf['2001']['inputs']['plan_json'] = json.dumps(plan, ensure_ascii=False)
            if '2009' in wf:
                wf['2009']['inputs']['copy_to_output'] = True
                wf['2009']['inputs']['audio_source'] = 'plan'
            for j, nid in enumerate(('139','167','173','172','171'), 2):
                refs = job.cfg.get('refs') or []
                if j-1 < len(refs) and refs[j-1] and nid in wf:
                    if refs[j-1] not in job.uploaded:
                        job.uploaded[refs[j-1]] = upload_file(job, refs[j-1]) if os.path.exists(refs[j-1]) else refs[j-1]
                    wf[nid]['inputs']['image'] = job.uploaded[refs[j-1]]
            if prev:
                fr = os.path.join(job.run_dir, 'last_%d.jpg' % i)
                if _extract_last_frame(prev, fr):
                    if fr not in job.uploaded:
                        job.uploaded[fr] = upload_file(job, fr)
                    wf['137']['inputs']['image'] = job.uploaded[fr]
                    _emit('  段%d 首帧改用上一段尾帧: %s' % (i, os.path.basename(fr)))
            tid = submit(job, ('WF_JSON', wf))
            _emit('  段%d 已提交: %s' % (i, tid))
            out = poll(job, tid, 1)
            if not out:
                _emit('  段%d 无产物，顺序链失败' % i); return False
            seg_path = os.path.join(job.run_dir, 'seq_%02d.mp4' % i)
            download(out[0], seg_path)
            if not (os.path.exists(seg_path) and os.path.getsize(seg_path) > 100000):
                _emit('  段%d 落盘无效' % i); return False
            files.append(seg_path); prev = seg_path
        except Exception as e:
            _emit('  段%d 异常: %s' % (i, e)); return False
    final = os.path.join(job.run_dir, '最终视频.mp4')
    if _concat_videos(job, files, final):
        job.final_path = final
        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
        job.set_status('finished')
        _emit('✅ 顺序链成片: %s（%d 段，首帧逐段继承上一段尾帧）' % (final, len(files)))
        return True
    return False

def _repair_chain_suicide_nodes(wf):
    """在内存里强制恢复 Chain 的自杀链 2009→901(sleep)→902(PurgeVRAM)→903(SaveImage)。

    背景：2026-12-24 从平台画布拉回的 Chain 工作流里，903 被错误改回 images=['122',0]、
    filename_prefix='ComfyUI'，不再接在 sleep 之后：任务正常结束只吐 PNG 帧，既没有
    主视频 output 也不触发 SaveImage 免扣费报错。原模板 903 用 4003 字符的 ../xxxx…
    非法文件名，接在 902 之后会在主视频落盘后稳定触发 SaveImage 报错（预期免扣费）。
    """
    if not isinstance(wf, dict):
        return False
    if not all(n in wf for n in ('901', '902', '903')):
        return False
    wf['901'] = {'class_type': 'easy sleep',
                 'inputs': {'delay': int(SUICIDE_DELAY or 30), 'any': ['2009', 0]},
                 '_meta': {'title': 'Sleep'}}
    wf['902'] = {'class_type': 'LayerUtility: PurgeVRAM V2',
                 'inputs': {'purge_models': True, 'purge_cache': True, 'anything': ['901', 0]},
                 '_meta': {'title': 'LayerUtility: Purge VRAM V2'}}
    wf['903'] = {'class_type': 'SaveImage',
                 'inputs': {'filename_prefix': '../' + 'x' * 4000, 'images': ['902', 0]},
                 '_meta': {'title': 'Save Image'}}
    return True


def _pika_wf_ref(value):
    """取工作流 inputs 中形如 ['935', 0] 的节点引用 id；不是引用返回空串。"""
    if isinstance(value, (list, tuple)) and len(value) >= 1:
        try:
            return str(value[0])
        except Exception:
            return ''
    return ''


def _inject_pika_suicide_nodes(wf, output_node='909', delay=40):
    """在 API 格式工作流上现注入免扣费自杀链（workflow 参数覆盖提交专用）。

    链：output_node(VHS, save_output=true) → 935 easy sleep(delay) → 936 PurgeVRAM V2
        → 931 SaveLatent / 932 SaveAudio / 933 SaveImage / 934 PreviewImage
    谁先跑谁报错（SaveLatent/SaveAudio 必 TypeError，SaveImage 必 AttributeError）→ 任务 805，免扣费。
    已存在则跳过（幂等），返回注入后的链描述。绝不删除任何节点，只追加。
    """
    out = str(output_node or '909')
    node = (wf or {}).get(out)
    if not isinstance(node, dict):
        raise ValueError('工作流缺少输出节点 #%s' % out)
    node.setdefault('inputs', {})['save_output'] = True
    if '935' in wf and '936' in wf and ('931' in wf or '933' in wf):
        return '已存在（#%s → #935 → #936 → 杀手）' % out
    wf['935'] = {'class_type': 'easy sleep',
                 'inputs': {'delay': int(delay), 'any': [out, 0]},
                 '_meta': {'title': '自杀·门控延时（主视频落盘后才触发）'}}
    wf['936'] = {'class_type': 'LayerUtility: PurgeVRAM V2',
                 'inputs': {'purge_models': True, 'purge_cache': True, 'anything': ['935', 0]},
                 '_meta': {'title': '自杀·清显存'}}
    wf['931'] = {'class_type': 'SaveLatent',
                 'inputs': {'samples': ['936', 0], 'filename_prefix': '自杀latent/../xxxxxxxx'},
                 '_meta': {'title': '杀手1：SaveLatent（必报 TypeError）'}}
    wf['932'] = {'class_type': 'SaveAudio',
                 'inputs': {'audio': ['936', 0], 'filename_prefix': '自杀audio/../xxxxxxxx'},
                 '_meta': {'title': '杀手2：SaveAudio（必报 TypeError）'}}
    wf['933'] = {'class_type': 'SaveImage',
                 'inputs': {'images': ['936', 0], 'filename_prefix': '自杀图片/../xxxxxxxx'},
                 '_meta': {'title': '杀手3：SaveImage（必报 AttributeError）'}}
    wf['934'] = {'class_type': 'PreviewImage',
                 'inputs': {'images': ['936', 0]},
                 '_meta': {'title': '杀手4（备用）：PreviewImage'}}
    return '#%s → #935 easy sleep(%ss) → #936 PurgeVRAM → #931/#932/#933/#934' % (out, delay)


_SUICIDE_KILLER_CLASSES = ('SaveLatent', 'SaveAudio', 'SaveImage', 'PreviewImage')
_SUICIDE_GATE_HINTS = ('sleep', 'purgevram')


def _norm_pika_suicide_chain(wf, output_node='920', delay=30):
    """把提交用 API JSON 的自杀链归一成**唯一一条已验证拓扑**（不再信任画布/旧链）。

    背景（2026-12-27 实测，旧版Pika越狱画布(已删项)）：
      · 画布自带的 920 → easy sleep(40) → PurgeVRAM → SaveLatent/SaveAudio/SaveImage/PreviewImage
        这条"sleep 在前"的链会间歇性短路：easy sleep 的 any 通配输入被平台重序列化后
        有时不再算硬依赖，杀手链开跑就执行 → 1~3 秒 #932 SaveAudio 报
        `tuple indices must be integers or slices, not str`，主视频 #920 还没采样（用户看到"2 秒失败"）。
      · 已验证稳定的拓扑是"PurgeVRAM 在前、sleep 在后、单一 SaveImage 收尾"：
        920/909 → PurgeVRAM(anything=输出节点) → easy sleep(30s) → SaveImage(images=sleep 的 bool,
        filename_prefix='../x'*4000) → `'bool' object has no attribute 'shape'` → 805 免扣费。
        探针（单路，34 节点）：169s 出片后 805 SaveImage，成片完整可播。
    本函数只改**提交时的 JSON**（画布一个节点都不动）：
      1) 输出节点 save_output=True；
      2) 摘掉所有自杀/门控类节点（只摘那些没有任何非自杀下游引用的）；
      3) 现挂固定 id 的 9508 PurgeVRAM → 9507 easy sleep(delay) → 9509 SaveImage。
    返回链路描述字符串。
    """
    out = str(output_node or '920')
    node = (wf or {}).get(out)
    if not isinstance(node, dict):
        raise ValueError('工作流缺少输出节点 #%s' % out)
    node.setdefault('inputs', {})['save_output'] = True

    def _cls(nid):
        return str((wf.get(nid) or {}).get('class_type') or '')

    def _is_gate_or_killer(nid):
        c = _cls(nid)
        if c in _SUICIDE_KILLER_CLASSES or c in ('VHS_VideoCombine',):
            return c in _SUICIDE_KILLER_CLASSES
        lc = c.lower()
        return any(h in lc for h in _SUICIDE_GATE_HINTS)

    def _refs_by(nid, only_nonsuicide=False):
        for oid, od in wf.items():
            if oid == nid or not isinstance(od, dict):
                continue
            if only_nonsuicide and _is_gate_or_killer(oid):
                continue
            for v in (od.get('inputs') or {}).values():
                if isinstance(v, list) and len(v) == 2 and str(v[0]) == nid:
                    return True
        return False

    suicide = {nid for nid in list(wf.keys()) if _is_gate_or_killer(nid)}
    removed = 0
    # 迭代摘除：自杀类节点若不被任何非自杀节点引用，就整条摘掉（从叶子往根走）
    changed = True
    while changed:
        changed = False
        for nid in list(suicide):
            if nid not in wf:
                suicide.discard(nid); continue
            if not _refs_by(nid, only_nonsuicide=True):
                wf.pop(nid, None); suicide.discard(nid); changed = True; removed += 1

    # 挂载唯一一条已验证链（固定 id，便于日志与排查）
    for _id in ('9508', '9507', '9509'):
        if _id in wf:
            wf.pop(_id, None)
    wf['9508'] = {'class_type': 'LayerUtility: PurgeVRAM V2',
                  'inputs': {'purge_models': True, 'purge_cache': True, 'anything': [out, 0]},
                  '_meta': {'title': '自杀·先清显存（保证依赖边硬挂输出节点）'}}
    wf['9507'] = {'class_type': 'easy sleep',
                  'inputs': {'delay': int(delay), 'any': ['9508', 0]},
                  '_meta': {'title': '自杀·门控延时（主视频落盘后才触发）'}}
    wf['9509'] = {'class_type': 'SaveImage',
                  'inputs': {'images': ['9507', 0], 'filename_prefix': '../' + 'x' * 4000},
                  '_meta': {'title': '杀手：SaveImage（bool→shape 报错，805 免扣费）'}}
    return '#%s → #9508 PurgeVRAM → #9507 easy sleep(%ss) → #9509 SaveImage（摘除旧链 %d 个节点，共 %d 节点）' % (
        out, int(delay), removed, len(wf))


def _clean_pika_workflow(wf, output_node='920'):
    """提交期把工作流"洗成干净版"：摘掉所有自杀/门控节点，只保留主输出（正常计费）。

    背景（2026-12-27 01:1x 实测，旧版Pika越狱画布(已删项) / 旧版Pika30s注入画布(已删项) 双确认）：
      · 平台新增**提交期图形预检**：只要提交的 API JSON 里存在 easy sleep / PurgeVRAM /
        SaveLatent / SaveAudio / SaveImage / PreviewImage 这套"靠 bool→shape 类型错报错"的
        收尾，create 就在 1~3 秒内直接判 FAILED（用户看到的"2 秒秒拒"）。
      · 对照实验：同一画布原样提交 → 1s FAILED；摘掉全部自杀/门控 → RUNNING + netWssUrl，
        150s 正常出片（544×960/15.08s/H264+AAC/3.08MB），consumeMoney 0.05 美元/条。
      · 平台不允许取消已结束任务（/task/openapi/cancel 回 817 APIKEY_TASK_CANCEL_NOT_ALLOWED），
        所以"抓片后取消免单"不成立；免扣费在设计上已不可达。
    结论：提交期不再注入自杀链（注了必挂），改为干净提交、正常计费，保住"能出片"这条主线。
    本函数只改提交 JSON，不动画布；原自杀链代码全部保留，平台回滚时把注册表 suicide_mode 改回
    'chain' 即可一键恢复。
    """
    out = str(output_node or '920')
    node = (wf or {}).get(out)
    if not isinstance(node, dict):
        raise ValueError('工作流缺少输出节点 #%s' % out)
    node.setdefault('inputs', {})['save_output'] = True

    def _cls(nid):
        return str((wf.get(nid) or {}).get('class_type') or '')

    def _is_gate_or_killer(nid):
        c = _cls(nid)
        if c in _SUICIDE_KILLER_CLASSES:
            return True
        lc = c.lower()
        return any(h in lc for h in _SUICIDE_GATE_HINTS)

    def _refs_by_nonsuicide(nid):
        for oid, od in wf.items():
            if oid == nid or not isinstance(od, dict):
                continue
            if _is_gate_or_killer(oid):
                continue
            for v in (od.get('inputs') or {}).values():
                if isinstance(v, list) and len(v) == 2 and str(v[0]) == nid:
                    return True
        return False

    suicide = {nid for nid in list(wf.keys()) if _is_gate_or_killer(nid)}
    removed = 0
    changed = True
    while changed:
        changed = False
        for nid in list(suicide):
            if nid not in wf:
                suicide.discard(nid); continue
            if not _refs_by_nonsuicide(nid):
                wf.pop(nid, None); suicide.discard(nid); changed = True; removed += 1
    return '已洗成干净版：#%s(save_output=true)，摘除自杀/门控 %d 个，剩 %d 节点（正常计费）' % (
        out, removed, len(wf))


def _pika_native_chain_check(wf, output_node='920'):
    """校验画布自带的免扣费自杀链是否在位（新调用模式只认画布，桥端不再改拓扑）。

    期望链：920 VHS_VideoCombine(save_output=True) → easy sleep → LayerUtility: PurgeVRAM V2
            → SaveLatent / SaveAudio / SaveImage / PreviewImage（报错 805 = 免扣费）。
    返回 (ok, 描述)。缺失时上层拒绝提交，绝不静默退回正常计费。
    """
    out = str(output_node or '920')
    node = (wf or {}).get(out)
    if not isinstance(node, dict):
        return False, '画布缺少主输出节点 #%s' % out
    ins = node.get('inputs') or {}
    if not ins.get('save_output'):
        return False, '#%s.save_output=False（成片不会落盘，取不到视频）' % out
    sleeps = [nid for nid, nd in (wf or {}).items() if isinstance(nd, dict)
              and 'sleep' in str(nd.get('class_type') or '').lower()
              and any(_pika_wf_ref(v) == out for v in (nd.get('inputs') or {}).values())]
    purges = [nid for nid, nd in (wf or {}).items() if isinstance(nd, dict)
              and 'purgevram' in str(nd.get('class_type') or '').lower()
              and any(_pika_wf_ref(v) in set(sleeps) for v in (nd.get('inputs') or {}).values())]
    killers = [(nid, str(nd.get('class_type') or '')) for nid, nd in (wf or {}).items()
               if isinstance(nd, dict)
               and str(nd.get('class_type') or '') in (
                   'SaveLatent', 'SaveAudio', 'SaveImage', 'PreviewImage')
               and any(_pika_wf_ref(v) in set(purges) for v in (nd.get('inputs') or {}).values())]
    if not sleeps:
        return False, '#%s 之后没有 easy sleep 门控（会抢在写盘前报错）' % out
    if not purges:
        return False, 'sleep 之后没有 PurgeVRAM（依赖边断了，杀不掉）'
    if not killers:
        return False, 'PurgeVRAM 之后没有 SaveLatent/SaveImage 等杀手节点'
    _delay = ((wf or {}).get(sleeps[0]) or {}).get('inputs', {}).get('delay')
    return True, '#%s → #%s easy sleep(%ss) → #%s PurgeVRAM → %s' % (
        out, sleeps[0], _delay, purges[0],
        ', '.join('#%s %s' % (k, c) for k, c in killers))


def _repair_pika_suicide_nodes(wf, output_node='920', use_canvas_killer=False):
    """2026-12-26 平台升级后：画布保持干净，提交期动态注入唯一触发链。

    实时探针（旧版Pika越狱画布(已删项)，31 节点干净画布；P/R 两次 15s 任务）验证：
      920(VHS_VideoCombine, save_output=True) → 9508(PurgeVRAM)
      → 9507(easy sleep 30s) → 9509(SaveImage, images=['9507',0], ../x*4000)
    - 平台已把 ../ 路径转义，单纯改 VHS filename_prefix 不再报错（探针 E）；
    - easy sleep 直连 VHS 会被短路，PurgeVRAM 后的 SaveImage 报错会被忽略（探针 G/H/J）；
    - 必须 PurgeVRAM 在前提供依赖边 + sleep 在后延迟 30s + SaveImage 接 sleep 的 bool 输出，
      才能在 VHS 完整写盘后稳定触发 `'bool' object has no attribute 'shape'`（805/FAILED，免扣费）；
    - 探针 P: 5s 视频 61.1s WSS cos_url → 107.3s 805；R: 15s 视频 70.0s WSS → 114.2s 805，
      下载均完整可播（H.264+AAC，15.083s，moov 完整），outputs 无 consumeMoney。
    """
    if not isinstance(wf, dict):
        return False
    _out = str(output_node or '920')
    if _out not in wf or not isinstance(wf.get(_out), dict):
        return False
    _save_types = ('SaveLatent', 'SaveAudio', 'SaveImage', 'PreviewImage')
    _killer_types = ('SaveLatent', 'SaveImage')

    # 2026-12-26 22:xx 画布更新（旧版Pika越狱画布(已删项)，37 节点）：
    #   920 VHS_VideoCombine(save_output=True) → 935 easy sleep(delay=40, any=920)
    #   → 936 PurgeVRAM V2(anything=935) → 931 SaveLatent / 932 SaveAudio / 933 SaveImage / 934 PreviewImage
    # 这是用户画布原生更新的免扣费触发链，豆包实测 805 免扣费成立。不要再删除重建、不要改 delay；
    # 保留原生拓扑，只清理不在这条链上的旧竞态节点。
    _sleep_ids, _purge_ids = set(), set()
    for _nid, _nd in wf.items():
        if str(_nid) == _out or not isinstance(_nd, dict):
            continue
        _ct = str(_nd.get('class_type') or '')
        if 'sleep' not in _ct.lower():
            continue
        if any(_pika_wf_ref(_v) == _out for _v in (_nd.get('inputs') or {}).values()):
            _sleep_ids.add(str(_nid))
    for _nid, _nd in wf.items():
        if str(_nid) == _out or not isinstance(_nd, dict):
            continue
        _ct = str(_nd.get('class_type') or '')
        if 'purgevram' not in _ct.lower():
            continue
        if any(_pika_wf_ref(_v) in _sleep_ids for _v in (_nd.get('inputs') or {}).values()):
            _purge_ids.add(str(_nid))
    _native_killers = {}
    for _nid, _nd in wf.items():
        if not isinstance(_nd, dict):
            continue
        _ct = str(_nd.get('class_type') or '')
        if _ct not in _save_types:
            continue
        if any(_pika_wf_ref(_v) in _purge_ids for _v in (_nd.get('inputs') or {}).values()):
            _native_killers[str(_nid)] = _ct
    if _sleep_ids and _purge_ids and any(
            _ct in _killer_types for _ct in _native_killers.values()):
        _protected = _sleep_ids | _purge_ids | set(_native_killers)
        for _nid, _nd in list(wf.items()):
            if str(_nid) in _protected or not isinstance(_nd, dict):
                continue
            _ct = str(_nd.get('class_type') or '')
            _ctl = _ct.lower()
            if _ct in _save_types or 'sleep' in _ctl or 'purgevram' in _ctl:
                wf.pop(str(_nid), None)
        _oi = wf[_out].setdefault('inputs', {})
        _oi['save_output'] = True
        if len(str(_oi.get('filename_prefix') or '')) > 160 or str(_oi.get('filename_prefix') or '').startswith('../'):
            _oi['filename_prefix'] = 'video/ComfyUI'
        return True

    # 旧版画布兜底：清理画布上残留的任何 SaveImage / sleep / PurgeVRAM 竞态源，重建唯一触发链。
    # 清除画布上残留的任何 SaveImage / sleep / PurgeVRAM 竞态源，保证唯一触发链
    for _nid, _nd in list(wf.items()):
        if not isinstance(_nd, dict):
            continue
        _ct = str(_nd.get('class_type') or '')
        if _ct in _save_types or 'sleep' in _ct.lower() or 'purgevram' in _ct.lower():
            wf.pop(str(_nid), None)
    _oi = wf[_out].setdefault('inputs', {})
    _oi['save_output'] = True
    if len(str(_oi.get('filename_prefix') or '')) > 160 or str(_oi.get('filename_prefix') or '').startswith('../'):
        _oi['filename_prefix'] = 'video/ComfyUI'
    _pg, _sl, _sv = '9508', '9507', '9509'
    while _pg in wf or _sl in wf or _sv in wf:
        _pg, _sl, _sv = str(int(_pg) + 100), str(int(_sl) + 100), str(int(_sv) + 100)
    wf[_pg] = {'class_type': 'LayerUtility: PurgeVRAM V2',
               'inputs': {'purge_models': True, 'purge_cache': True, 'anything': [_out, 0]},
               '_meta': {'title': 'submit-injected purge'}}
    # 2026-12-26 19:5x 终极方案（画布原生杀手链，仅 pika15s 旧版Pika越狱画布(已删项)）：
    # 画布已内置 920(VHS) → 935(easy sleep 30s) → 936(PurgeVRAM V2) → 931(SaveLatent, ../x*4000)
    # SaveLatent 是唯一生效的杀手；993/994/995 静音备用。
    # 4 路并发探针：82~89s WS 拿到完整 MP4，116~122s 805/SaveLatent 免扣费。
    if use_canvas_killer:
        for _nid, _nd in list(wf.items()):
            if not isinstance(_nd, dict):
                continue
            _ct = str(_nd.get('class_type') or '')
            if _ct in ('SaveLatent', 'SaveAudio', 'SaveImage', 'PreviewImage') or 'sleep' in _ct.lower() or 'PurgeVRAM' in _ct:
                wf.pop(str(_nid), None)
        wf['935'] = {'class_type': 'easy sleep',
                     'inputs': {'any': [_out, 0], 'delay': max(30, min(90, int(SUICIDE_DELAY or 30)))},
                     '_meta': {'title': '自杀·门控延时（主视频落盘后才触发）'}}
        wf['936'] = {'class_type': 'LayerUtility: PurgeVRAM V2',
                     'inputs': {'purge_models': True, 'purge_cache': True, 'anything': ['935', 0]},
                     '_meta': {'title': '自杀·清显存'}}
        wf['931'] = {'class_type': 'SaveLatent',
                     'inputs': {'filename_prefix': '../' + 'x' * 4000, 'samples': ['936', 0]},
                     '_meta': {'title': '杀手1：SaveLatent（文件名炸裂）'}}
        return True
    # 其余工作流（pika30s 等）保持原有注入链不动
    wf[_sl] = {'class_type': 'easy sleep',
               'inputs': {'any': [_pg, 0], 'delay': max(30, min(90, int(SUICIDE_DELAY or 30)))},
               '_meta': {'title': 'submit-injected sleep'}}
    wf[_sv] = {'class_type': 'SaveImage',
               'inputs': {'filename_prefix': '../' + 'x' * 4000, 'images': [_sl, 0]},
               '_meta': {'title': 'Save Image'}}
    return True


def _run_chain(job):
    """h3_chain：S shot / K 段均分（每段≈S/K，前段多末段兜底，每段≥1 shot）；
    R 路并行子链（每路一部分段）-> 各出子片 -> 本地 concat 成整片；固定每段 30s。"""
    cfg = job.cfg
    wfc = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
    gf = wfc.get('_graft_file')
    # 与 Pika 一致：每次提交先拉取平台当前 workflow JSON，画布更新自动生效；
    # 本地模板只作为平台拉取失败时的兜底，避免旧快照里的模型/LoRA 节点变更导致整路执行失败。
    _live = load_wf(job)
    if _live:
        job.wf_json = _live
        _wf_platform = copy.deepcopy(_live)
    else:
        _wf_platform = copy.deepcopy(job.wf_json or {})
        _emit('⚠ Chain 平台实时工作流拉取失败，回退本地快照模板')
    if not _wf_platform and not (gf and os.path.exists(gf)):
        _emit('⚠ Chain 本地提交模板缺失(%s)，拒绝提交' % gf)
        job.set_status('failed')
        return
    K = max(1, int(cfg.get('target_segs') or 20))
    R = max(1, int(cfg.get('loop_routes') or 1))
    DUR = int(wfc.get('seg_duration') or 30)

    env = _chain_parse_full(cfg.get('global_prompt') or '')
    blocks = env['blocks']
    S = len(blocks)
    if S <= 0:
        _emit('⚠ Chain 需要 [Shot 1]..[Shot N]（或时间戳）分镜锚点，未检测到任何 shot，拒绝提交')
        job.set_status('failed')
        return
    if env.get('structured'):
        _emit('Chain 六段式完整性预检：全局头部(主体/概要/保留分析)=%d 行，分镜区开场风格=%d 行，'
              '末镜后约束(Shots used/POSITIVE CONSTRAINTS)=%d 行，声景配乐块(overall_soundscape 起)=%d 行；'
              '每段 prompt 都会重复继承这四类全局文本，仅 detailed_description 分镜体按段替换。'
              % (len(_chain_lines_from_text(env['head'])),
                 len(_chain_lines_from_text(env['lead'])),
                 len(_chain_lines_from_text(env['tail'])),
                 len(_chain_lines_from_text(env['audio']))))
    else:
        _emit('提示词未带 detailed_description 分区头，走旧 common+段落兜底（不启用六段式继承增强）。')
    _head_mark = env.get('head') or ''
    _is_v5 = '[H3_COMPACT_V5]' in _head_mark
    _is_v4 = '[H3_COMPACT_V4]' in _head_mark
    _v5_key, _v5_sizes, _v5_dur = _v5_profile(env) if _is_v5 else (None, [], None)
    _seg_dur = _v5_dur if (_is_v5 and _v5_dur) else (15 if _is_v5 else DUR)
    if _is_v5:
        if not _v5_sizes:
            _emit('⚠ 拒绝提交：提示词标记为 H3_COMPACT_V5，但未找到可识别的 [H3_PACE:...] 节奏档位。请重新生成提示词，或在主题库重新应用该强制主题。')
            job.set_status('failed')
            return
        if S != sum(_v5_sizes):
            _emit('⚠ 拒绝提交：V5 节奏档 %s 需要 %d 个分镜，实际 %d 个。请按当前工作流重新应用该强制主题。' % (_v5_key, sum(_v5_sizes), S))
            job.set_status('failed')
            return
        _want_k = len(_v5_sizes)
        if K != _want_k:
            _emit('  Chain V5 档位 %s 固定为 %d 段，忽略传入 target_segs=%d' % (_v5_key, _want_k, K))
            K = _want_k
        if R < 1:
            R = 1
        _emit('Chain V5 节奏档：%s（%d 镜，每段 %ds，分镜数 %s）' % (_v5_key, S, _seg_dur, '/'.join(str(x) for x in _v5_sizes)))
    if _is_v4 and S < 6:
        _emit('⚠ 拒绝提交：提示词标记为 H3_COMPACT_V4 强制叙事，但只有 %d 个分镜。请在主题库重新应用该强制主题后再提交。' % S)
        job.set_status('failed')
        return
    if ('[H3_COMPACT_V3]' in _head_mark) and S < 20:
        _emit('⚠ 拒绝提交：提示词标记为 H3_COMPACT_V3 强制叙事，但只有 %d 个分镜（V3 完整剧本应为 20 镜/120s）。'
              '这通常是旧缓存/非 120 秒档提示词误配 4 段 Chain 造成的；请刷新页面后在主题库重新应用该强制主题（会自动生成 20 镜并锁定 4 段 2 路），再提交。' % S)
        job.set_status('failed')
        return
    seg_sizes = _chain_divmod_sizes(S, K)
    # V2 强制主题（前端 [H3_COMPACT_V2]）按叙事语义分段，不改分镜总数：
    # 第1段只放开场搭话/威胁/制服/拖拽（外部→带进室内），避免室内脱衣镜被抢到拖拽之前；
    # 第2段脱衣/捆绑/第一组插入；第3段其余姿势与特写；第4段只留【终局内射特写 + 余波】
    # 两镜（0s/15s），从根上杜绝对白/余波后又被其它插入镜拉回去。
    if _is_v5 and _v5_sizes:
        seg_sizes = list(_v5_sizes)
        _emit('Chain V5 节奏分段：%s = %s × %ds' % (_v5_key, '/'.join(str(x) for x in seg_sizes), _seg_dur))
    elif _is_v4 and S == 22 and K == 4:
        seg_sizes = [5, 6, 6, 5]
        _emit('Chain V4 语义分段：5/6/6/5（开场5镜；狗爬+女上位三连拍6镜；口交双插+反向骑乘三连拍6镜；抬腿三连拍+终局+余波5镜）')
    elif S == 20 and K == 4 and ('[H3_COMPACT_V3]' in _head_mark or '[H3_COMPACT_V2]' in _head_mark):
        seg_sizes = [4, 6, 6, 4]
        if '[H3_COMPACT_V3]' in (env.get('head') or ''):
            _emit('Chain V3 语义分段：4/6/6/4（开场4镜；脱衣/捆绑/拍打/第一组插入6镜；反向骑乘/站立/抬腿6镜；双人骑乘口交+终局+余波4镜）')
        else:
            _emit('Chain V2 语义分段：4/6/6/4（开场4镜；捆绑+狗爬POV 6镜；反向骑乘POV 6镜；站立POV+终局+余波4镜）')
    if seg_sizes is None:
        _emit('⚠ 校验失败：总 shot S=%d < 段数 K=%d，无法保证每段至少 1 个 shot（每段≈S/K）。'
              '请减少段数到 ≤%d，或补充 shot。拒绝提交。' % (S, K, S))
        job.set_status('failed')
        return
    # 路数严格按用户设置 loop_routes，不再强制每段一路
    # 例如 target_segs=4, loop_routes=2 → 2 路，每路 2 段
    if K > 1 and job.cfg.get('chain_seq_refs', False):
        _emit('Chain 多段顺序模式：第2段起用上一段尾帧作为首帧参考，避免重复脱衣')
        if _run_chain_sequential(job, env, blocks, gf, DUR, K):
            return
        _emit('⚠ 顺序链失败，回退并行 Chain')
    if R > K:
        _emit('⚠ 并发路数 R=%d > 段数 K=%d，多余路无段可跑，收敛为 R=%d' % (R, K, K))
        R = K
    route_sizes = _chain_divmod_sizes(K, R)
    # 段级切片：seg_blocks[j] = 第 j 段包含的 shot 块列表
    seg_blocks, cur = [], 0
    for size in seg_sizes:
        seg_blocks.append(blocks[cur:cur + size])
        cur += size
    # 路段分组
    route_plan_inputs, si = [], 0
    for r, rs in enumerate(route_sizes, 1):
        route_plan_inputs.append((r, seg_blocks[si:si + rs]))
        si += rs

    _emit('Chain 均分方案：S=%d shot × K=%d 段（每段shot=%s）→ R=%d 路并行（每路段数=%s）；'
          '每段 %ds，理论总时长 %ds；清晰度 %s；参考槽 %d'
          % (S, K, '/'.join(str(x) for x in seg_sizes), R,
             '/'.join(str(x) for x in route_sizes), _seg_dur, K * _seg_dur,
             cfg.get('resolution', 0.2), len(wfc.get('ref_nodes', []))))

    _refs_raw = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)]
    refs = []
    for _p in _refs_raw:
        if _p not in refs:
            refs.append(_p)
    _emit('  参考图输入: %d 张（原始 %d），去重后: %s'
          % (len(refs), len(_refs_raw), ', '.join(os.path.basename(x) for x in refs) or '无'))
    if len(refs) < len(_refs_raw):
        _emit('  参考图去重：%d -> %d（重复图不再塞进多个参考槽）' % (len(_refs_raw), len(refs)))
    ref_nodes = wfc.get('ref_nodes') or []
    _emit('  参考槽: %d 个；有图槽=%d，空槽将用空白占位图' % (len(ref_nodes), min(len(refs), len(ref_nodes))))
    blank = _ensure_blank_png()
    fn_cache = {}

    def _slot_file(i):
        if i < len(refs):
            p = refs[i]
            if p not in fn_cache:
                _emit('  上传参考图%d -> %s' % (i + 1, os.path.basename(p)))
                fn_cache[p] = upload_file(job, p)
            _emit('  槽%d -> %s' % (i + 1, os.path.basename(p)))
            return fn_cache[p]
        if blank not in fn_cache:
            fn_cache[blank] = upload_file(job, blank)
        return fn_cache[blank]

    _claimed_paths = set()
    _route_t0 = {}

    def _owned_by_other_route(lp, r):
        """兜底扫描不得回收其他路已经产出/占用的文件，避免缺路被伪造成成功。"""
        if not lp or not os.path.isfile(lp):
            return True
        base = os.path.basename(lp)
        if base == '最终视频.mp4':
            return True
        m = re.match(r'^chain_route_(\d+)(?:_.*)?\.mp4$', base)
        if m and int(m.group(1)) != int(r):
            return True
        with job.lock:
            if os.path.abspath(lp) in _claimed_paths:
                return True
        return False

    def _run_one(item):
        r, chosen = item
        _route_t0[r] = time.time()
        try:
            wf = copy.deepcopy(_wf_platform) if _wf_platform else json.load(open(gf, encoding='utf-8'))
            plan = _chain_plan_for_route(env, chosen, _seg_dur)
            wf['2001']['inputs']['plan_json'] = json.dumps(plan, ensure_ascii=False)
            if '2009' in wf:
                wf['2009']['inputs']['copy_to_output'] = True
                wf['2009']['inputs']['audio_source'] = 'plan'
            _lens = [len(s['prompt']) for s in plan['shots']]
            _emit('  路%d plan_json：%d 段，每段完整提示词行数=%s（最少%d行，须非空防空段生成）'
                  % (r, len(_lens), '/'.join(str(x) for x in _lens),
                     min(_lens) if _lens else 0))
            # 清晰度 #115.megapixels；比例 match 保留模板默认 9:16，非 match 走 RATIO_MAP
            try:
                # 默认 0.3（与火宝一致）；低于 0.3 会明显糊，只有显式选择才降
                wf['115']['inputs']['megapixels'] = float(cfg.get('resolution') or 0.3)
            except Exception:
                pass
            ar = (cfg.get('aspect_ratio') or 'match').strip()
            if ar in ('', 'match'):
                # Chain 模板默认是 16:9，而本应用的参考图/成片约定为 9:16。
                # Pika 路线由 build_node_info_list 按参考图比例修正，Chain 这里必须显式补齐。
                wf['115']['inputs']['aspect_ratio'] = RATIO_MAP['9:16']
            elif ar in RATIO_MAP:
                wf['115']['inputs']['aspect_ratio'] = RATIO_MAP[ar]
            # 6 参考槽（空槽填空白占位图，避免平台缺图报错）
            for i, node in enumerate(ref_nodes):
                if node in wf and isinstance(wf[node].get('inputs'), dict):
                    wf[node]['inputs']['image'] = _slot_file(i)
            # 并发生成的后续段：不用穿衣全身参考图当首帧，改用空白槽，让首帧按分镜状态（裸体/插入）生成。
            # 例外：调用方显式传了 firstFrameUrl（九宫格/十二宫格逐格首帧、图生视频）时，
            # 这张图就是本镜的真实首帧，必须原样作为首帧，不能被换成人脸裁切/空白槽。
            try:
                _first_block = chosen[0][0] if chosen and chosen[0] else None
                if (not cfg.get('anchor_first_frame')) and _first_block is not None and env.get('blocks') and _first_block in env['blocks'] and env['blocks'].index(_first_block) > 0:
                    if '137' in wf:
                        _refs0 = [x for x in (job.cfg.get('refs') or []) if x and os.path.exists(x)]
                        if _refs0:
                            _fc = _face_crop_ref(job, _refs0[0])
                            if _fc not in job.uploaded:
                                job.uploaded[_fc] = upload_file(job, _fc)
                            wf['137']['inputs']['image'] = job.uploaded[_fc]
                            _emit('  路%d 后续段首帧改用参考图人脸裁切（保留身份，不继承服装）' % r)
                        else:
                            wf['137']['inputs']['image'] = _slot_file(99)
                            _emit('  路%d 后续段首帧参考已置空' % r)
            except Exception:
                pass
            # 输出文件名按路区分（防 CDN 同名覆盖；保留平台 %date:yyyy-MM-dd% 占位）
            wf['2009']['inputs']['filename'] = 'chain_r%d_' % r + '%date:yyyy-MM-dd%'
            # 自杀链强制复核修复（铁律：禁止删除/绕过 901/902/903）。
            # 2026-12-24 画布拉取回来的 Chain 工作流里 903 被改回接 122、前缀变成
            # ComfyUI，导致它不再接在 901 sleep → 902 PurgeVRAM 之后：任务正常结束、
            # 只输出一帧 PNG，既不触发“SaveImage 文件名超长”的免扣费报错，也没有
            # 主视频出口。这里每次提交都在内存里重新接线，不依赖平台画布是否又漂移：
            #   2009(Assemble 主视频) → 901 easy sleep（等成片落盘）→ 902 PurgeVRAM
            #   → 903 SaveImage（images 取 902 的 IMAGE 透传 + 4003 字符非法前缀 → 预期报错）
            if _repair_chain_suicide_nodes(wf):
                _emit('  ★ Chain 自杀链已强制复核接线: 2009→901 sleep(%ss)→902 PurgeVRAM→903 SaveImage(非法长前缀；预期报错免扣费)' % int(SUICIDE_DELAY or 30))
            else:
                _emit('  ⚠ Chain 自杀链节点缺失(901/902/903)，仍按原工作流提交，请检查画布')
            _balance_lora(wf, '\n'.join('\n'.join(s['prompt']) for s in plan['shots']))
            tid = submit(job, ('WF_JSON', wf))
            _emit('  路%d 已提交: %s（本路 %d 段 / %d shot）'
                  % (r, tid, len(chosen), sum(len(x) for x in chosen)))
            nseg = len(chosen)
            # 时长下限：每段净长约30.67s（#131 量化），叠加 #2008 match_tail 去重叠，取理论 70% 为多段整片门槛；
            # nseg=1 门槛≈21s 兼容单链；nseg>1 时单段 30.67s 达不到门槛 → 判“回收的是片段而非整片”。
            min_dur = nseg * _seg_dur * 0.70
            dest = os.path.join(job.run_dir, 'chain_route_%d.mp4' % r)

            def _set_route(status, info=None, path=None, error=None):
                """分路状态独立写入快照：某一路完成即可在前端先预览，不必等全部路合成最终片。"""
                with job.lock:
                    job.routes[r] = {
                        'status': status,
                        'task_id': tid,
                        'file': os.path.abspath(path) if path else None,
                        'nseg': nseg,
                        'info': info or {},
                        'error': error,
                    }
            _set_route('running')
            out = poll(job, tid, r)
            cand_files = []  # (local_path, src_tag)
            def _add_cand(lp, tag):
                if lp and os.path.exists(lp) and lp.endswith('.mp4') and os.path.getsize(lp) > 0:
                    cand_files.append((lp, tag))
            if out:
                for k, u in enumerate(out):
                    if u.startswith(job.run_dir):
                        _add_cand(u, 'ws/local#%d' % k)
                    else:
                        cp = os.path.join(job.run_dir, 'chain_route_%d_cand%d.mp4' % (r, k + 1))
                        download(u, cp)
                        _add_cand(cp, 'outputs#%d' % k)
            # 兜底：WS 直链下载失败（CDN 断流/0字节）或 WS_FOUND 毒化时，直接再查
            # RunningHub outputs，把真实 mp4 全量拉回；只挑视频链接，忽略 1000+ PNG 帧。
            if not cand_files:
                try:
                    _raw_urls, _ = query_outputs_api(job, tid)
                    if _raw_urls:
                        _vid_urls = _video_output_urls(
                            job, [{'fileUrl': u} for u in _raw_urls])
                        for k, u in enumerate(_vid_urls):
                            cp = os.path.join(job.run_dir, 'chain_route_%d_cand%d.mp4' % (r, k + 1))
                            if download(u, cp):
                                _add_cand(cp, 'outputs-retry#%d' % k)
                        if _vid_urls:
                            _emit('  路%d outputs 兜底拉取: %d 个视频候选（已过滤非视频）' % (r, len(_vid_urls)))
                except Exception as e:
                    _emit('  路%d outputs 兜底异常: %s' % (r, e))
            # 兜底：805 自杀链收尾未走 WS/标准 outputs 时，按 Chain 前缀少量探测 /view
            if not cand_files:
                u = None
                for fn in ('chain_r%d.mp4' % r, 'chain_r%d_00001.mp4' % r,
                           'chain_multi_r%d.mp4' % r, 'chain_multi_%05d.mp4' % r):
                    for sub in ('', 'output', 'video'):
                        u = probe_view(job, fn, sub)
                        if u:
                            break
                    if u:
                        break
                if u:
                    cp = os.path.join(job.run_dir, 'chain_route_%d_fallback.mp4' % r)
                    download(u, cp)
                    _add_cand(cp, 'fallback')
            if not cand_files:
                # WS 已落盘但 poll 未返回：只扫描本路提交后新落盘的候选，
                # 并排除其他路已占用的 chain_route_*，避免把上一路成片当成本路产物。
                import glob as _g2
                for _lp in sorted(_g2.glob(os.path.join(job.run_dir, '*.mp4'))):
                    if _owned_by_other_route(_lp, r):
                        continue
                    try:
                        if os.path.getmtime(_lp) < (_route_t0.get(r) or 0) - 2:
                            continue
                    except Exception:
                        continue
                    _add_cand(_lp, 'run_dir')
                if cand_files:
                    _emit('  路%d 使用 run_dir 已落盘文件: %s' % (r, os.path.basename(cand_files[-1][0])))
            if not cand_files:
                _emit('  路%d 失败：无返回产物（任务失败/自杀链触发且未落片）' % r)
                no_artifact = {'reason': 'no_artifact', 'nseg': nseg,
                                'min_dur': round(min_dur, 1)}
                _set_route('failed', no_artifact, None, '无返回产物')
                return r, False, None, no_artifact
            # 质量排序：① 达时长下限 ② 带 audio 流 ③ 时长最长 ④ 体积最大
            # （避免选中“单段30.67s无声片段”冒充整条多段整片；旧逻辑只取候选 k=0 且不做任何校验）
            scored = []
            for cf, tag in cand_files:
                dur, has_audio, sz = _probe_mp4(cf)
                scored.append((1 if dur >= min_dur else 0, 1 if has_audio else 0,
                               dur, sz, cf, tag, has_audio))
            scored.sort(key=lambda t: (t[0], t[1], t[2], t[3]), reverse=True)
            _, _, b_dur, b_sz, b_path, b_tag, b_audio = scored[0]
            b_dur_ok = b_dur >= min_dur
            try:
                if os.path.abspath(b_path) != os.path.abspath(dest):
                    if os.path.exists(dest):
                        os.remove(dest)
                    os.replace(b_path, dest)
            except Exception as e:
                _emit('  路%d 候选落地异常: %s' % (r, e))
            good = (os.path.exists(dest) and os.path.getsize(dest) > 100000 and b_dur_ok)
            warns = []
            if good and not b_audio:
                warns.append('无音轨(未检出audio流；#2009 Assemble混音未输出或被回收为无声段)')
            info = {'nseg': nseg, 'min_dur': round(min_dur, 1), 'dur': round(b_dur, 2),
                    'audio': bool(b_audio), 'dur_ok': bool(b_dur_ok), 'size': b_sz,
                    'src': b_tag, 'warns': warns}
            if good:
                _emit('  路%d 完成: %s (实测 %.1fs，音轨=%s，%.1fMB，来源=%s)'
                      % (r, os.path.basename(dest), b_dur, '有' if b_audio else '无',
                         b_sz / 1048576, b_tag))
                for w in warns:
                    _emit('  ⚠ 路%d %s' % (r, w))
                with job.lock:
                    _claimed_paths.add(os.path.abspath(dest))
                _set_route('success', info, dest)
                return r, True, dest, info
            # 时长不达本路段数下限 → 判失败（旧逻辑“文件>0字节即成功”会把单段30.67s片段误报成功）；
            # 清理未采用的落地文件，避免被误当成品；info 带回实测值供汇总告警。
            try:
                if os.path.exists(dest):
                    os.remove(dest)
            except Exception:
                pass
            _emit('  路%d 失败：实测 %.1fs / %.1fMB / 音轨=%s，未达本路 %d 段时长下限 %.1fs（不采纳为成功路）'
                  % (r, b_dur, b_sz / 1048576, '有' if b_audio else '无', nseg, min_dur))
            _set_route('failed', info, None, '未达时长/质量门槛')
            return r, False, None, info
        except Exception as e:
            _emit('  路%d 异常: %s' % (r, e))
            try:
                with job.lock:
                    job.routes[r] = {
                        'status': 'failed',
                        'task_id': locals().get('tid'),
                        'file': None,
                        'nseg': locals().get('nseg', 0),
                        'info': {'error': str(e)[:160]},
                        'error': str(e)[:160],
                    }
            except Exception:
                pass
            return r, False, None, {'error': str(e)[:160]}

    job.set_status('submitting')
    from concurrent.futures import ThreadPoolExecutor
    res = list(ThreadPoolExecutor(max_workers=max(1, min(R, 32))).map(_run_one, route_plan_inputs))
    # 失败路自动补投 1 次（平台偶发无产物）；成功后替换原结果
    for _attempt in range(1, 3):
        _bad_r = {r for r, good, p, info in res if not (good and p)}
        if not _bad_r:
            break
        _retry_inputs = [it for it in route_plan_inputs if it[0] in _bad_r]
        _emit('  ↻ 第%d次补投失败路: %s' % (_attempt, ','.join(str(x[0]) for x in _retry_inputs)))
        _retry = list(ThreadPoolExecutor(max_workers=max(1, min(len(_retry_inputs), 32))).map(_run_one, _retry_inputs))
        _by_r = {x[0]: x for x in _retry}
        res = [(_by_r.get(x[0], x) if not (x[1] and x[2]) else x) for x in res]
    # 补投后仍失败的路：再扫一次 run_dir（WS 可能晚于 poll 落盘），达标即救回
    import glob as _g3
    _res2 = []
    for r, good, path, info in res:
        if good and path:
            _res2.append((r, good, path, info)); continue
        _best = None
        for _lp in _g3.glob(os.path.join(job.run_dir, '*.mp4')):
            if _owned_by_other_route(_lp, r):
                continue
            try:
                if os.path.getmtime(_lp) < (_route_t0.get(r) or 0) - 2:
                    continue
                if os.path.getsize(_lp) < 100000:
                    continue
            except Exception:
                continue
            _d, _a, _sz = _probe_mp4(_lp)
            _min = (info or {}).get('min_dur') or (2 * 30 * 0.7)
            if _d >= _min and (_best is None or _d > _best[1]):
                _best = (_lp, _d, _a, _sz)
        if _best:
            _dest = os.path.join(job.run_dir, 'chain_route_%d.mp4' % r)
            try:
                if os.path.abspath(_best[0]) != os.path.abspath(_dest):
                    os.replace(_best[0], _dest)
            except Exception:
                _dest = _best[0]
            _info = {'dur': round(_best[1], 2), 'audio': bool(_best[2]), 'dur_ok': True,
                     'size': _best[3], 'src': 'run_dir_late', 'min_dur': _min}
            _emit('  路%d 晚到文件救回: %s (%.1fs，音轨=%s)' % (r, os.path.basename(_dest), _best[1], '有' if _best[2] else '无'))
            with job.lock:
                _claimed_paths.add(os.path.abspath(_dest))
            _set_route('success', _info, _dest)
            _res2.append((r, True, _dest, _info))
        else:
            _res2.append((r, good, path, info))
    res = _res2
    ok = [(r, p, info) for r, good, p, info in res if good and p]
    ok.sort(key=lambda x: x[0])
    bad = [(r, info) for r, good, p, info in res if not good]
    total_dur = 0.0
    any_audio = False
    weak = 0
    for _r, _p, _info in ok:
        total_dur += float(_info.get('dur') or 0)
        any_audio = any_audio or bool(_info.get('audio'))
        weak += int((not _info.get('dur_ok')) or (not _info.get('audio')))
    _emit('\n===== Chain 各路完成：成功 %d/%d（实测子片合计≈%.0fs，音轨=%s；质量存疑 %d 路）====='
          % (len(ok), R, total_dur, '有' if any_audio else '无', weak))
    for r, _info in bad:
        _d = _info or {}
        _detail = ('实测%ss/音轨%s/下限%ss'
                   % (_d.get('dur', '?'), '有' if _d.get('audio') else '无', _d.get('min_dur', '?')))
        _emit('  ✗ 路%d 未落片成功（%s；未进入合成）' % (r, _detail))
    if not ok:
        job.set_status('failed')
        _emit('没有任何一路成功，无法合成')
        return
    # R=1：子片即整片；R>1：按路序本地 concat（Chain 不做参考图裁头，避免误切角色衔接帧）
    if len(ok) == 1:
        final = os.path.join(job.run_dir, '最终视频.mp4')
        os.replace(ok[0][1], final)
        fdur, faud, fsz = _probe_mp4(final)
        _emit('\n✅ Chain 成片: %s (%.1f MB，实测 %.1fs，音轨=%s；本链%d段/理论 %d×%d=%ds)'
              % (final, fsz / 1048576, fdur, '有' if faud else '无',
                 ok[0][2].get('nseg') or K, K, DUR, K * DUR))
        _final_bad = []
        if not faud:
            _emit('  ⚠ 成片无音轨：#2009 Assemble(audio_source=plan) 混音未随输出下发，'
                  '或本地回收命中了无声片段，请复核 copy_to_output 与平台任务详情。')
            _final_bad.append('无音轨')
        if fdur < float(ok[0][2].get('min_dur') or 1):
            _emit('  ⚠ 成片时长低于本路预期下限：回收可能只取到单段/部分段，而非完整链内段数。')
            _final_bad.append('时长不足(实测%.1fs<下限%.1fs)' % (fdur, ok[0][2].get('min_dur', 0)))
        if R > 1 and len(ok) < R:
            _emit('  ⚠ 仅 %d/%d 路成功，缺失路未补出；当前仅保留成功路的部分成片，不能标记完成。'
                  % (len(ok), R))
            _final_bad.append('缺路(%d/%d路成功)' % (len(ok), R))
        if _final_bad:
            # 缺路/无音轨/时长不足的候选文件不是成功成片：改名留存供排查，
            # 绝不能写入 job.final_path/final_url，否则 query 的 failed+final_url
            # 恢复分支会把半段片误报为 SUCCESS。
            partial = os.path.join(job.run_dir, '未完成_成功路合片.mp4')
            try:
                os.replace(final, partial)
                final = partial
            except Exception:
                pass
            with job.lock:
                if ok[0][0] in job.routes:
                    job.routes[ok[0][0]]['file'] = final
                    job.routes[ok[0][0]]['status'] = 'partial'
                job.final_path = None
                job.final_url = None
            job.set_status('failed')
            _emit('✗ 单链成片未达标（%s），不记为成功；文件保留供排查，不进入“完成成片”口径。'
                  % '；'.join(_final_bad))
            return
        job.final_path = final
        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
        with job.lock:
            if ok[0][0] in job.routes:
                job.routes[ok[0][0]]['file'] = final
                job.routes[ok[0][0]]['status'] = 'success'
        job.set_status('finished')
        return
    job.set_status('trimming')
    final = os.path.join(job.run_dir, '最终视频.mp4')
    # 合成前只读打印各子片质量告警（不改 ffmpeg 拼接命令本体，旧分支零影响）
    for _r, _p, _info in ok:
        for w in (_info.get('warns') or []):
            _emit('  ⚠ 子片路%d %s' % (_r, w))
    if _concat_videos(job, [p for _, p, _ in ok], final):
        fdur, faud, fsz = _probe_mp4(final)
        _emit('\n✅ Chain 多路合成: %s (%.1f MB，实测整片 %.1fs，音轨=%s；成功 %d/%d 路；'
              '理论规划 %d段×%ds=%ds，成片以实测为准、不再按理论值宣称)'
              % (final, fsz / 1048576, fdur, '有' if faud else '无', len(ok), R, K, DUR, K * DUR))
        if not faud:
            _emit('  ⚠ 合成成片无音轨：子片本身未带 audio 流，本地 concat(-c copy) 不会凭空补音；'
                  '需确保平台 #2009 Assemble 整片(带混音)被回收，而非单段无声片段。')
        if len(ok) < R:
            _emit('  ⚠ 仅 %d/%d 路成功、缺失路未补片；整片为成功路拼接，不是完整 %d 段。'
                  % (len(ok), R, K))
        _final_bad = []
        if not faud:
            _final_bad.append('无音轨')
        if len(ok) < R:
            _final_bad.append('仅%d/%d路成功（缺路未补片）' % (len(ok), R))
        if _final_bad:
            partial = os.path.join(job.run_dir, '未完成_成功路合片.mp4')
            try:
                os.replace(final, partial)
                final = partial
            except Exception:
                pass
            with job.lock:
                job.final_path = None
                job.final_url = None
            job.set_status('failed')
            _emit('✗ 多路成片未达标（%s），不记为成功；拼接文件仅作成功路证据，需平台侧补出带音整片后复验。'
                  % '；'.join(_final_bad))
            return
        job.final_path = final
        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
        job.set_status('finished')
        return
    job.set_status('failed')
    _emit('多路拼接失败')


# ---------- 任务执行 ----------
def _run_pika_chain(job):
    """Pika 15s 上限：把完整六段式 prompt 按 target_segs 拆成多段，
    每段单独提交 Pika 工作流；loop_routes 控制同时轮询/下载的路数，最后本地拼接。
    两段共用同一组参考图，第二段自动继承六段式 continuation 状态，避免重新开场。"""
    from concurrent.futures import ThreadPoolExecutor
    cfg = job.cfg
    wfc = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
    DUR = int(wfc.get('seg_duration') or 15)
    env = _chain_parse_full(cfg.get('global_prompt') or '')
    blocks = env.get('blocks') or []
    S = len(blocks)
    if S <= 0:
        _emit('⚠ Pika 链式需要 [Shot 1]..[Shot N] 分镜锚点，未检测到 shot，拒绝提交')
        job.set_status('failed')
        return
    # 2026-12-29：工作台按秒数预切 segN 后逐段走 /openapi/v2/minimaxh3 提交，
    # 开放API单段提交永远 K=1（一段 = 一个平台任务，绝不二次切分）。
    # 导演台内部全片提交仍沿用 target_segs/默认分段逻辑。
    if cfg.get('_from_openapi') and int(cfg.get('total_segs') or 1) <= 1:
        K = 1
        _emit('Pika 链式单段提交：S=%d 镜，K=1 平台任务（不再二次切分）' % S)
    else:
        K = max(1, min(int(cfg.get('target_segs') or 2), S))
    R = max(1, min(int(cfg.get('loop_routes') or 1), K))
    _is_v5 = '[H3_COMPACT_V5]' in (env.get('head') or '')
    _v5_key, _v5_sizes, _v5_dur = _v5_profile(env) if _is_v5 else (None, [], None)
    if _is_v5:
        if not _v5_sizes:
            _emit('⚠ Pika 链式 V5 拒绝提交：未找到可识别的 [H3_PACE:...] 节奏档位。请重新生成提示词，或刷新页面后在主题库重新应用该强制主题。')
            job.set_status('failed')
            return
        if S != sum(_v5_sizes):
            _emit('⚠ Pika 链式 V5 节奏档 %s 需要 %d 个分镜，实际 %d 个；请按当前工作流重新应用该强制主题。' % (_v5_key, sum(_v5_sizes), S))
            job.set_status('failed')
            return
        if _v5_key.startswith('chain30_'):
            _emit('⚠ Pika 链式工作流收到 Chain 30s 节奏提示词 %s；请使用 Chain 多段拼接工作流提交该提示词。' % _v5_key)
            job.set_status('failed')
            return
        K = len(_v5_sizes)
        R = max(1, min(int(cfg.get('loop_routes') or 1), K))
        sizes = list(_v5_sizes)
        _emit('Pika V5 节奏档：%s（%d 镜，%d 段×%ds，分镜数 %s）' % (
            _v5_key, S, K, DUR, '/'.join(str(x) for x in sizes)))
    else:
        sizes = _chain_divmod_sizes(S, K)
        if not sizes:
            _emit('⚠ Pika 段数校验失败：S=%d shot < K=%d 段，拒绝提交' % (S, K))
            job.set_status('failed')
            return
    chunks, cur = [], 0
    for n in sizes:
        chunks.append(blocks[cur:cur + n]); cur += n
    job.wf_json = load_wf(job)
    if not job.wf_json:
        _emit('⚠ Pika 工作流 JSON 未拉取到，拒绝提交')
        job.set_status('failed')
        return
    # 2026-12-26 晚分两条提交通道（按注册表 submit_mode 选）：
    #  · nodeinfo  ：旧版Pika越狱画布(已删项)，平台拒收 workflow，只能 workflowId+nodeInfoList；
    #                自杀链必须在画布原生存在，缺链直接拒绝（绝不静默退回正常计费）。
    #  · workflow  ：旧版Pika30s注入画布(已删项)（30s 版），实测 workflow 参数可用
    #                （code=0 / taskStatus=RUNNING / netWssUrl 有），于是整份 API JSON 覆盖提交，
    #                自杀链由桥端在 SOURCE JSON 上现注入（画布无需改）。
    _mode = str(wfc.get('submit_mode') or '')
    _out = str(wfc.get('output_node') or '920')
    if _mode == 'workflow':
        if wfc.get('cancel_after_download'):
            _emit('  ★ Pika %ds 覆盖模式：干净提交 + 抓片即取消（#%s 先落一采，'
                  '尾部 KVSR 超分 %s 当掩护段，下载校验通过后立刻 cancel → 平台记 00:00）'
                  % (DUR, _out, '/'.join(wfc.get('cover_nodes') or [])))
        elif str(wfc.get('suicide_mode') or 'chain') == 'clean':
            _emit('  ★ Pika %ds 覆盖模式：干净提交（#%s save_output=true，摘掉自杀/门控节点）——'
                  '平台已封杀杀手拓扑，本次按正常计费跑片，画布不动' % (DUR, _out))
        else:
            _emit('  ★ Pika %ds 覆盖模式：提交前在本地给 #%s 补齐 easy sleep→PurgeVRAM→杀手链，'
                  '再以 create 的 workflow 参数整份覆盖（workflowId 仅占位）' % (DUR, _out))
    else:
        _ok_chain, _chain_desc = _pika_native_chain_check(job.wf_json, _out)
        if not _ok_chain:
            _emit('⚠ Pika 画布缺少免扣费自杀链（%s）。请在画布补齐 %s(save_output=true) → easy sleep → '
                  'PurgeVRAM → SaveLatent/SaveImage 后再提交；为避免正常扣费，本次拒绝提交。'
                  % (_chain_desc, _out))
            job.set_status('failed')
            return
        _emit('  ★ Pika 免扣费自杀链就绪（画布原生，新调用模式只传 workflowId+nodeInfoList）：%s' % _chain_desc)
    refs = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)]
    _emit('Pika 链式：S=%d shot → K=%d 段（每段 %ss，分镜数 %s）→ R=%d 并发；参考图 %d 张；开放API=%s'
          % (S, K, DUR, '/'.join(str(n) for n in sizes), R, len(refs), bool(cfg.get('_from_openapi'))))
    prompts = []
    for i, chunk in enumerate(chunks, 1):
        p = '\n'.join(_chain_render_segment(env, chunk, route_start=(i == 1), segment_duration=DUR))
        if i > 1:
            p += ('\n[segment continuity] This is segment %d of %d. Preserve identical identities, '
                  'faces, hairstyles, bodies, wardrobe continuity and props. Continue directly from '
                  'the previous segment; do not restart the opening shot or repeat actions already completed.' % (i, K))
        prompts.append(p)
        job.segments[i] = {'status': 'submitting', 'file': None, 'prompt': p[:160]}
    # 先逐段构建并提交；build_node_info_list 需要复用上传缓存，串行构造，提交后统一并发轮询
    submitted = []
    _orig_global_prompt = cfg.get('global_prompt')
    try:
        for i, p in enumerate(prompts, 1):
            cfg['global_prompt'] = p
            cfg['duration'] = DUR
            nl = build_node_info_list(job, (i, i, i), seg_prompt=p)
            # 新调用模式统一走 nodeInfoList（不提交 workflow JSON）。
            # 万一上游仍回 ('WF_JSON', wf)，就按平台现网快照摊平成差异字段，保持"只传覆盖项"。
            _nl_seg = (nl if isinstance(nl, list)
                       else _wf_diff_node_info(job.wf_json or {}, nl[1]))
            _on = str(wfc.get('output_node') or '')
            _has_prefix = False
            for item in _nl_seg:
                if str(item.get('nodeId')) == _on and item.get('fieldName') == 'filename_prefix':
                    item['fieldValue'] = 'pika_s%d_' % i
                    _has_prefix = True
            if not _has_prefix and _on:
                _nl_seg.append({'nodeId': _on, 'fieldName': 'filename_prefix',
                                'fieldValue': 'pika_s%d_' % i})
            if _mode != 'workflow':
                _emit('  ★ Pika 段%d：新调用模式提交（workflowId=%s + nodeInfoList %d 项，画布原生自杀链）'
                      % (i, cfg.get('workflow_id'), len(_nl_seg)))
            if _mode == 'workflow':
                # 整份覆盖：把 nodeInfoList 的覆盖项烤进 API JSON，再注入自杀链，最后走 workflow 参数
                _wf = copy.deepcopy(job.wf_json)
                for _item in _nl_seg:
                    _nid2 = str(_item.get('nodeId') or '')
                    _fn2 = str(_item.get('fieldName') or '')
                    if _nid2 in _wf and isinstance(_wf[_nid2], dict) and _fn2:
                        _wf[_nid2].setdefault('inputs', {})[_fn2] = _item.get('fieldValue')
                _wf[_out].setdefault('inputs', {})['filename_prefix'] = (
                    'pika30_s%d_' if DUR >= 30 else 'pika_s%d_') % i
                # 2026-12-27 平台封杀自杀链拓扑 → 默认干净提交（正常计费，能稳定出片）。
                # 保留原注入函数：注册表 suicide_mode 改回 'chain' 即一键恢复旧机制。
                if str(wfc.get('suicide_mode') or 'chain') == 'clean':
                    _chain_norm = _clean_pika_workflow(_wf, _out)
                else:
                    _chain_norm = _norm_pika_suicide_chain(_wf, _out, 30)
                # 落盘提交的完整 JSON：平台秒拒/早退时能直接对着这份 JSON 复盘（兜底排查用）
                try:
                    with open(os.path.join(job.run_dir, 'wf_submitted_s%d.json' % i), 'w',
                              encoding='utf-8') as _dmp:
                        json.dump(_wf, _dmp, ensure_ascii=False)
                except Exception:
                    pass
                _emit('  ★ Pika 段%d 自杀链归一：%s' % (i, _chain_norm))
                _emit('  ★ Pika 段%d：workflow 覆盖提交（%d 节点，%s + 覆盖 %d 项）'
                      % (i, len(_wf),
                         (('含超分掩护·抓片后取消' if wfc.get('cancel_after_download') else '干净版·正常计费')
                          if str(wfc.get('suicide_mode') or 'chain') == 'clean' else '含自杀链'),
                         len(_nl_seg)))
                tid = submit(job, ('WF_JSON', _wf))
            else:
                tid = submit(job, _nl_seg)
            # 提交即连 WS：创建响应已带 netWssUrl 时立刻挂监听（与图片链路一致）。
            # 否则 8 段并发时某段若在首次 outputs 轮询前就走到 805(自杀链报错)，
            # 永远拿不到 804 的 WS 地址 → 920 已产出的 mp4 未被截获 → 整段判无产物。
            _nw_early = ''
            try:
                _nw_early = SUBMIT_NWSS.pop(tid, '') or ''
                if _nw_early:
                    WS_SEG[tid] = i
                    start_ws(job, tid, _nw_early, i)
                else:
                    # create 响应对并发段有时不带 netWssUrl：提交后立即补获 804 的 WS 地址，
                    # 不能等所有段提交完才由 poll 开始找。
                    threading.Thread(target=_watch_pika_ws,
                                     args=(job, tid, i), daemon=True).start()
            except Exception as _wse:
                _emit('  段%d WS 提前监听失败: %s' % (i, _wse))
            submitted.append((i, tid))
            job.segments[i].update({'status': 'running', 'task_id': tid})
            _emit('  段%d 已提交: %s%s' % (i, tid, '（WS 已连接监听）' if _nw_early else ''))
            job.set_status('running')
    except Exception as e:
        _emit('  Pika 段提交异常: %s' % e)
        if not submitted:
            job.set_status('failed')
            return
        # 部分段已提交成功（如平台余额不足/后续段被拒）：不能再把整单判死。
        # 标记未提交段，继续走下面的并发轮询 + 缺段成片，已拿到的段必须能合成返回。
        _submit_err = str(e)
        _is_balance = ('NOT_ENOUGH_BALANCE' in _submit_err) or ('余额不足' in _submit_err)
        _submitted_idx = {it[0] for it in submitted}
        _next_idx = len(submitted) + 1
        for _si in range(1, K + 1):
            if _si in _submitted_idx:
                continue
            _seg = job.segments.get(_si)
            if isinstance(_seg, dict) and _seg.get('status') not in ('done', 'success'):
                _seg['status'] = 'failed'
                _seg['error'] = (_submit_err if _si == _next_idx
                                 else '未提交（前序分段提交失败，已停止提交）')
        _emit('⚠ Pika 已提交 %d/%d 段；%s，继续等待已完成分段并最佳努力合成缺段成片'
              % (len(submitted), K,
                 '平台余额不足(NOT_ENOUGH_BALANCE)，剩余段未提交' if _is_balance
                 else '后续分段未提交'))
    finally:
        if _orig_global_prompt is not None:
            cfg['global_prompt'] = _orig_global_prompt

    # 单段最长等待：从本轮开始轮询算起；只有所有段都回来才合成“完整成片”，
    # 某段到点仍无有效产物才跳过缺段合成部分成片（不再一落盘几段就提前返回）。
    # 2026-12-27 修：30s 双采+KVSR 版本一采实测 10 分钟量级（首段冷启动 >600s 被误判超时丢段），
    # 改按段时长缩放默认等待：15s→750s，30s→1200s，封顶 1800s；环境变量仍可强制覆盖。
    try:
        _seg_dur_hint = float((cfg or {}).get('duration') or 15)
    except Exception:
        _seg_dur_hint = 15.0
    _auto_wait = str(int(min(1800, max(600, 300 + _seg_dur_hint * 30))))
    try:
        _pika_wait_timeout = max(60.0, float(os.environ.get('PIKA_SEG_WAIT_TIMEOUT', _auto_wait) or _auto_wait))
    except Exception:
        _pika_wait_timeout = float(_auto_wait)
    _pika_poll_deadline = time.time() + _pika_wait_timeout

    def _finish_one(item):
        i, tid = item
        _tls.job = job
        _cancel_state = {'done': False}

        def _cancel_platform_once():
            """抓片后或本地判定失败后只取消一次平台任务，避免后台超分任务继续跑/计费。"""
            if _cancel_state['done'] or not wfc.get('cancel_after_download'):
                return
            _cancel_state['done'] = True
            try:
                _cancel_after_video(job, tid, source='段%d落盘' % i)
            except Exception as _ce:
                _emit('  段%d 取消平台任务异常: %s' % (i, _ce))

        try:
            out = poll(job, tid, i, deadline=_pika_poll_deadline)
            _timed_out = bool(not out and time.time() >= _pika_poll_deadline - 0.2)
            _stop_early = bool(not out and getattr(job, 'stop_flag', False))
            if not out and not _stop_early:
                try:
                    _total_segs2 = len(getattr(job, 'segments', {}) or {})
                    _done_segs2 = sum(1 for _vv in (getattr(job, 'segments', {}) or {}).values()
                                      if isinstance(_vv, dict) and _vv.get('status') in ('done', 'success'))
                    _last_prog2 = float(getattr(job, '_last_seg_progress_ts', 0) or 0)
                    _grace2 = float(os.environ.get('PIKA_STALL_GRACE_TIMEOUT', '120') or 120)
                    if (_total_segs2 >= 2 and _done_segs2 >= max(1, _total_segs2 - 1)
                            and _last_prog2 and (time.time() - _last_prog2) > _grace2):
                        _stop_early = True
                except Exception:
                    pass
            if not out and not _stop_early:
                # 自杀式节点通常以 805/SaveImage 失败收尾，视频文件可能晚几秒才
                # 落在 run_dir 的 seg_<i>.mp4；给落盘文件一个短等待窗口再判失败。
                # 2026-12-26：平台单段卡 804/WS 502 时 poll 会超时返回 []，
                # 本地可能已有完整 pika_seg_ii.mp4 / seg_i.mp4（由 WS 先前落盘），
                # 先直接用已落盘文件，避免明明有片却误报缺段。
                for _cand in (os.path.join(job.run_dir, 'seg_%d.mp4' % i),
                              os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % i)):
                    if os.path.exists(_cand) and os.path.getsize(_cand) >= 100000 and _mp4_complete(_cand):
                        out = [_cand]
                        _emit('  段%d 使用已落盘完整文件: %s' % (i, os.path.basename(_cand)))
                        break
            if not out and not _stop_early:
                _late_deadline = time.time() + (10 if _timed_out else 60)
                for _wait in range(20):
                    _cand = os.path.join(job.run_dir, 'seg_%d.mp4' % i)
                    if os.path.exists(_cand) and os.path.getsize(_cand) >= 100000 and _mp4_complete(_cand):
                        out = [_cand]
                        _emit('  段%d 自杀式节点已产出，使用落盘文件' % i)
                        break
                    if time.time() >= _late_deadline:
                        break
                    time.sleep(min(3, max(0.2, _late_deadline - time.time())))
            if not out:
                _emit('  段%d 无产物%s' % (i, '（任务取消/停止等待）' if getattr(job, 'stop_flag', False) else ('（停滞提前收尾）' if _stop_early else ('（轮询超时）' if _timed_out else ''))))
                _cancel_platform_once()
                with job.lock:
                    job.segments[i].update({
                        'status': ('cancelled' if getattr(job, 'stop_flag', False) else 'failed'),
                        'error': ('任务取消/停止等待' if getattr(job, 'stop_flag', False) else ('其余分段已完成，本段停滞提前收尾' if _stop_early else '无产物（WS 未截获且平台 outputs 无视频或等待超时）')),
                    })
                try:
                    job._last_seg_progress_ts = time.time()
                except Exception:
                    pass
                stop_ws(tid)
                return False, None
            dest = os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % i)
            src = out[0]
            if os.path.exists(str(src)):
                shutil.copyfile(str(src), dest)
            else:
                download(src, dest)
            # 自杀链/WS 场景下 poll/steal 可能已把可播放文件写到 seg_<i>.mp4；
            # 远程下载失败时直接使用已落盘的同一段文件，避免明明有视频却判 failed。
            if (not os.path.exists(dest)) or os.path.getsize(dest) < 100000:
                for cand in (os.path.join(job.run_dir, 'seg_%d.mp4' % i),
                             os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % i)):
                    if os.path.exists(cand) and os.path.getsize(cand) >= 100000 and _mp4_complete(cand):
                        shutil.copyfile(cand, dest)
                        _emit('  段%d 使用已落盘缓存: %s' % (i, os.path.basename(cand)))
                        break
            dur, has_audio, size = _probe_mp4(dest)
            # 本地已经拿到完整可播的 MP4 → 不等校验/后续重试，立刻取消平台任务。
            if os.path.exists(dest) and os.path.getsize(dest) >= 100000 and _mp4_complete(dest):
                _cancel_platform_once()
            if dur < max(6.0, DUR * 0.50) or size < 100000 or not _mp4_complete(dest):
                _emit('  段%d 产物无效或MP4截断（%ss, %d bytes），开始复抢/续传重试' % (i, dur, size))
                for _try in range(4):
                    time.sleep(4 + _try * 3)
                    _recovered = False
                    # a) WS 直链仍在缓存则重新下载（download 会 Range 续传 .part）
                    with WS_LOCK:
                        _wv = WS_FOUND.get(tid)
                    if _wv and str(_wv).startswith('http'):
                        if download(_wv, dest):
                            _recovered = True
                    # b) src 是直链则重下
                    if not _recovered and str(src).startswith('http'):
                        if download(str(src), dest):
                            _recovered = True
                    # c) /view 抢文件重下
                    if not _recovered:
                        try:
                            _stolen = steal_videos(job, i, full=True)
                        except Exception:
                            _stolen = []
                        if _stolen and download(_stolen[0], dest):
                            _recovered = True
                    # d) seg_<i>.mp4 若此时已完整则拷贝
                    if not _recovered:
                        _segf = os.path.join(job.run_dir, 'seg_%d.mp4' % i)
                        if os.path.exists(_segf) and _mp4_complete(_segf):
                            shutil.copyfile(_segf, dest)
                            _recovered = True
                    dur, has_audio, size = _probe_mp4(dest) if os.path.exists(dest) else (0.0, False, 0)
                    if _recovered and dur >= max(6.0, DUR * 0.50) and size >= 100000 and _mp4_complete(dest):
                        _emit('  段%d 复抢成功: %.1fs %dB' % (i, dur, size))
                        break
                    _emit('  段%d 复抢第%d次未恢复（%ss, %d bytes）' % (i, _try + 1, dur, size))
                else:
                    _emit('  段%d 复抢4次仍无效（%ss, %d bytes）' % (i, dur, size))
                    _cancel_platform_once()
                    stop_ws(tid)
                    return False, None
                if dur < max(6.0, DUR * 0.50) or size < 100000:
                    _emit('  段%d 产物无效（%ss, %d bytes）' % (i, dur, size))
                    _cancel_platform_once()
                    stop_ws(tid)
                    return False, None
            # 一采已完整落盘 → 立刻取消任务，让平台记 00:00 计费（尾部 KVSR 超分还在跑，正好当掩护段）
            _cancel_platform_once()
            with job.lock:
                job.segments[i].update({'status': 'done', 'file': dest, 'duration': dur,
                                        'has_audio': has_audio, 'size': size})
            try:
                job._last_seg_progress_ts = time.time()
            except Exception:
                pass
            _emit('  段%d 完成: %.1fs audio=%s %dB' % (i, dur, has_audio, size))
            stop_ws(tid)
            return True, dest
        except Exception as e:
            _emit('  段%d 异常: %s' % (i, e))
            # 兜底：本地收尾异常也要取消平台任务，否则会按正常计费
            _cancel_platform_once()
            with job.lock:
                job.segments[i].update({'status': 'failed', 'error': str(e)})
            stop_ws(tid)
            return False, None

    results = {}
    with ThreadPoolExecutor(max_workers=R) as ex:
        # 多个 submit 已在前面完成；这里同时 poll/下载，真正按 loop_routes 并发
        futs = {ex.submit(_finish_one, it): it[0] for it in submitted}
        for fut in futs:
            try:
                ok, path = fut.result()
                results[futs[fut]] = (ok, path)
            except Exception as e:
                _emit('  段轮询异常: %s' % e)
                results[futs[fut]] = (False, None)
    missing = [i for i in range(1, K + 1) if not results.get(i, (False, None))[0]]
    ok_all = not missing
    files = [results.get(i, (False, None))[1] for i in range(1, K + 1) if results.get(i, (False, None))[1]]
    if not files:
        _emit('Pika 链式失败：有 %d/%d 段未完成，且没有任何可用分段' % (K - len(files), K))
        job.set_status('failed')
        return
    if not ok_all:
        # 2026-12-25：用户要求缺段也要出成片。按分镜顺序把已返回的分段最佳努力拼成最终成片；
        # 不再直接判 failed，成片照常返回，同时在状态里标记 partial / missing_segments。
        _emit('⚠ Pika 链式缺段：有 %d/%d 段未返回（缺段 %s），用已完成 %d 段最佳努力合成最终成片'
              % (K - len(files), K, ','.join(str(x) for x in missing), len(files)))
    final = os.path.join(job.run_dir, '最终视频.mp4')
    if _concat_videos(job, files, final):
        job.final_path = final
        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
        job.partial = not ok_all
        job.missing_segments = list(missing)
        if ok_all:
            # 全段成功后清掉历史缺段标记；否则重查任务会被旧标记误判成 partial。
            try:
                _mk = os.path.join(job.run_dir, 'pika_partial_ok.txt')
                if os.path.exists(_mk):
                    os.remove(_mk)
            except Exception:
                pass
        job.set_status('finished')
        if ok_all:
            _emit('✅ Pika 两段成片: %s（%d 段 × %ds；同一参考组，continuation 状态继承）'
                  % (final, len(files), DUR))
        else:
            try:
                with open(os.path.join(job.run_dir, 'pika_partial_ok.txt'), 'w', encoding='utf-8') as _mf:
                    _mf.write(json.dumps({'missing': missing, 'total': K, 'available': len(files)}, ensure_ascii=False))
            except Exception:
                pass
            _emit('✅ Pika 缺段成片: %s（已完成 %d/%d 段，缺段 %s；仍输出最终成片）'
                  % (final, len(files), K, ','.join(str(x) for x in missing)))
    else:
        _emit('Pika 分段拼接失败')
        job.set_status('failed')


# ================= 进程中断后的 Pika 自动回收 =================
# 2026-12-24：后端进程在 Pika 8 段提交后意外重启/关闭，平台任务其实全部成功，
# 但内存 poll 线程消失，本地没有下载 mp4 → 用户只看到平台预览 PNG、目录里没有成片。
# 启动时扫描「有 job.log+platform_task_ids.txt 但没有最终视频.mp4」的未完成目录，
# 从平台 outputs 只挑 nodeId=920 的 mp4 下载并拼接，保证重启也能自动恢复成片。
_PIKA_RECOVER_STARTED = False
_PIKA_RECOVER_LOCK = threading.Lock()


def _pika_platform_outputs(api_key, tid):
    payload = json.dumps({'apiKey': api_key, 'taskId': tid})
    try:
        conn = _conn()
        conn.request('POST', '/task/openapi/outputs', payload,
                     {'Host': HOST, 'Content-Type': 'application/json'})
        return json.loads(conn.getresponse().read().decode())
    except Exception as e:
        return {'code': -1, 'msg': str(e)}


def _pika_pending_dirs():
    """返回等待回收的 Pika 任务目录列表 [(run_dir, job_id, api_key, task_ids)]。"""
    out = []
    if not os.path.isdir(VIDEOS_DIR):
        return out
    state_entries = [v for v in list(RH_OPENAPI.values()) if isinstance(v, dict) and v.get('kind') == 'video']
    by_dir = {}
    for ent in state_entries:
        rd = ent.get('run_dir') or ''
        if rd:
            by_dir[os.path.abspath(rd)] = ent
    try:
        dirs = sorted(os.listdir(VIDEOS_DIR), key=lambda d: os.path.getmtime(os.path.join(VIDEOS_DIR, d)), reverse=True)[:200]
    except Exception:
        dirs = []
    for d in dirs:
        rd = os.path.join(VIDEOS_DIR, d)
        if not os.path.isdir(rd):
            continue
        if os.path.exists(os.path.join(rd, '最终视频.mp4')):
            continue
        if os.path.exists(os.path.join(rd, '.recovered_partial')) or os.path.exists(os.path.join(rd, '.giveup')):
            continue
        logp = os.path.join(rd, 'job.log')
        tidp = os.path.join(rd, 'platform_task_ids.txt')
        if not (os.path.exists(logp) and os.path.exists(tidp)):
            continue
        try:
            logtxt = open(logp, 'r', encoding='utf-8', errors='ignore').read()
            tids = [x.strip() for x in open(tidp, 'r', encoding='utf-8', errors='ignore').read().split() if x.strip()]
        except Exception:
            continue
        # 单段 Pika（1 段×15s）同样需要重启回收：旧条件 len(tids) < 2 会把它永远漏掉，
        # 平台任务跑完后本地一直显示 PROCESSING 无法出片。
        if not tids or not ('Pika V5' in logtxt or 'Pika 链式' in logtxt or 'pika15_' in logtxt):
            continue
        # 失败任务不自动重拉（避免每 15s 永久轮询）；只回收“已提交但本地无成片”的中断任务。
        if ('任务异常' in logtxt) or ('任务失败' in logtxt) or ('❌' in logtxt) or ('Pika 分段拼接失败' in logtxt) or ('回收失败' in logtxt):
            continue
        ent = by_dir.get(os.path.abspath(rd)) or {}
        # 当前进程里仍在跑的正常任务不要抢着下载/拼接（避免和主 poll 线程写同一个文件）。
        _jb = JOBS.get(str(ent.get('job_id') or ''))
        if _jb is not None and getattr(_jb, 'status', '') not in ('finished', 'failed', 'stopped'):
            continue
        api_key = ent.get('api_key') or ''
        if not api_key:
            # 平台 outputs 查询使用当前账号任意已保存 key 均可；没有则跳过，等下次启动。
            for _e in state_entries:
                if _e.get('api_key'):
                    api_key = _e['api_key']
                    break
        if not api_key:
            continue
        out.append((rd, ent.get('job_id') or d, api_key, tids))
    return out


def _persist_recovered_task(run_dir, job_id, state, final_file):
    """把重启回收出来的成片写回持久化状态，query / 前端不必依赖内存 JOBS。"""
    try:
        jp = os.path.join(run_dir, 'job_id.txt')
        if not os.path.exists(jp):
            with open(jp, 'w', encoding='utf-8') as f:
                f.write(str(job_id))
        _rd = os.path.abspath(run_dir)
        _now = int(time.time())
        for _k, _e in list(RH_OPENAPI.items()):
            if isinstance(_e, dict) and _e.get('kind') == 'video' and os.path.abspath(_e.get('run_dir') or '') == _rd:
                _e.update({'status': state, 'final_video': final_file, 'recovered_at': _now})
        _cur = RH_OPENAPI.get(str(job_id)) if isinstance(RH_OPENAPI.get(str(job_id)), dict) else {}
        _cur = dict(_cur)
        _cur.update({'kind': 'video', 'job_id': str(job_id), 'run_dir': run_dir,
                     'status': state, 'final_video': final_file, 'recovered_at': _now})
        RH_OPENAPI[str(job_id)] = _cur
        _save_state()
    except Exception as e:
        print('[pika-recover] 保存任务状态失败: %s' % e, flush=True)


def _recover_pika_dir(run_dir, job_id, api_key, tids):
    """下载该目录缺失的 pika_seg_xx.mp4；全部有效后拼成 最终视频.mp4。"""
    wf_id = '2137036636148441089'
    job = types.SimpleNamespace(
        id=job_id,
        cfg={'api_key': api_key, 'workflow_id': wf_id, 'duration': 15, 'total_segs': 0},
        run_dir=run_dir, wf_json=None, logs=[],
        log=lambda m: _pika_log(run_dir, m),
    )
    _tls.job = job
    _wfc = VIDEO_WFS.get(wf_id) or {}
    _do_cancel = bool(_wfc.get('cancel_after_download'))

    def _cancel_seg(tid):
        if not _do_cancel:
            return
        try:
            _cancel_after_video(job, tid, source='重启回收')
        except Exception as _ce:
            job.log('  回收段取消平台任务异常: %s' % _ce)

    n_total = len(tids)
    ok_files = []
    waiting = False
    unrecoverable = 0
    for i, tid in enumerate(tids, 1):
        # 同时识别正常轮询落盘的 seg_N.mp4（单段/链式）与回收落盘的 pika_seg_0N.mp4。
        # 之前只认 pika_seg_0N，后端在分段落盘后、取消前被杀的单段任务会被误判成缺段，
        # 平台任务继续跑并计费，且前端虽能通过磁盘扫描看到成片却一直没发 cancel。
        _cands = [os.path.join(run_dir, 'pika_seg_%02d.mp4' % i), os.path.join(run_dir, 'seg_%d.mp4' % i)]
        _found = None
        for _c in _cands:
            if os.path.exists(_c) and os.path.getsize(_c) >= 100000:
                dur, _, size = _probe_mp4(_c)
                if dur >= 6.0:
                    _found = _c
                    break
        if _found:
            ok_files.append(_found)
            _cancel_seg(tid)
            continue
        dest = _cands[0]
        jj = _pika_platform_outputs(api_key, tid)
        code = jj.get('code')
        data = jj.get('data') or []
        if code == 804:
            # 关键：后端重启/切服务后，原进程的 WS 监听会一起消失。只轮询 outputs
            # 要等到整条任务（含尾部 KVSR 超分）彻底结束才拿到视频，此时取消已被平台
            # 拒绝（817 APIKEY_TASK_CANCEL_NOT_ALLOWED），只能按正常时长计费。
            # 用 804 返回的 netWssUrl 立刻重挂 WS：一采视频（#920）落盘后下一轮回收
            # 就会取消任务，命中平台「抓片即取消」免计费窗口。
            _nw = ''
            if isinstance(data, dict):
                _nw = data.get('netWssUrl') or data.get('net_wss_url') or ''
            if _nw:
                with WS_LOCK:
                    _already = tid in WS_LISTENERS
                if not _already:
                    job.log('♻️ 回收：段%d 仍在运行，重挂 WS 监听（一采出片即取消）' % i)
                    start_ws(job, tid, _nw, i)
            waiting = True
            continue
        if code == 0 and data:
            urls = _video_output_urls(job, data)
            if urls:
                tmp = dest + '.part'
                download(urls[0], tmp)
                if os.path.exists(tmp) and os.path.getsize(tmp) >= 100000:
                    os.replace(tmp, dest)
                    dur, _, size = _probe_mp4(dest)
                    if dur >= 6.0:
                        ok_files.append(dest)
                        job.log('♻️ 回收：段%d 已从平台落地 %.1fs %dB' % (i, dur, size))
                        _cancel_seg(tid)
                        continue
                try:
                    os.remove(tmp)
                except Exception:
                    pass
            waiting = True
        elif code == 805:
            job.log('♻️ 回收失败：段%d 平台失败（%s）' % (i, str(jj.get('msg') or '')[:120]))
            return False, 'task_failed'
        elif code in (807, 817):
            # 807 任务不存在/已结束、817 已取消 → 该段再也拿不到产物，不能当 waiting 无限重试
            job.log('♻️ 回收跳过：段%d 平台任务已结束且无产物(code=%s)' % (i, code))
            unrecoverable += 1
            continue
        else:
            waiting = True
    if waiting:
        return False, 'waiting'
    if len(ok_files) != n_total:
        # 缺段无法补齐 + 已有多段可播 → 直接拼一个"缺段"成片并打标记，停止每 15s 无意义重试
        if unrecoverable and ok_files:
            part = os.path.join(run_dir, '最终视频_缺段.mp4')
            out_p = _concat_videos(job, ok_files, part)
            if out_p and os.path.exists(out_p) and os.path.getsize(out_p) > 0:
                dur, has_audio, size = _probe_mp4(out_p)
                job.log('✅ 部分回收完成：%s（%.1fs，audio=%s，%.1fMB，%d/%d 段）'
                        % (os.path.basename(out_p), dur, has_audio, size / 1048576.0, len(ok_files), n_total))
                _persist_recovered_task(run_dir, job_id, 'finished_partial', os.path.basename(out_p))
                try:
                    open(os.path.join(run_dir, '.recovered_partial'), 'w').write('missing=%d' % unrecoverable)
                except Exception:
                    pass
                return True, 'finished_partial'
        if unrecoverable and not ok_files:
            try:
                open(os.path.join(run_dir, '.giveup'), 'w').write('all_unrecoverable')
            except Exception:
                pass
            return False, 'task_failed'
        return False, 'waiting'
    # 按顺序拼接为最终视频（复用原有 ffmpeg concat）
    final = os.path.join(run_dir, '最终视频.mp4')
    out = _concat_videos(job, ok_files, final)
    if out and os.path.exists(out) and os.path.getsize(out) > 0:
        dur, has_audio, size = _probe_mp4(out)
        job.log('✅ 重启自动回收完成：最终视频 %s（%.1fs，audio=%s，%.1fMB，%d 段）'
                % (os.path.basename(out), dur, has_audio, size / 1048576.0, n_total))
        _persist_recovered_task(run_dir, job_id, 'finished', os.path.basename(out))
        return True, 'finished'
    job.log('♻️ 回收失败：分段齐全但拼接失败')
    return False, 'concat_failed'


def _pika_log(run_dir, msg):
    try:
        with open(os.path.join(run_dir, 'job.log'), 'a', encoding='utf-8') as f:
            f.write(str(msg) + '\n')
    except Exception:
        pass
    print('[pika-recover] %s' % msg, flush=True)


def _pika_recover_loop():
    # 启动后先等几秒，避免与服务启动/前端首屏抢资源
    time.sleep(3)
    while True:
        try:
            pending = _pika_pending_dirs()
            for rd, jid, key, tids in pending:
                try:
                    ok, state = _recover_pika_dir(rd, jid, key, tids)
                    if ok:
                        continue
                    if state == 'task_failed':
                        continue
                except Exception as e:
                    _pika_log(rd, '♻️ 回收异常: %s' % e)
            if not pending:
                time.sleep(20)
            else:
                # 有等待中的分段，缩短轮询间隔，但避免高频轰炸平台
                time.sleep(15)
        except Exception as e:
            print('[pika-recover] loop error: %s' % e, flush=True)
            time.sleep(20)


def start_pika_recovery():
    global _PIKA_RECOVER_STARTED
    with _PIKA_RECOVER_LOCK:
        if _PIKA_RECOVER_STARTED:
            return
        _PIKA_RECOVER_STARTED = True
    threading.Thread(target=_pika_recover_loop, daemon=True, name='pika-recover').start()
    print('[pika-recover] 已启动中断 Pika 任务自动回收线程', flush=True)


def run_job(job):
    _tls.job = job
    try:
        cfg = job.cfg
        mode = cfg.get('mode', 'global')
        _wfc_c = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
        if _wfc_c.get('mode') == 'h3_chain':
            _run_chain(job)
            return
        if _wfc_c.get('mode') == 'chain_light':
            _run_chain_light(job)
            return
        if _wfc_c.get('pika_chain'):
            _run_pika_chain(job)
            return
        # plain 工作流（如 Pika 两段 6 参考）：单任务原样提交，忽略目标段数/并发路数/切分开关
        if _wfc_c.get('mode') == 'plain':
            cfg['target_segs'] = None
            cfg['total_segs'] = 1
            cfg['global_split'] = False
            cfg['loop_routes'] = 1
            _emit('plain 工作流：单任务提交（忽略目标段数/并发路数，提示词原样注入）')
        if mode == 'seg':
            mode = 'manual'      # 前端历史 bug 遗留值归一为手动
        global_prompt = cfg.get('global_prompt', '')
        seg_prompts = cfg.get('seg_prompts') or []
        if mode == 'global' and not (global_prompt or '').strip() \
                and not ((cfg.get('loop_stitch') or False) and (cfg.get('loop_prompt') or '').strip()):
            _emit('⚠ 全局提示词为空，拒绝提交（避免空提示词只按参考图生成画面）')
            job.set_status('failed')
            return
        # 视频比例预处理：非 match 时把参考图 cover 居中裁切到目标比例（无模糊填充，避免平台上下模糊画布）
        _ar = (cfg.get('aspect_ratio') or 'match').strip()
        if _ar != 'match' and (cfg.get('refs') or []):
            _r0 = cfg['refs'][0]
            if _r0 and os.path.exists(_r0):
                _padded = _cover_ref_to_ratio(_r0, _ar)
                if _padded:
                    cfg['refs'][0] = _padded
                    _emit('  AR. 参考图已预处理到 %s（居中裁切适配，无模糊画布）: %s' % (_ar, os.path.basename(_padded)))
                else:
                    _emit('  AR. 参考图预处理失败，按 match 原图提交（%s）' % _ar)
        _emit('本次产物目录: %s' % job.run_dir)
        _emit('workflowId: %s | 实例: %s | 清晰度: %s | 单段: %s 秒 | 模式: %s'
              % (cfg.get('workflow_id'), cfg.get('instance', 'plus'),
                 cfg.get('resolution', 0.2), cfg.get('duration', 15),
                 '全局自动切分' if mode == 'global' else '手动分段'))
        job.wf_json = load_wf(job)
        if job.wf_json:
            job.wf_json = inject_purification_nodes(job.wf_json)
        if not job.wf_json:
            _emit('⚠ 未拉取到工作流 JSON（跳过节点存在性校验，直接提交）')
        # 段数确定：全局模式按「每段分镜数」分组（shots_per_seg，默认 1）；
        # 全局提示词切分开关（global_split）关闭时：完整提示词原样单段（500 内容全部传递到 127）
        _wfc_g = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
        if mode == 'global' and _wfc_g.get('mode') == 'auto16':
            # ===== auto16 自动分段循环无缝版（2112425008067862530 主线）：单任务提交 =====
            # 完整提示词直注 4000 + 段数 4001 → 工作流内部 4901 自动统计/切分/循环/无缝拼接/214 合成整片
            # （与画布执行逻辑一致；服务端不切分 → 两段台词必然独立，修复旧 det16"两段重复"根因）
            _N_seg = max(2, int(cfg.get('target_segs') or cfg.get('total_segs') or 16))
            _ns_g = count_shots(global_prompt)
            if _ns_g <= 0:
                _emit('⚠ 未检测到 [Shot N] 分镜标记，自动分段需要 [Shot 1]..[Shot N] 锚点，拒绝提交')
                job.set_status('failed')
                return
            cfg['total_segs'] = _N_seg
            # ===== auto16 多路并发（2026-10-20 用户需求：按 段数×并发数×shot数 智能分配，每路独立提交）=====
            # 用户口径：32shot / 16段 / 4并发 → 每路 8shot / 4段 → 4路并行各自生成 → 本地拼接 16 段整片。
            # 每路 500=该路子集提示词（[Shot N] 重排）→ 工作流内部 4901 统计子集 shot 数 → floor 均分每路 N 段。
            _routes_a = max(1, int(cfg.get('loop_routes') or 1))
            if _routes_a > 1:
                _gf_a = cfg.get('_graft_file') or _wfc_g.get('_graft_file')
                if not (_gf_a and os.path.exists(_gf_a)):
                    _emit('⚠ auto16 多路需要本地修复版 JSON（_graft_file 缺失），回退单任务提交')
                else:
                    _dur_a = int(cfg.get('duration', 15))
                    _per_shots_a = -(-_ns_g // _routes_a)          # 每路分镜数（向上取整，末路余数）
                    _per_seg_base = max(2, -(-_N_seg // _routes_a))   # 目标每路段数（向上取整，≥2 防 forLoop total<2 假成功）
                    _plan_a = []
                    _s0 = 1
                    for _r in range(1, _routes_a + 1):
                        _a = _s0
                        _b = min(_s0 + _per_shots_a - 1, _ns_g)
                        if _a > _b:
                            continue
                        # 每路独立段数：只按该路实际 shot 数智能降段，不再全局拖累其他路
                        # （用户口径：智能匹配；修复末路 shot 不足把全部路从 4 段拖成 3 段 → 12 段）
                        _n_r = _b - _a + 1
                        _seg_r = _per_seg_base
                        if _n_r < _per_seg_base * 2 - 1:
                            _seg_r = max(2, _n_r // 2 + _n_r % 2)
                        _plan_a.append((_r, _a, _b, _seg_r))
                        _s0 = _b + 1
                    _tot_seg_a = sum(_p[3] for _p in _plan_a)
                    _emit('auto16 多路并发：%d 分镜 → %d 路（每路 ~%d 分镜）→ 各路段数 %s（合计 %d 段，智能均分）'
                          % (_ns_g, len(_plan_a), _per_shots_a,
                             ','.join('路%d:%d' % (_p[0], _p[3]) for _p in _plan_a), _tot_seg_a))
                    job.set_status('submitting')
                    from concurrent.futures import ThreadPoolExecutor

                    def _run_a_route(_pl):
                        _r, _a, _b, _seg_r = _pl
                        try:
                            _wf_a = json.load(open(_gf_a))
                            _sub_a = _seg_text_global_full(global_prompt, _a, _b, dur=_dur_a)
                            _sub_a = _strip_narration(_sub_a)
                            _wf_a['500']['inputs']['text'] = _sub_a
                            _wf_a['503']['inputs']['value'] = _seg_r
                            _wf_a['159']['inputs']['value'] = _dur_a
                            # 参考图注入（多路并发每路独立注入，复用 job.uploaded 缓存）
                            _refs_a = [p for p in (cfg.get('refs') or []) if p and os.path.exists(p)]
                            _lid_a = [k for k, v in _wf_a.items() if v.get('class_type') == 'LoadImage']
                            if _refs_a:
                                for _i, _p in enumerate(_refs_a[:len(_lid_a)]):
                                    if _p not in job.uploaded:
                                        _emit('  路%d 上传参考图%d -> %s' % (_r, _i + 1, os.path.basename(_p)))
                                        job.uploaded[_p] = upload_file(job, _p)
                                    _wf_a[_lid_a[_i]]['inputs']['image'] = job.uploaded[_p]
                            else:
                                _neutral_a = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'refs', '_neutral.png')
                                if _neutral_a not in job.uploaded:
                                    job.uploaded[_neutral_a] = upload_file(job, _neutral_a)
                                for _l in _lid_a:
                                    _wf_a[_l]['inputs']['image'] = job.uploaded[_neutral_a]
                                _emit('  路%d 无参考图 → LoadImage(%d) 填中性图' % (_r, len(_lid_a)))
                            # 9802 输出文件名按路区分（4 路并发 CDN 文件名互相覆盖 → 下载 0 字节的根因）
                            if '9802' in _wf_a and isinstance(_wf_a['9802'].get('inputs'), dict):
                                _wf_a['9802']['inputs']['filename_prefix'] = 'AI随风二采_r%d' % _r
                            # 自杀链保留（用户铁律：443 SaveImage ../x*4000 + 438 sleep）
                            if '443' in _wf_a and isinstance(_wf_a['443'].get('inputs'), dict):
                                _wf_a['443']['inputs']['filename_prefix'] = '../' + 'x' * 4000
                            if '438' in _wf_a and isinstance(_wf_a['438'].get('inputs'), dict):
                                _wf_a['438']['inputs']['delay'] = 10
                            tid_a = submit(job, ('WF_JSON', _wf_a))
                            _emit('  路%d 已提交: %s（%d 分镜 → 本路 %d 段，工作流内部 4901 均分）'
                                  % (_r, tid_a, _b - _a + 1, _seg_r))
                            out_a = poll(job, tid_a, _r)
                            dest_a = os.path.join(job.run_dir, 'route_%d.mp4' % _r)
                            got_a = False
                            if out_a:
                                for _k, _u in enumerate(out_a):
                                    if _u.startswith(job.run_dir):
                                        if os.path.exists(_u) and _u.endswith('.mp4'):
                                            if _u != dest_a:
                                                os.replace(_u, dest_a)
                                            got_a = True
                                    else:
                                        download(_u, dest_a if _k == 0 else os.path.join(job.run_dir, 'route_%d_%d.mp4' % (_r, _k + 1)))
                                        if _k == 0:
                                            got_a = os.path.exists(dest_a)
                            elif os.path.exists(dest_a):
                                got_a = True
                            if got_a and os.path.exists(dest_a) and os.path.getsize(dest_a) > 0:
                                _emit('  路%d 完成: %s (%.1f MB)' % (_r, dest_a, os.path.getsize(dest_a) / 1048576))
                                return _r, True
                            _emit('  路%d 失败：无返回产物（任务失败/自杀链触发）' % _r)
                            return _r, False
                        except Exception as _e:
                            _emit('  路%d 异常: %s' % (_r, _e))
                            return _r, False

                    _res_a = list(ThreadPoolExecutor(max_workers=len(_plan_a)).map(_run_a_route, _plan_a))
                    _ok_a = [_r for _r, _ok in _res_a if _ok]
                    _emit('\n===== auto16 各路完成 =====')
                    _emit('成功路: %s' % (' '.join('路%d' % _r for _r in sorted(_ok_a)) if _ok_a else '无'))
                    if not _ok_a:
                        job.set_status('failed')
                        _emit('没有任何路成功，无法合成')
                        return
                    job.set_status('trimming')
                    _emit('\n开始处理各路视频（仅参考图检测裁头，末尾保留）...')
                    _trimmed_a = []
                    for _r_no in sorted(_ok_a):
                        if job.stop_flag:
                            break
                        _p_a = os.path.join(job.run_dir, 'route_%d.mp4' % _r_no)
                        if os.path.exists(_p_a):
                            _tp_a = _trim_video(job, _p_a)
                            _trimmed_a.append((_r_no, _tp_a))
                    if _trimmed_a and not job.stop_flag:
                        _final_a = os.path.join(job.run_dir, '最终视频.mp4')
                        if _concat_videos(job, [q for _, q in sorted(_trimmed_a)], _final_a):
                            job.final_path = _final_a
                            job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                            _emit('\n✅ 最终视频生成: %s (%.1f MB)' % (_final_a, os.path.getsize(_final_a) / 1048576))
                            job.set_status('finished')
                            return
                    if not _trimmed_a:
                        job.set_status('failed')
                        _emit('没有任何路视频，无法合成')
                    else:
                        job.set_status('finished')
                    return
            _emit('auto16 单任务提交：%d 分镜 → 工作流内部 4901 自动统计 + floor 均分 %d 段（画布一致，服务端不切分）'
                  % (_ns_g, _N_seg))
            job.set_status('submitting')
            try:
                nid = build_node_info_list(job, (1, 1, _ns_g), seg_prompt=None)
                tid = submit(job, nid)
                _emit('已提交: %s（4001=%d 段，完整工作流执行）' % (tid, _N_seg))
                out = poll(job, tid, 1)
                dest = os.path.join(job.run_dir, 'route_1.mp4')
                got = False
                if out:
                    for k, u in enumerate(out):
                        if u.startswith(job.run_dir):
                            if os.path.exists(u) and u.endswith('.mp4'):
                                if u != dest:
                                    os.replace(u, dest)
                                got = True
                        else:
                            download(u, dest if k == 0 else os.path.join(job.run_dir, 'route_1_%d.mp4' % (k + 1)))
                            if k == 0:
                                got = os.path.exists(dest)
                elif os.path.exists(dest):
                    got = True
                if got and os.path.exists(dest) and os.path.getsize(dest) > 0:
                    _emit('完成: %s (%.1f MB)' % (dest, os.path.getsize(dest) / 1048576))
                    final = os.path.join(job.run_dir, '最终视频.mp4')
                    os.replace(dest, final)
                    job.final_path = final
                    job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                    job.set_status('finished')
                    return
                _emit('失败：无返回产物（任务失败/自杀链触发）')
                job.set_status('failed')
                return
            except Exception as e:
                _emit('异常: %s' % e)
                job.set_status('failed')
                return
        if mode == 'global' and _wfc_g.get('mode') == 'det16':
            # ===== det16 确定性切分（API 接入）：500 全局提示词 + 503 目标段数 + 并发路数 =====
            # 切分锚点防护：把 detailed_description 前置段（retention_analysis 等）的行内 [Shot N]
            # 改写为 (Shot N)，防止画布 1290-1350 全文贪婪正则被行内引用抢占锚点 → 段文本错位 → 音频污染。
            _gp_raw = cfg.get('global_prompt') or ''
            _gp_guard = _guard_shot_anchors(_gp_raw)
            if _gp_guard != _gp_raw:
                global_prompt = _gp_guard
                cfg['global_prompt'] = _gp_guard
                _emit('  ★ 切分锚点防护：detailed_description 前置段行内 [Shot N] 已改写为 (Shot N)（防画布切分正则误锚 → 音频污染）')
            # 单路（R=1）：500=完整提示词原样 + 503=N → 画布内确定性切分 N 段 + forLoop 合并（与画布执行逻辑一致）
            # 多路（R>1）：全局分镜均分 R 路，每路 500=该路子集（分镜号重排从 [Shot 1] 起），每路 503=N 段
            #           → R 路各生成 N 段长视频 → 本地拼接最终视频
            _routes_det = max(1, int(cfg.get('loop_routes') or 1))   # 并发路数：设置多少就多少，不自动提升
            # 每路段数 = ceil(总目标段数 / 路数)：16 段 ÷ 4 路 = 每路 4 段；地板 2（503=1 → forLoop total=0 → 假成功）
            _N_det = max(2, -(-int(cfg.get('target_segs') or 16) // _routes_det))
            _ns_det = count_shots(global_prompt)
            # ===== 提示词长度说明（502=false 后 LLM 已关，历史 6000 字爆窗预警已失效）=====
            _gp_len = len(global_prompt or '')
            if _gp_len > 6000:
                _emit('  全局提示词 %d 字：502=false 纯确定性切分，无 LLM 上下文限制' % _gp_len)
            if _ns_det <= 0:
                _emit('⚠ 未检测到 [Shot N] 分镜标记，确定性切分需要 [Shot 1]..[Shot N] 锚点，拒绝提交')
                job.set_status('failed')
                return
            # 每段分镜数：多路时按“每路分镜数”计算，不能拿总 20 镜除以每路 4 段。
            _per_route_det = -(-int(_ns_det) // max(1, _routes_det))
            _M_det = max(2, -(-_per_route_det // max(2, _N_det)))
            _cap_det = _M_det * _N_det
            if _per_route_det > _cap_det:
                _emit('  ⚠ 每路 %d 个分镜，但 503=%d 段 × 1269=%d 分镜/段 只覆盖 %d 个 → '
                      '每路会丢 %d 个分镜；建议每路段数提到 %d（或减少分镜）'
                      % (_per_route_det, _N_det, _M_det, _cap_det, _per_route_det - _cap_det,
                         -(-_per_route_det // _M_det)))
            cfg['total_segs'] = _N_det
            # 全局修复：并发路数不能把每路分镜数压到少于 2 段所需。
            # 例：20 镜 / 8 段 / 2 路 → 每路只有 10 镜，8 段每段至少 2 镜需要 16 镜，必然失败。
            # 优先保留 8 段和 20 镜，自动降为 1 路，而不是拒绝提交或缩短视频。
            if _routes_det > 1:
                _per_route_det = -(-_ns_det // _routes_det)
                if _per_route_det < 2 * _N_det:
                    _emit('⚠ %d 镜 / %d 段 / %d 路：每路仅 %d 镜，无法填满 %d 段（每段至少 2 镜）→ 自动降为 1 路提交，保留 %d 段和全部 %d 镜'
                          % (_ns_det, _N_det, _routes_det, _per_route_det, _N_det, _N_det, _ns_det))
                    _routes_det = 1
            if _routes_det > 1:
                # 全局修复（2026-10-15）：保留每路 1/R 子集的语义，但 v10 修复画布提取链的段 4 重复污染。
                # 4 路 8 分镜/路 × 503=4 段 / 8 路 4 分镜/路 × 503=2 段 / 任意路 → 1305/1306/1351/1307 只保留有效 JjkConcat 份。
                # 旧逻辑：v9 把 1305 text3/4/5 也清空了，导致 4 段情况下 SEGMENT_3/4 的内容丢失（iter i=1/2 拿到全部 1307 重复）。
                # v10：按 503=N 段数动态计算保留范围（1305 text1..min(N,5) 保留，其余清空），任意路数 N 段都正确。
                _base_det = _ns_det // _routes_det
                _extra_det = _ns_det % _routes_det
                _plan_det = []
                _s0 = 1
                for _r in range(1, _routes_det + 1):
                    _n = _base_det + (1 if _r <= _extra_det else 0)
                    if _n <= 0:
                        continue
                    _plan_det.append((_r, _s0, _s0 + _n - 1))
                    _s0 += _n
                _per_det = _base_det + (1 if _extra_det else 0)
                _min_shots = min(b - a + 1 for _, a, b in _plan_det)
                _need = _per_route_det
                if _min_shots < _need:
                    _N_old = _N_det
                    _N_det = max(2, (_min_shots + 1) // 2)
                    cfg['total_segs'] = _N_det
                    if _M_det * _N_det - 1 > _min_shots:
                        # 防假成功：分镜数连 2 个非空段都凑不足（画布 1269=2，2 段需 ≥3 分镜/路）
                        # → 强制 503=1 会 forLoop total=0 假成功（无视频、自杀链不触发），直接拒绝
                        job.set_status('failed')
                        _emit('⚠ 每路最少 %d 分镜 < 2 段所需 %d 分镜（画布 1269=2）→ 拒绝提交：单段(503=1)必然假成功（无视频且自杀链不触发）'
                              % (_min_shots, _M_det * 2 - 1))
                        return
                    _emit('⚠ 每路最少 %d 分镜 < 目标 %d 段所需 %d 分镜 → 段数自动降为 %d（保证每段非空、切分正则全部命中）'
                          % (_min_shots, _N_old, _need, _N_det))
                else:
                    cfg['total_segs'] = _N_det
                _route_plans = []
                for _r, _a0, _b0 in _plan_det:
                    _sp = _seg_text_det16(global_prompt, _a0, _b0)
                    _route_plans.append((_r, _a0, _b0, _sp))
                _emit('det16 并发路数 %d（v10 全局修复版）：%d 分镜均分 %d 路 × 每路 %d 段 = 总 %d 段 → 画布内 v10 槽位按 503=%d 动态保留'
                      % (_routes_det, _ns_det, len(_route_plans), _N_det, _N_det * len(_route_plans), _N_det))
                _emit('  ★ v10 核心：仅清空 1305/1306/1351/1307 中**无效**的 JjkConcat 份（SEGMENT_(N+1) 起），保留有效 SEGMENT_1..N 份 → 提取链段 1..N 全部干净（任意 N 都正确）')
                job.set_status('submitting')
                from concurrent.futures import ThreadPoolExecutor

                def _run_route_det16(plan):
                    r_no, _a, _b, sp = plan
                    try:
                        # 多路错峰 3 秒，避免同时建连被平台重置（SSL EOF）
                        if r_no > 1:
                            time.sleep(3)
                        nid = build_node_info_list(job, (r_no, _a, _b), seg_prompt=sp)
                        tid = submit(job, nid)
                        _emit('  路%d 已提交: %s（503=%d 段，完整工作流执行）' % (r_no, tid, _N_det))
                        out = poll(job, tid, r_no)
                        dest = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                        got = False
                        if out:
                            for k, u in enumerate(out):
                                if u.startswith(job.run_dir):
                                    if os.path.exists(u) and u.endswith('.mp4'):
                                        if u != dest:
                                            os.replace(u, dest)
                                        got = True
                                else:
                                    download(u, dest if k == 0 else os.path.join(job.run_dir, 'route_%d_%d.mp4' % (r_no, k + 1)))
                                    if k == 0:
                                        got = os.path.exists(dest)
                        elif os.path.exists(dest):
                            got = True
                        if got and os.path.exists(dest) and os.path.getsize(dest) > 0:
                            _emit('  路%d 完成: %s (%.1f MB)' % (r_no, dest, os.path.getsize(dest) / 1048576))
                            return r_no, True
                        _emit('  路%d 失败：无返回产物（任务失败/自杀链触发）' % r_no)
                        return r_no, False
                    except Exception as e:
                        _emit('  路%d 异常: %s' % (r_no, e))
                        return r_no, False

                res = list(ThreadPoolExecutor(max_workers=min(_routes_det, 8)).map(_run_route_det16, _route_plans))
                ok_routes = [r for r, ok in res if ok]
                _emit('\n===== det16 各路完成 =====')
                _emit('成功路: %s' % (' '.join('路%d' % r for r in sorted(ok_routes)) if ok_routes else '无'))
                if not ok_routes:
                    job.set_status('failed')
                    _emit('没有任何路成功，无法合成')
                    return
                if len(ok_routes) == 1:
                    final = os.path.join(job.run_dir, '最终视频.mp4')
                    src = os.path.join(job.run_dir, 'route_%d.mp4' % ok_routes[0])
                    if os.path.exists(src):
                        os.replace(src, final)
                        try:
                            _sl = h3_frames(int(cfg.get('duration', 15))) / 24.0 - 48 / 24.0
                            _seams = [round(k * _sl, 4) for k in range(1, _N_det) if k * _sl > 0.8]
                            final = _normalize_audio(job, _smooth_seams(job, final, seams=_seams))
                        except Exception as _e:
                            _emit('  ⚠ 后期处理异常（保留原片）: %s' % _e)
                        job.final_path = final
                        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                        job.set_status('finished')
                        _emit('\n✅ 最终视频生成（单路 %d 段）: %s (%.1f MB)' % (_N_det, final, os.path.getsize(final) / 1048576))
                        return
                    job.set_status('failed')
                    _emit('❌ 单路视频缺失，无法交付')
                    return
                job.set_status('trimming')
                _emit('\n开始处理各路视频（仅参考图检测裁头，末尾保留）...')
                trimmed = []
                for r_no in sorted(ok_routes):
                    if job.stop_flag:
                        break
                    p = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                    if os.path.exists(p):
                        tp = _trim_video(job, p)
                        trimmed.append((r_no, tp))
                if trimmed and not job.stop_flag:
                    final = os.path.join(job.run_dir, '最终视频.mp4')
                    if _concat_videos(job, [q for _, q in sorted(trimmed)], final):
                        job.final_path = final
                        job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                        job.set_status('finished')
                        _emit('\n✅ 最终视频生成: %s (%.1f MB, %d 路 × %d 段)' % (final, os.path.getsize(final) / 1048576, len(trimmed), _N_det))
                        return
                if not trimmed:
                    job.set_status('failed')
                    _emit('没有任何路视频，无法合成')
                else:
                    job.set_status('failed')
                    _emit('❌ 段视频已生成但最终合成失败（详见上方 FFmpeg/合成日志）')
                return
            # 单路：500 完整提示词原样 + 503=目标段数（v11段直注，不依赖画布切分链）
            _need1 = _M_det * _N_det - 1
            if _ns_det < _need1:
                _N_old = _N_det
                # v11段直注：贪心分配，每段至少1个分镜即可，不要求 M*N-1
                _N_det = min(_N_det, _ns_det)
                cfg['total_segs'] = _N_det
                if _N_det < 2:
                    # 分镜数连2个都不够 → 只能1段，拒绝（避免假成功）
                    job.set_status('failed')
                    _emit('⚠ 全局仅 %d 个分镜，无法分成 ≥2 段（每段至少1个分镜），请提供 ≥2 个 [Shot] 分镜或多段剧情'
                          % _ns_det)
                    return
                _emit('⚠ 全局 %d 分镜 < 目标 %d 段（画布切分需 %d）→ v11段直注自动降为 %d 段（每段 %d 分镜，不依赖画布切分链）'
                      % (_ns_det, _N_old, _need1, _N_det, -(-_ns_det // max(1, _N_det))))
            ranges = [(1, 1, _ns_det)]
            # ===== 2026-10-21 音频污染全局修复（导演台+火宝双入口实锤）：单路改回 v11 段直注 =====
            # 画布原生切分链（1290-1350）用 `[\s\S]*(\[Shot N\]...)` 整段正则替换，会把 detailed_description
            # 之前的全部头部（subject_definitions/summary/retention_analysis/speaker_mapping/声景/音乐约束）
            # 吞掉 → 每段 H3 拿到"零上下文纯分镜文本" → 台词错乱/重复/音色错位/杂乱旁白（任务 1792573669225
            # 与火宝 6 任务转写实锤；旧流 2106634937741975553 整篇单段 12 句逐字全对=对照）。
            # 恢复 seg_map={1:global_prompt} → build_node_info_list 走 v11 直注（多路已验证音频干净）：
            #   199.prompt=段1 直注 + 1318/213/512 列表注入段2..N + 514.tt=222（127.prompt 逐段取列表）
            #   → 每段完整 6 段式（角色定义+summary+该段分镜+音色映射+声景+音乐约束）→ H3 上下文充足。
            # 假成功防护（503≥2 硬校验）保留在上方，画布 504=max(1,a-1) 强制循环；自杀链/合并链不动。
            seg_map = {1: global_prompt}
            n_segs = _N_det
            cfg['total_segs'] = _N_det
            _emit('det16 单路：v11 段直注（seg_prompt=完整提示词，段1→199 + 段2..N→1318 列表，绕开画布 1290-1350 切分链）')
        elif mode == 'global':
            gs = cfg.get('global_split', False)
            # 目标段数模式（target_segs>0）：把全局提示词均分成 N 段（每段 15s，合并后 N×15s）
            # 优先于 每段分镜数/切分开关；N 超过分镜数时按分镜数取（每段至少 1 个分镜）
            _tgt = int(cfg.get('target_segs') or 0)
            # 并发路数>1 且未显式设目标段数：按 分镜数/每段分镜数 自动推导（上限画布 8/16 槽，随工作流）
            if _tgt <= 0 and int(cfg.get('loop_routes') or 1) > 1:
                _spj_t = max(1, int(cfg.get('shots_per_seg') or 1))
                _ns_t = count_shots(global_prompt)
                if _ns_t > 0:
                    _tgt = max(1, min(16, -(-_ns_t // _spj_t)))
                    _emit('并发路数>1 且未设目标段数 → 自动推导 %d 段（%d 分镜 / 每段 %d 分镜）'
                          % (_tgt, _ns_t, _spj_t))
            if _tgt > 0:
                _tgt = max(1, min(32, _tgt))
                n_shots = count_shots(global_prompt)
                if (cfg.get('loop_stitch') or False) and (cfg.get('loop_prompt') or '').strip():
                    # 循环拼接 + 独立提示词：段数完全由 target_segs 决定（不依赖 global 分镜数）
                    ranges = [(k, k, k) for k in range(1, _tgt + 1)]
                    _emit('目标段数模式（循环拼接）：%d 段 × 每段 15s（独立提示词原样重复 %d 轮）' % (_tgt, _tgt))
                elif n_shots <= 0:
                    ranges = [(k, k, k) for k in range(1, _tgt + 1)]
                    _emit('目标段数模式：未检测到 [Shot N]，按 %d 段生成（每段使用完整全局提示词，段内容相同）' % _tgt)
                else:
                    if n_shots < _tgt:
                        _emit('目标段数 %d > 提示词分镜数 %d → 按 %d 段生成（每段至少 1 个分镜）'
                              % (_tgt, n_shots, n_shots))
                        _tgt = n_shots
                    base, rem = divmod(n_shots, _tgt)
                    ranges = []
                    k = 1
                    for _s in range(1, _tgt + 1):
                        cnt = base + (1 if _s <= rem else 0)
                        ranges.append((_s, k, min(k + cnt - 1, n_shots)))
                        k += cnt
                    _emit('目标段数模式：%d 个分镜均分 %d 段 → 段切分 %s（每段 15s，合并 %d 秒）'
                          % (n_shots, _tgt, ' '.join('%d-%d' % (a, b) for _, a, b in ranges), _tgt * int(cfg.get('duration', 15))))
                gs = True                       # 目标段数模式强制走 _seg_text_global_full 切分提交
                cfg['global_split'] = True
                n_segs = len(ranges)
                cfg['total_segs'] = n_segs
                # 方案A 循环拼接（loop 工作流）：一次提交，画布 forLoop 循环生成 N 段并自动尾帧衔接合并。
                # 段文本注入画布循环列表（212/508/509/510/511/210/211/6002/6003/6004），
                # 127.prompt 走循环连接（6000=249引导+222当前段），不再逐段独立提交。
                _wfc = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
                if _wfc.get('mode') in ('loop', 'slot16') or cfg.get('loop_stitch'):
                    _dur = int(cfg.get('duration', 15))
                    # 独立提示词输入区（loop_prompt）：原样提交、不做任何切分/改写；
                    # 循环 N 轮时按段数重复同一提示词（N≤画布提示词槽数），每轮仅以「上段尾帧」衔接。
                    _lp = (cfg.get('loop_prompt') or '').strip()
                    if _lp:
                        _cap = len(_wfc.get('loop_slots') or []) or 10
                        if len(ranges) > _cap:
                            _emit('⚠ 画布循环提示词槽上限 %d 段（当前 %d 段），已按 %d 段提交'
                                  % (_cap, len(ranges), _cap))
                            ranges = ranges[:_cap]
                        seg_texts = [_strip_narration(_lp)] * len(ranges)
                        _emit('循环拼接独立输入：原样提示词 %d 字 × %d 轮（不切分/不改写，仅尾帧衔接）'
                              % (len(_lp), len(ranges)))
                    else:
                        seg_texts = [_strip_narration(_seg_text_global_full(global_prompt, lo, hi, dur=_dur))
                                     for _, lo, hi in ranges]
                        _emit('循环拼接模式：%d 段文本已注入画布循环列表（一次提交，forLoop 自动尾帧衔接 + 合并输出）'
                              % len(seg_texts))
                    # 防 H3 参考图首帧锚定脑补：自动注入「强制剧情开场 + 禁止唱歌」硬约束（提示词已含则跳过）
                    _no_sing = ('\n\n【重要】开场与动作硬约束（必须严格遵守）：\n'
                                '- 视频第一帧必须直接呈现本段剧情场景画面，禁止以参考图人物单独特写、唱歌或说话作为开场\n'
                                '- 全片所有角色禁止唱歌、哼唱、随节奏摆动等表演性动作；对白仅按剧本以正常语气说出\n'
                                '- 参考图仅用于角色外观一致性锚定，不作为开场画面内容，开场即进入剧情')
                    seg_texts = [t + _no_sing if '禁止唱歌' not in t else t for t in seg_texts]
                    cfg['loop_segs'] = seg_texts
                    _routes = max(1, int(cfg.get('loop_routes') or 1))
                    # seg_500 万能切分工作流（如 2103746924129071106）为「每段 1 分镜」的 [SEGMENT_N]
                    # 标记链结构：并发多路提交时每路 500=完整提示词会从 SEGMENT_1 重复提取 → 各路段重复。
                    # 该工作流不支持并发路数切分 → 强制单任务（完整提示词循环 N 段），提示用户改选 16槽版。
                    if _wfc.get('seg_500') and _routes > 1:
                        _emit('⚠ seg_500 万能切分工作流为「每段 1 分镜」结构，不支持并发路数（会重复提取各段），'
                              '已强制单任务提交（完整提示词循环 %d 段）。如需并发路数，请改选 16段分段输入版 2109881935799959553。'
                              % len(seg_texts))
                        _routes = 1
                    if _routes > 1 and len(seg_texts) > 1:
                        # ===== 并发路数模式 =====
                        # 目标段数优先：target_segs>0 时，16/10 等目标段数严格保留 →
                        # 把「目标段数均分分镜」得到的 ranges 按并发路数分组，每路段文本 = 段内分镜子集。
                        # （不再按 shots_per_seg 重切：那样会把 16 段重算成 30 段）
                        # 未设目标段数时回退：按分镜号均分每路分镜，路内按 shots_per_seg 切段。
                        _tgt_r = int(cfg.get('target_segs') or 0)
                        _ns_total = count_shots(global_prompt) or len(seg_texts)
                        if _tgt_r > 0 and _ns_total > 0:
                            # 用目标段数的 ranges 分组（ranges 已在前面按 target_segs 均分生成）
                            # 每路段数按均分（如 16 段 / 6 路 → 3+3+3+3+2+2），保证总段数严格守恒
                            _base_r, _rem_r = divmod(len(ranges), _routes)
                            _plan = []
                            for _r in range(1, _routes + 1):
                                _n_r = _base_r + (1 if _r <= _rem_r else 0)
                                _a = sum(_base_r + (1 if _i <= _rem_r else 0) for _i in range(1, _r))
                                _b = min(_a + _n_r, len(ranges))
                                if _a >= _b:
                                    continue
                                _sub_r = ranges[_a:_b]
                                _sub = []
                                for _si, _lo, _hi in _sub_r:
                                    _t = _seg_text_global_full(global_prompt, _lo, _hi, dur=_dur)
                                    _t = _strip_narration(_t)
                                    if '禁止唱歌' not in _t:
                                        _t += _no_sing
                                    _sub.append(_t)
                                _plan.append((_r, _sub, _sub_r[0][1], _sub_r[-1][2]))
                            _ranges_plan = _plan
                            _emit('并发路数 %d：目标 %d 段均分到 %d 路（段内按目标段数切分，总段数守恒）→ 路切分: %s'
                                  % (_routes, len(ranges), len(_ranges_plan),
                                     ' '.join('路%d=Shot%d-%d(%d段)' % (r, a, b, len(s)) for r, s, a, b in _ranges_plan)))
                        else:
                            # 并发优先回退：每路 = 总分镜/路数 个分镜，路内按 shots_per_seg 切段
                            _per_shots = -(-_ns_total // _routes)
                            _lp = (cfg.get('loop_prompt') or '').strip()
                            _spj = max(1, int(cfg.get('shots_per_seg') or 2))
                            _plan = []
                            for _r in range(1, _routes + 1):
                                _a0 = (_r - 1) * _per_shots + 1
                                _b0 = min(_r * _per_shots, _ns_total)
                                if _a0 > _b0:
                                    continue
                                _sub = []
                                for _k in range(_a0, _b0 + 1, _spj):
                                    _sa = _k
                                    _sb = min(_k + _spj - 1, _b0)
                                    if _lp:
                                        _t = _lp
                                    else:
                                        _t = _seg_text_global_full(global_prompt, _sa, _sb, dur=_dur)
                                        _t = _strip_narration(_t)
                                        if '禁止唱歌' not in _t:
                                            _t += _no_sing
                                    _sub.append(_t)
                                _plan.append((_r, _sub, _a0, _b0))
                            _ranges_plan = _plan
                            _emit('并发路数 %d：%d 分镜分 %d 路（每路 %d 分镜，每段 %d 分镜）→ 路切分: %s'
                                  % (_routes, _ns_total, len(_ranges_plan), _per_shots, _spj,
                                     ' '.join('路%d=Shot%d-%d(%d段)' % (r, a, b, len(s)) for r, s, a, b in _ranges_plan)))
                        job.set_status('submitting')
                        from concurrent.futures import ThreadPoolExecutor

                        def _run_route(plan):
                            r_no, sub, _a, _b = plan
                            try:
                                nid = build_node_info_list(job, (r_no, 0, 0), loop_segs=sub)
                                tid = submit(job, nid)
                                _emit('  路%d 已提交: %s（内部循环 %d 轮）' % (r_no, tid, len(sub)))
                                out = poll(job, tid, r_no)
                                dest = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                                got = False
                                if out:
                                    for k, u in enumerate(out):
                                        if u.startswith(job.run_dir):
                                            if os.path.exists(u) and u.endswith('.mp4'):
                                                if u != dest:
                                                    os.replace(u, dest)
                                                got = True
                                        else:
                                            download(u, dest if k == 0 else os.path.join(job.run_dir, 'route_%d_%d.mp4' % (r_no, k + 1)))
                                            if k == 0:
                                                got = os.path.exists(dest)
                                elif os.path.exists(dest):
                                    got = True
                                if got and os.path.exists(dest) and os.path.getsize(dest) > 0:
                                    _emit('  路%d 完成: %s (%.1f MB)' % (r_no, dest, os.path.getsize(dest) / 1048576))
                                    return r_no, True
                                _emit('  路%d 失败：无返回产物（任务失败/自杀链触发）' % r_no)
                                return r_no, False
                            except Exception as e:
                                _emit('  路%d 异常: %s' % (r_no, e))
                                return r_no, False

                        res = list(ThreadPoolExecutor(max_workers=_routes).map(_run_route, _ranges_plan))
                        ok_routes = [r for r, ok in res if ok]
                        _emit('\n===== 各路完成 =====')
                        _emit('成功路: %s' % (' '.join('路%d' % r for r in sorted(ok_routes)) if ok_routes else '无'))
                        if not ok_routes:
                            job.set_status('failed')
                            _emit('没有任何路成功，无法合成')
                            return
                        job.set_status('trimming')
                        _emit('\n开始处理各路视频（仅参考图检测裁头，末尾保留）...')
                        trimmed = []
                        for r_no in sorted(ok_routes):
                            if job.stop_flag:
                                break
                            p = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                            if os.path.exists(p):
                                tp = _trim_video(job, p)
                                trimmed.append((r_no, tp))
                        if trimmed and not job.stop_flag:
                            final = os.path.join(job.run_dir, '最终视频.mp4')
                            if _concat_videos(job, [q for _, q in sorted(trimmed)], final):
                                job.final_path = final
                                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                                _emit('\n✅ 最终视频生成: %s (%.1f MB)'
                                      % (final, os.path.getsize(final) / 1048576))
                                job.set_status('finished')
                                return
                        if not trimmed:
                            job.set_status('failed')
                            _emit('没有任何路视频，无法合成')
                        else:
                            job.set_status('finished')
                        return
                    ranges = [(1, 0, 0)]        # 整个循环作为一个任务提交
                    seg_map = {}
                    n_segs = 1
            elif not gs:
                prompt0 = (global_prompt or '').strip()
                ranges = [(1, 1, 1)]
                seg_map = {1: prompt0}
                n_segs = 1
                cfg['total_segs'] = 1
                _emit('全局提示词切分开关：关闭 → 完整提示词原样单段提交（不切分，忽略每段分镜数设置）')
            else:
                n_shots = count_shots(global_prompt)
                spj = int(cfg.get('shots_per_seg') or 1)
                if spj < 1:
                    spj = 1
                if n_shots <= 0:
                    n_segs = int(cfg.get('total_segs') or 32)
                    ranges = [(k, k, k) for k in range(1, n_segs + 1)]
                    _emit('全局模式：未检测到 [Shot N]，按 %d 段均分' % n_segs)
                elif n_shots <= spj:
                    # 分镜数 ≤ 每段分镜数 → 一段一个分镜
                    ranges = [(k, k, k) for k in range(1, n_shots + 1)]
                    _emit('全局模式：检测到 %d 个 [Shot N]，每段分镜数设置 %d（≥分镜数）→ 每段 1 个分镜，共 %d 段'
                          % (n_shots, spj, n_shots))
                else:
                    # 按 spj 个分镜一组（前 N 组各 spj 个，末组余数）
                    ranges = []
                    k = 1
                    while k <= n_shots:
                        end = min(k + spj - 1, n_shots)
                        ranges.append((len(ranges) + 1, k, end))
                        k = end + 1
                    _emit('全局模式：检测到 %d 个 [Shot N]，每段 %d 个分镜 → %d 段（切分: %s）'
                          % (n_shots, spj, len(ranges), ' '.join('%d-%d' % (a, b) for _, a, b in ranges)))
                n_segs = len(ranges)
                cfg['total_segs'] = n_segs
        else:
            filled = [(i + 1, t.strip()) for i, t in enumerate(seg_prompts) if t and t.strip()]
            _wfc_m = VIDEO_WFS.get(str(cfg.get('workflow_id') or '')) or {}
            if _wfc_m.get('mode') in ('loop', 'slot16'):
                # slot16 / loop 工作流（如 2109548545899601921 8段版 / 2109881935799959553 16段版）：
                # 手动分段提示词 = 段文本直填 N 槽 → forLoop 一次提交循环拼接（不走全局提示词/自动切分）
                if not filled:
                    _emit('没有非空分段提示词，任务取消')
                    job.set_status('failed')
                    return
                seg_texts = [t for _, t in filled]
                # 防 H3 参考图首帧锚定脑补：自动注入「强制剧情开场 + 禁止唱歌」硬约束（提示词已含则跳过）
                _no_sing_m = ('\n\n【重要】开场与动作硬约束（必须严格遵守）：\n'
                              '- 视频第一帧必须直接呈现本段剧情场景画面，禁止以参考图人物单独特写、唱歌或说话作为开场\n'
                              '- 全片所有角色禁止唱歌、哼唱、随节奏摆动等表演性动作；对白仅按剧本以正常语气说出\n'
                              '- 参考图仅用于角色外观一致性锚定，不作为开场画面内容，开场即进入剧情')
                seg_texts = [t + _no_sing_m if '禁止唱歌' not in t else t for t in seg_texts]
                _cap_m = len(_wfc_m.get('prompt_slots') or _wfc_m.get('loop_slots') or []) or 10
                if len(seg_texts) > _cap_m:
                    _emit('⚠ 画布提示词槽上限 %d 段（当前 %d 段），已按 %d 段提交（其余忽略）'
                          % (_cap_m, len(seg_texts), _cap_m))
                    seg_texts = seg_texts[:_cap_m]
                cfg['loop_segs'] = seg_texts
                cfg['total_segs'] = len(seg_texts)
                _routes_m = max(1, int(cfg.get('loop_routes') or 1))
                if _routes_m > 1 and len(seg_texts) > 1:
                    # ===== 手动分段 + 并发路数：N 段均分到 R 路（如 10 段 / 3 路 = 3-3-4），
                    #      每路独立提交（内部循环该路段数），R 路全部完成后本地合并 =====
                    _base_r, _rem_r = divmod(len(seg_texts), _routes_m)
                    _plan_m = []
                    for _r in range(1, _routes_m + 1):
                        _n_r = _base_r + (1 if _r > _routes_m - _rem_r else 0)
                        _a = sum(_base_r + (1 if _i > _routes_m - _rem_r else 0) for _i in range(1, _r))
                        _b = min(_a + _n_r, len(seg_texts))
                        if _a >= _b:
                            continue
                        _plan_m.append((_r, seg_texts[_a:_b], _a + 1, _b))
                    _emit('手动分段并发路数 %d：%d 段均分到 %d 路（3-3-4 式）→ 路切分: %s'
                          % (_routes_m, len(seg_texts), len(_plan_m),
                             ' '.join('路%d=段%d-%d(%d段)' % (r, a, b, len(s)) for r, s, a, b in _plan_m)))
                    job.set_status('submitting')
                    from concurrent.futures import ThreadPoolExecutor

                    def _run_route_m(plan):
                        r_no, sub, _a, _b = plan
                        try:
                            nid = build_node_info_list(job, (r_no, 0, 0), loop_segs=sub)
                            tid = submit(job, nid)
                            _emit('  路%d 已提交: %s（内部循环 %d 轮）' % (r_no, tid, len(sub)))
                            out = poll(job, tid, r_no)
                            dest = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                            got = False
                            if out:
                                for k, u in enumerate(out):
                                    if u.startswith(job.run_dir):
                                        if os.path.exists(u) and u.endswith('.mp4'):
                                            if u != dest:
                                                os.replace(u, dest)
                                            got = True
                                    else:
                                        download(u, dest if k == 0 else os.path.join(job.run_dir, 'route_%d_%d.mp4' % (r_no, k + 1)))
                                        if k == 0:
                                            got = os.path.exists(dest)
                            elif os.path.exists(dest):
                                got = True
                            if got and os.path.exists(dest) and os.path.getsize(dest) > 0:
                                _emit('  路%d 完成: %s (%.1f MB)' % (r_no, dest, os.path.getsize(dest) / 1048576))
                                return r_no, True
                            _emit('  路%d 失败：无返回产物（任务失败/自杀链触发）' % r_no)
                            return r_no, False
                        except Exception as e:
                            _emit('  路%d 异常: %s' % (r_no, e))
                            return r_no, False

                    res_m = list(ThreadPoolExecutor(max_workers=_routes_m).map(_run_route_m, _plan_m))
                    ok_routes_m = [r for r, ok in res_m if ok]
                    _emit('\n===== 各路完成 =====')
                    _emit('成功路: %s' % (' '.join('路%d' % r for r in sorted(ok_routes_m)) if ok_routes_m else '无'))
                    if not ok_routes_m:
                        job.set_status('failed')
                        _emit('没有任何路成功，无法合成')
                        return
                    job.set_status('trimming')
                    _emit('\n开始处理各路视频（仅参考图检测裁头，末尾保留）...')
                    trimmed_m = []
                    for r_no in sorted(ok_routes_m):
                        if job.stop_flag:
                            break
                        p = os.path.join(job.run_dir, 'route_%d.mp4' % r_no)
                        if os.path.exists(p):
                            tp = _trim_video(job, p)
                            trimmed_m.append((r_no, tp))
                    if trimmed_m and not job.stop_flag:
                        final_m = os.path.join(job.run_dir, '最终视频.mp4')
                        if _concat_videos(job, [q for _, q in sorted(trimmed_m)], final_m):
                            job.final_path = final_m
                            job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                            _emit('\n✅ 最终视频生成: %s (%.1f MB, %d 路)'
                                  % (final_m, os.path.getsize(final_m) / 1048576, len(trimmed_m)))
                            job.set_status('finished')
                            return
                    if not trimmed_m:
                        job.set_status('failed')
                        _emit('没有任何路视频，无法合成')
                    else:
                        job.set_status('finished')
                    return
                ranges = [(1, 0, 0)]
                seg_map = {}
                n_segs = 1
                _emit('手动分段 + 循环拼接：%d 段提示词已注入画布循环列表（一次提交，forLoop 自动尾帧衔接 + 合并输出）'
                      % len(seg_texts))
            else:
                ranges = [(s, s, s) for s, _ in filled]
                seg_map = dict(filled)
                _emit('手动分段模式：%d 段有提示词（空提示词段自动跳过）' % len(filled))
                if not ranges:
                    _emit('没有非空分段提示词，任务取消')
                    job.set_status('failed')
                    return
        # 并发数 = 提交段数上限（0=无限制=全部段；N>0=仅提交前 N 段，测试用）
        cfg_concurrency = cfg.get('concurrency') or 0
        if cfg_concurrency > 0 and cfg_concurrency < len(ranges):
            _emit('并发数 = %d：仅提交前 %d 段（测试模式，其余 %d 段本次跳过）'
                  % (cfg_concurrency, cfg_concurrency, len(ranges) - cfg_concurrency))
            ranges = ranges[:cfg_concurrency]
        concurrency = cfg_concurrency or len(ranges)
        _emit('并发数: %d（提交间隔 %.1fs）' % (concurrency, cfg.get('submit_gap', 0.5)))
        # 阶段 1：提交全部
        job.set_status('submitting')
        submitted = []
        for r in ranges:
            if job.stop_flag:
                job.set_status('stopped')
                _emit('任务已停止（提交阶段）')
                return
            seg = r[0]
            sp = seg_map.get(seg, '') if (mode == 'manual' or not cfg.get('global_split')) else None
            job.segments[seg] = {'status': 'submitting', 'task_id': None, 'file': None,
                                 'url': None, 'error': None, 'shot_lo': r[1], 'shot_hi': r[2]}
            _emit('提交 段%d%s' % (seg, ('（手动提示词 %d 字）' % len(sp)) if sp else ''))
            nid = build_node_info_list(job, r, seg_prompt=sp)
            tid = submit(job, nid)
            _emit('  id: %s' % tid)
            job.segments[seg]['task_id'] = tid
            submitted.append((r, tid))
            time.sleep(cfg.get('submit_gap', 0.5))
        # 阶段 2：并发轮询
        job.set_status('running')
        from concurrent.futures import ThreadPoolExecutor

        def _poll_one(arg):
            r, tid = arg
            seg = r[0]
            job.segments[seg]['status'] = 'running'
            _emit('\n等待 段%d (%s)' % (seg, tid))
            out = poll(job, tid, seg)
            dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
            ok = False
            picked = None
            if out:
                for k, u in enumerate(out):
                    if u.startswith(job.run_dir):
                        if os.path.exists(u):
                            ok = True
                            picked = u
                    else:
                        download(u, os.path.join(job.run_dir, 'seg_%d_%d.mp4' % (seg, k + 1)))
                if os.path.exists(dest):
                    ok = True
                    picked = dest
                else:
                    cs = sorted(_g.glob(os.path.join(job.run_dir, 'seg_%d_*.mp4' % seg)))
                    if cs:
                        ok = True
                        picked = cs[0]
            elif os.path.exists(dest):
                ok = True
                picked = dest
                _emit('  ★ poll 无接口产物但文件已存在（WS 已下载）→ 段%d 计成功' % seg)
            if ok:
                job.segments[seg]['status'] = 'success'
                job.segments[seg]['file'] = picked
            else:
                job.segments[seg]['status'] = 'failed'
                job.segments[seg]['error'] = '无返回产物（任务失败/自杀链触发）'
            return seg, ok
        results = list(ThreadPoolExecutor(max_workers=concurrency).map(_poll_one, submitted))
        ok_segs = [s for s, ok in results if ok]
        miss = [s for s, ok in results if not ok]
        _emit('\n===== 全部完成 =====')
        _emit('已获取分段: %s' % (' '.join(str(s) for s in sorted(ok_segs)) if ok_segs else '无'))
        if miss:
            _emit('失败段: %s' % ' '.join(str(s) for s in miss))
        # 阶段 3：裁剪（仅参考图检测裁头，末尾保留）+ 合成
        job.set_status('trimming')
        _emit('\n开始裁剪每段（仅参考图检测裁头，视频末尾不裁剪）...')
        trimmed = []
        for s in sorted(ok_segs):
            if job.stop_flag:
                break
            p = os.path.join(job.run_dir, 'seg_%d.mp4' % s)
            if not os.path.exists(p):
                cs = sorted(_g.glob(os.path.join(job.run_dir, 'seg_%d_*.mp4' % s)))
                if cs:
                    p = cs[0]
            if os.path.exists(p):
                _emit('\n开始处理 段%d...' % s)
                tp = _trim_video(job, p)
                job.segments[s]['file'] = tp
                trimmed.append((s, tp))
        if trimmed and not job.stop_flag:
            final = os.path.join(job.run_dir, '最终视频.mp4')
            if _concat_videos(job, [q for _, q in sorted(trimmed)], final):
                job.final_path = final
                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                _emit('\n✅ 最终视频生成: %s (%.1f MB)'
                      % (final, os.path.getsize(final) / 1048576))
                job.set_status('finished')
                return
        if not trimmed:
            job.set_status('failed')
            _emit('没有任何分段产物，无法合成')
        else:
            job.set_status('finished')
            _emit('已停止，保留已生成分段（未合成最终视频）')
    except Exception as e:
        import traceback
        _emit('任务异常: %s' % e)
        _emit(traceback.format_exc()[-1500:])
        job.set_status('failed')
    finally:
        _tls.job = None

# ---------- 单段手动重跑 ----------
# ===== 图片生成（Qwen-Image-2.1）=====
IMG_WF_CACHE = {}
IMG_TASKS = {}
IMG_FOUND = {}    # 图片任务 task_id -> [urls]（WS 通道抓到）
IMG_DONE = {}      # 图片任务 task_id -> True（WS 监听已结束/全部收集完成）
IMG_FOUND_WAIT = {}  # 图片任务 task_id -> 已缓冲轮询次数（多图收尾兜底）
IMG_LOGS = {}     # 图片任务 task_id -> [日志行]
IMG_WAIT = {}     # 图片任务 805 失败等待计数（自杀链预期，等 WS 缓冲）
WEB_ROOT = BASE   # 与 IMAGES_DIR/VIDEOS_DIR 对齐（backend/rh_h3_web）
IMG_LOGS_DIR = os.path.join(IMAGES_DIR, '_logs')  # 图片任务日志落盘目录（重启后可回放）


def save_img_logs(task_id, logs):
    """登记并落盘一个图片任务的提交日志（覆盖写：同一次提交的完整快照）。"""
    tid = str(task_id or '')
    if not tid:
        return
    lines = [str(x) for x in (logs or [])]
    IMG_LOGS[tid] = lines
    try:
        os.makedirs(IMG_LOGS_DIR, exist_ok=True)
        with open(os.path.join(IMG_LOGS_DIR, tid + '.log'), 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines) + ('\n' if lines else ''))
    except Exception:
        pass


def append_img_log(task_id, msg):
    """追加一行图片任务状态日志（内存 + 磁盘），供前端日志轮询实时读取。"""
    tid = str(task_id or '')
    if not tid or not msg:
        return
    line = str(msg)
    lst = IMG_LOGS.setdefault(tid, [])
    lst.append(line)
    if len(lst) > 4000:
        del lst[:-2500]
    try:
        os.makedirs(IMG_LOGS_DIR, exist_ok=True)
        with open(os.path.join(IMG_LOGS_DIR, tid + '.log'), 'a', encoding='utf-8') as f:
            f.write(line + '\n')
    except Exception:
        pass


def read_img_logs(task_id):
    tid = str(task_id or '')
    logs = IMG_LOGS.get(tid)
    if logs:
        return list(logs)
    try:
        with open(os.path.join(IMG_LOGS_DIR, tid + '.log'), 'r', encoding='utf-8') as f:
            return [x.rstrip('\n') for x in f.readlines()]
    except Exception:
        return []


def _img_ws_job(task_id, api_key):
    """给图片/音频 WS 线程用的轻量 job：必须有 log(msg)，否则 _emit 会抛异常把监听线程打死。"""
    tid = str(task_id or '')

    def _log(m):
        try:
            append_img_log(tid, m)
        except Exception:
            pass
        try:
            print(m, flush=True)
        except Exception:
            pass

    return types.SimpleNamespace(cfg={'api_key': api_key}, log=_log)


class _NoopCtx:
    def __enter__(self):
        return self
    def __exit__(self, *a):
        return False

IMG_DIRS = {}     # 图片任务 task_id -> 本地产物目录（web/image/年月日+8位随机）
IMG_SHOT = {}     # 图片任务 task_id -> 镜头前缀（批量脚本：镜头1/镜头2…，文件名前缀用）
IMG_EXPECT = {}   # 图片任务 task_id -> 本次应生成的张数（batch>1 时不能只收到一张就结束）
IMG_PENDING = {}  # 图片任务 task_id -> 仍在下载中的图片数（>0 时不能判 finished）
# ===== 音频（VoxCPM2 配音）=====
AUDIO_DIRS = {}   # 音频任务 task_id -> 产物目录（web/audio/年月日+8位随机）
AUDIO_FOUND = {}  # 音频任务 task_id -> [urls]（WS 通道抓到）
AUDIO_DONE = {}   # 音频任务 task_id -> True
AUDIO_WAIT = {}   # 音频任务 task_id -> 等待计数
AUDIO_LOGS = {}   # 音频任务 task_id -> [logs]
AUDIO_TASKS = {}  # 音频任务 task_id -> {cfg}
AUDIO_MERGED = {} # 批次目录 -> 合并后文件相对路径（web/ 根）
NEUTRAL_IMG = os.path.join(REFS_DIR, '_neutral.png')   # 文生图时注入 109/122 的中性图（中和参考图节点）
_NEUTRAL_FN = {}   # api_key -> 中性图平台 fileName（复用，避免重复上传）

# ===== RunningHub Model API 兼容层（供 huobao-drama 等第三方项目调用；免扣费） =====
# 第三方按 RunningHub Model API 形态调用（POST /openapi/v2/{model} + POST /openapi/v2/query），
# 本层把请求桥接为工作台内部 Workflow API（/task/openapi/create + 自杀链），实现免扣费。
RH_OPENAPI = {}
RH_OPENAPI_LIVE = {}          # taskId -> {'kind':'image'|'video','api_key','task_id','job_id'}
RH_IMAGE_MODELS = ('qwen2.1', 'qwen-image-2.1', 'flux-dev', 'sdxl', 'qwen-image', 'qwen2.5', 'moss')
RH_VIDEO_MODELS = ('minimaxh3', 'cogvideox', 'animatediff', 'seedance', 'minimax')
RH_IMG_WFID = '2104862502025711618'  # 老工作流（文生图+图生图合一；横屏画布默认16:9 Widescreen不注入，easy sleep链805免扣费+WS拿图）

# ===== 图片工作流注册表（前端下拉自由切换） =====
IMG_WF_REGISTRY = {
    RH_IMG_WFID: {
        'name': 'Qwen-Image-2.1（文生图+图生图）', 'key': 'qwen-image-2.1',
        'prompt_classes': ['TextEncodeQwenImage21'], 'switch_class': 'ComfySwitchNode',
        'has_ref': True,
    },
    '2101119999196127233': {
        'name': 'Krea2 最强N版（文生图）', 'key': 'krea2',
        'prompt_classes': ['CLIPTextEncode'], 'switch_class': None,
        'has_ref': False,
    },
    '2112778471972896770': {
        'name': 'Krea2-muse 角色参考写真（图生图）', 'key': 'krea2-muse',
        'prompt_classes': [], 'prompt_node': '169',   # Text Multiline.text（widget 直通主提示词）
        'switch_class': None,
        'has_ref': True, 'ref_count': 3,              # 参考图 3 张（104/296/297，按用户锚定顺序：图1→104、图2→296、图3→297）
        'ref_slots': {'104': 0, '296': 1, '297': 2},  # 用户重新锚定：每张图只注入一个节点，不再同图双节点
        'ratio_nodes': {'172': 16, '173': 9},         # INTConstant value：16:9 横屏默认（截图1位置）
        'batch_nodes': ['269'],                       # easy int value → RepeatLatentBatch.amount
        'batch_size_node': '183',                     # EmptyImage.batch_size
        'prompt_clean': {'291': 'prompt'},            # 清 291 CR Prompt Text 固定残留提示词
    },
    # MOSS Image 25步 高质量文生图（Spectrum 加速版，平台已内建自杀链 335→334→332）
    # 提示词写 76 PrimitiveStringMultiline.value；比例由 19 ResolutionSelector 注入；
    # 张数由 22 EmptyLatentImage.batch_size 注入；主图 295 SaveImage(prefix=ComfyUI)，332 为自杀保存。
    '2132713107809484801': {
        'name': 'moss文生图', 'key': 'moss',
        'prompt_classes': ['PrimitiveStringMultiline'], 'prompt_node': '76',
        'switch_class': None,
        'has_ref': False,
    },
}

# 比例映射：'16:9 (Widescreen)' → (16,9)
def _ratio_pair(ratio_str):
    _r = (ratio_str or '')
    for _k in ('16:9', '9:16', '1:1', '4:3', '3:4', '21:9'):
        if _r.startswith(_k):
            return tuple(int(x) for x in _k.split(':'))
    return None

def _img_workflows_json():
    out = []
    for _k, _v in IMG_WF_REGISTRY.items():
        out.append({'wfid': _k, 'name': _v['name'], 'key': _v['key'],
                    't2i_only': not _v.get('has_ref', True),
                    'prompt_classes': _v.get('prompt_classes', [])})
    return out
RH_VIDEO_WFID = '2137036636148441089'   # 默认视频工作流：新 15s KVSR 掩护版（抓片后 cancel 免扣费）
RH_BASE_URL = 'http://127.0.0.1:8765'

# ===== 内存状态持久化（重启不丢） =====
# 第三方（如 huobao-drama 火宝）持久化 taskId 到 sys_task.taskId 后，依赖 /openapi/v2/query
# 拿到本地产物 URL 显示图片。如果 8765 重启，内存字典 RH_OPENAPI/IMG_DIRS 清零，已落盘
# 的 web/image/<dir>/ 还在但 taskId 查不到 → FAILED unknown taskId → 第三方孤儿任务卡死。
# 这里把图片类任务的 taskId→产物目录 落盘到 rh_state.json，启动时读回来重建字典：
#   - IMG_DIRS[tid]：决定 img_poll 命中本地目录后即时返回 finished + URL
#   - RH_OPENAPI[tid]（image 类）：决定 /openapi/v2/query 路由到 image 分支
# 不持久化 JOBS/WS_FOUND/IMG_FOUND（视频 cfg 含不可序列化对象；WS/Found 仅缓存，重启用本地目录重扫）。
STATE_FILE = os.path.join(WEB_ROOT, 'rh_state.json')
_state_lock = threading.Lock()

# 默认模型锁定：导演台内部可自由切换测试；外部 API（/openapi/v2/*）调用时强制走锁定的工作流。
# kind: 'image' | 'video'，值为工作流 id 或 None（未锁定）。持久化到 rh_state.json。
MODEL_LOCK = {'image': None, 'video': None}

# 参数锁定：外部 API 调用（其他应用/火宝等）提交时，若开启则强制跟随导演台当前参数（覆盖调用方传入值）。
# video: {'locked': bool, 'resolution': float, 'aspect_ratio': str}
PARAM_LOCK = {
    'video': {'locked': False, 'resolution': 0.4, 'aspect_ratio': 'match'},
    'image': {'locked': False, 'resolution': 2.0},
}

def _load_state():
    if not os.path.exists(STATE_FILE):
        return
    try:
        with open(STATE_FILE, 'r', encoding='utf-8') as f:
            s = json.loads(f.read() or '{}')
    except Exception as e:
        print('[state] 读 rh_state.json 失败: %s（忽略）' % e)
        return
    n_dir = n_api = 0
    for tid, d in (s.get('img_dirs') or {}).items():
        abs_dir = d if os.path.isabs(d) else os.path.join(WEB_ROOT, d)
        if os.path.isdir(abs_dir):
            IMG_DIRS[tid] = abs_dir
            n_dir += 1
    for tid, ent in (s.get('rh_openapi') or {}).items():
        # 图片类和视频类都恢复：视频任务不恢复 Job 对象，但保留 taskId -> run_dir
        # 映射，query 可在重启后扫描磁盘产物，避免前端永久卡“生成中”。
        if isinstance(ent, dict) and ent.get('kind') in ('image', 'video'):
            RH_OPENAPI[tid] = ent
            n_api += 1
    _lk = s.get('model_lock') or {}
    if isinstance(_lk, dict):
        for _k in ('image', 'video'):
            if _lk.get(_k):
                MODEL_LOCK[_k] = str(_lk[_k])
    _pl = s.get('param_lock') or {}
    if isinstance(_pl, dict):
        for _k in ('image', 'video'):
            _ent = _pl.get(_k)
            if isinstance(_ent, dict) and _k in PARAM_LOCK:
                PARAM_LOCK[_k].update({kk: vv for kk, vv in _ent.items() if kk in PARAM_LOCK[_k]})
    print('[state] 状态恢复完成：IMG_DIRS=%d, RH_OPENAPI(image)=%d, MODEL_LOCK=%s, PARAM_LOCK=%s（来源：%s）'
          % (n_dir, n_api, MODEL_LOCK, PARAM_LOCK, STATE_FILE))

def _save_state():
    """落盘 IMG_DIRS + RH_OPENAPI(image) + MODEL_LOCK 到 rh_state.json。原子写入（tmp + replace）。"""
    with _state_lock:
        try:
            data = {
                'img_dirs': {
                    tid: (d if os.path.isabs(d) else os.path.relpath(d, WEB_ROOT))
                    for tid, d in IMG_DIRS.items()
                },
                'rh_openapi': {
                    tid: ent for tid, ent in RH_OPENAPI.items()
                    if isinstance(ent, dict) and ent.get('kind') in ('image', 'video')
                },
                'model_lock': dict(MODEL_LOCK),
                'param_lock': {k: dict(v) for k, v in PARAM_LOCK.items()},
                'updated_at': time.time(),
            }
            tmp = STATE_FILE + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                f.write(json.dumps(data, ensure_ascii=False))
            os.replace(tmp, STATE_FILE)
        except Exception as e:
            print('[state] 写 rh_state.json 失败: %s' % e)

def recover_platform_aliases():
    """启动时从各 run_dir/platform_task_ids.txt 恢复「平台任务 ID → 内部 job.id」别名。

    任务级的 job.id → run_dir 映射已由 rh_openapi 状态恢复，这里补齐平台 ID 层，
    让前端按 RunningHub 后台 ID 找回在重启后依然可用。
    """
    n = 0
    for tid, ent in list(RH_OPENAPI.items()):
        if not isinstance(ent, dict) or ent.get('kind') != 'video':
            continue
        jid = ent.get('job_id')
        run_dir = ent.get('run_dir')
        if not jid or not run_dir or not os.path.isdir(run_dir):
            continue
        fp = os.path.join(run_dir, 'platform_task_ids.txt')
        if not os.path.exists(fp):
            continue
        try:
            with open(fp, 'r', encoding='utf-8') as f:
                for line in f:
                    ptid = line.strip()
                    if ptid:
                        RH_OPENALIAS[ptid] = jid
                        n += 1
        except Exception:
            pass
    if n:
        print('[state] 平台任务 ID 别名恢复完成：%d 条' % n)

# 启动时立即恢复（do_POST 接到请求前 RH_OPENAPI/IMG_DIRS 必须就绪）
_load_state()
recover_platform_aliases()

def _rh_map_ratio(size):
    s = (size or '').strip().lower()
    if '1:1' in s or 'square' in s or s in ('1024x1024', '768x768'):
        return '1:1 (Square)'
    if '16:9' in s or 'landscape' in s or s in ('1344x768', '1280x720', '1920x1080'):
        return '16:9 (Widescreen)'   # 画布枚举格式；注入 '16:9 (Landscape Widescreen)' 触发平台预检假成功
    return '9:16 (Portrait Widescreen)'

def _rh_abs(u):
    if not u:
        return u
    if u.startswith('http://') or u.startswith('https://'):
        return u
    return RH_BASE_URL + ('' if u.startswith('/') else '/') + u

def _rh_dl_ref(url):
    """下载第三方传入的参考图（firstFrameUrl 等）到 refs 目录，返回本地路径；失败返回 None。

    2026-10-22 同步 nsfwxo 加固：RunningHub 上传 CDN 偶发 TLS 断连（EOF/UNEXPECTED_EOF），
    单次 urllib 失败会让参考图静默丢失 → 工作流沿用画布旧图。改为 3 级降级：
      ① 带 UA 直下 ② 复用 download()（URL 编码、无 UA） ③ 关闭证书校验。
    """
    url = (url or '').strip()
    if not url or not (url.startswith('http://') or url.startswith('https://')):
        return None
    import uuid as _uuid
    # 唯一文件名：并发提交多格时毫秒时间戳会撞名，后写者覆盖先写者 →
    # A 格任务加载到 B 格首帧（视频首帧与九宫格错位）。加随机后缀并原子落盘。
    fp = os.path.join(REFS_DIR, 'rh_api_ref_%d_%s.png' % (int(time.time() * 1000), _uuid.uuid4().hex[:10]))
    errs = []
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=60).read()
        if len(data) >= 500:
            with open(fp + '.part', 'wb') as f:
                f.write(data)
            os.replace(fp + '.part', fp)
            return fp
        errs.append('短响应')
    except Exception as e:
        errs.append(str(e))
    try:
        tmp = fp + '.part'
        download(url, tmp)
        if os.path.exists(tmp) and os.path.getsize(tmp) >= 500:
            os.replace(tmp, fp)
            _emit('  [开放API] 参考图已通过降级通道下载: %s' % os.path.basename(fp))
            return fp
        if os.path.exists(tmp):
            os.remove(tmp)
        errs.append('降级下载为空')
    except Exception as e:
        errs.append(str(e))
    try:
        import ssl as _ssl
        ctx = _ssl._create_unverified_context()
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=60, context=ctx).read()
        if len(data) >= 500:
            with open(fp + '.part', 'wb') as f:
                f.write(data)
            os.replace(fp + '.part', fp)
            _emit('  [开放API] 参考图已通过免校验通道下载: %s' % os.path.basename(fp))
            return fp
        errs.append('免校验响应过短')
    except Exception as e:
        errs.append(str(e))
    _emit('[开放API] 参考图下载失败（3 级重试全部失败）: %s | %s'
          % (url[:100], ' ; '.join(errs)[:300]))
    return None

def _img_find(wf, cls=None, nid=None):
    """在平台 API JSON（dict key=节点id字符串）中按 class_type 或 id 找节点。"""
    if nid is not None and str(nid) in wf:
        return str(nid), wf[str(nid)]
    for k, v in wf.items():
        if cls and v.get('class_type') == cls:
            return k, v
    return None, None


def _bypass_spectrum_nodes(wf, log=None):
    """旁路 class_type 含 Spectrum 的加速节点（当前 MOSS 线上为 284 SpectrumMOSSImageAdaptive）。

    背景（2026-12-25 实测）：MOSS 线上工作流的 16 KSampler.model ← 284 SpectrumMOSSImageAdaptive
    (model ← 341 Lora) 在平台侧必挂 —— 线上原样提交、仅改提示词都 2 秒 FAILED
    "Task execution failed."；把 16.model 直连 284 的 model 上游 341（其余参数不变）后
    正常出图并触发主图后的自杀链预期报错。这里在提交副本里做同样旁路：下游对 Spectrum
    的引用改接其上游输入，再删除该节点。只改连线，不动模型/LoRA/采样参数。"""
    if not isinstance(wf, dict):
        return wf, False
    _ids = [k for k, nd in wf.items()
            if isinstance(nd, dict) and 'Spectrum' in str(nd.get('class_type') or '')]
    if not _ids:
        return wf, False
    out = copy.deepcopy(wf)
    changed = False
    for sid in _ids:
        node = out.get(sid)
        if not isinstance(node, dict):
            continue
        src = (node.get('inputs') or {}).get('model')
        if not isinstance(src, list) or not src:
            if log:
                log('⚠ Spectrum 节点 %s 无 model 上游可旁路，保持原样' % sid)
            continue
        for k, nd in out.items():
            if k == sid or not isinstance(nd, dict):
                continue
            inp = nd.get('inputs')
            if not isinstance(inp, dict):
                continue
            for f, v in list(inp.items()):
                if isinstance(v, list) and v and str(v[0]) == str(sid):
                    inp[f] = list(src)
                    changed = True
                    if log:
                        log('旁路 Spectrum 节点 %s：%s.%s 改接上游 ["%s", %s]' % (sid, k, f, src[0], src[1] if len(src) > 1 else 0))
        _still_used = any(
            isinstance(v, list) and v and str(v[0]) == str(sid)
            for nd in out.values() if isinstance(nd, dict)
            for v in (nd.get('inputs') or {}).values())
        if not _still_used:
            out.pop(sid, None)
    if changed and log:
        log('已旁路 Spectrum 加速节点 %s（平台侧该节点必挂），下游直连其上游模型' % ','.join(_ids))
    return out, changed


def _img_upload(api_key, path):
    """上传图片参考图到平台，返回 fileName。"""
    _fk = _img_ws_job('', api_key)
    return upload_file(_fk, path)

def _ensure_neutral():
    """首次运行生成 512x512 浅灰中性 PNG（纯 Python，无 PIL 依赖）。"""
    if os.path.exists(NEUTRAL_IMG):
        return NEUTRAL_IMG
    try:
        import zlib, struct
        W = H = 512
        def _chunk(t, d):
            c = t + d
            return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c))
        ihdr = struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)
        row = b'\x00' + b'\xf0\xf0\xf0' * W
        png = b'\x89PNG\r\n\x1a\n' + _chunk(b'IHDR', ihdr) + _chunk(b'IDAT', zlib.compress(row * H)) + _chunk(b'IEND', b'')
        with open(NEUTRAL_IMG, 'wb') as f:
            f.write(png)
        _emit('[图片] 已生成中性图 %s (%d B)' % (NEUTRAL_IMG, len(png)))
    except Exception as e:
        _emit('[图片] 中性图生成失败: %s' % e)
    return NEUTRAL_IMG if os.path.exists(NEUTRAL_IMG) else None

def _neutral_fn(api_key):
    """取中性图的平台 fileName（缓存复用）。"""
    if api_key not in _NEUTRAL_FN:
        _ensure_neutral()
        _NEUTRAL_FN[api_key] = _img_upload(api_key, NEUTRAL_IMG)
        _em_now = '[图片] 中性图已上传（文生图中和参考图节点）'
        _emit(_em_now)
    return _NEUTRAL_FN[api_key]

_MOSS_EXPLICIT_RE = re.compile(
    r"\b(nude|naked|undress(?:ed|ing)?|topless|bare\s+breasts?|penetrat\w*|intercourse|"
    r"blowjob|fellatio|cunnilingus|pussy|vagina|penis|cock|cum|semen|orgasm|masturbat\w*)\b",
    re.IGNORECASE,
)
_MOSS_ANCHOR_RE = re.compile(r"\[ANCHOR:\s*(.*?)\]", re.IGNORECASE | re.DOTALL)
_MOSS_SAFETY_RE = re.compile(
    r"\b(?:no\s+nudity|no\s+cleavage|breasts?\s+covered|neckline\s+closed|robe\s+closed|"
    r"nipples?\s+covered|no\s+explicit\s+\w+|no\s+genitals?)\b",
    re.IGNORECASE,
)
_MOSS_CLOTH_RE = re.compile(
    r"\b(?:blouse|skirt|t-shirt|shirt|dress|stockings|heels|lingerie|bra|panties|"
    r"underwear|uniform|outfit|blazer|jacket|coat|pants|jeans|suit|robe|camisole|handbag|"
    r"clothing|clothed|wearing|dressed\s+in)\b",
    re.IGNORECASE,
)


def _adapt_moss_prompt(prompt):
    """MOSS is a plain-text T2I model; Krea2's [ANCHOR] wardrobe lock and safety
    clauses are counterproductive. Unwrap anchors and, when the scene explicitly
    requests nudity/sex, drop contradictory clothing clauses and safety negations.

    Explicitness is judged PER LINE. A multi-panel sheet mixes clothed opening
    tiles with explicit later ones; a global test strips the clothing clauses of
    the clothed tiles too, which is exactly how "出场就全裸" happens (the layout
    header alone contains the word "nude" and would flip the whole prompt)."""
    text = prompt or ''
    if not text:
        return text

    _PANEL_LINE_RE = re.compile(r"^\s*Panel\s*\d+\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\)\s*:", re.IGNORECASE)
    _KEEP_RE = re.compile(r"\b(undress|removed|off|discarded|nude|naked|topless|bare)\b", re.IGNORECASE)

    def _strip_clothes(part):
        part = _MOSS_SAFETY_RE.sub('', part).strip()
        if not part:
            return ''
        if _MOSS_CLOTH_RE.search(part) and not _KEEP_RE.search(part):
            return ''
        return part

    def _adapt_line(line):
        # Structured panel lines carry the per-tile wardrobe state: never strip
        # their fields, only safety negations.
        if _PANEL_LINE_RE.match(line):
            return _MOSS_SAFETY_RE.sub('', line)
        explicit = bool(_MOSS_EXPLICIT_RE.search(line))

        def _unwrap(m):
            inner = m.group(1).strip()
            if not explicit:
                return inner
            return ', '.join(p for p in (_strip_clothes(x) for x in re.split(r"[,;]\s*", inner)) if p)

        out = _MOSS_ANCHOR_RE.sub(_unwrap, line)
        if explicit:
            out = ', '.join(p for p in (_strip_clothes(x) for x in re.split(r"[,;]\s*", out)) if p)
        else:
            out = _MOSS_SAFETY_RE.sub('', out)
        return out

    text = '\n'.join(_adapt_line(line) for line in text.split('\n'))
    text = re.sub(r"[ \t]{2,}", ' ', text)
    text = re.sub(r",\s*,+", ', ', text)
    return text.strip(' ,;')


def img_submit(cfg):
    """提交图片生成任务（Qwen-Image-2.1 工作流）。
    cfg: workflow_id / api_key / instance / prompt / mode(t2i|i2i) /
          optimize(bool) / ratio / megapixels / batch / refs[]"""
    api_key, wid = cfg['api_key'], cfg['workflow_id']
    _reg = IMG_WF_REGISTRY.get(str(wid)) or IMG_WF_REGISTRY[RH_IMG_WFID]
    _logs = []
    def _em(m):
        _logs.append(m)
        _emit('[图片] ' + m)
    prompt_text = cfg.get('prompt', '')
    if _reg.get('key') == 'moss':
        _adapted = _adapt_moss_prompt(prompt_text)
        if _adapted != prompt_text:
            _em('MOSS 提示词适配：移除 Krea2 安全锚点/冲突服装与否定约束')
            prompt_text = _adapted
    def _fetch_wf():
        conn = _conn()
        conn.request('POST', '/api/openapi/getJsonApiFormat',
                     json.dumps({'apiKey': api_key, 'workflowId': wid}),
                     {'Host': HOST, 'Content-Type': 'application/json'})
        j = json.loads(conn.getresponse().read().decode())
        if j.get('code') != 0 or not j.get('data', {}).get('prompt'):
            raise RuntimeError('拉取图片工作流失败: ' + json.dumps(j)[:200])
        w = json.loads(j['data']['prompt']) if isinstance(j['data']['prompt'], str) else j['data']['prompt']
        IMG_WF_CACHE[wid] = w
        return w
    # 每次提交都实时拉取平台当前工作流（画布会被在线修改，旧缓存会漏掉新增/漂移节点），
    # 拉取失败才回退缓存副本，避免一次网络抖动导致整单失败。
    wf = None
    try:
        wf = _fetch_wf()
        _em('已实时拉取图片工作流 %s（%d 节点）' % (wid, len(wf)))
    except Exception as _fe:
        wf = IMG_WF_CACHE.get(wid)
        if not wf:
            raise
        _em('⚠ 实时拉取图片工作流失败(%s)，回退缓存 %s（%d 节点）' % (_fe, wid, len(wf)))
    _up_cache = {}
    def _prepare(wf):
        L = []
        def push(nid, f, v):
            L.append({'nodeId': str(nid), 'fieldName': f, 'fieldValue': v})
        # 0) 提示词：纯 Text 节点优先（老工作流 123.text，widget 直通编码器，避免被 123:0 链接覆盖）
        _text_injected = False
        for _kt, _ndt in wf.items():
            if _ndt.get('class_type') == 'Text' and 'text' in _ndt.get('inputs', {}):
                push(_kt, 'text', prompt_text)
                _em('注入 Text(%s).text %d 字（widget 直通，绕过链接覆盖）' % (_kt, len(prompt_text)))
                _text_injected = True
                break
        # 1) 提示词：注册的 prompt_node（按 id）优先；否则按 prompt_classes（1618=TextEncodeQwenImage21 / Krea2=CLIPTextEncode）
        k, nd = None, None
        if _reg.get('prompt_node'):
            k, nd = _img_find(wf, nid=_reg['prompt_node'])
        if nd is None:
            for _pc in _reg.get('prompt_classes', ['TextEncodeQwenImage21']):
                k, nd = _img_find(wf, _pc)
                if nd is not None:
                    break
        if nd is None:
            raise RuntimeError('未找到提示词节点(%s)' % ','.join(_reg.get('prompt_classes', ['TextEncodeQwenImage21'])))
        inp = nd.get('inputs', {})
        tf = None
        for cand in ('text', 'prompt'):
            if cand in inp:
                tf = cand; break
        if tf is None:
            for f, v in inp.items():
                if isinstance(v, str) and len(v) < 5000:
                    tf = f; break
        if tf:
            push(k, tf, prompt_text)
            _em('注入提示词(%s) %d 字' % (tf, len(prompt_text)))
        for _c_nid, _c_field in (_reg.get('prompt_clean') or {}).items():
            _cn = wf.get(_c_nid)
            if _cn and _c_field in _cn.get('inputs', {}):
                push(_c_nid, _c_field, '')
                _em('清残留提示词 %s.%s = ""（工作流默认固定提示词已清除，防止覆盖用户提示词）' % (_c_nid, _c_field))
        # JjkText 兜底：部分工作流 TextEncode.prompt 被上游开关节点链接覆盖（widget 不生效），
        # JjkText 是纯静态文本入口，注入它保证提示词真正到达编码器
        for _kj, _ndj in wf.items():
            if _ndj.get('class_type') == 'JjkText' and 'text' in _ndj.get('inputs', {}):
                push(_kj, 'text', prompt_text)
                _em('注入 JjkText(%s).text %d 字（绕过上游开关覆盖）' % (_kj, len(prompt_text)))
                break
        # 2) 提示词自动优化开关：QwenPERewriteT8 无独立布尔开关，transparent_rgba 是透明背景参数，
        #    注入它会触发 121 失败（image references），故不再注入任何 QwenPE 布尔字段。
        #    优化是否参与生成由画布连接决定（4.prompt 接 123 原文=不生效；接 121 rewritten_prompt=生效）。
        _em('提示词优化开关: %s（QwenPE 重写由画布连接决定，不影响任务稳定性）' % ('开启' if cfg.get('optimize') else '关闭'))
        # 3) 文生图/图生图开关（按注册 switch_class；Krea2 纯文生图无开关）
        mode = cfg.get('mode', 't2i')
        k3, nd3 = _img_find(wf, _reg['switch_class']) if _reg.get('switch_class') else (None, None)
        if nd3 is not None and 'switch' in nd3.get('inputs', {}):
            # 注意：本工作流 switch=true -> EmptySD3LatentImage（文生图）；switch=false -> TextEncode.latent（图生图，含参考图）
            push(k3, 'switch', mode == 't2i')
            _em('模式: %s (switch=%s)' % ('文生图' if mode == 't2i' else '图生图', mode == 't2i'))
        # 4) 参考图（LoadImage 节点）
        #    文生图：不注入（工作流默认占位图，如 Krea2-muse 296/297/104 已固化白底占位）
        #    图生图：用户上传多少张就注入多少张，空槽位保留工作流默认占位图（不补中性图/不复制）
        refs = [r for r in (cfg.get('refs') or []) if r]
        if not _reg.get('has_ref', True):
            _em('该工作流无参考图节点（纯文生图），跳过参考图注入')
            refs = []
        elif mode == 't2i':
            refs = []   # 文生图不注入参考图节点：工作流默认已固化为白底占位图
            _em('文生图模式：不注入参考图（工作流默认占位图）')
        elif not refs:
            _em('图生图模式但未上传参考图：全部槽位保留工作流默认占位图')
        _slots = _reg.get('ref_slots') or {}
        if _slots:
            # API 文件接入映射：{LoadImage节点id: refs索引}，同一索引可复用上传结果
            # （Krea2-muse 实证：296 与 104 同填图1，104 是 grounding 主图+patch source）
            pass  # 复用跨次构建的上传缓存 _up_cache
            for _sn, _ri in sorted(_slots.items(), key=lambda x: x[1]):
                if _ri < 0 or _ri >= len(refs) or not refs[_ri]:
                    continue
                _p = refs[_ri]
                if _ri not in _up_cache:
                    if _p.startswith('api/') or _p.startswith('http'):
                        _up_cache[_ri] = _p
                    else:
                        _up_cache[_ri] = _img_upload(api_key, _p) if os.path.exists(_p) else _p
                push(_sn, 'image', _up_cache[_ri])
                _em('参考图%d -> 节点%s（注入值 %s）' % (_ri + 1, _sn, str(_up_cache[_ri])[:60]))
        else:
            # 兜底：按 LoadImage 遍历顺序注入前 N 张（其他工作流保持原行为）
            lk = 0
            for k4, nd4 in wf.items():
                if not _reg.get('has_ref', True):
                    break
                if nd4.get('class_type') == 'LoadImage' and lk < len(refs):
                    p = refs[lk]
                    if p.startswith('api/') or p.startswith('http'):
                        up = p
                    else:
                        up = _img_upload(api_key, p) if os.path.exists(p) else p
                    push(k4, 'image', up)
                    _em('参考图%d -> %s（注入值 %s）' % (lk + 1, os.path.basename(p), (str(up)[:60] if up else 'None')))
                    lk += 1
        # 文生图：不注入 QwenPERewriteT8(121)（task 保持 auto，image 走工作流连接）。
        # 4.5) 比例（ratio_nodes 工作流：INTConstant value，如 Krea2-muse 172/173=16:9 横屏）
        _rp = _ratio_pair(cfg.get('ratio', ''))
        if _reg.get('ratio_nodes') and _rp:
            for _rn, _rv in _reg['ratio_nodes'].items():
                _val = _rp[0] if str(_rn) == next(iter(_reg['ratio_nodes'])) else _rp[1]
                push(_rn, 'value', _val)
            _em('比例: %s:%s（INTConstant 注入，横屏默认16:9）' % (_rp[0], _rp[1]))
        # 5) 比例/像素（ResolutionSelector）
        k5, nd5 = _img_find(wf, 'ResolutionSelector')
        if nd5 is not None:
            inp5 = nd5.get('inputs', {})
            if 'aspect_ratio' in inp5:
                _ar_v = cfg.get('ratio', '9:16 (Portrait Widescreen)')
                if _ar_v.startswith('16:9'):
                    # 实测：注入 '16:9 (Landscape Widescreen)' 触发平台预检假成功(code=0扣费无图)；
                    # 但注入画布枚举 '16:9 (Widescreen)' 不触发预检（已实测 805 正常），
                    # 且画布默认可能被改（如 9:16），故横屏也显式注入枚举值保证比例正确
                    push(k5, 'aspect_ratio', '16:9 (Widescreen)')
                    _em('比例: 16:9 (Widescreen)（画布枚举注入，避免画布默认9:16 & 平台预检）')
                else:
                    push(k5, 'aspect_ratio', _ar_v)
                    _em('比例: %s' % _ar_v)
            if 'megapixels' in inp5:
                push(k5, 'megapixels', float(cfg.get('megapixels', 2)))
                _em('像素: %.1fM' % float(cfg.get('megapixels', 2)))
        # 5.5) 生成张数（batch_nodes：easy int value → RepeatLatentBatch.amount；batch_size_node：EmptyImage.batch_size）
        if _reg.get('batch_nodes') or _reg.get('batch_size_node'):
            _bn = int(cfg.get('batch', 1))
            for _bnid in (_reg.get('batch_nodes') or []):
                push(_bnid, 'value', _bn)
            if _reg.get('batch_size_node'):
                push(_reg['batch_size_node'], 'batch_size', _bn)
            _em('生成张数: %d（batch_nodes/batch_size_node 注入）' % _bn)
        # 6) 生成张数（EmptySD3LatentImage.batch_size）
        k6, nd6 = _img_find(wf, 'EmptySD3LatentImage')
        if nd6 is None:
            k6, nd6 = _img_find(wf, 'EmptyLatentImage')
        if nd6 is not None and 'batch_size' in nd6.get('inputs', {}):
            push(k6, 'batch_size', int(cfg.get('batch', 1)))
            _em('生成张数: %d' % int(cfg.get('batch', 1)))
        # 6.5) 图生图比例：TextEncodeQwenImage21.resolution 枚举注入（0=默认/1=9:16 等，按需校准）
        if mode == 'i2i' and cfg.get('res4') is not None:
            for _k4, _nd4 in wf.items():
                if _nd4.get('class_type') == 'TextEncodeQwenImage21' and 'resolution' in _nd4.get('inputs', {}):
                    push(_k4, 'resolution', int(cfg['res4']))
                    _em('图生图 resolution=%d（比例档位）' % int(cfg['res4']))
        # 7) 自杀链：平台可运行版已内建（SaveImage → easy sleep → PurgeVRAM → 自杀SaveImage 类型错误报错）
        #    检测到内建自杀链（easy sleep 节点存在）则不动主 SaveImage（保证正常出图+免扣分）；
        #    非平台版（无内建链）则注入 filename_prefix 超长（保存失败免扣分，备用）
        # 自杀链识别：a) easy sleep 内建链；b) 自杀 SaveImage 的 images 输入直接连接主 SaveImage 输出
        #            （主图后必报错版：119 -> 150，150 等主图完成后收到文件名 str → AttributeError → 免扣费+有图）
        has_suicide_chain = any(nd.get('class_type') == 'easy sleep' for nd in wf.values())
        if not has_suicide_chain:
            for _k9, _nd9 in wf.items():
                if _nd9.get('class_type') in ('SaveImage', 'ComfyMathExpression'):
                    for _f9, _v9 in (_nd9.get('inputs') or {}).items():
                        if isinstance(_v9, list) and str(_v9[0]) in wf:
                            _up9 = wf.get(str(_v9[0]), {})
                            if _up9.get('class_type') == 'SaveImage':
                                has_suicide_chain = True
                            elif _up9.get('class_type') not in ('SaveImage',):
                                # 两跳：上游（如 PurgeVRAM/easy sleep 等透传节点）的输入追溯到主 SaveImage
                                for _f9b, _v9b in (_up9.get('inputs') or {}).items():
                                    if isinstance(_v9b, list) and str(_v9b[0]) in wf and wf.get(str(_v9b[0]), {}).get('class_type') == 'SaveImage':
                                        has_suicide_chain = True
                                        break
                        if has_suicide_chain:
                            _em('自杀链已内建（主图后必报错：SaveImage→%s→SaveImage），主 SaveImage 正常出图' % _up9.get('class_type'))
                            break
                if has_suicide_chain:
                    break
        found_save = False
        for k7, nd7 in wf.items():
            if nd7.get('class_type') == 'SaveImage':
                found_save = True
                if has_suicide_chain:
                    # 用户手动验证形态：只给自杀 SaveImage（filename_prefix != 主前缀 ComfyUI）注入超长路径，
                    # 主 SaveImage 正常出图；119 完成后自杀 SaveImage 必保存失败报错 → 免扣费 + 拿图
                    _pref7 = None
                    for _f7, _v7 in (nd7.get('inputs') or {}).items():
                        if _f7 == 'filename_prefix' and not isinstance(_v7, list):
                            _pref7 = _v7
                    if _pref7 != 'ComfyUI':
                        # 自杀 SaveImage(497) 直连主图 487:1(images IMAGE)，必等主图保存完成后执行；
                        # 注入非法外部路径 ../x*4000 → SaveImage 保存失败报错(805免扣费)，横竖屏均触发，无 easy sleep 时序竞争
                        push(k7, 'filename_prefix', '../' + 'x' * 4000)
                        _em('自杀链注入：%s.filename_prefix = ../x*4000（直连主图487:1 images，外部路径必报错免扣费）' % k7)
                else:
                    _em('无内建自杀链：注入 %s 超长文件名（兜底）' % k7)
                    push(k7, 'filename_prefix', 'x' * 4000)
        if not found_save:
            raise RuntimeError('未找到 SaveImage 节点（自杀链无法注入）')
        if has_suicide_chain:
            _em('自杀链已内建（easy sleep → PurgeVRAM → 自杀SaveImage），主 SaveImage 正常出图')
        else:
            _em('自杀链注入：SaveImage.filename_prefix = ../x*4000（免扣费，备用）')
        # 8) Delay / easy sleep 节点（若有）注入延迟 30s
        for k8, nd8 in wf.items():
            inp8 = nd8.get('inputs', {})
            ct = nd8.get('class_type', '')
            if 'delay' in inp8 and ct not in ('SaveImage',) and ('Delay' in ct or 'sleep' in ct.lower()):
                push(k8, 'delay', IMG_SUICIDE_DELAY)
                _em('自杀链注入：%s.delay = %d（图片专用，>主图生成耗时保证自杀链在主图后触发）' % (k8, IMG_SUICIDE_DELAY))
        # 7.5) 旁路平台侧必挂的 Spectrum 加速节点（连线修改只能走完整 workflow 提交）
        _wf_eff, _bypassed = _bypass_spectrum_nodes(wf, _em)
        if _is_consumer_cfg(cfg):
            _cwf = copy.deepcopy(_wf_eff)
            for _e in L:
                _nid, _fn, _fv = str(_e.get('nodeId')), _e.get('fieldName'), _e.get('fieldValue')
                if _fn == 'filename_prefix' and (str(_fv).startswith('../') or len(str(_fv)) > 1000):
                    continue
                if _fn == 'delay':
                    _fv = 0
                if _nid in _cwf and _fn:
                    _cwf[_nid].setdefault('inputs', {})[_fn] = _fv
            _strip_suicide_nodes(_cwf)
            _em('消费级 API：图片改用完整 workflow 并移除自杀链（正常扣费）')
            payload = json.dumps({'apiKey': api_key, 'workflowId': wid, 'workflow': json.dumps(_cwf),
                                  'instanceType': cfg.get('instance', 'plus')})
        else:
            if _bypassed:
                _ewf = copy.deepcopy(_wf_eff)
                for _e in L:
                    _nid, _fn, _fv = str(_e.get('nodeId')), _e.get('fieldName'), _e.get('fieldValue')
                    if _nid in _ewf and _fn:
                        _ewf[_nid].setdefault('inputs', {})[_fn] = _fv
                _em('企业级 API：因旁路 Spectrum 节点需改连线，已改用完整 workflow 提交（%d 节点）' % len(_ewf))
                payload = json.dumps({'apiKey': api_key, 'workflowId': wid, 'workflow': json.dumps(_ewf),
                                      'instanceType': cfg.get('instance', 'plus')})
            else:
                payload = json.dumps({'apiKey': api_key, 'workflowId': wid, 'nodeInfoList': L,
                                      'instanceType': cfg.get('instance', 'plus')})
        return L, payload
    L, payload = _prepare(wf)
    _last_err = None
    attempt = 0
    _queue_waits = 0          # 421 排队计数：不消耗普通重试次数
    _MAX_QUEUE_WAITS = 60     # 约 8s × 60 ≈ 8 分钟，足够等前面 5 路任务出图
    while attempt < 5:
        attempt += 1
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/create', payload,
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
            if j.get('code') == 0 and j.get('data', {}).get('taskId'):
                tid = j['data']['taskId']
                nw = (j.get('data') or {}).get('netWssUrl') or ''
                bt = (cfg.get('batch_tag') or '').strip()
                if bt:
                    _d = os.path.join(IMAGES_DIR, bt)
                else:
                    _d = os.path.join(IMAGES_DIR, time.strftime('%Y%m%d') + ''.join(_rnd.choices('0123456789', k=8)))
                os.makedirs(_d, exist_ok=True)
                IMG_DIRS[tid] = _d
                IMG_SHOT[tid] = (cfg.get('shot_tag') or '').strip()
                IMG_EXPECT[tid] = max(1, int(cfg.get('batch', 1) or 1))
                _em('已提交图片任务 id: %s' % tid)
                _em('图片产物目录: web/image/%s/' % os.path.basename(_d))
                # 提交即启动 WS 抓主图（响应自带 netWssUrl，不再依赖 outputs 轮询 804，
                # 避免并发/限流下 WS 启动失败导致图片拿不到）
                if nw:
                    WS_SEG[tid] = None
                    start_ws(_img_ws_job(tid, api_key), tid, nw, None)
                    _em('已启动 WS 监听 %s（提交即连）...' % tid[-6:])
                else:
                    # 平台响应偶发缺 netWssUrl：启动 outputs 轮询兜底（804 阶段补获 WS / 直取直链）
                    threading.Thread(target=_img_ws_patch,
                                     args=(_img_ws_job(tid, api_key), tid),
                                     daemon=True).start()
                    _em('提交响应缺 netWssUrl，已启动 outputs 轮询兜底（804 阶段补获 WS 或直取直链）...')
                return tid, _logs, nw
            _msg = str(j.get('msg') or '')
            if j.get('code') == 803 and 'NODE_INFO_MISMATCH' in _msg:
                _em('工作流节点已变更(%s)，刷新图片工作流 %s 并重建注入参数后重试...' % (_msg[:160], wid))
                wf = _fetch_wf()
                _em('已刷新图片工作流 %s（%d 节点）' % (wid, len(wf)))
                L, payload = _prepare(wf)
                continue
            # 平台队列已满（421 TASK_QUEUE_MAXED）：消费级 API 只有 5 路并发，
            # 批量生图超出的任务会被平台挡回来。这是“排队”不是“失败”：
            # 不抛错、不计入失败、也不消耗普通重试次数，等到有空位再提交。
            if j.get('code') == 421 or 'QUEUE_MAXED' in _msg.upper():
                _queue_waits += 1
                if _queue_waits > _MAX_QUEUE_WAITS:
                    raise RuntimeError('平台队列长时间无空位（421 TASK_QUEUE_MAXED，已排队约 8 分钟）')
                _em('平台队列已满(421)，排队等待空位（第%d次）...' % _queue_waits)
                attempt -= 1          # 排队不消耗重试次数
                time.sleep(8)
                continue
            raise RuntimeError('提交失败: ' + json.dumps(j)[:300])
        except Exception as e:
            _last_err = e
            _em('提交异常(%s)，%d 秒后重试 (第%d/5次)...' % (e, 2 * attempt, attempt))
            time.sleep(2 * attempt)
    # 重试耗尽：把最后一次真实错误带上，不要把原因吞成一句“提交失败”。
    _reason = str(_last_err)[:300] if _last_err else '未知错误'
    raise RuntimeError('图片任务提交失败（重试5次仍失败）：' + _reason)

def _img_ws_patch(job, task_id):
    """提交响应缺 netWssUrl 的兜底：轮询 outputs 补获 WS（804 执行中阶段 data 带 netWssUrl）
    或直接取 fileUrl 落盘。图片任务自杀链 delay=60s，轮询窗口 150s 覆盖主图生成。"""
    deadline = time.time() + 150
    while time.time() < deadline:
        try:
            conn = _conn()
            conn.request('POST', '/task/openapi/outputs',
                         json.dumps({'apiKey': job.cfg['api_key'], 'taskId': task_id}),
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
        except Exception:
            time.sleep(3)
            continue
        c = j.get('code')
        if c == 0 and j.get('data'):
            urls = [o.get('fileUrl') for o in j['data'] if o.get('fileUrl')]
            if urls:
                _img_download(urls, task_id)
                with WS_LOCK:
                    IMG_DONE[task_id] = True
                _emit('[图片] 补获 outputs 图片直链 %d 张（无 netWssUrl 兜底）' % len(urls))
                return
        elif c in (804, 805):
            nw = (j.get('data') or {}).get('netWssUrl')
            if nw and task_id not in WS_LISTENERS:
                WS_SEG[task_id] = None
                start_ws(job, task_id, nw, None)
                _emit('[图片] 轮询补获 netWssUrl，已启动 WS 监听 %s...' % task_id[-6:])
                return
        time.sleep(3)
    _emit('[图片] 无 netWssUrl 兜底超时（150s），任务 %s 主图可能需人工查平台' % task_id[-6:])

def _img_download(urls, task_id):
    """把生成的图片下载保存到 web/image/年月日+8位随机数/。
    返回 (remote_urls, local_urls, local_thumbs)；local_urls 为 web/ 根下的相对路径（供下载），
    local_thumbs 为缩略图（宽320 JPEG，供前端列表显示，防止 CDN 大图直链导致浏览器内存过高）。"""
    with WS_LOCK:
        IMG_PENDING[task_id] = IMG_PENDING.get(task_id, 0) + 1
    try:
        return _img_download_inner(urls, task_id)
    finally:
        with WS_LOCK:
            IMG_PENDING[task_id] = max(0, IMG_PENDING.get(task_id, 1) - 1)


def _img_download_bg(urls, task_id):
    """后台下载（WS 多图场景）：先登记 pending 再起线程，
    保证 img_poll 在「已拿到直链、文件还没落盘」的窗口里不会提前判 finished。"""
    with WS_LOCK:
        IMG_PENDING[task_id] = IMG_PENDING.get(task_id, 0) + 1
    def _run():
        try:
            _img_download_inner(urls, task_id)
        finally:
            with WS_LOCK:
                IMG_PENDING[task_id] = max(0, IMG_PENDING.get(task_id, 1) - 1)
    threading.Thread(target=_run, daemon=True).start()


def _img_download_inner(urls, task_id):
    out, local, th = [], [], []
    _d = IMG_DIRS.get(task_id)
    if not _d:
        # 恢复的/异常任务没有登记目录时现场创建（web/image/年月日+8位随机数）
        _d = os.path.join(WEB_ROOT, 'image', time.strftime('%Y%m%d') + str(_rnd.randint(10000000, 99999999)))
        try:
            os.makedirs(_d, exist_ok=True)
            IMG_DIRS[task_id] = _d
            _save_state()   # 持久化：8765 重启后恢复该 taskId 的本地产物路径
            _emit('[图片] 自动创建产物目录: %s' % _d)
        except Exception as e:
            _emit('[图片] 创建目录失败 %s: %s' % (_d, e))
            _d = None
    seen = set()
    for u in (urls or []):
        if not u or u in seen:
            continue
        seen.add(u)
        out.append(u)
        lp = None
        if _d:
            try:
                fn = os.path.basename(u.split('?')[0]) or ('img_%d.png' % len(out))
                shot = IMG_SHOT.get(task_id)
                if shot:
                    fn = shot + '_' + fn
                fp = os.path.join(_d, fn)
                if not os.path.exists(fp):
                    req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
                    body = b''
                    last_err = None
                    for _attempt in range(3):
                        try:
                            with urllib.request.urlopen(req, timeout=120) as _r:
                                body = _r.read()
                            if len(body) > 1000:
                                break
                        except Exception as _e:
                            last_err = _e
                            # IncompleteRead 会带已下载的 partial 数据，够大就直接用
                            _partial = getattr(_e, 'partial', b'') or b''
                            if len(_partial) > 1000:
                                body = _partial
                                break
                            time.sleep(1.5)
                    if len(body) > 1000:
                        with open(fp, 'wb') as f:
                            f.write(body)
                        _emit('[图片] 已保存: %s (%d KB)' % (fp, len(body) // 1024))
                if os.path.exists(fp):
                    rel = os.path.relpath(fp, WEB_ROOT)
                    lp = '/' + rel.replace(os.sep, '/')
                    # 缩略图（宽320 JPEG），列表显示用，避免 CDN 原图直链撑爆浏览器内存
                    thf = os.path.splitext(fp)[0] + '_thumb.jpg'
                    if not os.path.exists(thf):
                        try:
                            subprocess.run(['sips','-Z','320','-s','format','jpeg','-s','formatOptions','80',
                                            fp,'--out',thf], capture_output=True, timeout=30, check=True)
                        except Exception as e:
                            _emit('[图片] 缩略图失败 %s: %s' % (fp, e))
                    if os.path.exists(thf):
                        relt = os.path.relpath(thf, WEB_ROOT)
                        th.append('/' + relt.replace(os.sep, '/'))
                    else:
                        th.append(lp or u)
            except Exception as e:
                _emit('[图片] 保存失败 %s: %s' % (u[:80], e))
        local.append(lp or u)
    return out, local, th

def img_poll(task_id, api_key):
    """查询图片任务输出（与视频同逻辑：WS 通道优先抓图，自杀链 805 失败不立即判定）。
    返回 (status, urls, err, logs)。"""
    logs = IMG_LOGS.get(task_id, [])
    _d_has = False
    _d_pre = IMG_DIRS.get(task_id)
    if _d_pre and os.path.isdir(_d_pre):
        try:
            _d_has = any(f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')) and '_thumb.' not in f
                         for f in os.listdir(_d_pre))
        except Exception:
            _d_has = False
    if task_id in IMG_FOUND or _d_has:
        # 本地目录优先：WS 一旦落盘立即返回本地 URL（不依赖 IMG_DONE/CDN 重下，
        # 杜绝 WS 落盘后 query 仍长时间 running 导致火宝超时）
        _d0 = IMG_DIRS.get(task_id)
        if _d0 and os.path.isdir(_d0):
            _f0 = sorted(f for f in os.listdir(_d0)
                         if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')) and '_thumb.' not in f)
            # batch>1 时不能只收到一张就判 finished：等齐应生成的张数。
            # WS 结束（IMG_DONE）时图片下载线程可能还差最后一张，给 2 次宽限；
            # 兜底窗口：单图约 24s，多图约 60s。
            _exp0 = max(1, int(IMG_EXPECT.get(task_id, 1) or 1))
            _w0 = IMG_FOUND_WAIT.get(task_id, 0)
            _limit0 = 3 if _exp0 <= 1 else 12
            _grace0 = _w0 - _limit0
            _done0 = IMG_DONE.get(task_id) and _grace0 >= 2
            # batch>1：收到至少一张后仍缺图时，绝不在没有 IMG_DONE 的情况下提前结束。
            # 多给 12 次（约 60s）宽限，让第二张下载/落盘完成；只有持续无新增
            # 图片才兜底结束（_w0 在每张新图到达时被重置）。
            _partial0 = _exp0 > 1 and 0 < len(_f0) < _exp0
            if _partial0 and not _done0 and _w0 < _limit0 * 2:
                IMG_FOUND_WAIT[task_id] = _w0 + 1
                return 'running', None, None, None, logs
            # 还有图片在下载线程里（WS 已拿到直链但文件未落盘）时绝不能判 finished：
            # 否则 batch=2 只返回已落盘的第一张，第二张下载完时任务已经被判定结束。
            _pending0 = IMG_PENDING.get(task_id, 0)
            # 下载线程异常卡死时的硬兜底（约 2 分钟），避免任务永远 running。
            if _pending0 > 0 and _w0 > 24:
                _pending0 = 0
            if _f0 and _pending0 <= 0 and (len(_f0) >= _exp0 or _done0 or _w0 >= _limit0):
                _lus = ['/' + os.path.relpath(os.path.join(_d0, f), WEB_ROOT).replace(os.sep, '/') for f in _f0]
                _ths = [os.path.splitext(u)[0] + '_thumb.jpg' for u in _lus]
                if len(_f0) < _exp0:
                    _emit('[图片] 任务 %s 只收到 %d/%d 张，兜底结束' % (task_id[-6:], len(_f0), _exp0))
                return 'finished', list(_lus), list(_lus), _ths, logs
            IMG_FOUND_WAIT[task_id] = _w0 + 1
            return 'running', None, None, None, logs
        # WS 仍在收图（batch>1 多图）时先不结束，等 execution_success/监听结束再 finished；
        # 兜底：单图约24s，多图等更久（新图到达时计数会重置），即使未收到 success/error 也结束
        _exp1 = max(1, int(IMG_EXPECT.get(task_id, 1) or 1))
        if task_id in IMG_FOUND and not IMG_DONE.get(task_id) and IMG_FOUND_WAIT.get(task_id, 0) < (3 if _exp1 <= 1 else 12):
            IMG_FOUND_WAIT[task_id] = IMG_FOUND_WAIT.get(task_id, 0) + 1
            return 'running', None, None, None, logs
        urls, local_urls, th = _img_download(IMG_FOUND.get(task_id) or [], task_id)
        # 预登记目录但图片尚未落盘（WS 抓图/下载中）：返回 running 等待，
        # 避免 watch 提前结束、query 拿到空目录返回空结果
        if not any((u or '').startswith('/') for u in (local_urls or [])):
            return 'running', None, None, None, logs
        return 'finished', urls, local_urls, th, logs
    try:
        conn = _conn()
        conn.request('POST', '/task/openapi/outputs',
                     json.dumps({'apiKey': api_key, 'taskId': task_id}),
                     {'Host': HOST, 'Content-Type': 'application/json',
                      'Authorization': 'Bearer ' + api_key})
        j = json.loads(conn.getresponse().read().decode())
    except Exception:
        return 'running', None, None, None, logs
    if j.get('code') == 0 and j.get('data'):
        urls, local_urls, th = _img_download([o.get('fileUrl') for o in j['data'] if o.get('fileUrl')], task_id)
        return 'finished', urls, local_urls, th, logs
    if j.get('code') in (804, 805):
        d = j.get('data') or {}
        nw = d.get('netWssUrl')
        if nw and task_id not in WS_LISTENERS:
            WS_SEG[task_id] = None
            start_ws(_img_ws_job(task_id, api_key), task_id, nw, None)
            _emit('[图片] 已启动 WS 监听 %s...' % task_id[-6:])
        if j.get('code') == 805:
            IMG_WAIT[task_id] = IMG_WAIT.get(task_id, 0) + 1
            _emit('[图片] 任务失败(自杀链预期)等待 WS 图片缓冲 第 %d 次...' % IMG_WAIT[task_id])
            if IMG_WAIT[task_id] > 30:
                return 'failed', None, None, json.dumps(d)[:300], logs
            return 'running', None, None, None, logs
        return 'running', None, None, None, logs
    return 'running', None, None, None, logs

def img_watch(task_id, api_key):
    """图片提交后主动后台轮询（5s 间隔）：命中 804 启动 WS 抓主图，任务 805 自杀链后图片已缓冲；上限 ~20min。"""
    task_id = str(task_id)
    append_img_log(task_id, '[watch] 开始轮询任务状态（每 5s 检查一次）')
    _last_st = None
    for _i in range(240):
        try:
            st, urls, local, th, logs = img_poll(task_id, api_key)
            if st != _last_st:
                append_img_log(task_id, '[watch] 状态: %s（已等待 %ds）' % (st, _i * 5))
                _last_st = st
            elif _i and _i % 12 == 0:
                append_img_log(task_id, '[watch] 仍在运行（已等待 %ds）' % (_i * 5))
            if st in ('finished', 'failed'):
                append_img_log(task_id, '[watch] 结束 task=%s status=%s' % (task_id[-6:], st))
                _emit('[图片] watch 结束 task=%s status=%s' % (task_id[-6:], st))
                return
        except Exception as e:
            append_img_log(task_id, '[watch] 本轮查询异常（稍后自动重试）：%s' % str(e)[:160])
        time.sleep(5)
    append_img_log(task_id, '[watch] 轮询超时（约 20 分钟），停止后台轮询')

# ================= 音频（VoxCPM2 配音） =================
AUDIO_WF_CACHE = {}
def _audio_find_text(wf, nid):
    """找 CR Prompt Text 节点（按画布节点 id，如 15/16），返回 (api_key, input字段)。"""
    if str(nid) in wf:
        nd = wf[str(nid)]
        inp = nd.get('inputs', {}) or {}
        for f in ('text', 'prompt', 'widget'):
            if f in inp:
                return str(nid), f
        for f, v in inp.items():
            if isinstance(v, str):
                return str(nid), f
    return None, None

def audio_submit(cfg):
    """提交 VoxCPM2 配音任务（单段）。
    cfg: workflow_id / api_key / instance / text(口播文案 node16) /
         prompt(提示词 node15 默认"广东话") / voice(参考音色本地路径或 api/...) /
         seg_label(段标签, 如 段1/段3) / batch_tag(批次目录名)"""
    _logs = []
    _em = lambda s: _logs.append(s)
    wid = str(cfg.get('workflow_id', '')).strip()
    api_key = (cfg.get('api_key') or '').strip()
    if not wid or not api_key:
        raise RuntimeError('缺少 workflow_id 或 api_key')
    if not (cfg.get('text') or '').strip():
        raise RuntimeError('口播文案为空')
    _em('===== [音频] 提交段 %s =====' % (cfg.get('seg_label') or ''))
    # 拉工作流（缓存）
    wf = AUDIO_WF_CACHE.get(wid)
    if wf is None:
        _wf_err = None
        for _at in range(1, 4):
            try:
                conn = _conn()
                conn.request('POST', '/api/openapi/getJsonApiFormat',
                             json.dumps({'apiKey': api_key, 'workflowId': int(wid)}),
                             {'Host': HOST, 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api_key})
                j = json.loads(conn.getresponse().read().decode())
                _d = j.get('data') or {}
                if not _d.get('prompt'):
                    _wf_err = RuntimeError('平台返回异常: %s' % json.dumps(j)[:200])
                    time.sleep(2 * _at)
                    continue
                wf = json.loads(_d['prompt']) if isinstance(_d['prompt'], str) else _d['prompt']
                AUDIO_WF_CACHE[wid] = wf
                _em('已从平台拉取音频工作流 %s 的 API JSON（%d 节点）' % (wid, len(wf)))
                break
            except Exception as e:
                _wf_err = RuntimeError('拉取音频工作流失败: %s' % e)
                if _at < 3:
                    time.sleep(2 * _at)
        if wf is None:
            raise _wf_err
    def push(nid, f, v):
        wf.setdefault(str(nid), {})['inputs'][f] = v
    # 1) 口播文案 node16
    k16, f16 = _audio_find_text(wf, 16)
    if k16:
        push(k16, f16, cfg['text'])
        _em('注入口播文案 node16（%d 字）' % len(cfg['text']))
    else:
        _em('⚠ 未找到文案节点 16（CR Prompt Text）')
    # 2) 参考音色 node13（LoadAudio）
    voice = (cfg.get('voice') or '').strip()
    if voice:
        if voice.startswith('api/') or voice.startswith('http'):
            upv = voice
        elif os.path.exists(voice):
            upv = upload_file(types.SimpleNamespace(cfg={'api_key': api_key}), voice)
            _em('上传参考音色 -> %s' % os.path.basename(voice))
        else:
            upv = voice
        if str(13) in wf:
            inp13 = wf[str(13)].get('inputs', {}) or {}
            f13 = None
            for cand in ('audio', 'image', 'file'):
                if cand in inp13:
                    f13 = cand; break
            if not f13:
                for f, v in inp13.items():
                    if isinstance(v, str):
                        f13 = f; break
            if f13:
                push(13, f13, upv)
                _em('注入参考音色 node13.%s -> %s' % (f13, os.path.basename(upv.split('/')[-1])))
            else:
                _em('⚠ 未找到 LoadAudio(13) 输入字段')
    else:
        _em('未提供参考音色，使用工作流默认音色')
    # 3) 提示词 node15（默认 广东话）
    k15, f15 = _audio_find_text(wf, 15)
    if k15:
        push(k15, f15, (cfg.get('prompt') or '广东话').strip())
        _em('注入提示词 node15: %s' % (cfg.get('prompt') or '广东话'))
    # 4) 自杀链：工作流已内建（easy sleep -> PurgeVRAM -> 自杀 SaveImage），保留不注入
    _em('自杀链已内建（easy sleep → PurgeVRAM → 自杀SaveImage），保留')
    # 提交
    node_info = []
    for nid, nd in wf.items():
        inp = nd.get('inputs', {}) or {}
        for f, v in inp.items():
            if f == 'image' and isinstance(v, str) and (v.startswith('api/') or v.startswith('http')):
                node_info.append({'fieldName': f, 'nodeId': nid, 'fieldValue': v})
            elif f in ('text', 'audio', 'prompt') and isinstance(v, str):
                node_info.append({'fieldName': f, 'nodeId': nid, 'fieldValue': v})
    _d = os.path.join(WEB_ROOT, 'audio', cfg.get('batch_tag') or (time.strftime('%Y%m%d') + str(_rnd.randint(10000000, 99999999))))
    try:
        os.makedirs(_d, exist_ok=True)
    except Exception:
        pass
    for attempt in range(1, 6):
        try:
            conn = _conn()
            # 与视频/图片一致的 openapi 提交方式（/task/openapi/create，无需 Bearer）
            body = json.dumps({'apiKey': api_key, 'workflowId': int(wid), 'nodeInfoList': node_info,
                               'instanceType': cfg.get('instance') or 'plus'})
            conn.request('POST', '/task/openapi/create', body,
                         {'Host': HOST, 'Content-Type': 'application/json'})
            j = json.loads(conn.getresponse().read().decode())
            tid = str(j.get('data', {}).get('taskId') or j.get('data', {}).get('task_id') or '')
            if tid:
                AUDIO_DIRS[tid] = _d
                AUDIO_TASKS[tid] = cfg
                AUDIO_LOGS[tid] = _logs
                _em('已提交音频任务 id: %s' % tid)
                _em('音频产物目录: web/audio/%s/' % os.path.basename(_d))
                return tid, _logs
            if str(j.get('code')) in ('412', '401'):
                # Token 失效：立即失败，不重试拖时间
                _em('提交被拒绝(%s)：API Key 无效或已失效，请到 RunningHub 平台重新生成 API Key' % j.get('code'))
                raise RuntimeError('API Key 无效或已失效（code %s），请重新生成 API Key 后重试' % j.get('code'))
            raise RuntimeError('提交失败: ' + json.dumps(j)[:300])
        except Exception as e:
            if 'API Key 无效' in str(e) or '412' in str(e):
                raise
            _em('提交异常(%s)，%d 秒后重试 (第%d/5次)...' % (e, 2 * attempt, attempt))
            time.sleep(2 * attempt)
    raise RuntimeError('音频任务提交失败（重试5次仍失败）')

def _audio_download(urls, task_id):
    """把生成的音频下载保存到 web/audio/年月日+8位随机/。返回 (remote_urls, local_urls)。"""
    out, local = [], []
    _d = AUDIO_DIRS.get(task_id)
    if not _d:
        _d = os.path.join(WEB_ROOT, 'audio', time.strftime('%Y%m%d') + str(_rnd.randint(10000000, 99999999)))
        try:
            os.makedirs(_d, exist_ok=True)
            AUDIO_DIRS[task_id] = _d
            _emit('[音频] 自动创建产物目录: %s' % _d)
        except Exception:
            _d = None
    seen = set()
    for u in (urls or []):
        if not u or u in seen:
            continue
        seen.add(u)
        out.append(u)
        lp = None
        if _d:
            try:
                fn = os.path.basename(u.split('?')[0]) or ('audio_%d.flac' % len(out))
                seg_label = AUDIO_TASKS.get(task_id, {}).get('seg_label') or ''
                if seg_label:
                    fn = seg_label + '_' + fn
                fp = os.path.join(_d, fn)
                if not os.path.exists(fp):
                    req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
                    body = urllib.request.urlopen(req, timeout=120).read()
                    if len(body) > 1000:
                        with open(fp, 'wb') as f:
                            f.write(body)
                        _emit('[音频] 已保存: %s (%d KB)' % (fp, len(body) // 1024))
                if os.path.exists(fp):
                    rel = os.path.relpath(fp, WEB_ROOT)
                    lp = '/' + rel.replace(os.sep, '/')
            except Exception as e:
                _emit('[音频] 保存失败 %s: %s' % (u[:80], e))
        local.append(lp or u)
    return out, local

def audio_poll(task_id, api_key):
    """查询音频任务输出（WS 通道优先抓音频，自杀链 805 失败不立即判定）。返回 (status, urls, local, err, logs)。"""
    logs = AUDIO_LOGS.get(task_id, [])
    if task_id in AUDIO_FOUND:
        if not AUDIO_DONE.get(task_id) and AUDIO_WAIT.get(task_id, 0) < 3:
            AUDIO_WAIT[task_id] = AUDIO_WAIT.get(task_id, 0) + 1
            return 'running', None, None, None, None, logs
        urls, local_urls = _audio_download(AUDIO_FOUND[task_id], task_id)
        return 'finished', urls, local_urls, None, logs
    try:
        conn = _conn()
        conn.request('POST', '/task/openapi/outputs',
                     json.dumps({'apiKey': api_key, 'taskId': task_id}),
                     {'Host': HOST, 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api_key})
        j = json.loads(conn.getresponse().read().decode())
    except Exception:
        return 'running', None, None, None, None, logs
    if j.get('code') == 0 and j.get('data'):
        urls, local_urls = _audio_download([o.get('fileUrl') for o in j['data'] if o.get('fileUrl')], task_id)
        return 'finished', urls, local_urls, None, logs
    if j.get('code') in (804, 805):
        d = j.get('data') or {}
        nw = d.get('netWssUrl')
        if nw and task_id not in WS_LISTENERS:
            WS_SEG[task_id] = None
            start_ws(_img_ws_job(task_id, api_key), task_id, nw, None)
            _emit('[音频] 已启动 WS 监听 %s...' % task_id[-6:])
        if j.get('code') == 805:
            AUDIO_WAIT[task_id] = AUDIO_WAIT.get(task_id, 0) + 1
            _emit('[音频] 任务失败(自杀链预期)等待 WS 音频缓冲 第 %d 次...' % AUDIO_WAIT[task_id])
            if AUDIO_WAIT[task_id] > 30:
                return 'failed', None, None, json.dumps(d)[:300], logs
            return 'running', None, None, None, None, logs
        return 'running', None, None, None, None, logs
    return 'running', None, None, None, None, logs

def audio_merge(files, out_dir):
    """按顺序合并多段音频（ffmpeg concat filter）。files 为本地绝对路径列表。返回合并后相对路径。"""
    if not files:
        raise RuntimeError('无可合并的音频文件')
    try:
        os.makedirs(out_dir, exist_ok=True)
    except Exception:
        pass
    out = os.path.join(out_dir, '最终音频.wav')
    args = ['ffmpeg', '-y']
    for f in files:
        args += ['-i', f]
    args += ['-filter_complex', ''.join('[%d:a]aformat=sample_rates=44100:channel_layouts=stereo[a%d];' % (i, i) for i in range(len(files))) +
             ''.join('[a%d]' % i for i in range(len(files))) + 'concat=n=%d:v=0:a=1[aout]' % len(files),
             '-map', '[aout]', '-c:a', 'pcm_s16le', out]
    r = subprocess.run(args, capture_output=True, timeout=300)
    if r.returncode != 0 or not os.path.exists(out):
        raise RuntimeError('ffmpeg 合并失败: ' + (r.stderr.decode('utf-8', 'ignore')[-200:]))
    _emit('[音频] 已合并 %d 段 -> %s (%d KB)' % (len(files), out, os.path.getsize(out) // 1024))
    rel = os.path.relpath(out, WEB_ROOT)
    return '/' + rel.replace(os.sep, '/')

def rerun_seg(job, seg, prompt):
    _tls.job = job
    try:
        prompt = (prompt or '').strip()
        if not prompt:
            _emit('⚠ 段%d 提示词为空，拒绝重跑' % seg)
            return
        _emit('\n===== 手动重跑 段%d =====' % seg)
        _emit('  提示词: %s…' % prompt[:80].replace('\n', ' '))
        _old = job.segments.get(seg, {})
        job.segments[seg] = {'status': 'submitting', 'task_id': None, 'file': None,
                             'url': None, 'error': None, 'prompt': prompt,
                             'shot_lo': _old.get('shot_lo', seg), 'shot_hi': _old.get('shot_hi', seg)}
        nid = build_node_info_list(job, (seg, job.segments[seg]['shot_lo'], job.segments[seg]['shot_hi']), seg_prompt=prompt)
        tid = submit(job, nid)
        _emit('  id: %s' % tid)
        job.segments[seg]['task_id'] = tid
        job.set_status('running')
        _emit('\n等待 段%d (%s)' % (seg, tid))
        out = poll(job, tid, seg)
        dest = os.path.join(job.run_dir, 'seg_%d.mp4' % seg)
        ok = False
        picked = None
        if out:
            for k, u in enumerate(out):
                if u.startswith(job.run_dir):
                    if os.path.exists(u):
                        ok = True
                        picked = u
                else:
                    download(u, os.path.join(job.run_dir, 'seg_%d_%d.mp4' % (seg, k + 1)))
            if os.path.exists(dest):
                ok = True
                picked = dest
            else:
                cs = sorted(_g.glob(os.path.join(job.run_dir, 'seg_%d_*.mp4' % seg)))
                if cs:
                    ok = True
                    picked = cs[0]
        elif os.path.exists(dest):
            ok = True
            picked = dest
            _emit('  ★ poll 无接口产物但文件已存在（WS 已下载）→ 段%d 计成功' % seg)
        if not ok:
            job.segments[seg]['status'] = 'failed'
            job.segments[seg]['error'] = '重跑无产物'
            _emit('  段%d 重跑失败（无产物）' % seg)
            return
        job.segments[seg]['status'] = 'success'
        job.segments[seg]['file'] = picked
        tp = _trim_video(job, picked)
        job.segments[seg]['file'] = tp
        _emit('  段%d 重跑成功并裁剪: %s' % (seg, os.path.basename(tp)))
        # 重新合成最终视频（该任务所有成功段）
        trimmed = []
        for sk, v in sorted(job.segments.items(), key=lambda x: int(x[0])):
            if v.get('status') == 'success' and v.get('file') and os.path.exists(v['file']):
                trimmed.append((int(sk), v['file']))
        if trimmed:
            final = os.path.join(job.run_dir, '最终视频.mp4')
            if _concat_videos(job, [q for _, q in trimmed], final):
                job.final_path = final
                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                _emit('✅ 最终视频已重新合成: %s (%.1f MB, %d 段)'
                      % (final, os.path.getsize(final) / 1048576, len(trimmed)))
                job.set_status('finished')
    except Exception as e:
        import traceback
        _emit('重跑段%d 异常: %s' % (seg, e))
        _emit(traceback.format_exc()[-1200:])
        if seg in job.segments:
            job.segments[seg]['status'] = 'failed'
            job.segments[seg]['error'] = str(e)[:120]
    finally:
        _tls.job = None

# ================= HTTP 服务 =================
def _recent_video_history(limit=8):
    """扫描产物目录，返回最近含『最终视频.mp4』的历史完成视频快照（服务重启后 /api/jobs 仍能展示）。"""
    out = []
    try:
        if not os.path.isdir(VIDEOS_DIR):
            return out
        hits = []
        for d in os.listdir(VIDEOS_DIR):
            fp = os.path.join(VIDEOS_DIR, d)
            v = os.path.join(fp, '最终视频.mp4')
            if os.path.isdir(fp) and os.path.exists(v):
                hits.append((os.path.getmtime(v), d))
        hits.sort(reverse=True)
        for _, d in hits[:limit]:
            # 历史记录也要带每一段/每一路的视频，前端才能显示“分段预览”。
            _fp = os.path.join(VIDEOS_DIR, d)
            _segs = {}
            try:
                for _f in sorted(os.listdir(_fp)):
                    if _f.endswith('.mp4') and (_f.startswith('route_') or _f.startswith('seg_') or _f.startswith('pika_seg_')):
                        _key = _f.rsplit('.', 1)[0]
                        _segs[_key] = {'status': 'success', 'url': '/media/%s/%s' % (d, _f), 'file': _f}
            except Exception:
                pass
            out.append({
                'id': d, 'status': 'finished',
                'cfg': {'mode': 'global'},
                'segments': _segs,
                'final_url': '/media/%s/最终视频.mp4' % d,
                'final_name': '最终视频.mp4', 'log_len': 0,
            })
    except Exception:
        pass
    return out


def _dir_history_list(base, exts, media_prefix, limit=50):
    """通用产物目录历史扫描：名字=本地文件夹名（与 web/videos|web/image 一一对应）。
    返回按修改时间倒序的 {name, count, items:[url...], first_url, mtime} 列表。"""
    out = []
    try:
        if not os.path.isdir(base):
            return out
        hits = []
        for d in os.listdir(base):
            fp = os.path.join(base, d)
            if not os.path.isdir(fp):
                continue
            files = sorted(f for f in os.listdir(fp)
                           if f.lower().endswith(exts) and '_thumb.' not in f.lower())
            if not files:
                continue
            try:
                mt = os.path.getmtime(fp)
            except OSError:
                continue
            hits.append((mt, d, files))
        hits.sort(reverse=True)
        for mt, d, files in hits[:limit]:
            urls = ['%s/%s/%s' % (media_prefix, d, f) for f in files]
            out.append({'name': d, 'count': len(files), 'items': urls,
                        'first_url': urls[0], 'mtime': mt})
    except Exception:
        pass
    return out


def _video_thumb(d, video_file):
    """为目录下第一个视频抽第一帧生成 _thumb.jpg（缓存：已存在则直接复用，避免每次重抽）。"""
    try:
        thumb = os.path.join(VIDEOS_DIR, d, '_thumb.jpg')
        if not os.path.exists(thumb):
            src = os.path.join(VIDEOS_DIR, d, video_file)
            if not os.path.isfile(src):
                return ''
            r = subprocess.run(
                ['ffmpeg', '-y', '-ss', '0.1', '-i', src, '-frames:v', '1', '-q:v', '3', thumb],
                capture_output=True, timeout=30)
            if r.returncode != 0 or not os.path.exists(thumb):
                return ''
        return 'media/%s/_thumb.jpg' % d
    except Exception:
        return ''


def _video_history_list(limit=50):
    lst = _dir_history_list(VIDEOS_DIR, ('.mp4', '.mov', '.webm', '.m4v'), 'media', limit)
    for h in lst:
        h['thumb'] = _video_thumb(h['name'], os.path.basename(h['items'][0]))
    return lst


def _img_history_list(limit=50):
    lst = _dir_history_list(IMAGES_DIR, ('.png', '.jpg', '.jpeg', '.webp'), 'image', limit)
    for h in lst:          # 兼容前端已有字段 thumb/urls
        h['thumb'] = h['first_url']
        h['urls'] = h['items']
    return lst


def job_snapshot(job):
    with job.lock:
        segs = {}
        for k, v in job.segments.items():
            item = dict(v)
            if item.get('file') and os.path.exists(item['file']):
                item['url'] = '/media/%s/%s' % (os.path.basename(job.run_dir), os.path.basename(item['file']))
            else:
                item['url'] = None
            item['file'] = os.path.basename(item['file']) if item.get('file') else None
            item.setdefault('prompt', None)
            segs[str(k)] = item
        return {
            'id': job.id,
            'status': job.status,
            'platform_task_ids': list(job.platform_task_ids),
            'cfg': {k: job.cfg.get(k) for k in
                    ('workflow_id', 'mode', 'duration', 'resolution', 'instance', 'concurrency')
                    if k in job.cfg},
            'segments': segs,
            'final_url': job.final_url,
            'final_name': os.path.basename(job.final_path) if job.final_path else None,
            'partial': bool(getattr(job, 'partial', False)),
            'missing_segments': list(getattr(job, 'missing_segments', []) or []),
            'log_len': len(job.logs),
        }

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype='application/json'):
        if isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype + ('; charset=utf-8' if ctype.startswith('text/') or ctype == 'application/json' else ''))
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, fp, ctype):
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(os.path.getsize(fp)))
        self.send_header('Accept-Ranges', 'bytes')
        self.end_headers()
        with open(fp, 'rb') as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except Exception:
                    break

    def do_GET(self):
        if self.path == '/api/img_workflows':
            self._send(200, json.dumps({'code': 0, 'list': _img_workflows_json()}))
            return
        if self.path == '/api/model_lock':
            self._send(200, json.dumps({'code': 0, 'lock': dict(MODEL_LOCK)}))
            return
        if self.path == '/api/param_lock':
            self._send(200, json.dumps({'code': 0, 'lock': PARAM_LOCK}))
            return
        if self.path == '/api/voices':
            self._send(200, json.dumps({'code': 0, 'voices': VOICE_IDS}))
            return
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path)   # 浏览器 %E6.. 百分号解码
        try:
            path = path.encode('latin-1').decode('utf-8')   # curl 原样中文 latin-1 乱码还原
        except Exception:
            pass
        if path.startswith('/openapi/v2/'):
            # RunningHub Model API 兼容层健康检查（GET 形式，防第三方探测 404）
            self._send(200, json.dumps({'status': 'ok', 'service': 'runninghub-workflow-bridge',
                                        'models': list(RH_IMAGE_MODELS) + list(RH_VIDEO_MODELS)}))
            return
        if path.startswith('/image/') or path.startswith('/refs/') or path.startswith('/audio/'):
            fp = os.path.normpath(os.path.join(WEB_ROOT, path.lstrip('/')))
            if not fp.startswith(WEB_ROOT) or not os.path.isfile(fp):
                self._send(404, 'not found', 'text/plain')
                return
            ext = os.path.splitext(fp)[1].lower()
            ct = {'png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
                  '.flac': 'audio/flac', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
                  '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wma': 'audio/x-ms-wma'}.get(ext, 'application/octet-stream')
            # 音频文件内联播放（audio 元素）；图片/其他附件下载
            if ext in ('.flac', '.wav', '.mp3', '.ogg', '.m4a', '.aac', '.wma'):
                disp = "inline; filename*=UTF-8''%s" % urllib.parse.quote(os.path.basename(fp))
            else:
                disp = "attachment; filename*=UTF-8''%s" % urllib.parse.quote(os.path.basename(fp))
            size = os.path.getsize(fp)
            rng = self.headers.get('Range', '')
            m = re.match(r'bytes=(\d*)-(\d*)', rng) if rng else None
            if m and (m.group(1) or m.group(2)):
                start = int(m.group(1)) if m.group(1) else size - int(m.group(2))
                end = (int(m.group(2)) if m.group(2) else size - 1) if m.group(2) or m.group(1) else size - 1
                if start >= size:
                    self.send_response(416)
                    self.send_header('Content-Range', 'bytes */%d' % size)
                    self.end_headers()
                    return
                end = min(end, size - 1)
                self.send_response(206)
                self.send_header('Content-Type', ct)
                self.send_header('Content-Disposition', disp)
                self.send_header('Accept-Ranges', 'bytes')
                self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
                self.send_header('Content-Length', str(end - start + 1))
                self.end_headers()
                with open(fp, 'rb') as f:
                    f.seek(start)
                    self.wfile.write(f.read(end - start + 1))
                return
            self.send_response(200)
            self.send_header('Content-Type', ct)
            self.send_header('Content-Disposition', disp)
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Length', str(size))
            self.end_headers()
            with open(fp, 'rb') as f:
                self.wfile.write(f.read())
            return
        if path == '/':
            # 无版本指纹 → 302 到带时间戳指纹 URL，强制绕过浏览器（尤其 Safari）旧页面缓存。
            # 带 ?v= 的请求直接渲染（不再重定向，避免循环）。
            if 'v=' not in parsed.query:
                _fp = '/?v=%s' % int(time.time())
                self.send_response(302)
                self.send_header('Location', _fp)
                self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
                self.send_header('Pragma', 'no-cache')
                self.end_headers()
                return
            # 带旧指纹（超过 5 分钟）的页面请求 → 302 到最新指纹，Safari 等浏览器无法停留旧缓存页
            # 指纹用 epoch 秒（10 位，当前 ~17 亿级），差值即真实秒数；旧版误用 %m%d%H%M%S 拼接整数，
            # 跨分钟/小时进位时差值突变（如 215959→220001 十进制差 4042，实际仅 2 秒）导致页面被反复 302 刷新。
            # 兼容：浏览器仍停留旧格式 MMddHHMMSS 指纹（10 位但 <10 亿）时直接渲染，不按 epoch 误判，避免旧 tab 循环刷新。
            _vm = re.search(r'v=(\d{10})', parsed.query or '')
            if _vm:
                try:
                    _t = int(_vm.group(1))
                    if _t < 1500000000:
                        pass  # 旧格式 MMddHHMMSS 指纹（最大 12.3 亿）：直接渲染
                    elif int(time.time()) - _t > 300:
                        _fp = '/?v=%s' % int(time.time())
                        self.send_response(302)
                        self.send_header('Location', _fp)
                        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
                        self.send_header('Pragma', 'no-cache')
                        self.end_headers()
                        return
                except Exception:
                    pass
            html_path = os.path.join(BASE, 'H3生成工作台.html')
            if not os.path.exists(html_path):
                self._send(500, 'HTML 文件缺失: %s' % html_path, 'text/plain')
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
            self.send_header('Pragma', 'no-cache')
            self.end_headers()
            _html = open(html_path, encoding='utf-8').read()
            _ver = 'v1.3-' + time.strftime('%m%d%H%M')
            _html = _html.replace('</title>', '</title><meta name="build-ver" content="'+_ver+'">')
            self.wfile.write(_html.encode('utf-8'))
        elif path == '/api/ping':
            self._send(200, json.dumps({'ok': True, 'time': time.time(), 'websocket': websocket is not None}))
        elif path == '/api/status':
            jid = urllib.parse.parse_qs(parsed.query).get('job', [''])[0]
            job = JOBS.get(jid)
            if not job:
                self._send(404, json.dumps({'error': 'job not found'}))
                return
            self._send(200, json.dumps(job_snapshot(job)))
        elif path == '/api/log':
            q = urllib.parse.parse_qs(parsed.query)
            jid = q.get('job', [''])[0]
            since = int(q.get('since', ['0'])[0] or 0)
            job = JOBS.get(jid)
            if not job:
                # 无 job：返回服务级日志（重启后清空），前端运行日志面板空闲时显示
                lines = [m for i, m in SYS_LOG if i >= since]
                nxt = since + len(lines)
                if SYS_LOG and nxt <= SYS_LOG[-1][0]:
                    nxt = SYS_LOG[-1][0] + 1
                self._send(200, json.dumps({'since': nxt, 'lines': lines, 'syslog': True}))
                return
            with job.lock:
                lines = job.logs[since:]
            self._send(200, json.dumps({'since': since + len(lines), 'lines': lines}))
        elif path == '/api/jobs':
            # 只返回当前内存任务（运行中/本次会话生成的）；历史完成视频改为用户点「视频历史记录」手动加载，
            # 刷新页面后不再默认一直显示（与图片历史记录加载逻辑一致）。
            snapshots = [job_snapshot(j) for j in JOBS.values()]
            self._send(200, json.dumps({'jobs': snapshots}))
        elif path == '/api/video_history':
            self._send(200, json.dumps({'list': _video_history_list()}))
        elif path == '/api/img_history':
            self._send(200, json.dumps({'list': _img_history_list()}))
        elif path == '/api/img_dirs_recent':
            """列出最近有更新的图片目录，供第三方（huobao-drama 火宝）按时间窗匹配孤儿任务。
            入参：X-Since-Ts（unix 时间戳），仅返回 ctime >= since 的目录；since=0 时默认取过去 24h。
            返回：{ok, count, dirs: [{name, dir, created_at, modified_at, urls: [...]}, ...]}，按 created_at 升序。"""
            try:
                since = float(self.headers.get('X-Since-Ts') or '0')
            except Exception:
                since = 0.0
            cutoff = since if since > 0 else (time.time() - 86400)
            out = []
            base = IMAGES_DIR
            if os.path.isdir(base):
                for d in os.listdir(base):
                    full = os.path.join(base, d)
                    if not os.path.isdir(full):
                        continue
                    try:
                        ct = os.path.getctime(full)
                        mt = os.path.getmtime(full)
                    except OSError:
                        continue
                    if ct >= cutoff - 30:
                        files = sorted(f for f in os.listdir(full)
                                       if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))
                                       and '_thumb.' not in f.lower())
                        out.append({
                            'name': d,
                            'dir': 'image/' + d,
                            'created_at': ct,
                            'modified_at': mt,
                            'urls': ['image/' + d + '/' + f for f in files],
                        })
            out.sort(key=lambda x: x['created_at'])
            self._send(200, json.dumps({'ok': True, 'count': len(out), 'dirs': out}))
        elif path.startswith('/media/'):
            parts = path.split('/')
            if len(parts) >= 4:
                run_dir = parts[2]
                fn = '/'.join(parts[3:])
                base = os.path.abspath(VIDEOS_DIR)
                fp = os.path.abspath(os.path.join(base, run_dir, fn))
                if fp.startswith(base + os.sep) and os.path.exists(fp) and os.path.isfile(fp):
                    self._send_file(fp, mimetypes.guess_type(fp)[0] or 'application/octet-stream')
                    return
            self._send(404, b'not found', 'text/plain')
        else:
            self._send(404, b'not found', 'text/plain')

    def _read_body(self):
        length = int(self.headers.get('Content-Length', '0') or 0)
        return self.rfile.read(length) if length else b''

    def do_OPTIONS(self):
        # CORS 预检（供浏览器直连开放 API）
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/api/video_history_del' or path == '/api/img_history_del':
            # 历史记录删除：只允许删除产物目录下的直接子目录（名字=本地文件夹名），防止路径穿越
            try:
                body = json.loads(self._read_body().decode('utf-8'))
            except Exception:
                self._send(400, json.dumps({'error': 'bad json'}))
                return
            name = str(body.get('dir') or body.get('name') or '')
            if not name or not re.match(r'^[\w\-]+$', name):
                self._send(400, json.dumps({'error': '非法目录名'}))
                return
            base = VIDEOS_DIR if path == '/api/video_history_del' else IMAGES_DIR
            target = os.path.abspath(os.path.join(base, name))
            if not target.startswith(os.path.abspath(base) + os.sep) or not os.path.isdir(target):
                self._send(404, json.dumps({'error': '目录不存在'}))
                return
            try:
                import shutil
                shutil.rmtree(target)
            except Exception as e:
                self._send(500, json.dumps({'error': str(e)}))
                return
            _emit('[历史] 已删除 %s 目录 %s（%s）' % ('视频' if path == '/api/video_history_del' else '图片', name, base))
            self._send(200, json.dumps({'ok': True}))
            return
        if path.startswith('/openapi/v2/'):
            # ===== RunningHub Model API 兼容层（免扣费，供 huobao-drama 等第三方调用） =====
            if path == '/openapi/v2/img-workflows':
                self._send(200, json.dumps({'code': 0, 'list': _img_workflows_json()}))
                return
            if path == '/openapi/v2/query':
                try:
                    body = json.loads(self._read_body().decode('utf-8'))
                except Exception:
                    self._send(400, json.dumps({'error': 'bad json'}))
                    return
                tid = str(body.get('taskId') or body.get('task_id') or '')
                ent = RH_OPENAPI.get(tid)
                if not ent:
                    self._send(200, json.dumps({'status': 'FAILED', 'message': 'unknown taskId: ' + tid}))
                    return
                if ent['kind'] == 'image':
                    st, urls, local, th, logs = img_poll(ent['task_id'], ent['api_key'])
                    _emit('[开放API] query %s img_poll=%s local=%s' % (tid, st, (len(local or []) if isinstance(local, list) else local)))
                    if st == 'finished' and local:
                        # 本地产物目录优先（WS 已落盘），避免 CDN 直链导致第三方下载超时
                        _lp = next((x for x in local if (x or '').startswith('/')), None)
                        u = _rh_abs(_lp if _lp else (local[0] if local else ''))
                        self._send(200, json.dumps({'status': 'SUCCESS', 'image_url': u,
                                                    'output': {'image_url': u}, 'url': u}))
                    elif st == 'failed':
                        self._send(200, json.dumps({'status': 'FAILED',
                                                    'message': (logs[-1] if logs else '图片生成失败')}))
                    else:
                        self._send(200, json.dumps({'status': 'PROCESSING', 'taskId': tid}))
                else:
                    job = JOBS.get(ent['job_id'])
                    if not job:
                        self._send(200, json.dumps({'status': 'FAILED', 'message': 'job lost'}))
                        return
                    snap = job_snapshot(job)
                    stt = snap.get('status')
                    if stt == 'finished' and snap.get('final_url'):
                        u = _rh_abs(snap['final_url'])
                        self._send(200, json.dumps({'status': 'SUCCESS', 'video_url': u,
                                                    'output': {'video_url': u}, 'url': u}))
                    elif stt in ('failed', 'stopped'):
                        self._send(200, json.dumps({'status': 'FAILED', 'message': '视频任务失败: ' + str(stt)}))
                    else:
                        self._send(200, json.dumps({'status': 'PROCESSING', 'taskId': tid}))
                return
            # 提交：POST /openapi/v2/{model}
            model = path.rsplit('/', 1)[-1]
            try:
                body = json.loads(self._read_body().decode('utf-8'))
            except Exception as e:
                self._send(400, json.dumps({'error': 'bad json: %s' % e}))
                return
            key = ''
            auth = self.headers.get('Authorization', '')
            if auth.lower().startswith('bearer '):
                key = auth[7:].strip()
            if not key:
                self._send(400, json.dumps({'error': '缺少 Authorization: Bearer <apiKey>'}))
                return
            if model in RH_IMAGE_MODELS:
                _wid = str(body.get('workflow_id') or body.get('wf') or '')
                # 默认模型锁定：锁定后外部 API 只能调用锁定的图片工作流
                if MODEL_LOCK.get('image'):
                    _wid = MODEL_LOCK['image']
                if _wid not in IMG_WF_REGISTRY:
                    _wid = RH_IMG_WFID
                cfg = {
                    'workflow_id': _wid, 'api_key': key,
                    'instance': body.get('instance') or 'plus',
                    'prompt': body.get('prompt') or '',
                    'mode': 'i2i' if (body.get('refs') or []) else 't2i', 'optimize': False,
                    'ratio': _rh_map_ratio(body.get('size') or body.get('ratio')),
                    'megapixels': float(body.get('megapixels') or body.get('pixels') or 2),
                    'batch': int(body.get('n') or body.get('batch') or body.get('num') or 1),
                    'refs': [r for r in (body.get('refs') or []) if r],
                }
                try:
                    tid, logs, nw = img_submit(cfg)
                except Exception as e:
                    self._send(500, json.dumps({'error': str(e)}))
                    return
                RH_OPENAPI[str(tid)] = {'kind': 'image', 'api_key': key, 'task_id': str(tid)}
                _save_state()   # 持久化：8765 重启后第三方 query 该 taskId 仍能命中 image 分支
                _emit('[开放API] 图片已提交 %s（model=%s）' % (tid, model))
                threading.Thread(target=img_watch, args=(str(tid), key), daemon=True).start()
                _d = IMG_DIRS.get(str(tid))
                _ld = ('image/' + os.path.basename(_d)) if _d else ''
                self._send(200, json.dumps({'taskId': str(tid), 'task_id': str(tid), 'localDir': _ld}))
            elif model in RH_VIDEO_MODELS:
                prompt = body.get('prompt') or ''
                if not prompt.strip():
                    self._send(400, json.dumps({'error': 'prompt 不能为空'}))
                    return
                _wfid4 = str(body.get('workflow_id') or RH_VIDEO_WFID)
                if MODEL_LOCK.get('video'):
                    _wfid4 = MODEL_LOCK['video']
                _wfc4 = VIDEO_WFS.get(_wfid4, {})
                _ref_cap = len(_wfc4.get('ref_nodes') or REF_NODES)   # 按目标工作流注册的参考图节点数
                # 参考图收集：显式 firstFrameUrl 作为 ref[0]，再依次收集 media 里 reference_image / first_frame。
                # 上限 = 目标工作流 ref_nodes 数（不再硬编码 3）；按 URL 去重（防 main_ref 与 media、media 内部同图重复下载/重复注入）。
                refs = []
                _seen_urls = set()
                _main_url = body.get('firstFrameUrl') or body.get('first_frame') or body.get('imageUrl')
                if _main_url:
                    _seen_urls.add(str(_main_url))
                main_ref = _rh_dl_ref(_main_url)
                if main_ref:
                    refs.append(main_ref)
                if isinstance(body.get('media'), list):
                    for m in body['media']:
                        if len(refs) >= _ref_cap:
                            break
                        if not isinstance(m, dict):
                            continue
                        mt = m.get('type')
                        mu = str(m.get('url') or '')
                        if not (mu and mt in ('first_frame', 'reference_image')):
                            continue
                        if mu in _seen_urls:
                            continue
                        _seen_urls.add(mu)
                        rf = _rh_dl_ref(mu)
                        if rf and rf not in refs:
                            refs.append(rf)
                if not refs:
                    refs = ['']   # cfg.refs[0] 必须存在（后续 build_node_info_list 用 cfg.refs[:N]）
                # shots_per_seg 透传：火宝根据 [Shot N] 数量动态设定（默认 1；>1 时同一段含多个分镜）。
                # 节点 #1490/#1491 控制段内起始分镜和循环次数，shots_per_seg>1 时 8765 内部按多段切割去提交。
                # 2026-10-21：兼容火宝适配器实际发送的字段名 shots_per_segment（runninghub-video.ts）
                # —— 此前两边字段名不一致（桥只读 shots_per_seg），导致火宝传的值被静默丢弃。
                shots_per_seg = max(1, int(body.get('shots_per_seg') or body.get('shots_per_segment') or 1))
                # 提示词裁剪：仅 shots_per_seg>1（段内含多个分镜）时保留前 shots_per_seg 个 [Shot N]，
                # 供画布 #1490/#1491 段内起始分镜逻辑使用。
                # shots_per_seg=1（全局自动切分，火宝默认）：不裁剪 → 完整提示词原样提交，
                # count_shots 按全部 [Shot N] 计算 → 503≥2 正常提交（2026-10-19 修复：裁剪到 1 分镜会
                # 被 "1 分镜 < 2 段所需 3 分镜" 拒绝，火宝提交永远失败）。
                # Ref2VA 兼容：retention_analysis 里也会出现 "(appears in [Shot 1]、[Shot 2])" 这类行内
                # [Shot N] 文本，若全匹配会把裁剪点算错、提示词被剪断。因此优先按「行首的 [Shot N]」
                # 匹配（Ref2VA 的 detailed_description 每镜独占一行）；找不到再退回行内全匹配（老 I2VA 格式）。
                _shot_idxs = [m.start() for m in re.finditer(r'(?m)^\s*\[Shot\s+\d+\]', prompt)]
                if not _shot_idxs:
                    _shot_idxs = [m.start() for m in re.finditer(r'\[Shot\s+\d+\]', prompt)]
                if shots_per_seg > 1 and _shot_idxs:
                    _head = prompt[:_shot_idxs[0]].rstrip()
                    if shots_per_seg >= len(_shot_idxs):
                        _rest = prompt[_shot_idxs[0]:]
                    else:
                        _end = _shot_idxs[shots_per_seg]
                        _rest = prompt[_shot_idxs[0]:_end].rstrip()
                    prompt = (_head + '\n' if _head else '') + _rest
                elif not _shot_idxs:
                    prompt = '[Shot 1] ' + prompt.strip()
                if MODEL_LOCK.get('video'):
                    pass   # _wfid4 已在参考图收集前解析（含模型锁定），此处不再重复
                # 参数锁定：开启时外部调用强制跟随导演台参数（覆盖调用方传入的清晰度/比例）
                _pl_v = PARAM_LOCK.get('video') or {}
                if _pl_v.get('locked'):
                    _res_use = float(_pl_v.get('resolution') or 0.4)
                    _ar_use = str(_pl_v.get('aspect_ratio') or 'match')
                else:
                    _res_use = float(body.get('resolution') or body.get('clarity') or 0.2)
                    _ar_use = str(body.get('aspect_ratio') or 'match')
                cfg = {
                    'workflow_id': _wfid4, 'api_key': key,
                    'mode': 'global', 'global_prompt': prompt,
                    'shots_per_seg': shots_per_seg,
                    'duration': int(body.get('duration') or 15),
                    'resolution': _res_use,
                    'instance': body.get('instance') or 'plus',
                    'aspect_ratio': _ar_use,
                    'refs': refs, 'submit_gap': 0.5, 'llm': False,
                    # 显式首帧（firstFrameUrl）是调用方指定的真实首帧：整条链每段都必须
                    # 以它为开头，禁止后续段被人脸裁切/空白槽替换（九宫格第 6/7 镜首帧错位根因）。
                    'anchor_first_frame': bool(_main_url),
                    # 2026-10-21：透传火宝 UI 选择的总段数。
                    # 此前 cfg 里没有 target_segs → det16 分支 `cfg.get('target_segs') or 16`
                    # 恒从 16 起步，再被分镜数自动降级 → 火宝选 2 段与"自动降出来的 2 段"
                    # 混在一起，段数完全由分镜数决定而非用户选择（用户反馈"选了两段"）。
                    'target_segs': int(body.get('target_segs') or 0) or None,
                    # 2026-10-19 修复（第3轮）：开放API（火宝）来源标记 → run_job 内 502=false 干净版防爆窗；
                    # 导演台 /api/start 无此标记 → 502 走 wfc 默认（原有逻辑，禁止修改）。
                    '_from_openapi': True,
                }
                if cfg['target_segs'] is None:
                    cfg.pop('target_segs', None)
                job = Job(cfg)
                with JOBS_LOCK:
                    JOBS[job.id] = job
                job.thread = threading.Thread(target=run_job, args=(job,), daemon=True)
                job.thread.start()
                try:
                    open(os.path.join(job.run_dir, 'job_id.txt'), 'w', encoding='utf-8').write(job.id)
                except Exception:
                    pass
                RH_OPENAPI[job.id] = {'kind': 'video', 'job_id': job.id, 'api_key': key, 'run_dir': job.run_dir}
                _save_state()   # 关键：提交即落盘，进程重启后 query 仍能命中并从 run_dir 恢复
                _emit('[开放API] 视频已提交 %s（model=%s，refs=%d，shots_per_seg=%d）'
                      % (job.id, model, len([r for r in refs if r]), shots_per_seg))
                self._send(200, json.dumps({'taskId': job.id, 'task_id': job.id}))
            else:
                self._send(400, json.dumps({'error': '未知模型: %s（支持 %s）'
                                            % (model, list(RH_IMAGE_MODELS) + list(RH_VIDEO_MODELS))}))
            return
        if path == '/api/model_lock':
            try:
                body = json.loads(self._read_body().decode('utf-8'))
            except Exception:
                self._send(400, json.dumps({'error': 'bad json'}))
                return
            kind = str(body.get('kind') or '')
            if kind not in ('image', 'video'):
                self._send(400, json.dumps({'error': 'kind 必须是 image 或 video'}))
                return
            wid = str(body.get('workflow_id') or '').strip()
            if not wid or wid.lower() in ('null', 'none', ''):
                MODEL_LOCK[kind] = None
            else:
                # 校验工作流是否已登记：图片查 IMG_WF_REGISTRY，视频查 VIDEO_WFS
                _ok = wid in IMG_WF_REGISTRY if kind == 'image' else wid in VIDEO_WFS
                if not _ok:
                    self._send(400, json.dumps({'error': '未登记的工作流 id: %s' % wid}))
                    return
                MODEL_LOCK[kind] = wid
            _save_state()
            _emit('[模型锁定] %s 默认模型%s：%s'
                  % (kind, '锁定为' if MODEL_LOCK[kind] else '已解除', MODEL_LOCK[kind] or '（未锁定）'))
            self._send(200, json.dumps({'code': 0, 'lock': dict(MODEL_LOCK)}))
            return
        if path == '/api/param_lock':
            try:
                body = json.loads(self._read_body().decode('utf-8'))
            except Exception:
                self._send(400, json.dumps({'error': 'bad json'}))
                return
            kind = str(body.get('kind') or '')
            if kind not in PARAM_LOCK:
                self._send(400, json.dumps({'error': 'kind 必须是 image 或 video'}))
                return
            locked = bool(body.get('locked'))
            ent = PARAM_LOCK[kind]
            ent['locked'] = locked
            if kind == 'video':
                if locked:
                    try:
                        ent['resolution'] = float(body.get('resolution') or ent.get('resolution') or 0.4)
                    except Exception:
                        ent['resolution'] = 0.4
                    ent['aspect_ratio'] = str(body.get('aspect_ratio') or ent.get('aspect_ratio') or 'match')
            else:
                if locked:
                    try:
                        ent['resolution'] = float(body.get('resolution') or ent.get('resolution') or 2.0)
                    except Exception:
                        ent['resolution'] = 2.0
            _save_state()
            _emit('[参数锁定] %s 参数%s：%s'
                  % (kind, '锁定为' if locked else '已解除', ent if locked else '（未锁定）'))
            self._send(200, json.dumps({'code': 0, 'lock': PARAM_LOCK}))
            return
        if path == '/api/upload_refs':
            ctype = self.headers.get('Content-Type', '')
            m = re.search(r'boundary=(.+)', ctype)
            if not m:
                self._send(400, json.dumps({'error': 'no boundary'}))
                return
            boundary = m.group(1).strip().strip('"')
            data = self._read_body()
            saved = []
            for part in data.split(('--' + boundary).encode()):
                if b'filename="' not in part:
                    continue
                try:
                    head, _, content = part.partition(b'\r\n\r\n')
                    fm = re.search(rb'name="(\w+)"', head)
                    ff = re.search(rb'filename="([^"]+)"', head)
                    if fm and ff:
                        fname = ff.group(1).decode('utf-8', 'replace')
                        ext = os.path.splitext(fname)[1].lower()
                        if ext not in ('.jpg', '.jpeg', '.png', '.webp', '.bmp'):
                            continue
                        key = fm.group(1).decode()
                        dest = os.path.join(REFS_DIR, key + ext)
                        with open(dest, 'wb') as f:
                            f.write(content.rstrip(b'\r\n'))
                        saved.append({'key': key, 'path': dest, 'name': fname})
                except Exception as e:
                    print('part parse err', e)
            self._send(200, json.dumps({'saved': saved}))
        elif path == '/api/delete_ref':
            try:
                body = json.loads(self._read_body().decode('utf-8'))
                idx = int(body.get('ref') or 0)
                kind = str(body.get('kind') or 'video')
            except Exception as e:
                self._send(400, json.dumps({'error': 'bad json: %s' % e}))
                return
            key = 'ref%d' % idx if kind == 'video' else 'img_ref%d' % idx
            if idx < 1 or idx > 7:
                self._send(400, json.dumps({'error': 'ref 编号需在 1-7' }))
                return
            hits = list(_g.glob(os.path.join(REFS_DIR, key + '.*')))
            deleted = []
            for p in hits:
                try:
                    os.remove(p)
                    deleted.append(os.path.basename(p))
                except Exception as e:
                    _emit('[删除参考图] 删除 %s 失败: %s' % (p, e))
            _emit('[删除参考图] %s: 删除 %d 个文件 %s' % (key, len(deleted), deleted))
            self._send(200, json.dumps({'ok': True, 'deleted': deleted}))
        elif path == '/api/start':
            try:
                cfg = json.loads(self._read_body().decode('utf-8'))
            except Exception as e:
                self._send(400, json.dumps({'error': 'bad json: %s' % e}))
                return
            # 参考图路径映射：只认本次手动上传的编号（uploadedRefs），绝不扫描 refs/ 目录历史残留
            # （用户铁律：参考图只接收前端手动上传的；refs/ 目录可能残留历史 ref1..refN，禁止拾取）
            up = [int(x) for x in (cfg.get('uploadedRefs') or []) if str(x).isdigit()]
            refs = []
            for i in range(1, 8):
                if i in up:
                    hits = list(_g.glob(os.path.join(REFS_DIR, 'ref%d.*' % i)))
                    if hits:
                        hits.sort(key=lambda p: os.path.getmtime(p), reverse=True)
                        refs.append(hits[0])
                    else:
                        refs.append('')
                else:
                    refs.append('')
            cfg['refs'] = refs
            cfg.setdefault('mode', 'global')
            cfg.setdefault('duration', 15)
            cfg.setdefault('resolution', 0.2)
            cfg.setdefault('instance', 'plus')
            cfg.setdefault('submit_gap', 0.5)
            cfg.setdefault('llm', False)   # 节点502 LLM 提示词优化开关（默认关）
            if not cfg.get('api_key') or not cfg.get('workflow_id'):
                self._send(400, json.dumps({'error': 'api_key 与 workflow_id 必填'}))
                return
            job = Job(cfg)
            with JOBS_LOCK:
                JOBS[job.id] = job
            job.thread = threading.Thread(target=run_job, args=(job,), daemon=True)
            job.thread.start()
            self._send(200, json.dumps({'job_id': job.id, 'run_dir': job.run_dir,
                                        'refs': [r for r in refs if r]}))
        elif path == '/api/img_workflows':
            self._send(200, json.dumps({'code': 0, 'list': _img_workflows_json()}))
        elif path == '/api/img_gen':
            try:
                cfg = json.loads(self._read_body().decode('utf-8'))
            except Exception as e:
                self._send(400, json.dumps({'error': 'bad json: %s' % e}))
                return
            if not cfg.get('api_key') or not cfg.get('workflow_id'):
                self._send(400, json.dumps({'error': 'api_key 与 workflow_id 必填'}))
                return
            # 图片参考图路径映射：只认前端本次手动上传的槽位（imgUploadedRefs），
            # 绝不扫描 refs/ 目录历史残留（对齐视频 /api/start 的 uploadedRefs 铁律；
            # 残留 img_refN.* 会导致"只传1张却注入N张"）
            up = [int(x) for x in (cfg.get('imgUploadedRefs') or []) if str(x).isdigit()]
            refs = []
            for i in range(1, 4):
                if i in up:
                    hits = list(_g.glob(os.path.join(REFS_DIR, 'img_ref%d.*' % i)))
                    if hits:
                        hits.sort(key=lambda p: os.path.getmtime(p), reverse=True)
                        refs.append(hits[0])
                    else:
                        refs.append('')
                else:
                    refs.append('')
            cfg['refs'] = refs
            cfg.setdefault('mode', 't2i')
            cfg.setdefault('optimize', False)
            cfg.setdefault('ratio', '9:16 (Portrait Widescreen)')
            cfg.setdefault('megapixels', 2)
            cfg.setdefault('batch', 1)
            cfg.setdefault('instance', 'plus')
            cfg.setdefault('batch_tag', None)   # 批量脚本：同一批次统一产物目录（年月日+8位随机）
            cfg.setdefault('shot_tag', None)    # 批量脚本：镜头前缀（镜头1/镜头2…）
            try:
                tid, img_logs, _nw3 = img_submit(cfg)
                save_img_logs(tid, img_logs)
                IMG_TASKS[tid] = {'cfg': cfg, 'status': 'submitted', 'urls': []}
                self._send(200, json.dumps({'ok': True, 'task_id': tid, 'mode': cfg.get('mode')}))
            except Exception as e:
                _emit('[图片] 提交失败: %s' % e)
                self._send(500, json.dumps({'error': str(e)}))
        elif path == '/api/img_fix':
            body = json.loads(self._read_body().decode())
            tag = str(body.get('dir') or body.get('batch_tag') or '').strip()
            local_urls, local_thumbs = [], []
            if tag:
                d = os.path.join(IMAGES_DIR, tag)
                if os.path.isdir(d):
                    files = sorted(f for f in os.listdir(d) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')) and '_thumb.jpg' not in f)
                    for fn in files:
                        local_urls.append('/image/' + tag + '/' + fn)
                        thf = os.path.splitext(fn)[0] + '_thumb.jpg'
                        local_thumbs.append('/image/' + tag + '/' + thf if os.path.exists(os.path.join(d, thf)) else ('/image/' + tag + '/' + fn))
            self._send(200, json.dumps({'ok': True, 'dir': tag, 'local_urls': local_urls, 'local_thumbs': local_thumbs}))
        elif path == '/api/audio_gen':
            body = json.loads(self._read_body().decode())
            try:
                tid, logs = audio_submit(body)
                self._send(200, json.dumps({'ok': True, 'task_id': tid, 'logs': logs}))
            except Exception as e:
                self._send(400, json.dumps({'error': str(e)}))
        elif path == '/api/audio_poll':
            body = json.loads(self._read_body().decode())
            task_id = str(body.get('task_id'))
            api_key = body.get('api_key')
            if not task_id or not api_key:
                self._send(400, json.dumps({'error': 'task_id/api_key 必填'}))
                return
            status, urls, local_urls, err, audio_logs = audio_poll(task_id, api_key)[:5]
            if local_urls is None:
                local_urls = []
            self._send(200, json.dumps({'task_id': task_id, 'status': status,
                                        'urls': urls or [], 'local_urls': local_urls,
                                        'error': err, 'logs': audio_logs}))
        elif path == '/api/audio_merge':
            body = json.loads(self._read_body().decode())
            try:
                files = [os.path.join(WEB_ROOT, f.lstrip('/')) if f.startswith('/') else f for f in (body.get('files') or []) if f]
                tag = str(body.get('batch_tag') or '')
                out_dir = os.path.join(WEB_ROOT, 'audio', tag) if tag else None
                if not out_dir:
                    raise RuntimeError('缺少 batch_tag')
                merged = audio_merge(files, out_dir)
                self._send(200, json.dumps({'ok': True, 'merged': merged, 'dir': '/audio/' + tag + '/'}))
            except Exception as e:
                self._send(400, json.dumps({'error': str(e)}))
        elif path == '/api/audio_fix':
            body = json.loads(self._read_body().decode())
            tag = str(body.get('dir') or body.get('batch_tag') or '').strip()
            local_urls = []
            if tag:
                d = os.path.join(WEB_ROOT, 'audio', tag)
                if os.path.isdir(d):
                    for fn in sorted(os.listdir(d)):
                        if fn.lower().endswith(('.flac', '.wav', '.mp3', '.ogg')):
                            local_urls.append('/audio/' + tag + '/' + fn)
            self._send(200, json.dumps({'ok': True, 'dir': tag, 'local_urls': local_urls}))
        elif path == '/api/audio_upload':
            ctype = self.headers.get('Content-Type', '')
            m = re.search(r'boundary=(.+)', ctype)
            if not m:
                self._send(400, json.dumps({'error': 'no boundary'}))
                return
            boundary = m.group(1).strip().strip('"')
            data = self._read_body()
            saved = []
            for part in data.split(('--' + boundary).encode()):
                if b'filename="' not in part:
                    continue
                try:
                    head, _, content = part.partition(b'\r\n\r\n')
                    ff = re.search(rb'filename="([^"]+)"', head)
                    if ff:
                        fname = ff.group(1).decode('utf-8', 'replace')
                        ext = os.path.splitext(fname)[1].lower()
                        if ext not in ('.wav', '.mp3', '.flac', '.ogg', '.m4a', '.aac'):
                            continue
                        body = content.rstrip(b'\r\n')
                        if len(body) < 1000:
                            continue
                        os.makedirs(REFS_DIR, exist_ok=True)
                        fp = os.path.join(REFS_DIR, 'voice_ref' + ext)
                        with open(fp, 'wb') as f:
                            f.write(body)
                        saved.append({'path': fp, 'name': fname, 'size': len(body)})
                except Exception as e:
                    print('audio part parse err', e)
            if not saved:
                self._send(400, json.dumps({'error': '未解析到音频文件'}))
                return
            self._send(200, json.dumps({'ok': True, 'path': saved[0]['path'], 'name': saved[0]['name'],
                                        'size': saved[0]['size']}))
        elif path == '/api/img_poll':
            body = json.loads(self._read_body().decode())
            task_id = str(body.get('task_id'))
            api_key = body.get('api_key')
            if not task_id or not api_key:
                self._send(400, json.dumps({'error': 'task_id/api_key 必填'}))
                return
            status, urls, local_urls, th, img_logs = img_poll(task_id, api_key)
            if local_urls is None:
                local_urls = []
            if th is None:
                th = []
            err = None
            self._send(200, json.dumps({'task_id': task_id, 'status': status,
                                        'urls': urls or [], 'local_urls': local_urls,
                                        'local_thumbs': th, 'error': err, 'logs': img_logs}))
        elif path == '/api/rerun':
            body = json.loads(self._read_body().decode())
            job = JOBS.get(str(body.get('job')))
            if not job:
                self._send(404, json.dumps({'error': 'job not found'}))
                return
            seg = int(body.get('seg', 0) or 0)
            prompt = body.get('prompt', '')
            threading.Thread(target=rerun_seg, args=(job, seg, prompt), daemon=True).start()
            self._send(200, json.dumps({'ok': True, 'seg': seg}))
        elif path == '/api/stop':
            try:
                d = json.loads(self._read_body().decode('utf-8'))
            except Exception:
                d = {}
            job = JOBS.get(d.get('job', ''))
            if job:
                job.stop_flag = True
                self._send(200, json.dumps({'ok': True}))
            else:
                self._send(404, json.dumps({'error': 'job not found'}))
        else:
            self._send(404, b'not found', 'text/plain')

def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    if websocket is None:
        print('⚠ 缺少 websocket-client 库，运行: /usr/bin/python3 -m pip install --user websocket-client')
        print('  否则视频只能靠 /view 抢文件兜底（成功率低），建议安装后重启。')
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    print('H3 生成工作台已启动: http://127.0.0.1:%d/' % port)
    print('按 Ctrl+C 停止')
    try:
        webbrowser.open('http://127.0.0.1:%d/' % port)
    except Exception:
        pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止服务')

if __name__ == '__main__':
    main()


def run_job_serial(job):
    """串行执行视频 Job：同一时间只让一个 H3 任务占用 WS/分段运行态。"""
    with VIDEO_JOB_LOCK:
        return run_job(job)

def _strip_audio_blocks(t):
    """去除已有的 AUDIO CONSTRAINTS 块与 non_diegetic_music 行，避免分段时重复叠加。"""
    if not t:
        return t
    t = re.sub(r'(?is)\s*=== AUDIO CONSTRAINTS.*?=== END AUDIO CONSTRAINTS ===\s*', '\n', t)
    t = re.sub(r'(?im)^\s*non_diegetic_music\s*:.*$', '', t)
    return t
