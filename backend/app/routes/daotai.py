"""导演台 H3 (det16) 生视频能力 — nsfwxo 后端独立运行

把 8765 开放 API 的 det16 生视频能力（工作流 2110330160000516098，自杀式免扣分）
迁移到本后端：直接 import rh_h3_web 核心模块复用 Job/run_job/轮询/合并逻辑，
提供 /api/daotai/video、/api/daotai/query 与视频静态服务。
8765 端口停用也能独立生成、获取视频。
"""
import os
import sys
import json
import re
import threading
import urllib.parse
import urllib.request
import hashlib
import base64
import io
import asyncio
import subprocess
import shutil
import uuid
import time
import types
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, FileResponse

# ── rh_h3_web 核心模块：已迁移到本项目后端（backend/app/services/daotai_runtime/）────
# 不再依赖外部 8765 项目的 rh_h3_web 目录。整个生图/生视频运行时（rh 模块、状态、产物落盘）
# 都在 nsfwxo 后端内自洽，8765 端口可以安全停掉。
#
# 1. import 路径：app.services.daotai_runtime.rh_h3_web
# 2. 产物落盘：rh.WEB_ROOT 自动指向 backend/app/services/daotai_runtime/，避免外部路径耦合
# 3. 静态服务：/api/daotai/image/media/* 和 /api/daotai/media/* 都从 rh.WEB_ROOT 提供
NSFWXO_DAOTAI_RUNTIME = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    'app', 'services', 'daotai_runtime',
)
if NSFWXO_DAOTAI_RUNTIME not in sys.path:
    sys.path.insert(0, NSFWXO_DAOTAI_RUNTIME)

import rh_h3_web as rh  # noqa: E402

router = APIRouter(prefix='/api/daotai', tags=['daotai'])

# 仅接受纯文件名（防路径穿越）
_SAFE = re.compile(r'^[\w\-. ()%]+$')
_REF_UPLOAD_DIR = os.path.join(rh.WEB_ROOT, 'image', '_uploads')
_REF_UPLOAD_MIME = {
    'image/jpeg': ('jpg', 'jpg'),
    'image/jpg': ('jpg', 'jpg'),
    'image/png': ('png', 'png'),
    'image/webp': ('webp', 'webp'),
    'image/gif': ('gif', 'gif'),
    'image/bmp': ('bmp', 'bmp'),
}


@router.post('/upload')
async def daotai_upload_ref(request: Request):
    """本地后端代传参考图到 RunningHub（复用生成链路已验证的 legacy upload 接口）。

    前端 v2 `/openapi/v2/media/upload/binary` 走 Bearer，部分账号/区域 Key 会被上游拒绝
    且返回里只有 `msg` 没有 `message`，旧代码因此只显示泛化的 Image upload failed。
    这里统一走 `/task/openapi/upload`（apiKey + fileType=input + file），成功后返回
    RunningHub fileName（生成必需）以及本地可访问的预览 URL。
    """
    try:
        auth = (request.headers.get('authorization') or '').strip()
        key = auth[7:].strip() if auth.lower().startswith('bearer ') else ''
        key = key or os.environ.get('DAOTAI_API_KEY') or os.environ.get('RUNNINGHUB_API_KEY') or ''
        if not key:
            return {'code': -1, 'message': '缺少 API Key，请先在右上角设置 RunningHub Key', 'msg': '缺少 API Key'}
        raw = await request.body()
        if len(raw) < 64:
            return {'code': -1, 'message': '上传文件为空或不是有效图片', 'msg': '上传文件为空或不是有效图片'}
        if len(raw) > 30 * 1024 * 1024:
            return {'code': -1, 'message': '图片过大（上限 30MB）', 'msg': '图片过大（上限 30MB）'}
        ctype = (request.headers.get('content-type') or 'image/jpeg').split(';')[0].strip().lower()
        if ctype not in _REF_UPLOAD_MIME:
            ctype = 'image/jpeg'
        ext, file_type = _REF_UPLOAD_MIME[ctype]
        os.makedirs(_REF_UPLOAD_DIR, exist_ok=True)
        name = 'ref_%d_%s.%s' % (int(time.time() * 1000), uuid.uuid4().hex[:10], ext)
        fp = os.path.join(_REF_UPLOAD_DIR, name)
        try:
            with open(fp + '.part', 'wb') as f:
                f.write(raw)
            os.replace(fp + '.part', fp)
        except Exception as e:
            return {'code': -1, 'message': '保存参考图失败: %s' % e, 'msg': str(e)}
        fk = types.SimpleNamespace(cfg={'api_key': key})
        try:
            file_name = await asyncio.to_thread(rh.upload_file, fk, fp)
        except Exception as e:
            try:
                os.remove(fp)
            except OSError:
                pass
            msg = 'RunningHub 上传失败: %s' % str(e)[:400]
            return {'code': -1, 'message': msg, 'msg': msg}
        base = str(request.base_url).rstrip('/')
        download_url = f'{base}/api/daotai/upload-media/{urllib.parse.quote(name)}'
        return {'code': 0, 'message': 'success', 'data': {
            'fileName': file_name, 'download_url': download_url,
            'type': file_type, 'size': str(len(raw)),
        }}
    except Exception as e:
        msg = '上传处理异常: %s' % str(e)[:300]
        return {'code': -1, 'message': msg, 'msg': msg}


@router.get('/upload-media/{name}')
def daotai_upload_media(name: str):
    if not _SAFE.match(name or '') or not name.startswith('ref_'):
        return JSONResponse(status_code=400, content={'error': 'invalid name'})
    fp = os.path.join(_REF_UPLOAD_DIR, name)
    if not os.path.isfile(fp):
        return JSONResponse(status_code=404, content={'error': 'not found'})
    return FileResponse(fp)


def _video_ref_value(u: str):
    """Resolve a data URL, public URL, or RunningHub fileName to a local/loadable ref."""
    u = (u or '').strip()
    if not u:
        return None
    if u.startswith('data:image'):
        try:
            import base64 as _b64
            _hdr, _data = u.split(',', 1)
            _ext = 'png' if 'png' in _hdr else 'jpg' if ('jpeg' in _hdr or 'jpg' in _hdr) else 'webp' if 'webp' in _hdr else 'png'
            _ud = os.path.abspath(os.path.join(rh.WEB_ROOT, 'image', '_uploads'))
            os.makedirs(_ud, exist_ok=True)
            # 唯一文件名：并发提交多格时，毫秒时间戳会撞名互相覆盖，
            # 导致 A 格任务读到 B 格的首帧（视频首帧与九宫格错位）。
            _fp = os.path.join(_ud, 'video_ref_%s_%s.%s' % (int(time.time() * 1000), uuid.uuid4().hex[:10], _ext))
            _tmp = _fp + '.part'
            with open(_tmp, 'wb') as _f:
                _f.write(_b64.b64decode(_data))
            os.replace(_tmp, _fp)   # 原子落盘：读方不会读到半个文件
            return _fp
        except Exception:
            return None
    if u.startswith('http://') or u.startswith('https://'):
        return rh._rh_dl_ref(u)
    return u


def _video_refs(body: dict):
    """复刻 8765 openapi 视频分支的参考图收集：显式 firstFrameUrl 为 ref[0]，再收 media。

    上限 = 目标工作流 ref_nodes 数（det16 = 5），按 URL 去重；返回本地下载路径列表。
    """
    _wfc = rh.VIDEO_WFS.get(str(body.get('workflow_id') or rh.RH_VIDEO_WFID), {})
    _cap = len(_wfc.get('ref_nodes') or rh.REF_NODES)
    refs = []
    seen = set()
    _main = body.get('firstFrameUrl') or body.get('first_frame') or body.get('imageUrl')
    if _main:
        seen.add(str(_main))
        rf = _video_ref_value(str(_main))
        if rf:
            refs.append(rf)
    if isinstance(body.get('media'), list):
        for m in body['media']:
            if len(refs) >= _cap:
                break
            if not isinstance(m, dict):
                continue
            mu = str(m.get('url') or '')
            if not (mu and m.get('type') in ('first_frame', 'reference_image')):
                continue
            # firstFrameUrl 与 media 常常是同一张首帧；只注入一次，避免同一格
            # 重复占满多个参考槽（Pika 会因此把首帧当重复参考，输出首帧漂移/重复）。
            if str(mu) in seen:
                continue
            seen.add(str(mu))
            rf = _video_ref_value(mu)
            if rf:
                refs.append(rf)
    # 只保留首帧一个参考图；其余槽由运行时显式清空为 None，避免重复参考图导致 H3 生成多个人物
    if refs:
        refs = refs[:5]
    if not refs:
        refs = ['']
    return refs


def _clip_shots(prompt: str, shots_per_seg: int):
    """复刻 8765 的提示词裁剪：保留前 shots_per_seg 个 [Shot N]。"""
    _shot_idxs = [m.start() for m in re.finditer(r'(?m)^\s*\[Shot\s+\d+\]', prompt)]
    if not _shot_idxs:
        _shot_idxs = [m.start() for m in re.finditer(r'\[Shot\s+\d+\]', prompt)]
    if _shot_idxs:
        _head = prompt[:_shot_idxs[0]].rstrip()
        if shots_per_seg >= len(_shot_idxs):
            _rest = prompt[_shot_idxs[0]:]
        else:
            _rest = prompt[_shot_idxs[0]:_shot_idxs[shots_per_seg]].rstrip()
        return (_head + '\n' if _head else '') + _rest
    return '[Shot 1] ' + prompt.strip()


# 分镜标记归一化：画布切分链（TextFindAndReplace）锚点只认 [Shot N]，
# 用户脚本可能是 [分镜 N]/[镜头 N]/行首 分镜N/镜头N/Shot N → 统一替换为 [Shot N]，
# 否则 _clip_shots 不裁剪（整段注入 500）+ 1305/1306/1351/1304 提取失败输出原样 500
# → 1307 合并 ≈ 19634 tokens → 15 LLM 节点 n_ctx 16384 爆窗任务失败。
_SHOT_NORM = [
    (re.compile(r'\[\s*分镜\s*(\d+)\s*\]'), r'[Shot \1]'),
    (re.compile(r'\[\s*镜头\s*(\d+)\s*\]'), r'[Shot \1]'),
    (re.compile(r'\[\s*Shot\s*(\d+)\s*\]', re.I), r'[Shot \1]'),
    (re.compile(r'(?m)^\s*(?:分镜|镜头)\s*(\d+)\b'), r'[Shot \1]'),
    (re.compile(r'(?m)^\s*Shot\s*(\d+)\b', re.I), r'[Shot \1]'),
]


def _normalize_shot_marks(prompt: str) -> str:
    """统一分镜标记为 [Shot N]（画布切分链锚点），供 det16/global 提交使用。"""
    if not prompt:
        return prompt
    for pat, repl in _SHOT_NORM:
        prompt = pat.sub(repl, prompt)
    return prompt


@router.post('/video')
async def submit_video(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    key = ''
    auth = request.headers.get('Authorization', '')
    if auth.lower().startswith('bearer '):
        key = auth[7:].strip()
    # ===== 服务端默认 Key 兜底（推荐用环境变量配，避免前端没传/写错时任务直接挂）=====
    # 优先级：前端 Bearer > DAOTAI_API_KEY > RUNNINGHUB_API_KEY
    if not key:
        key = (os.environ.get('DAOTAI_API_KEY')
               or os.environ.get('RUNNINGHUB_API_KEY')
               or '').strip()
    if not key:
        return JSONResponse(status_code=400, content={'error': '缺少 Authorization: Bearer <apiKey>（或服务端未配置 DAOTAI_API_KEY 环境变量）'})

    prompt = body.get('prompt') or ''
    if not prompt.strip():
        return JSONResponse(status_code=400, content={'error': 'prompt 不能为空'})
    # 安全审核全局净化：成人角色只能是 adult man；禁止 uncle/middle-aged/老年 触发未成年人误判。
    import re as _re
    prompt = _re.sub(r'\b(middle[- ]aged|older man|old man|elderly man|uncle)\b', 'the adult man', prompt, flags=_re.I)
    prompt = _re.sub(r'大叔|中年男子|中年男人|老年男子|老年男人|老汉|老头|叔叔', '成年男子', prompt)
    prompt = _re.sub(r'\bthe the adult man\b', 'the adult man', prompt, flags=_re.I)

    # 5173 独立运行：视频任务始终提交到本进程内的 daotai_runtime，不再转发 8765/8766 火宝桥。
    _wfid = str(body.get('workflow_id') or rh.RH_VIDEO_WFID)
    if not body.get('workflow_id') and rh.MODEL_LOCK.get('video'):
        _wfid = rh.MODEL_LOCK['video']

    refs = await asyncio.to_thread(_video_refs, body)
    # 2026-10-22 防"参考图静默丢失"：请求里带了参考图但一张都没落地时直接报错。
    # 否则工作流 LoadImage 28/273/285 会沿用画布上一次保存的旧图 →
    # 生成出来的不是用户选的人（首段尤其明显：等于把旧参考图做成贴图动画）。
    _want_refs = bool(
        body.get('firstFrameUrl') or body.get('first_frame') or body.get('imageUrl')
        or (isinstance(body.get('media'), list)
            and any(isinstance(m, dict) and m.get('url') for m in body['media']))
    )
    if not any(refs):
        return JSONResponse(status_code=400, content={
            'error': '参考图未落地（firstFrameUrl/media 为空或下载失败）——已中止提交，'
                     '避免工作流沿用画布旧参考图生成错误人物。请重新选择数字人或上传图片后重试。',
            'kind': 'ref_missing',
        })
    shots_per_seg = max(1, int(body.get('shots_per_seg') or 1))
    # 分镜标记归一化（[分镜 N]/[镜头 N]/行首 Shot N → [Shot N]），保证画布切分链锚点命中
    prompt = _normalize_shot_marks(prompt)
    # det16 工作流：500 需要完整全局提示词（画布按 503 目标段数确定性切分，forLoop 合并），
    # shots_per_seg 对 det16 无意义，裁剪会丢剧情 → 仅非 det16 走裁剪
    _wfmeta = rh.VIDEO_WFS.get(_wfid, {}) or {}
    if _wfmeta.get('mode') not in ('det16', 'h3_chain', 'chain', 'chain_light') and not _wfmeta.get('pika_chain'):
        prompt = _clip_shots(prompt, shots_per_seg)

    # 参数锁定：开启时跟随导演台参数
    _pl = rh.PARAM_LOCK.get('video') or {}
    if _pl.get('locked'):
        _res = float(_pl.get('resolution') or 0.4)
        _ar = str(_pl.get('aspect_ratio') or 'match')
    else:
        _res = float(body.get('resolution') or body.get('clarity') or 0.2)
        _ar = str(body.get('aspect_ratio') or 'match')

    cfg = {
        'workflow_id': _wfid, 'api_key': key,
        'mode': 'global', 'global_prompt': prompt,
        'shots_per_seg': shots_per_seg,
        'duration': int(body.get('duration') or (_wfmeta.get('seg_duration') or 15)),
        'resolution': _res,
        'instance': body.get('instance') or 'plus',
        'aspect_ratio': _ar,
        'refs': refs, 'submit_gap': 0.5, 'llm': False,
        'target_segs': int(body['target_segs']) if str(body.get('target_segs') or '').isdigit() else None,
        # 并发路数：det16 多路并行（设置多少就多少）
        'loop_routes': max(1, int(body.get('loop_routes') or 1)),
        'no_llm': bool(body.get('no_llm')),
        'api_tier': 'consumer' if str(body.get('api_tier') or '').lower() == 'consumer' else 'enterprise',
    }
    try:
        job = await asyncio.to_thread(rh.Job, cfg)
    except Exception as e:
        _err = f'Job 创建失败: {e}'
        if 'workflow not exists' in _err or 'workflow不存在' in _err:
            return JSONResponse(status_code=502, content={'error': _err, 'kind': 'platform_workflow_missing'})
        if 'API Key' in _err and ('无效' in _err or '失效' in _err):
            return JSONResponse(status_code=401, content={'error': _err, 'kind': 'platform_auth_invalid'})
        if '频率' in _err or 'rate' in _err.lower() or 'too many' in _err.lower():
            return JSONResponse(status_code=429, content={'error': _err, 'kind': 'platform_rate_limit'})
        return JSONResponse(status_code=500, content={'error': _err, 'kind': 'backend_error'})
    with rh.JOBS_LOCK:
        rh.JOBS[job.id] = job
    job.thread = __import__('threading').Thread(target=rh.run_job_guarded, args=(job,), daemon=True)
    job.thread.start()
    rh.RH_OPENAPI[job.id] = {'kind': 'video', 'job_id': job.id, 'api_key': key,
                             'run_dir': job.run_dir}
    rh._save_state()   # 持久化 video taskId → run_dir 映射：容器重启后 query 仍能从磁盘恢复视频
    rh._emit(f'[daotai] 视频已提交 {job.id}（model=minimaxh3，refs={len([r for r in refs if r])}，ref0={os.path.basename(refs[0]) if refs and refs[0] else "NONE"}，'
             f'shots_per_seg={shots_per_seg}，loop_routes={cfg["loop_routes"]}）')
    return {'taskId': job.id, 'task_id': job.id}


def _platform_task_state(tid: str, api_key: str):
    """直接问平台这个任务现在是什么状态：返回 (status_str, error_message)。

    没有内存 Job 时（容器重启 / 进程重启），旧逻辑只看 run_dir 里有没有 mp4，
    平台任务已经报错就永远返回 PROCESSING，前端一直显示“生成中”。
    这里读 /proxy/<key>/history/<tid> 的 status 字段，把失败如实带出去。
    """
    if not tid or not api_key:
        return (None, '')
    try:
        import http.client
        conn = http.client.HTTPSConnection(rh.HOST, timeout=15)
        conn.request('GET', '/proxy/%s/history/%s' % (api_key, tid))
        j = json.loads(conn.getresponse().read().decode() or '{}')
        ent = (j or {}).get(tid) or next(iter((j or {}).values()), {}) or {}
        st = ((ent.get('status') or {}).get('status_str') or '').lower()
        msg = ''
        for m in ((ent.get('status') or {}).get('messages') or []):
            if isinstance(m, list) and len(m) > 1 and m[0] == 'execution_error':
                d = m[1] or {}
                msg = '%s on node %s: %s' % (d.get('exception_type') or 'error',
                                            d.get('node_name') or '?',
                                            (d.get('exception_message') or '')[:200])
                break
        return (st or None, msg)
    except Exception:
        return (None, '')


def _read_pika_partial_marker(run_dir: str):
    """读取缺段成片标记（pika_partial_ok.txt）；没有/损坏返回 None。"""
    try:
        with open(os.path.join(run_dir, 'pika_partial_ok.txt'), 'r', encoding='utf-8') as f:
            d = json.load(f)
            if isinstance(d, dict):
                return {'missing': [int(x) for x in (d.get('missing') or [])],
                        'total': int(d.get('total') or 0),
                        'available': int(d.get('available') or 0)}
    except Exception:
        pass
    return None


def _pika_partial_merge(run_dir: str, job=None):
    """Pika 链式缺段最佳努力合成：按分镜顺序拼接已落盘的 pika_seg_*.mp4。

    返回 (最终成片路径 | None, 缺段列表)。
    正常 _run_pika_chain 在缺段时会写 pika_partial_ok.txt；旧的已失败任务没有标记，
    这里用 job.segments / platform_task_ids.txt / job.log 的「有 x/y 段未完成」推断总段数。
    """
    try:
        import glob as _glob
        # 收集已完成分段：优先 pika_seg_N.mp4；若某段只有原生 seg_N.mp4（平台窗口延迟落盘），也纳入合成。
        by_idx = {}
        for p in sorted(_glob.glob(os.path.join(run_dir, 'pika_seg_*.mp4'))):
            m = re.search(r'pika_seg_(\d+)\.mp4$', os.path.basename(p))
            if not m:
                continue
            try:
                if os.path.getsize(p) > 100000:
                    by_idx[int(m.group(1))] = p
            except OSError:
                pass
        for p in sorted(_glob.glob(os.path.join(run_dir, 'seg_*.mp4'))):
            m = re.search(r'seg_(\d+)\.mp4$', os.path.basename(p))
            if not m:
                continue
            idx = int(m.group(1))
            if idx in by_idx:
                continue
            try:
                if os.path.getsize(p) > 100000:
                    by_idx[idx] = p
            except OSError:
                pass
        present = set(by_idx.keys())
        paths = [by_idx[i] for i in sorted(by_idx)]
        if not paths:
            return None, []
        marker = _read_pika_partial_marker(run_dir)
        missing = []
        total = 0
        if marker:
            total = int(marker.get('total') or 0)
        if job is not None and total <= 0:
            try:
                seg_keys = [int(k) for k in (job.segments or {}).keys()]
                if seg_keys:
                    total = max(total, max(seg_keys))
            except Exception:
                pass
        try:
            with open(os.path.join(run_dir, 'platform_task_ids.txt'), 'r', encoding='utf-8') as f:
                total = max(total, len([x for x in f.read().split() if x.strip()]))
        except Exception:
            pass
        try:
            with open(os.path.join(run_dir, 'job.log'), 'r', encoding='utf-8') as f:
                mm = re.findall(r'有\s*(\d+)\s*/\s*(\d+)\s*段未(?:完成|返回)', f.read())
                if mm:
                    total = max(total, int(mm[-1][1]))
        except Exception:
            pass
        if total >= max(present or {0}):
            # 以当前真实落盘为准重算缺段：平台延迟落盘/补拉成功的段会自动并入，不再误报缺段。
            missing = [i for i in range(1, total + 1) if i not in present]
        elif marker:
            missing = list(marker.get('missing') or [])
        out = os.path.join(run_dir, '最终视频.mp4')
        merge_job = job
        if merge_job is None:
            merge_job = types.SimpleNamespace(run_dir=run_dir, cfg={}, wf_json=None, logs=[])
        # 已有成片只有在标记与当前分段集合完全一致时才复用；有新段到达则重新合成。
        ok = (os.path.exists(out) and os.path.getsize(out) > 100000
              and marker is not None
              and int(marker.get('available') or 0) == len(paths)
              and list(marker.get('missing') or []) == missing)
        if not ok:
            ok = bool(rh._concat_videos(merge_job, paths, out)) and os.path.exists(out) and os.path.getsize(out) > 100000
        if not ok:
            return None, missing
        try:
            with open(os.path.join(run_dir, 'pika_partial_ok.txt'), 'w', encoding='utf-8') as mf:
                mf.write(json.dumps({'missing': missing, 'total': total or len(paths),
                                     'available': len(paths)}, ensure_ascii=False))
        except Exception:
            pass
        return out, missing
    except Exception:
        return None, []


def _query_scan_run_dir(request: Request, tid: str, run_dir: str, api_key: str = ''):
    """容器重启兜底：内存 Job 丢失时，扫描 run_dir 把已落盘的最终视频（>1MB）返回。

    优先按文件名顺序找：
      1) 最终视频.mp4     （多段合并后的产物）
      2) route_*.mp4      （det16 多路结果）
      3) seg_*.mp4        （分段结果；多段时只取最大的，即合并后的产物）
      4) 任意 *.mp4       （兜底）

    文件小于 1MB 视为下载中/截断，跳过。"""
    try:
        _prompt = ''
        try:
            with open(os.path.join(run_dir, 'prompt.txt'), 'r', encoding='utf-8') as _pf:
                _prompt = _pf.read()
        except Exception:
            pass
        _joblog = ''
        try:
            with open(os.path.join(run_dir, 'job.log'), 'r', encoding='utf-8') as _jf:
                _joblog = _jf.read()
        except Exception:
            pass
        _bad_chain = any(_m in _joblog for _m in (
            '单链成片未达标', '多路成片未达标', '不记为成功'))
        # Pika 链式缺段：按用户要求最佳努力把已返回段拼成最终成片返回 SUCCESS（带 partial 标记）。
        # 2026-12-26：运行中某段卡 804/WS 502 时 job.log 里未必出现“缺段”字样，
        # 用 platform_task_ids.txt 的总段数 vs 已落盘 pika_seg_*.mp4 判定缺段。
        _pika_partial = any(m in _joblog for m in ('Pika 链式失败', 'Pika 链式缺段', '段未完成'))
        _tid_total = 0
        _have_idx = set()
        try:
            _tid_total = len([x for x in open(os.path.join(run_dir, 'platform_task_ids.txt'), 'r', encoding='utf-8').read().split() if x.strip()])
            _have_idx = {int(m.group(1)) for _fn2 in os.listdir(run_dir)
                         for m in [re.search(r'pika_seg_(\d+)\.mp4$', _fn2)]
                         if m and os.path.getsize(os.path.join(run_dir, _fn2)) > 100000}
        except Exception:
            pass
        _pika_incomplete = bool(_tid_total >= 2 and _have_idx and len(_have_idx) < _tid_total)
        _pika_all_ready = bool(_tid_total >= 2 and _have_idx and len(_have_idx) >= _tid_total)
        if _pika_incomplete and not _pika_partial:
            # 容器重启/内存 Job 丢失时也走同一套等待策略：从任务开始时间算，
            # PIKA_SEG_WAIT_TIMEOUT（默认 600s）内持续返回 PROCESSING，等其余段落盘；
            # 只有真到超时上限才用已有段最佳努力合成部分成片。
            _start_ts = None
            for _sfn in ('prompt.txt', 'platform_task_ids.txt'):
                try:
                    _mt = os.path.getmtime(os.path.join(run_dir, _sfn))
                    if _start_ts is None or _mt < _start_ts:
                        _start_ts = _mt
                except OSError:
                    pass
            if _start_ts is None:
                try:
                    _start_ts = os.path.getmtime(run_dir)
                except OSError:
                    _start_ts = time.time()
            try:
                _wait_limit = max(60.0, float(os.environ.get('PIKA_SEG_WAIT_TIMEOUT', '600') or 600))
            except Exception:
                _wait_limit = 600.0
            if time.time() - _start_ts < _wait_limit:
                return {'status': 'PROCESSING', 'taskId': tid,
                        'message': '已保存 %d/%d 段，继续等待其余分段完成后合成最终成片'
                                   % (len(_have_idx), _tid_total)}
            _pika_partial = True
        _partial_meta = None
        if _pika_partial or _pika_all_ready:
            _out, _missing = _pika_partial_merge(run_dir, None)
            if _out:
                _partial_meta = {'missing': _missing}
            elif _pika_partial:
                _reason = ''
                for _ln in reversed(_joblog.splitlines()):
                    if ('段未完成' in _ln) or ('缺段' in _ln) or ('无产物' in _ln) or ('段' in _ln and '失败' in _ln):
                        _reason = _ln.strip()
                        break
                return {'status': 'FAILED', 'taskId': tid,
                        'message': '视频任务未完成（缺少可用分段，无法合成最终成片）' + ('：' + _reason[:220] if _reason else '')}
        cands = []
        for _fn in os.listdir(run_dir):
            if not _fn.endswith('.mp4'):
                continue
            # 未达标的候选合片只供排查，不能当作可交付成片恢复成功。
            if _fn.startswith('未完成_'):
                continue
            _fp = os.path.join(run_dir, _fn)
            try:
                _sz = os.path.getsize(_fp)
            except OSError:
                continue
            if _sz < 1 * 1024 * 1024:   # < 1MB 视为截断
                continue
            if _bad_chain and _fn == '最终视频.mp4':
                continue
            # 优先级排序：最终视频(0) > route_N(1) > seg_N(2) > 其他(3)
            if _fn == '最终视频.mp4':
                _prio = 0
            elif _fn.startswith('route_'):
                _prio = 1
            elif _fn.startswith('seg_'):
                _prio = 2
            else:
                _prio = 3
            cands.append((_prio, _sz, _fn))
        if not cands:
            if _bad_chain:
                _reason = ''
                for _ln in reversed(_joblog.splitlines()):
                    if '未达标' in _ln or '不记为成功' in _ln or '不能标记完成' in _ln:
                        _reason = _ln.strip()
                        break
                return {'status': 'FAILED', 'taskId': tid,
                        'message': '视频任务未达标，仅保留部分片段供排查' + ('：' + _reason[:220] if _reason else '')}
            # 没有落盘视频时不要无条件报 PROCESSING：平台任务已失败就必须报失败，
            # 否则前端会一直转圈（用户看到的“后端已完成，前端还显示生成中”）。
            _ptids = [tid]
            try:
                with open(os.path.join(run_dir, 'platform_task_ids.txt'), 'r', encoding='utf-8') as _tf:
                    _ptids += [x.strip() for x in _tf.read().split() if x.strip()]
            except Exception:
                pass
            _st, _emsg = None, ''
            for _pid in dict.fromkeys(_ptids):
                _st, _emsg = _platform_task_state(_pid, api_key)
                if _st in ('error', 'success'):
                    break
            if _st == 'error':
                return {'status': 'FAILED', 'taskId': tid,
                        'message': '视频任务在平台执行失败' + ('：' + _emsg if _emsg else '')
                                   + '（run_dir 无有效产物）'}
            return {'status': 'PROCESSING', 'taskId': tid,
                    'message': '容器重启后无内存 Job，run_dir 暂无视频（>1MB）—— 等待平台重提交或工作流未完成'}
        cands.sort()   # 优先级 + 同优先级取大
        _fn = cands[0][2]
        _dir = os.path.basename(run_dir)
        u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_fn)}')
        # 重启恢复时也把每段视频返回给前端（分段预览/历史），优先 Pika 分段。
        _seg_files = sorted(f for f in os.listdir(run_dir)
                            if f.endswith('.mp4') and f.startswith('pika_seg_'))
        if not _seg_files:
            _seg_files = sorted(f for f in os.listdir(run_dir)
                                if f.endswith('.mp4') and (f.startswith('route_') or f.startswith('seg_')))
        _videos = []
        _segments = []
        for _i, _sf in enumerate(_seg_files, 1):
            try:
                if os.path.getsize(os.path.join(run_dir, _sf)) <= 1024:
                    continue
            except OSError:
                continue
            _su = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_sf)}')
            _videos.append(_su)
            _segments.append({'index': _i, 'url': _su, 'file': _sf, 'status': 'success'})
        _resp = {'status': 'SUCCESS', 'video_url': u, 'final_url': u,
                 'videos': _videos, 'segments': _segments,
                 'output': {'video_url': u, 'final_url': u, 'videos': _videos, 'segments': _segments},
                 'url': u,
                 'prompt': _prompt, 'restored': True,
                 'message': '容器重启后从 run_dir 恢复（>1MB 视为有效产物）'}
        if _partial_meta is not None:
            _pm = list(_partial_meta.get('missing') or [])
            _resp['partial'] = bool(_pm)
            _resp['missing_segments'] = _pm
            _resp['message'] = (('部分分段未返回到本地（缺段 %s），已用已完成分段最佳努力合成最终成片'
                                 % ','.join(str(x) for x in _pm)) if _pm else '全部分段已完成并合成最终成片')
        return _resp
    except Exception as e:
        return {'status': 'FAILED', 'message': '扫描 run_dir 失败: %s' % e}


@router.post('/query')
async def query_task(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    tid = str(body.get('taskId') or body.get('task_id') or '')
    ent = rh.RH_OPENAPI.get(tid)
    if not ent:
        # 前端展示/历史/找回用的是 RunningHub 平台任务 ID（与后台一致）；
        # 平台 ID 先经别名映射回内部 job.id，再查 RH_OPENAPI。
        _alias_jid = rh.RH_OPENALIAS.get(tid)
        if _alias_jid:
            ent = rh.RH_OPENAPI.get(_alias_jid)
            if not ent:
                ent = {'kind': 'video', 'job_id': _alias_jid}
    if not ent:
        # 进程重启后内存表丢失（旧版本未持久化视频任务）：先按目录名，再按 run_dir/job_id.txt 反查，
        # 磁盘还在就从产物推导状态，避免前端永远停在"生成中"。
        _rd_disk = os.path.join(rh.VIDEOS_DIR, tid)
        if os.path.isdir(_rd_disk):
            return _query_scan_run_dir(request, tid, _rd_disk, '')
        try:
            _cands = sorted(
                (os.path.join(rh.VIDEOS_DIR, x) for x in os.listdir(rh.VIDEOS_DIR)),
                key=os.path.getmtime, reverse=True)[:60]
        except Exception:
            _cands = []
        for _rd in _cands:
            try:
                _jp = os.path.join(_rd, 'job_id.txt')
                if os.path.isfile(_jp) and open(_jp, encoding='utf-8').read().strip() == tid:
                    return _query_scan_run_dir(request, tid, _rd, '')
            except Exception:
                continue
        # 图片任务：内存表丢失但日志还在 → 按日志里的产物目录恢复本地图片；
        # 没有落盘图片则明确返回 FAILED（而不是 unknown taskId），避免前端永远转圈。
        try:
            _ilp = os.path.join(rh.IMG_LOGS_DIR, tid + '.log')
            if os.path.isfile(_ilp):
                _ilog = open(_ilp, encoding='utf-8', errors='ignore').read()
                _md = re.search(r'图片产物目录:\s*web/image/([^/\s]+)/?', _ilog)
                _imgs = []
                if _md:
                    _idir = os.path.join(rh.IMAGES_DIR, _md.group(1))
                    if os.path.isdir(_idir):
                        _imgs = sorted('/' + os.path.relpath(os.path.join(_idir, f), rh.WEB_ROOT).replace(os.sep, '/')
                                       for f in os.listdir(_idir)
                                       if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')) and '_thumb.' not in f)
                if _imgs:
                    _urls = [_absolute_url(request, _img_media_url(u)) for u in _imgs]
                    return {'status': 'SUCCESS', 'images': _urls, 'thumbs': _urls,
                            'output': {'images': _urls, 'thumbs': _urls}}
                return {'status': 'FAILED',
                        'message': '图片任务未取回产物（任务已结束或服务重启前 WS 抓图失败），请重新生成'}
        except Exception:
            pass
        return {'status': 'FAILED', 'message': 'unknown taskId: ' + tid}
    if ent['kind'] == 'image':
        try:
            st, urls, local, th, logs = await asyncio.to_thread(
                rh.img_poll, tid, ent.get('api_key') or '')
        except Exception:
            st = 'running'
        if st == 'finished':
            images = [_absolute_url(request, _img_media_url(u)) for u in (local or [])]
            thumbs = [_absolute_url(request, _img_media_url(u)) for u in (th or [])]
            return {'status': 'SUCCESS', 'images': images, 'thumbs': thumbs,
                    'output': {'images': images, 'thumbs': thumbs}}
        if st == 'failed':
            return {'status': 'FAILED', 'message': '图片任务失败: ' + str(tid)}
        return {'status': 'PROCESSING', 'taskId': tid}
    if ent.get('kind') == 'video_bridge':
        return {'status': 'FAILED', 'message': '旧版桥接任务已停用，请在 5173 内重新提交视频任务'}
    job = rh.JOBS.get(ent['job_id'])
    if not job:
        # ===== 容器重启兜底：内存 JOBS 没了，但 run_dir 还在 → 扫描目录找视频 =====
        # 触发场景：commit 部署 → Railway 重启容器 → RH_OPENAPI 内存清零；
        # 但 _save_state 持久化的 run_dir 让我们能从磁盘恢复。
        _run_dir = ent.get('run_dir') if isinstance(ent, dict) else None
        if _run_dir and os.path.isdir(_run_dir):
            return _query_scan_run_dir(request, tid, _run_dir, ent.get('api_key') or '')
        return {'status': 'FAILED', 'message': 'job lost（容器已重启且 run_dir 也不在了）'}
    snap = rh.job_snapshot(job)
    stt = snap.get('status')
    # 平台任务 ID（与 RunningHub 后台一致）：前端用它显示/写历史/找回。
    _ptids = snap.get('platform_task_ids') or []
    # 链式任务的分段完整性：只要 snapshot 里登记了分段且存在未 done/success 的段，
    # 就禁止执行“失败/缺成片时自动把所有 seg_*.mp4 拼成最终成片并报 SUCCESS”的兜底。
    # （Pika 8 段缺 seg7 时，旧逻辑会把 seg_1..6+seg_8 拼成 105s 的 7 段假成片）
    _seg_map = snap.get('segments') or {}
    _seg_incomplete = [str(k) for k, v in _seg_map.items()
                       if (not isinstance(v, dict)) or v.get('status') not in ('done', 'success')]
    _job_text = '\n'.join(str(x) for x in (job.logs or []))
    try:
        with open(os.path.join(job.run_dir, 'job.log'), 'r', encoding='utf-8') as _jf2:
            _job_text += '\n' + _jf2.read()
    except Exception:
        pass
    _pika_partial = any(m in _job_text for m in ('Pika 链式失败', 'Pika 链式缺段', '段未完成'))

    def _with_ids(d):
        if _ptids:
            d = dict(d)
            d['taskId'] = _ptids[0]
            d['platform_task_ids'] = list(_ptids)
        return d

    def _pika_partial_success(out_path, missing):
        _dir = os.path.basename(job.run_dir) if job.run_dir else ''
        _u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(out_path))}')
        _vids = []
        try:
            import glob as _glob
            _seen = set()
            for _rp in sorted(_glob.glob(os.path.join(job.run_dir, 'pika_seg_*.mp4'))):
                if os.path.getsize(_rp) > 100000:
                    _seen.add(os.path.basename(_rp))
                    _vids.append(_absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_rp))}'))
            for _rp in sorted(_glob.glob(os.path.join(job.run_dir, 'seg_*.mp4'))):
                _m = re.search(r'seg_(\d+)\.mp4$', os.path.basename(_rp))
                if _m and ('pika_seg_%02d.mp4' % int(_m.group(1))) not in _seen and os.path.getsize(_rp) > 100000:
                    _vids.append(_absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_rp))}'))
        except Exception:
            pass
        _missing = list(missing or [])
        _is_partial = bool(_missing)
        _d = {'status': 'SUCCESS', 'video_url': _u, 'final_url': _u, 'url': _u,
              'videos': _vids, 'partial': _is_partial, 'missing_segments': _missing,
              'message': ('部分分段未返回（缺段 %s），已用已完成分段最佳努力合成最终成片'
                          % ','.join(str(x) for x in _missing)) if _is_partial else '全部分段已完成并合成最终成片',
              'output': {'video_url': _u, 'final_url': _u, 'videos': _vids}}
        return _with_ids(_d)

    if stt == 'finished' and snap.get('final_url'):
        _dir = os.path.basename(job.run_dir) if job.run_dir else ''
        _fname = os.path.basename(snap['final_url'])
        u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_fname)}')
        # 返回每一段视频 + 最终合成视频；前端不能只拿到最终片。
        _segments = []
        _videos = []
        for _k, _v in (snap.get('segments') or {}).items():
            if not isinstance(_v, dict):
                continue
            # snapshot 里保存的可能是 /media/<run>/seg.mp4（漏了 /api/daotai 前缀），
            # 浏览器直接打开会 404，导致分段缩略图黑屏、只有最终成片能播。
            # 统一按 run_dir + 文件名重建 /api/daotai/media/... 地址。
            _raw = str(_v.get('url') or '')
            _sf = str(_v.get('file') or '').replace('\\', '/').split('?')[0]
            if not _sf and _raw:
                _sf = urllib.parse.unquote(urllib.parse.urlparse(_raw).path.rsplit('/', 1)[-1])
            _sf = os.path.basename(_sf) if _sf else ''
            if not _sf:
                continue
            _su = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_sf)}')
            _videos.append(_su)
            _segments.append({'index': int(_k) if str(_k).isdigit() else _k,
                              'url': _su, 'file': _sf,
                              'status': _v.get('status')})
        # 路由级视频也作为段产物返回（部分工作流只落 route_*.mp4）
        try:
            import glob as _glob
            for _rp in sorted(_glob.glob(os.path.join(job.run_dir, 'route_*.mp4'))):
                if os.path.getsize(_rp) > 1024:
                    _videos.append(_absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_rp))}'))
            # Pika 链式（8 段×15s）的每段结果也返回给前端做分段预览/历史。
            for _rp in sorted(_glob.glob(os.path.join(job.run_dir, 'pika_seg_*.mp4'))):
                if os.path.getsize(_rp) > 1024:
                    _sf = os.path.basename(_rp)
                    _su = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_sf)}')
                    _videos.append(_su)
                    if not any(isinstance(s, dict) and s.get('file') == _sf for s in _segments):
                        _m = re.search(r'(\d+)', _sf)
                        _segments.append({'index': int(_m.group(1)) if _m else len(_segments) + 1,
                                          'url': _su, 'file': _sf, 'status': 'success'})
        except Exception:
            pass
        def _seg_sort_key(s):
            idx = s.get('index') if isinstance(s, dict) else 0
            try:
                return (0, int(idx))
            except Exception:
                return (1, str(idx))
        _segments.sort(key=_seg_sort_key)
        # 去重，保持顺序
        _videos = list(dict.fromkeys(_videos))
        _out = {'status': 'SUCCESS', 'video_url': u, 'final_url': u,
                'videos': _videos, 'segments': _segments,
                'prompt': (job.cfg or {}).get('global_prompt') or '',
                'output': {'video_url': u, 'final_url': u, 'videos': _videos, 'segments': _segments},
                'url': u}
        _marker = _read_pika_partial_marker(job.run_dir) if job.run_dir else None
        _missing = list(snap.get('missing_segments') or [])
        _is_partial = bool(snap.get('partial'))
        if not _is_partial and _marker:
            # 旧版本留下的缺段标记可能已经过期（缺的段后来补落盘了）：只认仍真实缺失的段。
            _still_missing = []
            for _x in (_marker.get('missing') or []):
                try:
                    _xi = int(_x)
                    _xp = os.path.join(job.run_dir, 'pika_seg_%02d.mp4' % _xi)
                    if not (os.path.exists(_xp) and os.path.getsize(_xp) > 100000):
                        _still_missing.append(_xi)
                except Exception:
                    _still_missing.append(_x)
            if _still_missing:
                _is_partial = True
                _missing = _still_missing
            else:
                try:
                    os.remove(os.path.join(job.run_dir, 'pika_partial_ok.txt'))
                except OSError:
                    pass
        if _is_partial:
            if not _missing and _marker:
                _missing = list(_marker.get('missing') or [])
            _out['partial'] = True
            _out['missing_segments'] = list(_missing)
            _out['message'] = ('部分分段未返回到本地（缺段 %s），已用已完成分段最佳努力合成最终成片'
                               % (','.join(str(x) for x in _missing) or '?'))
        return _with_ids(_out)
    if stt == 'finished' and not snap.get('final_url'):
        # 段视频已落盘但合并失败：直接在这里补一次 ffmpeg 合并
        if _pika_partial:
            _out_path, _missing = _pika_partial_merge(job.run_dir, job)
            if _out_path:
                job.final_path = _out_path
                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                job.partial = True
                job.missing_segments = list(_missing or [])
                try:
                    job.set_status('finished')
                except Exception:
                    pass
                return _pika_partial_success(_out_path, _missing)
            return {'status': 'FAILED',
                    'message': '视频未合成：分段不完整（缺段 %s），无法最佳努力合成最终成片' % ','.join(_seg_incomplete or ['?'])}
        if _seg_incomplete:
            return {'status': 'FAILED',
                    'message': '视频未合成：分段不完整（缺段 %s），仅保留已完成分段供查看' % ','.join(_seg_incomplete or ['?'])}
        try:
            import glob as _glob
            _paths = sorted(_glob.glob(os.path.join(job.run_dir, 'seg_*.mp4')))
            if len(_paths) >= 1:
                _out = os.path.join(job.run_dir, '最终视频.mp4')
                if rh._concat_videos(job, _paths, _out) and os.path.exists(_out):
                    _dir = os.path.basename(job.run_dir)
                    _u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_out))}')
                    return {'status': 'SUCCESS', 'video_url': _u, 'output': {'video_url': _u}, 'url': _u}
        except Exception:
            pass
        return {'status': 'FAILED', 'message': '视频合成失败：最终视频未生成（段视频已落盘，可走 bind-local-video 兜底）'}
    if stt in ('failed', 'stopped'):
        # 2026-12-27：缺段成片可能已由回收线程写到 run_dir/最终视频.mp4，但内存 job 仍是 failed/
        # final_url 为空。只要磁盘上已有成片就直接按成功（有缺段则 partial）返回，不能让旧报错盖住成片。
        _disk_final = os.path.join(job.run_dir, '最终视频.mp4') if job.run_dir else ''
        try:
            _disk_final_ok = bool(_disk_final and os.path.isfile(_disk_final)
                                  and os.path.getsize(_disk_final) > 1024 * 1024)
        except OSError:
            _disk_final_ok = False
        if _disk_final_ok:
            if not job.final_url:
                job.final_path = _disk_final
                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
            _disk_missing = [int(x) if str(x).isdigit() else x for x in (_seg_incomplete or [])]
            job.partial = bool(_disk_missing)
            job.missing_segments = list(_disk_missing)
            try:
                job.set_status('finished')
            except Exception:
                pass
            return _pika_partial_success(_disk_final, _disk_missing)
        # 成片已存在却误报失败 → 直接恢复成功
        _fu = snap.get('final_url')
        if _fu:
            _dir = os.path.basename(job.run_dir) if job.run_dir else ''
            _u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_fu))}')
            return {'status': 'SUCCESS', 'video_url': _u, 'output': {'video_url': _u}, 'url': _u, 'recovered': True}
        if _pika_partial:
            # 旧任务兼容：历史 Pika 缺段被判 failed，但 pika_seg_*.mp4 仍在磁盘 → 即时最佳努力合成并返回成片。
            _out_path, _missing = _pika_partial_merge(job.run_dir, job)
            if _out_path:
                job.final_path = _out_path
                job.final_url = '/media/%s/最终视频.mp4' % os.path.basename(job.run_dir)
                job.partial = True
                job.missing_segments = list(_missing or [])
                try:
                    job.set_status('finished')
                except Exception:
                    pass
                return _pika_partial_success(_out_path, _missing)
        try:
            import glob as _glob
            _paths = [x for x in sorted(_glob.glob(os.path.join(job.run_dir, 'seg_*.mp4'))) if os.path.getsize(x) > 1024]
            if _paths and not _seg_incomplete and not _pika_partial:
                _out = os.path.join(job.run_dir, '最终视频.mp4')
                if rh._concat_videos(job, _paths, _out) and os.path.exists(_out):
                    _dir = os.path.basename(job.run_dir)
                    _u = _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(os.path.basename(_out))}')
                    return {'status': 'SUCCESS', 'video_url': _u, 'output': {'video_url': _u}, 'url': _u, 'recovered': True}
        except Exception:
            pass
        # 提取最后一条错误/警告行作为真实原因（job.logs 包含 _emit 的所有行）
        # 优先级：⚠/❌/任务异常/任务提交失败 > 最后一行非空日志
        _logs = list(job.logs or [])
        _reason = ''
        for _line in reversed(_logs):
            if not _line:
                continue
            if any(_line.startswith(p) for p in ('⚠', '❌', '任务异常', '提交失败', '平台拉取失败', '没有任何路', '单路视频缺失', '段视频已生成')):
                _reason = _line
                break
        if not _reason and _logs:
            _reason = _logs[-1]
        _msg = '视频任务失败: ' + str(stt)
        if _reason:
            _msg = '%s | 原因: %s' % (_msg, _reason[:300])
        # ===== 段视频兜底：扫描 run_dir 把 seg_*.mp4 / route_*.mp4 列出来 =====
        # 合成失败时任务标 failed，但段视频已落盘在容器里 —— 前端能直接放 / 下载
        # 不再做"二阶段"提示，直接把 URL 列表塞进响应里
        _segs = []
        try:
            _run_dir = job.run_dir
            _dir = os.path.basename(_run_dir) if _run_dir else ''
            if _dir and rh.VIDEOS_DIR and os.path.isdir(os.path.join(rh.VIDEOS_DIR, _dir)):
                for _fn in sorted(os.listdir(os.path.join(rh.VIDEOS_DIR, _dir))):
                    if _fn.endswith('.mp4') and (_fn.startswith('seg_') or _fn.startswith('route_') or _fn.startswith('pika_seg_')):
                        _segs.append({
                            'name': _fn,
                            'url': _absolute_url(request, f'/api/daotai/media/{_dir}/{urllib.parse.quote(_fn)}'),
                            'size': os.path.getsize(os.path.join(rh.VIDEOS_DIR, _dir, _fn)),
                        })
        except Exception:
            pass
        _resp = _with_ids({'status': 'FAILED', 'message': _msg, 'reason': _reason[:500] if _reason else ''})
        if _segs:
            _resp['segments'] = _segs
            _resp['message'] = '%s | 兜底：已返回 %d 段分段视频（多段合成失败时仍可单独播放/下载）' % (_msg, len(_segs))
        return _resp
    # 运行中：返回当前已完成的分段进度，供前端逐段实时展示。
    # 最终成片仍由 _run_pika_chain 在所有段完成/提前收尾后合成并返回 SUCCESS。
    _dir_prog = os.path.basename(job.run_dir) if job.run_dir else ''
    _prog_segments = []
    for _k, _v in sorted((snap.get('segments') or {}).items(), key=lambda kv: (0, int(kv[0])) if str(kv[0]).isdigit() else (1, str(kv[0]))):
        if not isinstance(_v, dict):
            continue
        _st = _v.get('status')
        _sf = os.path.basename(str(_v.get('file') or '')) if _v.get('file') else ''
        _su = None
        if _sf and job.run_dir:
            try:
                if os.path.exists(os.path.join(job.run_dir, _sf)) and os.path.getsize(os.path.join(job.run_dir, _sf)) > 1024:
                    _su = _absolute_url(request, f'/api/daotai/media/{_dir_prog}/{urllib.parse.quote(_sf)}')
            except OSError:
                _su = None
        _prog_segments.append({
            'index': int(_k) if str(_k).isdigit() else _k,
            'status': _st,
            'url': _su,
            'file': _sf or None,
            'error': _v.get('error'),
        })
    _prog_done = sum(1 for x in _prog_segments if x.get('url'))
    return _with_ids({
        'status': 'PROCESSING',
        'taskId': tid,
        'segments': _prog_segments,
        'segment_total': len(_prog_segments),
        'segment_done': _prog_done,
        'partial': bool(snap.get('partial')),
        'missing_segments': list(snap.get('missing_segments') or []),
        'message': ('已完成 %d/%d 段，其余生成中' % (_prog_done, len(_prog_segments))) if _prog_segments else '任务生成中',
    })



@router.post('/cancel')
async def cancel_video(request: Request):
    """取消正在提交/轮询的视频任务：按 taskId 或 prompt 匹配，置 stop_flag。"""
    try:
        body = await request.json()
    except Exception:
        body = {}
    tid = str(body.get('taskId') or body.get('task_id') or '')
    prompt = str(body.get('prompt') or '')
    job = None
    _alias_jid = rh.RH_OPENALIAS.get(tid) if tid else None
    if tid and tid in rh.RH_OPENAPI:
        ent = rh.RH_OPENAPI.get(tid) or {}
        job = rh.JOBS.get(ent.get('job_id'))
    elif _alias_jid:
        job = rh.JOBS.get(_alias_jid)
    if job is None:
        for j in list(rh.JOBS.values()):
            if not prompt:
                continue
            gp = str((getattr(j, 'cfg', {}) or {}).get('global_prompt') or '')
            if prompt[:120] and prompt[:120] in gp:
                job = j
                break
    if job is None:
        return {'ok': False, 'error': '未找到运行中的任务'}
    try:
        # 只置停止标记，不把状态改成 cancelled：_run_pika_chain 会停止等待剩余段，
        # 用已经完成的分段尽快合成部分成片并把状态置为 finished。
        job.stop_flag = True
        try:
            job.log('[取消] 收到取消请求：停止等待剩余分段，准备用已完成分段合成成片')
        except Exception:
            pass
    except Exception as e:
        return {'ok': False, 'error': str(e)}
    return {'ok': True, 'jobId': getattr(job, 'id', '')}

@router.post('/video/logs')
async def video_logs(request: Request):
    """返回视频任务完整日志（排查用：失败时第一时间看真正原因，不靠前端 alert）。
    body: {taskId: '...'}"""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    tid = str(body.get('taskId') or body.get('task_id') or '')
    ent = rh.RH_OPENAPI.get(tid)
    if not ent and tid in rh.RH_OPENALIAS:
        _jid = rh.RH_OPENALIAS.get(tid)
        ent = rh.RH_OPENAPI.get(_jid) or {'kind': 'video', 'job_id': _jid}
    if not ent or ent.get('kind') != 'video':
        return JSONResponse(status_code=404, content={'error': 'unknown taskId: ' + tid})
    job = rh.JOBS.get(ent['job_id'])
    if not job:
        return JSONResponse(status_code=404, content={'error': 'job 已丢失（8765 重启后）'})
    # 返回最后 200 条日志（job.logs 限制 4000 条，但通常失败时只关心尾部）
    return {
        'taskId': tid,
        'status': job.status,
        'logs': list(job.logs or [])[-200:],
        'runDir': os.path.basename(job.run_dir) if job.run_dir else '',
    }


def _tail_lines(path, n=200):
    """读取文本文件尾部最多 n 行（任务日志文件可能较大）。"""
    try:
        with open(path, 'r', encoding='utf-8', errors='replace') as f:
            lines = f.readlines()
        return [x.rstrip('\n') for x in lines[-n:]]
    except Exception:
        return []


def _read_platform_ids_from_run_dir(run_dir):
    p = os.path.join(run_dir or '', 'platform_task_ids.txt')
    try:
        with open(p, 'r', encoding='utf-8') as f:
            return [x.strip() for x in f if x.strip()]
    except Exception:
        return []


def _derive_video_status_from_disk(run_dir, logs):
    """进程重启后 JOBS 丢失时，从磁盘产物推导状态，供日志面板实时显示。"""
    try:
        for name in ('最终视频.mp4', 'final.mp4', 'output.mp4'):
            fp = os.path.join(run_dir, name)
            if os.path.isfile(fp) and os.path.getsize(fp) > 1000:
                return 'finished'
    except Exception:
        pass
    text = '\n'.join(logs[-120:])
    if ('Pika 链式失败' in text or '任务失败' in text or '失败(免扣费)' in text
            or '最终合成失败' in text or '视频任务失败' in text):
        return 'failed'
    if '已取消' in text and ('stop_flag' in text or '取消任务' in text):
        return 'cancelled'
    return 'running'


@router.post('/task-log')
async def task_log(request: Request):
    """统一任务日志轮询接口（图片 + 视频）。

    body: {taskId}（可用内部 job.id 或 RunningHub 平台任务 ID，别名自动解析）
    返回: {ok, taskId(平台ID), internalJobId, platform_task_ids, status, logs, runDir, updatedAt, progress}
    日志与 taskId 均与 RunningHub 后台一致；前端断网/后端重启后可继续轮询恢复。
    """
    try:
        body = await request.json()
    except Exception:
        return {'ok': False, 'status': 'unknown', 'logs': [], 'error': 'bad json'}
    tid = str(body.get('taskId') or body.get('task_id') or '')
    if not tid:
        return {'ok': False, 'status': 'unknown', 'logs': [], 'error': 'taskId required'}

    ent = rh.RH_OPENAPI.get(tid)
    jid = ''
    _img_logs_probe = rh.read_img_logs(tid) if hasattr(rh, 'read_img_logs') else list(rh.IMG_LOGS.get(tid, []) or [])
    if (isinstance(ent, dict) and ent.get('kind') == 'image') or _img_logs_probe:
        logs = _img_logs_probe
        joined = '\n'.join(logs[-120:])
        status = 'running'
        if '[watch] 结束' in joined:
            status = 'failed' if 'status=failed' in joined.split('[watch] 结束')[-1][:100] else 'finished'
        elif logs and any(('失败' in x and '自动重试' not in x) for x in logs[-8:]):
            status = 'failed'
        _idir = rh.IMG_DIRS.get(tid, '')
        return {
            'ok': True, 'taskId': tid, 'internalJobId': tid,
            'platform_task_ids': [tid], 'status': status,
            'logs': logs[-200:], 'runDir': os.path.basename(_idir) if _idir else '',
            'updatedAt': time.time(), 'kind': 'image',
        }
    if isinstance(ent, dict) and ent.get('kind') == 'video':
        jid = str(ent.get('job_id') or '')
    if not jid and tid in rh.RH_OPENALIAS:
        jid = str(rh.RH_OPENALIAS.get(tid) or '')
        if not ent:
            ent = rh.RH_OPENAPI.get(jid)
    if not jid and tid in rh.JOBS:
        jid = tid

    run_dir = (ent or {}).get('run_dir') if isinstance(ent, dict) else ''
    if run_dir and not os.path.isdir(run_dir):
        run_dir = ''
    if not run_dir:
        cand = [os.path.join(rh.VIDEOS_DIR, jid)] if jid else []
        cand.append(os.path.join(rh.VIDEOS_DIR, tid))
        for _rd in cand:
            if _rd and os.path.isdir(_rd):
                run_dir = _rd
                break
    if not run_dir or not jid:
        # 扫描最近任务目录按 job_id.txt / platform_task_ids.txt 反查（平台重启后仍可查）
        try:
            _dirs = sorted(
                (os.path.join(rh.VIDEOS_DIR, x) for x in os.listdir(rh.VIDEOS_DIR)),
                key=os.path.getmtime, reverse=True)[:160]
        except Exception:
            _dirs = []
        for _rd in _dirs:
            if not os.path.isdir(_rd):
                continue
            try:
                _jp = os.path.join(_rd, 'job_id.txt')
                _jid_disk = open(_jp, encoding='utf-8').read().strip() if os.path.isfile(_jp) else ''
            except Exception:
                _jid_disk = ''
            if not jid and tid in (_jid_disk, os.path.basename(_rd)):
                jid = _jid_disk or os.path.basename(_rd)
                run_dir = _rd
                break
            if tid in _read_platform_ids_from_run_dir(_rd):
                run_dir = _rd
                jid = jid or _jid_disk or os.path.basename(_rd)
                break
            if jid and tid in (_jid_disk, os.path.basename(_rd)):
                run_dir = _rd
                break

    job = rh.JOBS.get(jid) if jid else None
    if not job and run_dir:
        job = rh.JOBS.get(os.path.basename(run_dir))
        if job and not jid:
            jid = getattr(job, 'id', os.path.basename(run_dir))

    if not job and not run_dir:
        return {'ok': False, 'taskId': tid, 'status': 'unknown', 'logs': [],
                'error': '未找到该任务的日志记录（任务可能由旧版本提交，未落盘）'}

    pids = []
    if job is not None:
        try:
            pids = [str(x) for x in (getattr(job, 'platform_task_ids', None) or [])]
        except Exception:
            pids = []
    if not pids and run_dir:
        pids = _read_platform_ids_from_run_dir(run_dir)
    logs = []
    if job is not None:
        logs = [str(x) for x in (getattr(job, 'logs', None) or [])]
    disk_logs = _tail_lines(os.path.join(run_dir, 'job.log')) if run_dir else []
    if disk_logs:
        if not logs:
            logs = disk_logs
        else:
            # job.log 包含完整持久化日志；两者以较长/较新为准，避免重复
            if len(disk_logs[-200:]) > len(logs[-200:]):
                logs = disk_logs
    logs = logs[-200:]

    status = str(getattr(job, 'status', '') or '') if job is not None else ''
    if not status:
        status = _derive_video_status_from_disk(run_dir, logs) if run_dir else 'unknown'

    progress = None
    try:
        segs = getattr(job, 'segments', None) or {} if job is not None else {}
        done_idx = set()
        total = len(segs) if segs else 0
        if job is not None and segs:
            for k, v in segs.items():
                if isinstance(v, dict) and v.get('status') in ('done', 'success'):
                    try:
                        done_idx.add(int(k))
                    except Exception:
                        pass
        # 重启恢复的任务 JOBS.segments 可能为空：用已落盘分段文件 + 平台任务 ID 数推断。
        if run_dir:
            import glob as _g
            for _pat, _pref in (('pika_seg_*.mp4', 'pika_seg_'), ('seg_*.mp4', 'seg_')):
                for _fp in _g.glob(os.path.join(run_dir, _pat)):
                    _m = re.search(r'(\d+)\.mp4$', os.path.basename(_fp))
                    if _m and os.path.getsize(_fp) > 100000:
                        done_idx.add(int(_m.group(1)))
        total = max(total, len(pids), max(done_idx) if done_idx else 0)
        if total > 0:
            progress = {'done': min(len(done_idx), total), 'total': total}
    except Exception:
        progress = None

    platform_id = pids[0] if pids else tid
    return {
        'ok': True,
        'taskId': platform_id,
        'queriedTaskId': tid,
        'internalJobId': jid or (os.path.basename(run_dir) if run_dir else ''),
        'platform_task_ids': pids,
        'status': status,
        'logs': logs,
        'runDir': os.path.basename(run_dir) if run_dir else '',
        'updatedAt': time.time(),
        'kind': 'video',
        'progress': progress,
    }


@router.get('/joblog/{jid}')
async def job_log(jid: str):
    job = rh.JOBS.get(jid)
    if not job:
        return {'error': 'no job', 'jid': jid}
    return {'jid': jid, 'status': getattr(job, 'status', ''), 'logs': (getattr(job, 'logs', []) or [])[-150:]}



_CACHE_DIR = os.path.join(rh.IMAGES_DIR, 'cache')

@router.get('/cache-image')
def cache_image(url: str = ''):
    """把 RunningHub 临时 CDN 图片落地到本地，返回长期可用的本地 URL。"""
    if not url or not url.startswith(('http://', 'https://')):
        return {'url': url}
    os.makedirs(_CACHE_DIR, exist_ok=True)
    h = hashlib.md5(url.encode('utf-8')).hexdigest()
    ext = '.png'
    m = re.search(r'\.(png|jpg|jpeg|webp)(?:\?|$)', url, re.I)
    if m:
        ext = '.' + m.group(1).lower().replace('jpeg', 'jpg')
    name = h + ext
    path = os.path.join(_CACHE_DIR, name)
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=30) as r, open(path, 'wb') as f:
            f.write(r.read())
    return {'url': '/api/daotai/cache/' + name}

@router.get('/cache/{name}')
def serve_cache(name: str):
    path = os.path.join(_CACHE_DIR, os.path.basename(name))
    if not os.path.exists(path):
        return JSONResponse(status_code=404, content={'error': 'not found'})
    return FileResponse(path)

@router.get('/media/{jobdir}/{filename}')
async def media(jobdir: str, filename: str):
    if not _SAFE.match(jobdir) or not _SAFE.match(filename):
        return JSONResponse(status_code=400, content={'error': '非法文件名'})
    base = os.path.abspath(rh.VIDEOS_DIR)
    target = os.path.abspath(os.path.join(base, jobdir, filename))
    if not target.startswith(base + os.sep) or not os.path.isfile(target):
        return JSONResponse(status_code=404, content={'error': '文件不存在'})
    return FileResponse(target)


# ═══════════════════════ 本地视频历史（直接扫描落库文件，不依赖浏览器缓存） ═══════════════
_VIDEO_FINAL_NAME = '最终视频.mp4'


def _local_video_record(base: str, jobdir: str, limit_prompt: int = 30000):
    dirp = os.path.join(base, jobdir)
    final_path = os.path.join(dirp, _VIDEO_FINAL_NAME)
    if not os.path.isfile(final_path):
        return None
    try:
        prompt = ''
        prompt_path = os.path.join(dirp, 'prompt.txt')
        if os.path.isfile(prompt_path):
            with open(prompt_path, 'r', encoding='utf-8', errors='replace') as f:
                prompt = f.read(limit_prompt)
        task_id = None
        ids_path = os.path.join(dirp, 'platform_task_ids.txt')
        if os.path.isfile(ids_path):
            with open(ids_path, 'r', encoding='utf-8', errors='replace') as f:
                for line in f:
                    s = line.strip()
                    if s:
                        task_id = s
                        break
        url = '/api/daotai/media/%s/%s' % (
            urllib.parse.quote(jobdir), urllib.parse.quote(_VIDEO_FINAL_NAME)
        )
        return {
            'id': 'local-video:' + jobdir,
            'prompt': prompt,
            'images': [url],
            'coins': None,
            'taskId': task_id or jobdir,
            'createdAt': int(os.path.getmtime(final_path) * 1000),
            'workflowId': 'daotai-video',
            'jobDir': jobdir,
            'local': True,
        }
    except OSError:
        return None


@router.get('/history/videos')
def local_video_history(limit: int = 2000):
    """列出本地落库的已完成视频（按成片修改时间倒序）。"""
    base = os.path.abspath(rh.VIDEOS_DIR)
    limit = max(1, min(int(limit or 2000), 5000))
    total = 0
    found = []
    try:
        for entry in os.scandir(base):
            if not entry.is_dir() or not _SAFE.match(entry.name):
                continue
            final_path = os.path.join(entry.path, _VIDEO_FINAL_NAME)
            if not os.path.isfile(final_path):
                continue
            total += 1
            found.append((os.path.getmtime(final_path), entry.name))
    except OSError:
        return {'records': [], 'total': 0, 'local': True}
    found.sort(reverse=True)
    records = []
    for _mtime, jobdir in found[:limit]:
        rec = _local_video_record(base, jobdir)
        if rec:
            records.append(rec)
    return {'records': records, 'total': total, 'local': True}


@router.delete('/history/videos/{jobdir}')
def delete_local_video_history(jobdir: str):
    """删除一条视频历史及其对应本地落库文件。"""
    if not _SAFE.match(jobdir):
        return JSONResponse(status_code=400, content={'error': '非法任务目录'})
    base = os.path.abspath(rh.VIDEOS_DIR)
    target = os.path.abspath(os.path.join(base, jobdir))
    if os.path.dirname(target) != base or not os.path.isdir(target):
        return JSONResponse(status_code=404, content={'error': '任务目录不存在'})
    try:
        shutil.rmtree(target)
    except OSError as e:
        return JSONResponse(status_code=500, content={'error': '删除失败: %s' % e})
    return {'ok': True, 'deleted': jobdir}


@router.delete('/history/videos')
def clear_local_video_history():
    """清除视频历史：删除所有含成片的本地任务目录（生成中的目录不动）。"""
    base = os.path.abspath(rh.VIDEOS_DIR)
    deleted = 0
    try:
        for entry in os.scandir(base):
            if not entry.is_dir() or not _SAFE.match(entry.name):
                continue
            if not os.path.isfile(os.path.join(entry.path, _VIDEO_FINAL_NAME)):
                continue
            try:
                shutil.rmtree(entry.path)
                deleted += 1
            except OSError:
                continue
    except OSError:
        pass
    return {'ok': True, 'deleted': deleted}


# ═══════════════════════ 导演台 Krea2 / Krea2-muse 生图（独立复用，不依赖 8765） ═══════════════
# 复用 rh_h3_web 的 img_submit/img_watch/IMG_WF_REGISTRY（内部直连 RunningHub 平台，
# 自杀链免扣费机制与视频一致），8765 端口停用也能独立生成、获取图片。

def _image_refs(body: dict):
    """收集图生图参考图：显式 refs[] 为主，兼容 firstFrameUrl/imageUrl；下载为本地路径。
    支持 data:image base64（前端本地图直传）→ 落盘 web/image/_uploads/ 供 img_submit 使用。"""
    refs = []
    seen = set()
    _main = body.get('firstFrameUrl') or body.get('imageUrl') or body.get('first_frame')
    if _main:
        seen.add(str(_main))
        rf = rh._rh_dl_ref(str(_main))
        if rf:
            refs.append(rf)
    _reg_refs = body.get('refs') or []
    if not isinstance(_reg_refs, list):
        _reg_refs = [_reg_refs] if _reg_refs else []
    for u in _reg_refs:
        u = str(u or '').strip()
        if not u or u in seen:
            continue
        seen.add(u)
        rf = None
        if u.startswith('data:image'):
            try:
                import base64 as _b64
                _hdr, _data = u.split(',', 1)
                _ext = 'png'
                if 'png' in _hdr:
                    _ext = 'png'
                elif 'jpeg' in _hdr or 'jpg' in _hdr:
                    _ext = 'jpg'
                elif 'webp' in _hdr:
                    _ext = 'webp'
                _ud = os.path.abspath(os.path.join(rh.WEB_ROOT, 'image', '_uploads'))
                os.makedirs(_ud, exist_ok=True)
                _fp = os.path.join(_ud, 'ref_%s.%s' % (tid_suffix(), _ext))
                with open(_fp, 'wb') as _f:
                    _f.write(_b64.b64decode(_data))
                rf = _fp
            except Exception:
                rf = None
        elif u.startswith('http://') or u.startswith('https://'):
            # 公网 URL → 下载到本地
            rf = rh._rh_dl_ref(u)
        else:
            # RunningHub fileName（如 api/xxx.png）→ 直接透传，工作流 LoadImage 节点认这个格式
            rf = u
        if rf and rf not in refs:
            refs.append(rf)
    return refs


def tid_suffix():
    import time as _t
    return _t.strftime('%H%M%S') + ''.join(os.urandom(2).hex())


def _absolute_url(request: Request, path: str) -> str:
    """把相对路径（/api/daotai/...）拼成绝对 URL。

    原因：前端部署在 Vercel，<img src="/api/daotai/..."> 会解析到 Vercel 域名 → 404。
    后端用 request.base_url（uvicorn 默认开 proxy-headers，会读 X-Forwarded-Proto）
    拼出真实部署 URL，前端无需任何转换就能正确加载。

    - 本地开发：base_url = http://localhost:9000/
    - Railway 生产：base_url = https://xxx.up.railway.app/
    """
    p = str(path or '')
    if not p.startswith('/'):
        return p
    return str(request.base_url).rstrip('/') + p


def _img_media_url(rel: str):
    """把 rh.img_poll 返回的 web/ 根相对路径（/image/20261018xxx/img.png）转本服务 URL。"""
    rel = str(rel or '')
    if rel.startswith('/image/'):
        rest = rel[len('/image/'):].strip('/')
        parts = [p for p in rest.split('/') if p]
        if len(parts) >= 2:
            return '/api/daotai/image/media/' + urllib.parse.quote(parts[0]) + '/' + '/'.join(
                urllib.parse.quote(p) for p in parts[1:])
        if len(parts) == 1:
            return '/api/daotai/image/media/' + urllib.parse.quote(parts[0])
    return rel


def _read_image_bytes(src: str) -> bytes:
    if str(src).startswith('data:'):
        return base64.b64decode(str(src).split(',', 1)[1])
    req = urllib.request.Request(str(src), headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(req, timeout=60).read()


def _crop_save_portrait(raw: bytes, request: Request) -> str:
    from PIL import Image, ImageOps
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    w, h = im.size
    cw = int(w * 0.60)
    ch = int(h * 0.42)
    x0 = max(0, (w - cw) // 2)
    y0 = max(0, int(h * 0.12))
    crop = im.crop((x0, y0, x0 + cw, y0 + ch))
    crop = ImageOps.fit(crop, (512, 640), method=Image.LANCZOS, centering=(0.5, 0.35))
    d = os.path.join(rh.VIDEOS_DIR, 'portraits')
    os.makedirs(d, exist_ok=True)
    fn = uuid.uuid4().hex[:12] + '.jpg'
    crop.save(os.path.join(d, fn), quality=92)
    return _absolute_url(request, f'/api/daotai/media/portraits/{fn}')


@router.post('/split-grid')
async def split_grid(request: Request):
    """服务端裁切九宫格：检测白色分隔线得到真实行列，返回每格图片 URL。

    前端 canvas 裁切会因跨域/图片解码失败报“第1格裁切失败”，
    统一改走后端 PIL，稳定拿到 9/10/12 格的每一格。
    """
    from PIL import Image
    try:
        body = await request.json()
    except Exception:
        body = {}
    src = str(body.get('image_url') or '').strip()
    if not src:
        return JSONResponse(status_code=400, content={'error': 'image_url required'})
    try:
        raw = await asyncio.to_thread(_read_image_bytes, src)
        im = Image.open(io.BytesIO(raw)).convert('RGB')
    except Exception as e:
        return JSONResponse(status_code=400, content={'error': f'图片读取失败: {e}'})

    w, h = im.size
    # 前端已知分镜布局（4/6/9/12 格）时直接采用，避免白色分隔线漏检
    # 把 12 宫格误判成 3×3、只裁出 9 个首帧。
    hint_cols = int(body.get('cols') or 0)
    hint_rows = int(body.get('rows') or 0)
    if hint_cols > 0 and hint_rows > 0 and 4 <= hint_cols * hint_rows <= 12:
        cols, rows = hint_cols, hint_rows
    else:
        g = im.convert('L')
        px = g.load()
        # 缩略采样检测白色分隔线
        step_x = max(1, w // 300)
        step_y = max(1, h // 300)
        def is_white(x, y):
            return px[x, y] > 238
        v_lines, h_lines = [], []
        for x in range(0, w, step_x):
            n = sum(1 for y in range(0, h, step_y) if is_white(x, y))
            if n / max(1, len(range(0, h, step_y))) > 0.65:
                v_lines.append(x)
        for y in range(0, h, step_y):
            n = sum(1 for x in range(0, w, step_x) if is_white(x, y))
            if n / max(1, len(range(0, w, step_x))) > 0.65:
                h_lines.append(y)
        def groups(arr):
            out = []
            for n in arr:
                if not out or n - out[-1] > max(4, step_x):
                    out.append(n)
            return out
        cols = max(1, len(groups(v_lines)) - 1)
        rows = max(1, len(groups(h_lines)) - 1)
        if not (4 <= cols * rows <= 12):
            cols, rows = 3, 3

    out_dir = os.path.join(rh.IMAGES_DIR, 'grid_' + uuid.uuid4().hex[:10])
    os.makedirs(out_dir, exist_ok=True)
    urls = []
    cw, ch = w / cols, h / rows
    for i in range(min(12, cols * rows)):
        r, c = divmod(i, cols)
        box = (int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch))
        crop = im.crop(box)
        fn = f'cell_{i + 1}.jpg'
        crop.save(os.path.join(out_dir, fn), quality=94)
        rel = _img_media_url('/image/' + os.path.basename(out_dir) + '/' + fn)
        urls.append(_absolute_url(request, rel))
    return {'cols': cols, 'rows': rows, 'count': len(urls), 'images': urls}


@router.post('/portrait')
async def extract_portrait(request: Request):
    """从分镜图里裁一张人物头像（启发式：画面中上部、水平居中），
    保存到 videos/portraits/ 并返回 URL，用于 H3 的 <Picture 2> 人物锚定。
    """
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    src = body.get('image_url') or body.get('imageUrl') or body.get('data_url') or ''
    if not src:
        return JSONResponse(status_code=400, content={'error': 'image_url 不能为空'})
    try:
        raw = await asyncio.to_thread(_read_image_bytes, str(src))
        url = await asyncio.to_thread(_crop_save_portrait, raw, request)
        return {'portrait_url': url, 'url': url}
    except Exception as e:
        return JSONResponse(status_code=500, content={'error': '头像提取失败: %s' % e})


@router.post('/concat')
async def concat_videos(request: Request):
    """把多个分镜视频按顺序合成一个最终视频（ffmpeg concat）。

    body: {"videos": ["/api/daotai/media/xxx/a.mp4", ...], "name": "storyboard_final"}
    """
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    videos = body.get('videos') or body.get('urls') or []
    if not isinstance(videos, list) or len(videos) < 1:
        return JSONResponse(status_code=400, content={'error': 'videos 不能为空'})
    if shutil.which('ffmpeg') is None:
        return JSONResponse(status_code=500, content={'error': '服务器未安装 ffmpeg，无法合成'})

    out_dir = os.path.join(rh.VIDEOS_DIR, 'concat_' + uuid.uuid4().hex[:12])
    os.makedirs(out_dir, exist_ok=True)
    local_paths = []
    for idx, u in enumerate(videos):
        u = str(u or '')
        local = None
        # 同源 /api/daotai/media/{dir}/{file} → 直接映射本地文件
        m = re.search(r'/api/daotai/media/([^/]+)/([^?#]+)', u)
        if m:
            d = urllib.parse.unquote(m.group(1))
            f = urllib.parse.unquote(m.group(2))
            cand = os.path.join(rh.VIDEOS_DIR, d, f)
            if os.path.isfile(cand):
                local = cand
        if not local:
            # 远程 URL / 绝对地址 → 下载
            try:
                dst = os.path.join(out_dir, f'src_{idx}.mp4')
                _safe_u = urllib.parse.quote(u, safe=':/?&=#%')
                urllib.request.urlretrieve(_safe_u, dst)
                local = dst
            except Exception as e:
                return JSONResponse(status_code=400, content={'error': f'第 {idx + 1} 个视频下载失败: {e}'})
        local_paths.append(local)

    out_path = os.path.join(out_dir, 'final_concat.mp4')
    list_path = os.path.join(out_dir, 'concat_list.txt')
    with open(list_path, 'w') as f:
        for pth in local_paths:
            f.write("file '%s'\n" % pth.replace("'", "'\\''"))
    # 统一重编码：分镜视频的 PTS 起点不一致，`-c copy` 会把时长累加成 2-3 倍
    # （6 段 26s 合成后变成 6:30，后面全是黑屏）。concat filter 会重置时间戳。
    cmd = ['ffmpeg', '-y']
    for pth in local_paths:
        cmd += ['-i', pth]
    n = len(local_paths)
    filt = ''.join(f'[{i}:v][{i}:a]' for i in range(n)) + f'concat=n={n}:v=1:a=1[v][a]'
    cmd += ['-filter_complex', filt, '-map', '[v]', '-map', '[a]',
            '-fflags', '+genpts', '-r', '30',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
            '-c:a', 'aac', '-b:a', '192k', out_path]
    r2 = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r2.returncode != 0 or not os.path.exists(out_path) or os.path.getsize(out_path) < 10240:
        return JSONResponse(status_code=500, content={'error': 'ffmpeg 合成失败: ' + (r2.stderr or '')[-800:]})

    fname = urllib.parse.quote(os.path.basename(out_path))
    return {'video_url': _absolute_url(request, f'/api/daotai/media/{os.path.basename(out_dir)}/{fname}'),
            'filename': os.path.basename(out_path), 'count': len(local_paths)}


@router.post('/image')
async def submit_image(request: Request):
    """提交图片生成任务（导演台 Krea2 / Krea2-muse / Qwen-Image 等，免扣费自杀链）。
    body: model / workflow_id(可选) / prompt / refs[] / ratio / megapixels / batch / instance"""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={'error': 'bad json'})
    key = ''
    auth = request.headers.get('Authorization', '')
    if auth.lower().startswith('bearer '):
        key = auth[7:].strip()
    if not key:
        key = (os.environ.get('DAOTAI_API_KEY')
               or os.environ.get('RUNNINGHUB_API_KEY')
               or '').strip()
    if not key:
        return JSONResponse(status_code=400, content={'error': '缺少 Authorization: Bearer <apiKey>（或服务端未配置 DAOTAI_API_KEY 环境变量）'})
    model = str(body.get('model') or body.get('key') or '')
    if model not in rh.RH_IMAGE_MODELS:
        model = 'krea2-muse' if (body.get('refs') or []) else 'krea2'
    _wid = str(body.get('workflow_id') or body.get('wf') or '')
    if not _wid:
        for _wfid, _meta in rh.IMG_WF_REGISTRY.items():
            if _meta.get('key') == model:
                _wid = _wfid
                break
    if _wid not in rh.IMG_WF_REGISTRY:
        _wid = rh.RH_IMG_WFID
    cfg = {
        'workflow_id': _wid, 'api_key': key,
        'api_tier': 'consumer' if str(body.get('api_tier') or '').lower() == 'consumer' else 'enterprise',
        'instance': body.get('instance') or 'plus',
        'prompt': body.get('prompt') or '',
        'mode': 'i2i' if (body.get('refs') or []) else 't2i', 'optimize': bool(body.get('optimize')),
        'ratio': rh._rh_map_ratio(body.get('ratio') or body.get('size') or ''),
        'megapixels': float(body.get('megapixels') or body.get('pixels') or 2),
        'batch': int(body.get('n') or body.get('batch') or body.get('num') or 1),
        'refs': await asyncio.to_thread(_image_refs, body),
    }
    try:
        tid, logs, nw = await asyncio.to_thread(rh.img_submit, cfg)
    except Exception as e:
        _err = str(e)
        # 平台错误：work flow 失效 / 鉴权失败 / 限流 → 502（不要返回 500 让用户误以为是后端 bug）
        if 'workflow not exists' in _err or 'workflow不存在' in _err:
            _msg = ('RunningHub 工作流不可用（workflow not exists）。'
                    '请到 https://www.runninghub.ai 确认该工作流还在你账户下，'
                    '或更换 IMG_WF_REGISTRY 中的可用工作流 ID。'
                    '原始错误: ') + _err
            return JSONResponse(status_code=502, content={'error': _msg, 'kind': 'platform_workflow_missing'})
        if 'user not exist' in _err or 'code 301' in _err or 'apiKey' in _err.lower():
            return JSONResponse(status_code=401, content={'error': 'API Key 无效或账户不存在（' + _err + '）。请到 RunningHub 平台重新生成 API Key。', 'kind': 'platform_auth_invalid'})
        if 'API Key' in _err and ('无效' in _err or '失效' in _err):
            return JSONResponse(status_code=401, content={'error': _err, 'kind': 'platform_auth_invalid'})
        if '频率' in _err or 'rate' in _err.lower() or 'too many' in _err.lower() or 'code 380' in _err or 'code 429' in _err:
            return JSONResponse(status_code=429, content={'error': _err, 'kind': 'platform_rate_limit'})
        # 平台任务队列打满（421 TASK_QUEUE_MAXED）：批量并发提交时最常见，
        # 不是后端 bug，单独归类，前端据此提示“等任务完成再提交”。
        if 'QUEUE_MAXED' in _err or '队列已满' in _err or 'code 421' in _err:
            return JSONResponse(status_code=429, content={'error': _err, 'kind': 'platform_queue_maxed'})
        # 真后端 bug 才返回 500
        import traceback as _tb
        _tb.print_exc()
        return JSONResponse(status_code=500, content={'error': _err, 'kind': 'backend_error', 'trace': _tb.format_exc()[-500:]})
    rh.RH_OPENAPI[str(tid)] = {'kind': 'image', 'api_key': key, 'task_id': str(tid)}
    rh.RH_OPENAPI_LIVE[str(tid)] = True
    try:
        rh.save_img_logs(str(tid), logs if isinstance(logs, (list, tuple)) else ([str(logs)] if logs else []))
    except Exception:
        pass
    try:
        rh._save_state()
    except Exception:
        pass
    threading.Thread(target=rh.img_watch_guarded, args=(str(tid), key, str(body.get('api_tier') or '').lower() == 'consumer'), daemon=True).start()
    return {
        'taskId': str(tid), 'task_id': str(tid),
        'localDir': os.path.basename(rh.IMG_DIRS.get(str(tid), '') or ''),
        'logs': logs,
    }


@router.get('/image/media/{jobdir}/{filename}')
async def image_media(jobdir: str, filename: str):
    """图片产物静态服务：web/image/年月日+随机/xxx.png。"""
    if not _SAFE.match(jobdir) or not _SAFE.match(filename):
        return JSONResponse(status_code=400, content={'error': '非法文件名'})
    base = os.path.abspath(os.path.join(rh.WEB_ROOT, 'image'))
    target = os.path.abspath(os.path.join(base, jobdir, filename))
    if not target.startswith(base + os.sep) or not os.path.isfile(target):
        return JSONResponse(status_code=404, content={'error': '文件不存在'})
    return FileResponse(target)


@router.get('/image/models')
async def image_models():
    """导演台图片模型列表（IMG_WF_REGISTRY），供前端引擎切换下拉。"""
    return {'models': rh._img_workflows_json()}


# 进程重启/异常退出后，自动把已提交到平台的 Pika 分段拉回本地并拼接成片。
# 导入 daotai 路由时启动一次（此时 rh 已加载 RH_OPENAPI 状态）。
try:
    rh.start_pika_recovery()
except Exception:
    import traceback as _tb_rec
    _tb_rec.print_exc()
