"""H3 DNA Unified V2 — 单/多人、自愿/强制统一分级提示词构建器。

设计目标：
- 分镜数由时长统一决定：15s→6, 30s→9, 60s→15, 120s→26, 180s→36, 240s→48
- 场景严格锁定 DNA：所有镜头同一场景，仅机位/姿势/衣着/时间推进
- soft: 女主独自自慰（无男、无射精）
- normal/sm: 恰好一男一女，consensual / consensual BDSM
- rape: 恰好一男一女，必须先出现威胁台词+暴力制服，再强迫脱衣/前戏/插入
- gangbang: 恰好两男一女（一黑一白），两男全程同时参与，必须胁迫与暴力制服
- 体位来自 theme_pose_library 的 grounded 定义，避免悬空/叠人/少肢体
"""

from __future__ import annotations

from typing import Dict, List, Optional

from app.services.theme_pose_library import build_pose_plan, position_definition

SHOT_COUNTS = {15: 6, 30: 9, 60: 15, 120: 26, 180: 36, 240: 48}


def _shot_count(duration: int) -> int:
    return SHOT_COUNTS.get(int(duration), 26)


def _ts(seconds: float) -> str:
    ms = max(0, int(round(float(seconds) * 1000)))
    return f"{ms // 60000:02d}:{(ms % 60000) // 1000:02d}.{ms % 1000:03d}"


def _allocate_counts(total: int, weights: List[int]) -> List[int]:
    n = len(weights)
    if total <= 0:
        return []
    if total < n:
        counts = [0] * n
        for i in range(total):
            counts[min(n - 1, int((i + 0.5) * n / total))] += 1
        return counts
    if total == n:
        return [1] * n
    base = [1] * n
    rem = total - n
    tw = max(1, sum(weights))
    raw = [rem * w / tw for w in weights]
    extra = [int(x) for x in raw]
    left = rem - sum(extra)
    order = sorted(range(n), key=lambda i: (raw[i] - extra[i], weights[i]), reverse=True)
    for k in range(left):
        extra[order[k % n]] += 1
    return [base[i] + extra[i] for i in range(n)]


def _stage_sequence(level: str, poses: List[str], total: int) -> List[tuple]:
    if level == "soft":
        phases = [("establish", ""), ("undress", ""), ("touch1", ""), ("touch2", ""), ("build", ""), ("climax", "")]
        weights = [3, 3, 4, 3, 4, 3]
    elif level in ("normal", "sm"):
        if total <= 6:
            phases = [
                ("establish", ""), ("foreplay", ""),
                ("pose1", poses[0] if poses else "missionary"),
                ("pose2", poses[1] if len(poses) > 1 else "cowgirl"),
                ("pose3", poses[2] if len(poses) > 2 else "missionary"),
                ("climax", ""),
            ]
            weights = [1] * 6
        else:
            phases = [
                ("establish", ""), ("foreplay", ""), ("undress", ""),
                ("pose1", poses[0] if poses else "missionary"),
                ("pose2", poses[1] if len(poses) > 1 else "cowgirl"),
                ("pose3", poses[2] if len(poses) > 2 else "missionary"),
                ("climax", ""),
            ]
            weights = [2, 2, 3, 4, 3, 3, 2]
    else:  # rape / gangbang
        if total <= 6:
            phases = [
                ("approach", ""), ("subdue", ""), ("strip", ""), ("forced_foreplay", ""),
                ("pose1", poses[0] if poses else "missionary"), ("climax", ""),
            ]
            weights = [1] * 6
        else:
            phases = [
                ("approach", ""), ("subdue", ""), ("strip", ""), ("forced_foreplay", ""),
                ("pose1", poses[0] if poses else "spit_roast"),
                ("pose2", poses[1] if len(poses) > 1 else "missionary"),
                ("pose3", poses[2] if len(poses) > 2 else "missionary"),
                ("climax", ""),
            ]
            weights = [1, 2, 2, 3, 3, 3, 2, 2]
    counts = _allocate_counts(total, weights)
    seq: List[tuple] = []
    for phase, pose in phases:
        c = counts.pop(0) if counts else 0
        seq.extend([(phase, pose)] * c)
    # Defensive: guarantee exact total
    while len(seq) < total:
        seq.append(seq[-1] if seq else ("climax", poses[-1] if poses else ""))
    return seq[:total]


def _scene_family(dna, theme_text: str) -> str:
    blob = " ".join(
        str(x or "") for x in (
            getattr(dna, "scene_type", ""),
            getattr(dna, "scene_description", ""),
            theme_text,
        )
    ).lower()
    for family, keys in (
        ("scaffold", ("脚手架", "scaffold", "工地", "未完工", "construction", "warehouse", "仓库")),
        ("bed", ("卧室", "床", "bed", "bedroom", "hotel", "酒店")),
        ("sofa", ("沙发", "客厅", "sofa", "couch", "living")),
        ("desk", ("办公室", "书桌", "办公桌", "office", "desk")),
        ("shower", ("浴室", "淋浴", "浴缸", "shower", "bath")),
        ("ground", ("地板", "地面", "floor", "outdoor", "户外")),
    ):
        if any(k in blob for k in keys):
            return family
    return "generic"


def _support_note(family: str) -> str:
    return {
        "scaffold": "Use the existing scaffold platform/beam or adjacent concrete floor inside this same construction scene as the stable support; never lift anyone, never shift to another site",
        "bed": "Use the existing bed/mattress inside this same room",
        "sofa": "Use the existing sofa or floor inside this same room",
        "desk": "Use the existing desk/office floor inside this same room",
        "shower": "Use the existing shower/bath floor or wall support inside this same room",
        "ground": "Use the existing ground/floor inside this same location",
        "generic": "Use the existing stable floor/bed/sofa/scaffold platform already visible in this same DNA scene",
    }.get(family, "Use the existing stable support in this same DNA scene")


def _pose_defs_map(poses: List[str], partner: str) -> Dict[str, str]:
    return {p: position_definition(p, partner=partner) for p in poses}


_CAST_GUARD_ZH = [
    ("多人轮奸", "强奸"), ("轮奸", "强奸"), ("群交", "强迫性交"), ("三人行", "强奸"),
    ("两个成年男人", "一个成年男人"), ("两个成年男性", "一个成年男性"),
    ("两个男人", "一个男人"), ("两名男人", "一名男人"), ("两个男性", "一个男性"), ("两名男性", "一名男性"),
    ("男人们", "男人"), ("两根阴茎", "一根阴茎"), ("两根肉棒", "一根肉棒"),
    ("双插", "阴道插入"), ("双龙", "阴道插入"),
]


def _sanitize_hint_cast(text: str, level: str) -> str:
    """把用户文案里与档位人数相冲突的多男/轮奸措辞洗成档位一致的说法。

    rape    : 1 男 1 女 —— 屏蔽“两个男人/轮奸/双插/群交/三人行”等词，避免模型把
              hint_section 当作权威指令写出第二个男人。
    gangbang: 2 男 1 女 —— 保留原文（默认两人），由 _cast_authority_line 强制两人。
    """
    out = text or ""
    if level != "rape" or not out:
        return out
    import re as _re
    for a, b in _CAST_GUARD_ZH:
        out = out.replace(a, b)
    neg_phrases = []

    def _mask(m):
        neg_phrases.append(m.group(0))
        return f"\x00NEG{len(neg_phrases) - 1}\x00"

    out = _re.sub(
        r"\b(?:no|not|never|without|nor)\s+(?:a\s+|an\s+|any\s+)?(?:second|another|other|additional|third|extra)\s+(?:adult\s+)?(?:man|male|person)\b",
        _mask, out, flags=_re.IGNORECASE)
    en = [
        (r"\bboth\s+(?:adult\s+)?men\b", "the man"),
        (r"\btwo\s+(?:tall\s+|athletic\s+)?(?:adult\s+)?(?:black\s+|white\s+)?men\b", "one man"),
        (r"\bthe\s+second\s+(?:adult\s+)?man\b", "the man"),
        (r"\ba\s+second\s+(?:adult\s+)?man\b", "the man"),
        (r"\bsecond\s+(?:adult\s+)?man\b", "the man"),
        (r"\banother\s+(?:adult\s+)?man\b", "the man"),
        (r"\bthe\s+other\s+(?:adult\s+)?man\b", "the man"),
        (r"\bother\s+(?:adult\s+)?man\b", "the man"),
        (r"\bMan\s*B\b", "the man"), (r"\bMan\s*A\b", "the man"), (r"\bMan2\b", "the man"),
        (r"<\s*Subject\s*[3-9]\s*>", "<Subject 2>"), (r"\bSubject\s*[3-9]\b", "Subject 2"),
        (r"<\s*Man2\s*>", "<Subject 2>"),
        (r"\btwo\s+(?:erect\s+|hard\s+|rock-hard\s+)?(?:penises|cocks|shafts)\b", "one erect penis"),
        (r"\bdouble[-\s]?penetration\b", "vaginal penetration"),
        (r"\bdouble[-\s]?oral\b", "forced oral"),
        (r"\bspit[-\s]?roast\b", "forced oral"),
        (r"\bgangbang\b", "rape"), (r"\bthreesome\b", "rape"), (r"\bgroup\s+sex\b", "forced sex"),
        (r"\btwo[-\s]?man\b", "single-man"), (r"\btwo\s+males\b", "one man"),
        (r"\bthe\s+men\b", "the man"), (r"\bmen\b", "man"),
        (r"\btheir\s+(?:two\s+)?(?:penises|cocks|shafts)\b", "his penis"),
    ]
    for pat, rep in en:
        out = _re.sub(pat, rep, out, flags=_re.IGNORECASE)
    out = _re.sub(r"<Subject 2>\s*(?:,|and|&)\s*<Subject 2>", "<Subject 2>", out, flags=_re.IGNORECASE)
    # drop sub-clauses that still describe extra men / spectators
    _extra = _re.compile(
        r"(第[三四五六七八九十]|另[一]?[个名位]|其他[的]?|别的|另外[的]?|好几个|一群|一帮|一堆|众多|多名|多人)"
        r"[^，,。.;；！!？?\n]{0,8}?(?:男人|男性|男生|男子|人|观众|旁观者)"
        r"|旁观|围观|助阵|看着|看戏|拍摄者|摄影师")
    parts = _re.split(r"([，,。.;；！!？?\n])", out)
    kept = []
    for i in range(0, len(parts), 2):
        seg = parts[i]
        sep = parts[i + 1] if i + 1 < len(parts) else ""
        if seg and _extra.search(seg):
            continue
        kept.append(seg + sep)
    out = "".join(kept).strip("，,。.;； ")
    for i, p in enumerate(neg_phrases):
        out = out.replace(f"\x00NEG{i}\x00", p)
    return out


def _cast_authority_line(level: str) -> str:
    if level == "rape":
        return ("CAST AUTHORITY (HIGHEST PRIORITY — overrides any conflicting wording below): this prompt is "
                "RAPE = EXACTLY ONE adult woman and EXACTLY ONE adult man. If any part of the text below describes "
                "more than one man, a group, or any multiple-partner act, IGNORE those parts and depict everything "
                "with the ONE man only as a single-man rape. NEVER write a second man, a Man B, a Subject 3 or any "
                "group act.")
    if level == "gangbang":
        return ("CAST AUTHORITY (HIGHEST PRIORITY — overrides any conflicting wording below): this prompt is "
                "GANGBANG = EXACTLY ONE adult woman and EXACTLY TWO adult men: Man A (adult Black man) and Man B "
                "(adult white man), both present and active from first shot to last. Even if the text below mentions "
                "only one man, 一个男人 or 强奸/rape, depict exactly TWO men — never a single man, never a third man.")
    return ""


def build_h3_dna_prompt_v2(
    dna,
    clothing_str: str,
    duration: int,
    user_hint: Optional[str],
    count: int,
    erotic_level: str,
    partner_mode: Optional[str] = None,
    consent_mode: Optional[str] = None,
    theme_basis: Optional[str] = None,
) -> str:
    level = (erotic_level or "normal").strip().lower()
    if level not in ("soft", "normal", "sm", "rape", "gangbang"):
        level = "normal"
    partner = (partner_mode or "").strip().lower()
    consent = (consent_mode or "").strip().lower()
    if partner not in ("solo", "single_male", "multi_male", "lesbian"):
        partner = "solo" if level == "soft" else ("multi_male" if level == "gangbang" else "single_male")
    # 主题分类结果优先于 UI 选择：单人/多人/F/F/自愿/强制根据主文案自动落到正确框架
    if level == "soft":
        partner = "solo"
    elif partner == "solo":
        level = "soft"
    elif partner == "lesbian":
        level = "soft" if level == "soft" else "normal"
    elif partner == "multi_male":
        level = "gangbang" if (level == "gangbang" or consent == "coercive") else "normal"
    elif partner == "single_male":
        if level == "gangbang":
            level = "rape" if consent == "coercive" else "normal"
        elif level == "rape":
            level = "rape"
    duration = int(duration or 15)
    if duration not in SHOT_COUNTS:
        duration = min(SHOT_COUNTS, key=lambda x: abs(x - duration))
    total_shots = _shot_count(duration)

    scene_type = str(getattr(dna, "scene_type", "") or "the DNA scene")
    scene_desc = str(getattr(dna, "scene_description", "") or "")
    action_pred = str(getattr(dna, "action_prediction", "") or "")
    initial_outfit = clothing_str or "the exact outfit visible on <Picture 1> in the reference"
    user_text = (user_hint or "").strip()
    if level in ("rape", "gangbang"):
        user_text = _sanitize_hint_cast(user_text, level)
    hint_section = user_text[:4000] if user_text else "(no extra user text; follow the resolved level and DNA)"
    if level in ("rape", "gangbang"):
        hint_section = _cast_authority_line(level) + " " + hint_section
    # 主题/体位库匹配只用用户原始主题，不能用含框架教学词的整段 user_hint，避免命中错误主题库体位
    theme_text = " ".join(str(x or "") for x in (theme_basis or user_hint, scene_type, scene_desc, action_pred)).strip()
    family = _scene_family(dna, theme_text)
    support_note = _support_note(family)

    if level == "soft":
        poses: List[str] = []
    elif partner == "lesbian":
        plan = build_pose_plan(
            theme_text,
            classification={"partner": "lesbian", "coercive": False},
        )
        poses = [
            plan.get("anchor") or "cunnilingus",
            plan.get("position2") or "facesitting",
            plan.get("position3") or "scissoring",
        ]
    else:
        plan = build_pose_plan(
            theme_text,
            classification={"partner": partner, "coercive": level in ("rape", "gangbang") or consent == "coercive"},
        )
        if partner == "multi_male":
            poses = [
                plan.get("anchor") or "spit_roast",
                plan.get("position2") or ("side_lying_dp" if plan.get("explicit_dp") else "side_lying"),
                plan.get("position3") or "missionary",
            ]
        else:
            poses = [
                plan.get("anchor") or "missionary",
                plan.get("position2") or "cowgirl",
                plan.get("position3") or "missionary",
            ]
    pose_defs = _pose_defs_map(poses, partner)

    if level == "soft":
        subject_lines = [
            f"<Subject 1> is @Woman <Picture 1> — the adult woman from the DNA reference; preserve her exact face, hair, skin tone and body proportions; initial outfit: {initial_outfit}; she is the only person in the video.",
        ]
        cast_short = "<Picture 1> alone"
        cast_lock = "EXACTLY ONE adult woman (<Picture 1>); no man or other person ever appears."
    elif partner == "lesbian":
        subject_lines = [
            f"<Subject 1> is @Woman <Picture 1> — the adult woman from the DNA reference; preserve her exact face, hair, skin tone and body proportions; initial outfit: {initial_outfit}.",
            "<Subject 2> is @Woman2 <Picture 2> — the second adult woman, a consenting partner aged 25–35. If a second female reference is supplied as <Picture 2>, preserve her exact face/build; otherwise show an adult East Asian woman aged 25–35 with long dark hair and a fitted causal outfit matching the DNA scene. She is an adult and visually distinct from @Woman.",
        ]
        cast_short = "<Picture 1> woman + <Picture 2> Woman2 (two adult women)"
        cast_lock = "EXACTLY two adult women (@Woman <Picture 1> and @Woman2 <Picture 2>); NO man, no third person, no spectators."
    elif partner == "multi_male":
        subject_lines = [
            f"<Subject 1> is @Woman <Picture 1> — the adult woman from the DNA reference; preserve her exact face, hair, skin tone and body proportions; initial outfit: {initial_outfit}.",
            "<Subject 2> is @Man <Picture 2> — Man A, the first adult man. If a male reference is supplied as <Picture 2>, preserve his exact face/build; otherwise show a tall athletic adult Black man aged 25–35, dark skin, short black hair, dark eyes, wearing a dark shirt and dark trousers at 00:00. He is adult and distinct.",
            "<Subject 3> is @Man2 — Man B, the second adult man who appears in the same locked DNA scene. If Man A is Black, Man B MUST be an adult white man aged 25–35 with light skin, short brown hair and athletic build; if Man A is white, then Man B is Black. The pair MUST visibly be ONE Black man and ONE white man with clearly different faces and skin tone. Man B wears a dark jacket and jeans at 00:00. Never clone Man A into a second identical body.",
        ]
        cast_short = "<Picture 1> woman + <Picture 2> Man A + <Subject 3> Man B (both men visible)"
        if level == "gangbang":
            cast_lock = "EXACTLY one adult woman (<Picture 1>) and EXACTLY two adult men: Man A (<Picture 2>) and Man B (<Subject 3>) — one Black man and one white man, both tall adult men, clearly distinct. NO third man, no second woman, no spectators, no swapped identities, no missing man."
        else:
            cast_lock = "EXACTLY one adult woman (<Picture 1>) and EXACTLY two consenting adult men: Man A (<Picture 2>) and Man B (<Subject 3>) — one Black man and one white man, both clearly distinct and both active. NO third man, no second woman, no spectators, no swapped identities, no missing man."
    else:
        subject_lines = [
            f"<Subject 1> is @Woman <Picture 1> — the adult woman from the DNA reference; preserve her exact face, hair, skin tone and body proportions; initial outfit: {initial_outfit}.",
            "<Subject 2> is @Man <Picture 2> — the sole adult man. If a male reference is supplied as <Picture 2>, preserve his exact face/build; otherwise show a tall athletic adult East Asian man aged 25–35, short black hair, brown eyes, wearing a dark shirt and dark trousers at 00:00. He is the only male in the whole video.",
        ]
        cast_short = "<Picture 1> woman + <Picture 2> Man (sole man)"
        cast_lock = "EXACTLY one adult woman (<Picture 1>) and EXACTLY one adult man (<Picture 2>). NO second man, no third person, no spectators."

    if level == "soft":
        plot = "a slow solo sensual self-touch and orgasm"
        summary_rules = "She is alone; no man, no penetration, no ejaculation; her climax is the only orgasm."
    elif partner == "lesbian":
        plot = "two consenting adult women sharing sensual foreplay, gradual mutual undressing, sapphic oral/scissoring positions and a shared climax"
        summary_rules = "Both adult women consent; no man appears; one shared orgasm/climax in the final 1–2 shots; both women's pleasure, wetness and reactions are explicit."
    elif partner == "multi_male" and level != "gangbang":
        plot = "a consensual threesome with one woman and two men (one Black man, one white man): mutual foreplay, gradual undressing, double oral, group positions and a shared climax"
        summary_rules = "All three adults consent eagerly; exactly one woman and two men (one Black, one white) stay active and visible; one shared climax in the final 1–2 shots; no coercion, no threats, no tears."
    else:
        plot = {
            "normal": "consensual foreplay, gradual undressing, three penetrative positions and one shared climax",
            "sm": "consensual BDSM power-exchange and light restraint using only existing DNA-scene supports, foreplay, three penetrative positions and one shared climax",
            "rape": "coercive sexual assault of one woman by one man: verbal threats, violent physical subduing, forced stripping, forced oral foreplay, three forced penetrative positions and his final climax while she resists and cries",
            "gangbang": "coercive group sexual assault of one woman by exactly two men (one Black man and one white man): coordinated threats, violent subduing, forced stripping, double oral foreplay, GROUP penetrative poses and both men's final climax while she resists and cries",
        }[level]
        summary_rules = {
            "normal": "Both adults consent; one man and one woman; one ejaculation event in the final 1–2 shots only; he stays her sole partner.",
            "sm": "Both consent to a BDSM power-exchange; one man and one woman; use only existing scene support/props, no new furniture; one ejaculation event in the final 1–2 shots.",
            "rape": "She refuses throughout: he threatens, violently subdues her (pinning wrists/arms, covering mouth, forcing her down), strips her, forces oral and penetration; she struggles, sobs and cries; do not romanticize or show her enjoying it.",
            "gangbang": "She refuses throughout: BOTH men violently subdue her and BOTH participate in every penetrative beat; exactly one Black man and one white man stay visible and active together; she struggles, sobs and cries; no consensual tone.",
        }[level]

    two = level == "gangbang"
    seq = _stage_sequence(level, poses, total_shots)
    line_parts: List[str] = []
    for shot_no, (phase, pose) in enumerate(seq, start=1):
        ts = _ts((shot_no - 1) * duration / total_shots)
        if level == "soft":
            directive = {
                "establish": "Start exactly on the DNA opening in the locked scene: show <Picture 1> alone in her exact initial outfit, matching DNA action_prediction; no nudity yet, no partner, no inserted object. Camera slowly takes in her full figure and the exact DNA room.",
                "undress": "Still alone in the same locked scene, she slowly peels off/removes her DNA-listed garments one by one (name the pieces), letting them fall beside her on the existing support; her bare skin is revealed gradually; no man, no inserted object, no new prop.",
                "touch1": "Alone, she begins explicit self-touch: one hand slides between her legs and rubs her clitoris and vulva while the other hand braces on the existing support; legs part, breathing deepens, natural wetness glistens; no partner.",
                "touch2": "She shifts her angle on the same existing support, arches her back, kneads her breast with one hand and slides two fingers into her own vagina in clear view; soft wet sounds, flushed cheeks, eye contact with the camera; no partner.",
                "build": "Her solo rhythm speeds up: fingers plunge and circle her clitoris, hips buck and thighs tremble; close-up of wet fingers/vulva and her parted lips; breathing/moans build but she does not climax yet; same scene/support.",
                "climax": "Only now she reaches orgasm alone (final 1–2 shots): spine arches, toes curl, fingers press hard through the waves, clear slick fluid shines, she gasps/moans and goes limp on the same support; NO man, NO ejaculation, NO new place.",
            }[phase]
        elif partner == "lesbian":
            if phase == "establish":
                directive = ("Start exactly on DNA opening in the locked scene: <Picture 1> in her exact initial outfit matching DNA action_prediction; <Picture 2> (Woman2) stands/approaches close inside the same scene. Show both adult women's faces and full outfits, tender smiles and building mutual desire; no nudity yet.")
            elif phase == "foreplay":
                directive = ("Consensual sapphic foreplay begins in the same scene: @Woman2 kisses @Woman's lips, jaw and neck, both women's hands roam over each other's original outfits, breasts and hips; mutual undressing starts gradually; explicit cunnilingus or mouth/breast foreplay allowed, no strap-on or new prop; both women eagerly reciprocate.")
            elif phase == "undress":
                directive = ("Both adult women finish undressing inside the same locked scene: <Picture 1>'s DNA-listed garments are fully removed now and set aside; @Woman2 is also nude; they continue kissing, breast/nipple play and mutual oral foreplay, both visibly aroused; no new furniture.")
            elif phase.startswith("pose"):
                definition = pose_defs.get(pose, pose)
                extra = " Show explicit cunnilingus/vulva contact, wetness, thigh/hip movement and mutual pleasure in real time; both women stay grounded on the existing support." if phase == "pose1" else ""
                directive = f"Explicit consensual sapphic phase — pose '{pose}': {definition} {extra} {support_note}; never relocate. Keep faces/hair/body proportions from DNA; both adult women are nude, no man appears."
            else:  # climax
                directive = "Final 1–2 shots: ONLY now both women reach orgasm together in the current supported pose (or a natural adjacent supported finishing position inside the same scene); show explicit wetness, thighs trembling, gasping/moans and satisfied eye contact; stay in the same locked scene and end there. No man, no ejaculation."
        elif level in ("normal", "sm"):
            sm_tag = " Consensual BDSM dynamic: firm control, spanking/hair-pull/wrist restraint are welcome only with existing scene supports; both adults enjoy it; no injury." if level == "sm" else ""
            multi_ok = partner == "multi_male"
            if multi_ok:
                partner_tag = "Man A (<Picture 2>) and Man B (<Subject 3>)"
            elif phase == "establish":
                partner_tag = "<Picture 2> (sole man)"
            else:
                partner_tag = "<Picture 2>"
            if phase == "establish":
                if multi_ok:
                    directive = ("Start exactly on DNA opening in the locked scene: <Picture 1> in her exact initial outfit matching DNA action_prediction; both consenting adult men — Man A (<Picture 2>) and Man B (<Subject 3>) — approach close inside the same scene. Show all three faces and full outfits, both men clearly distinct and eager; no nudity or sex yet." + sm_tag)
                else:
                    directive = ("Start exactly on DNA opening in the locked scene: <Picture 1> in her exact initial outfit matching DNA action_prediction; <Picture 2> (sole man) stands/approaches close inside the same scene. Show both faces and full outfits; tender eye contact; no nudity or sex yet." + sm_tag)
            elif phase == "foreplay":
                if multi_ok:
                    directive = ("Consensual threesome foreplay begins in the same scene: Man A (<Picture 2>) kisses <Picture 1>'s lips and neck while Man B (<Subject 3>) kisses her shoulder and caresses her body; hands roam over her original outfit, breasts and hips; she responds eagerly; both men unfasten outer garments gradually; explicit oral/mouth foreplay allowed, no penetration yet; keep same furniture/props.")
                else:
                    directive = ("Consensual foreplay begins in the same scene: <Picture 2> kisses <Picture 1>'s lips and neck, hands roam over her original outfit, breasts and hips; she responds eagerly and leans in; he unfastens outer garments gradually; explicit oral/mouth foreplay allowed, no penetration yet; keep same furniture/props." + sm_tag)
            elif phase == "undress":
                if multi_ok:
                    directive = ("All three adults finish undressing inside the same locked scene: <Picture 1>'s DNA-listed garments are fully removed now and set aside; Man A (<Picture 2>) and Man B (<Subject 3>) are also nude; they continue kissing/touching and mutual oral foreplay, all aroused; no new furniture; no double penetration unless the pose explicitly names it.")
                else:
                    directive = ("Both adults finish undressing inside the same locked scene: <Picture 1>'s DNA-listed garments are fully removed now and set aside; <Picture 2> becomes nude; they continue kissing/touching and mutual oral foreplay, both aroused; no new furniture; no insertion yet in this beat." + sm_tag)
            elif phase.startswith("pose"):
                definition = pose_defs.get(pose, pose)
                extra = ""
                if phase == "pose1":
                    extra = " Begin insertion/group oral smoothly only after clothes are removed; show full explicit penetration or double oral, anatomical clarity, wetness and mutual pleasure, hips moving in real time, moans and eye contact; all bodies stay grounded on the existing support."
                if multi_ok:
                    directive = f"Explicit consensual group phase — pose '{pose}' with BOTH men simultaneously active: {definition} Assign Man A (<Picture 2>) and Man B (<Subject 3>) to the two male roles in that definition; both stay fully visible, anatomically separate and participating throughout the shot. <Picture 1> is eager and responsive; show explicit penetration/fluids/anatomy, rhythm and mutual pleasure. {support_note}; never relocate. All three adults are nude except intact accessories."
                else:
                    directive = f"Explicit consensual penetrative phase — pose '{pose}': {definition} {extra} {support_note}; never relocate. Keep faces/hair/body proportions from DNA; both adults are nude except any intact accessories." + sm_tag
            else:  # climax
                if multi_ok:
                    directive = "Final 1–2 shots: ONLY now in the final 1–2 shots both men reach orgasm in the current supported pose(s); show explicit visible ejaculation/semen and body reactions while <Picture 1> responds eagerly and is satisfied; both men remain clearly distinct and visible; stay in the same locked scene with no wardrobe reset."
                else:
                    directive = "Final 1–2 shots: ONLY now <Picture 2> reaches orgasm in the current supported pose (or a natural adjacent supported finishing position inside the same scene); show explicit visible ejaculation/semen, twitching/breathing and <Picture 1>'s satisfied reaction; stay in the same locked scene and end there. No earlier ejaculation in any previous shot."
        else:  # rape / gangbang
            if phase == "approach":
                if two:
                    directive = ("Start exactly on DNA opening in the locked scene: <Picture 1> in her exact initial outfit matching DNA action_prediction; Man A (<Picture 2>, Black man) and Man B (<Subject 3>, white man) close in from two sides within the same scene, both clearly visible and distinct. She freezes and steps back. REQUIRED dialogue: S2 Man A <d>[Chinese] ...</d> a cold threat/order; S1 <d>[Chinese] ...</d> a frightened plea. No sex yet, no touching below the waist.")
                else:
                    directive = ("Start exactly on DNA opening in the locked scene: <Picture 1> in her exact initial outfit matching DNA action_prediction; <Picture 2> (sole man) enters/corners her inside the same scene, blocking her way and reaching for her. She recoils. REQUIRED dialogue: S2 Man <d>[Chinese] ...</d> a threatening order; S1 <d>[Chinese] ...</d> a frightened plea. No sex yet.")
            elif phase == "subdue":
                if two:
                    directive = ("REQUIRED violent subduing beat: BOTH men physically overpower her within the same scene. Man A (<Picture 2>) grabs both her wrists/arms, twists them behind her back and pins her torso; Man B (<Subject 3>) clamps a hand over her mouth and forces her down/bends her over the nearest existing support. She twists, kicks, claws and tries to scream; both men's identities, four arms and exact positions remain anatomically clear. REQUIRED dialogue: S2 Man A <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> muffled crying/plea. No penetration yet.")
                else:
                    directive = ("REQUIRED violent subduing beat: <Picture 2> (sole man) lunges, grabs both her wrists, twists her arms behind her back, clamps one hand over her mouth and forces her down against the existing support inside the same scene. She kicks, twists, scratches and sobs while he overpowers her; show concrete physical force and her resistance. REQUIRED dialogue: S2 <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> a muffled frightened plea. No penetration yet.")
            elif phase == "strip":
                if two:
                    directive = ("While both men hold her pinned (Man A controls her arms, Man B keeps a hand over her mouth/shoulder), they roughly pull, tear open and strip off ALL DNA-listed garments from <Picture 1>, naming each removed piece; she fights and cries. Both men also strip off their own shirts/trousers and become nude by the end of this beat. REQUIRED dialogue: S2 Man A <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> a sob/plea. No penetration yet; keep same scene/support.")
                else:
                    directive = ("While holding her pinned with one arm/knee, <Picture 2> roughly strips/tears off ALL DNA-listed garments from <Picture 1> (name each removed piece); she struggles, tries to cover herself and cries. He also removes his own clothes and is nude by the end of this beat. REQUIRED dialogue: S2 <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> a sob/plea. No penetration yet.")
            elif phase == "forced_foreplay":
                if two:
                    definition = position_definition("double_oral", partner="multi_male")
                    directive = (f"Forced double-oral foreplay using theme-library definition — double_oral: {definition}. She gags and drools while Man A (<Picture 2>) grips her hair and pushes and Man B (<Subject 3>) guides his penis to her mouth; forced deep-throat, tears, both men upright/kneeling grounded and fully visible. REQUIRED dialogue: S2 Man A <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> a choked plea. Keep same locked scene and existing support.")
                else:
                    directive = ("Forced oral foreplay: <Picture 2> forces <Picture 1> down to kneel on the existing support/floor, grips her hair and pushes his erect penis into her mouth for forced deep-throat; she gags, tears spill, drool runs while she tries to push him away; then he drags her up by the arm/hair and forces her legs apart with his fingers. REQUIRED dialogue: S2 <d>[Chinese] ...</d> a threat; S1 <d>[Chinese] ...</d> a choked plea. She does not smile or consent; stay in same scene.")
            elif phase.startswith("pose"):
                definition = pose_defs.get(pose, pose)
                if two:
                    threat = " REQUIRED dialogue in this pose beat: S2 Man A <d>[Chinese] ...</d> a threat or degrading order; S1 <d>[Chinese] ...</d> sobbing/plea." if phase == "pose1" else " Include S1 sobbing/plea; S2 may give a short threat."
                    directive = (f"FORCED GROUP PENETRATION — pose '{pose}' with BOTH men simultaneously active: {definition} Assign Man A (<Picture 2>) and Man B (<Subject 3>) to the two male roles in that definition; both stay fully visible, anatomically separate and thrusting/participating throughout the entire shot. <Picture 1> is held down/overpowered, cries, gags or claws at the support and tries to pull away; he/they pull her back. Show explicit penetration/fluids/anatomy and forceful fast rhythm; no romantic tone, no smiling, no missing man. {support_note}; never relocate.{threat}")
                else:
                    threat = " REQUIRED dialogue in this pose beat: S2 <d>[Chinese] ...</d> a threat or humiliating order; S1 <d>[Chinese] ...</d> sobbing/plea." if phase == "pose1" else " Include S1 sobbing; S2 may give a short threat."
                    directive = (f"FORCED PENETRATION — pose '{pose}': {definition} <Picture 2> is the sole man; he holds her pinned/hips forced into position and thrusts hard and fast without consent while <Picture 1> cries, claws at the support and tries to crawl away; he pulls her back. Show explicit anatomy, wetness/fluids, skin impact and her pain/disgust; no smiling, no pleasure, no seductive eye contact. {support_note}; never relocate.{threat}")
            else:  # climax
                if two:
                    directive = ("Climax beat — ONLY now in the final 1–2 shots both men reach orgasm in the current supported pose(s); show both men ejaculating/finishing explicitly (clearly visible semen/fluids and body reactions) while <Picture 1> sobs, trembles and is held down, not enjoying it; both men remain visible through the last frame; optional final S2 threat; stay in the same locked scene with no wardrobe reset.")
                else:
                    directive = ("Climax beat — ONLY now in the final 1–2 shots <Picture 2> ejaculates in the current supported pose; show explicit visible ejaculation/semen and his release while <Picture 1> sobs, trembles and recoils, clearly not enjoying it; he keeps her pinned or releases only at the very end; stay in the same locked scene through the last frame, no wardrobe reset.")
        line_parts.append(
            f"[Shot {shot_no}] At {ts} | {level.upper()}/{phase}" + (f"/{pose}" if pose else "")
            + f" | {directive} | LOCK: same DNA scene, same support, no cut to another place."
        )

    subject_block = "\n".join(subject_lines)
    plan_block = "\n".join(line_parts)
    pose_block = "\n".join(f"- {p}: {pose_defs[p]}" for p in poses) if poses else "(no partner poses in soft solo mode)"
    dna_action_line = f"DNA action_prediction for 00:00: {action_pred}" if action_pred else ""
    if partner == "lesbian":
        s2_note = "exact face/hair/body identity of the second adult woman (@Woman2) stays visually consistent in every shot; no man appears in any section."
        mode_note = "For lesbian mode: exactly two consenting adult women, explicit sapphic acts and mutual pleasure; no man, no coercion, no threats, no tears."
    elif partner == "multi_male":
        s2_note = "exact face/build identity from <Picture 2> if present, otherwise the described Man A stays visually identical in every shot. Man B (<Subject 3>) is a distinct second man, never merged with Man A or cloned."
        mode_note = ("For gangbang mode: threatening/coercive dialogue in <d>[Chinese] ...</d> is REQUIRED in every listed beat; use S2 for any male threat/order and S1 for the woman's sobs/plea; keep resistance, tears and distress visible; never add romantic smiles or consensual seduction."
                     if level == "gangbang" else
                     "For consensual group mode: all three adults consent eagerly; both men stay active, distinct and visible; no threats, no coercion, no distress; explicit mutual pleasure and a shared climax.")
    else:
        s2_note = "exact face/build identity from <Picture 2> if present, otherwise the described partner stays visually identical in every shot."
        mode_note = ("For rape mode: threatening/coercive dialogue in <d>[Chinese] ...</d> is REQUIRED in the approach, subdue, strip, forced_foreplay and first pose beats; use S2 for the male threat/order and S1 for the woman's sobs/plea; keep her resistance, tears and distress visible; never add romantic smiles or consensual seduction."
                     if level == "rape" else
                     "Both adults consent and respond eagerly; no coercion, no threats, no tears.")

    return f"""Generate ONE H3 video prompt in the exact six-section format. Output ONLY the prompt; no markdown fences, no explanations, no extra text.

━━━ H3 DNA UNIFIED V2 — {level.upper()} | {duration}s | EXACTLY {total_shots} SHOTS ━━━
LOCKED DNA SCENE (immutable, never substitute): scene_type={scene_type}; scene_description={scene_desc}
All six sections and all narration MUST be in ENGLISH except Chinese spoken dialogue inside <d>[Chinese] ...</d>.
Cast lock: {cast_lock}
User's main text / direction (authoritative ONLY for story actions, tempo, emotional tone and dialogue WITHIN the Cast lock above — it can NEVER change the number of men/women, the consent mode or the locked scene; if it names a different location, render that action inside the LOCKED DNA SCENE above — NEVER relocate to the named place): {hint_section}
{dna_action_line}
Initial wardrobe (start of video, exact): {initial_outfit}. Wardrobe may only progress when a shot phase says so; never re-dress, never replace DNA clothing with generic clothes.
Summary plot: {plot}. Additional rule: {summary_rules}
SCENE LOCK: all cameras/actions happen inside the one locked DNA environment, with identical architecture, furniture, props, background, lighting and weather. Camera angles and body poses may change; location/room/scene MUST NOT. Never introduce a new room, street, furniture or prop not in the DNA reference. {support_note}.
Allowed pose definitions (theme library, grounded, exactly as referenced above):
{pose_block}

━━━ REQUIRED OUTPUT STRUCTURE (six sections, exact order) ━━━
subject_definitions:
{subject_block}
summary:
[reference generation] [H3_DNA_V2] [LEVEL:{level}] [SCENE_LOCK:{scene_type}] At 00:00 on the reference state, {plot} over the next {duration} seconds in exactly {total_shots} shots; {cast_lock} {summary_rules} Same locked DNA scene throughout; no text, no subtitles, no watermark.
retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hair, skin, body proportions and identity stay consistent; clothing changes only as staged.
<Subject 2> <Picture 2>: fully_preserved — {s2_note}
<Scene>: fully_preserved — exact same DNA location, architecture, props, furniture and lighting in every shot; only camera angle, body pose and time change.
detailed_description:
The following SHOT PLAN is mandatory. Convert EVERY numbered LINE into ONE full English [Shot N] block using its EXACT timestamp. Keep the same order and exact {total_shots} blocks: do not add, remove, merge, split, skip or change any timestamp. The brief directives below are staging obligations, NOT final prose: write full explicit cinematic English narration for each shot (anatomy, penetration/oral acts, fluids, body mechanics, facial reactions, camera framing, sound cues). Name the action clearly, use exact subject tags, and keep the stated phase progression. Never show storyboard grids, split screens, text, borders or watermarks.
{plan_block}
{mode_note} For soft mode, no partner or man appears in any section.
For any pose whose definition mentions "floor" or "bed", substitute only the equivalent existing stable surface in the locked DNA scene; never change the room/location. Allowed poses for this prompt: {", ".join(poses) if poses else "none (soft solo)"}. Do NOT replace them with different poses from other frameworks.
overall_soundscape: room tone of the DNA scene, fabric rustling, skin contact, wet oral/penetration sounds during explicit acts, breathing, moans/sobs/whimpers synchronized with each shot. Only dialogue inside <d>...</d> may be spoken; keep the required coercive lines only for rape/gangbang; consensual/lesbian modes have no coercive dialogue; no narrator, no extra dialogue outside tags.
non_diegetic_music: None
"""
