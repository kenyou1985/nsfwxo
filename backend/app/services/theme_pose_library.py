"""Theme pose library and deterministic staging planner.

The catalog in ``app/data/theme_pose_catalog.json`` is exported from the
frontend's 545-theme library.  This module maps a user's free-form theme to
pose families and builds a small, geometrically stable shot plan that can be
given to the LLM and used by the deterministic fallback.
"""

from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional


CATALOG_PATH = Path(__file__).resolve().parent.parent / "data" / "theme_pose_catalog.json"


# Ordered: more specific families first.  These patterns are matched against
# the theme title + description + scenario + the user's input.
_POSE_PATTERNS = {
    "double_penetration": (
        r"双插|双龙|两穴同插|两穴同时|前后同时插入|前后双插|同时插入|"
        r"double\s*penetration|\bDP\b|two\s+(?:men|penises).{0,24}(?:both|simultaneously).{0,16}"
        r"(?:enter|inside)"
    ),
    "reverse_cowgirl": r"反向女上位|反向骑乘|背对.{0,8}骑|reverse\s*cowgirl",
    "cowgirl": r"女上位|骑乘位|观音坐莲|骑在.{0,8}(?:腰|身|男)|cowgirl",
    "side_lying": r"侧卧|侧躺|侧位|侧交|勺抱|spooning|side[- ]lying|on her side|lying on her side",
    "spit_roast": (
        r"一前一后|前后夹击|前后双入|前后同时|前口交后插入|后口交前插入|"
        r"spit[- ]?roast|one man.{0,24}(?:mouth|oral).{0,24}other.{0,24}(?:behind|vagina)"
    ),
    "double_oral": (
        r"深喉轮替|轮流.{0,8}(?:口交|深喉|口爆|含)|双男.{0,12}(?:口交|深喉)|"
        r"双人.{0,8}(?:口交|深喉)|两人.{0,8}(?:口交|深喉)|双男一女.{0,12}(?:口交|深喉)|"
        r"double[- ](?:oral|blowjob)|two\s+men.{0,16}oral"
    ),
    "69": r"69|互相口交|互舔|mutual oral",
    "facesitting": r"骑脸|坐脸|颜面骑乘|facesitting|sits?\s+on\s+(?:his|her)\s+face",
    "cunnilingus": r"舔阴|舔穴|口交.{0,6}女|cunnilingus|eat(?:s|ing)?\s+(?:her|out)",
    "missionary": r"传教士|正常位|男上女下|missionary",
    "doggy": r"后入|后进|狗式|狗趴|趴跪|跪趴|rear[- ]entry|doggy",
    "standing_bent_over": (
        r"站立后入|靠墙后入|扶墙|弯腰|趴桌|趴在.{0,8}(?:桌|墙|窗)|bent[- ]over|standing rear"
    ),
    "prone_bone": r"俯卧|趴卧|prone[- ]bone",
}


_SCENE_PATTERNS = [
    ("scaffold", r"脚手架|钢管架|施工架|钢架|工地|scaffold"),
    ("desk", r"办公桌|办公台|书桌|桌子|桌沿|桌边|课桌|讲台|办公台前|desk|\btable\b"),
    ("wall", r"靠墙|贴墙|墙边|墙上|墙面|\bwall\b"),
    ("bed", r"床上|床边|卧室|床沿|床榻|大床|床单|\bbed\b|bedroom"),
    ("sofa", r"沙发|sofa|couch"),
    ("classroom", r"教室|课堂|讲台|黑板|classroom"),
    ("office", r"办公室|办公区|工位|office"),
    ("warehouse", r"仓库|厂房|废弃工厂|车间|warehouse|factory"),
    ("shower", r"浴室|淋浴|花洒|温泉|浴缸|泳池|shower|bath"),
    ("outdoor", r"户外|野外|公园|树林|森林|小径|山路|露营|trail|forest|park|outdoor|alley|巷"),
    ("floor", r"地面|地板|水泥地|floor"),
]


_STOP_BIGRAMS = {
    "女人", "男人", "女性", "男性", "女孩", "男生", "女生", "年轻", "成年", "一个", "两个",
    "三名", "穿着", "身上", "身体", "镜头", "画面", "风格", "写实", "电影", "情色", "色情",
    "动作", "场景", "情节", "包含", "以及", "还有", "女主", "主人", "对方", "背景", "主题",
    "画质", "高清", "性爱", "做爱", "性交", "抽插", "插入", "高潮", "口交", "他们", "她们",
    "自己", "开始", "然后", "最后", "正在", "进行", "连续", "全程", "不断", "一起", "各种",
    "中出", "内射", "颜射", "强制", "强迫", "露出", "兴奋", "身体", "衣服", "内衣", "全裸",
    "表情", "呻吟", "声音", "剧情", "视频", "画面", "成人", "色情",
}


# Human-readable staging snippets inserted into the LLM prompt.
POSITION_DEFINITIONS = {
    "double_oral": (
        "woman kneeling upright on both knees on the floor between two standing or kneeling men; "
        "she holds one erect penis with her hand at a time and alternates oral with both; both men "
        "remain upright and stable, none stands on a chair or lifts her"
    ),
    "spit_roast": (
        "woman on hands and knees on the floor; one man kneels behind her with both knees/feet "
        "planted and enters her vagina from behind while his hands hold her hips; the second man "
        "kneels or stands at her head and she takes him orally; all three are visually separated "
        "by clear head/shoulder/hip lines with exactly four male hands and two male penises visible"
    ),
    "side_lying": (
        "woman lies on her side with her legs bent and slightly apart; one man lies on his side "
        "behind her (spoon position) with both hips on the floor and enters her vagina from behind; "
        "the second man kneels or lies on his side at her head and guides his erection to her mouth; "
        "all three bodies rest on the floor, no one is lifted"
    ),
    "side_lying_dp": (
        "woman lies on her side on the floor with her top leg lifted forward; both men lie on "
        "their sides facing each other, the man behind her enters her anus and the man in front "
        "enters her vagina simultaneously; both men keep their hips on the floor and only their "
        "pelvises meet hers with clear space between their torsos; no one is lifted or carried"
    ),
    "missionary": (
        "woman lies on her back on the floor; one man kneels between her slightly spread legs "
        "and enters her vagina, holding her hips; the second man kneels beside her head and she "
        "takes him orally; keep the two men on opposite sides of her head/hip line, never above "
        "each other and never on top of her torso"
    ),
    "doggy": (
        "woman on hands and knees on the floor; one man kneels behind her and enters her vagina; "
        "her hands and knees support her body and his feet stay planted"
    ),
    "standing_bent_over": (
        "woman bends forward at the waist with both feet planted and both hands gripping a fixed "
        "object (training bench, wall, table edge or scaffold upright at waist height); the man "
        "stands behind her with both feet planted and enters her vagina; neither is lifted or "
        "balanced on one leg"
    ),
    "cowgirl": (
        "one man lies on his back on the floor or bed; the woman kneels astride his hips on both "
        "knees/feet and lowers herself onto his erection; no second man is included in this pose"
    ),
    "reverse_cowgirl": (
        "one man lies on his back; the woman kneels astride him facing away from his head; "
        "both supported; no second man is included"
    ),
    "self_touch": (
        "alone, the woman touches herself with one hand between her legs while the other supports "
        "her on the floor or bed"
    ),
    "cunnilingus": (
        "the woman lies back or sits supported; the other woman kneels between her legs and "
        "performs oral sex"
    ),
    "facesitting": (
        "the woman kneels astride the other woman's face on a bed or floor, supported by her "
        "own knees and the bed/floor"
    ),
    "toy_cowgirl": (
        "the woman kneels astride the other woman's thigh or a strap-on, both supported on bed or floor"
    ),
    "scissoring": (
        "both women lie on their sides with bent legs and press their vulvas together; both rest "
        "fully on the bed or floor"
    ),
}


def _normalize(text: Any) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFKC", str(text)).lower()
    return re.sub(r"\s+", " ", s).strip()


def _compact(text: Any) -> str:
    return re.sub(r"[\W_]+", "", _normalize(text), flags=re.UNICODE)


def _bigrams(text: str) -> set:
    if len(text) < 2:
        return set()
    return {text[i : i + 2] for i in range(len(text) - 1)}


def _pose_tags_for_blob(blob: str) -> List[str]:
    tags: List[str] = []
    safe = blob or ""
    for tag, pattern in _POSE_PATTERNS.items():
        if tag == "cowgirl":
            probe = re.sub(r"reverse\s*cowgirl|反向女上位|反向骑乘", " ", safe)
        else:
            probe = safe
        if re.search(pattern, probe, flags=re.IGNORECASE):
            tags.append(tag)
    return tags


def detect_pose_tags(text: Any) -> List[str]:
    """Pose families explicitly mentioned in arbitrary theme text."""
    return _pose_tags_for_blob(_normalize(text))


def theme_requires_double_penetration(text: Any) -> bool:
    return "double_penetration" in detect_pose_tags(text)


def _detect_scene(text: str) -> str:
    for name, pattern in _SCENE_PATTERNS:
        if re.search(pattern, text, flags=re.IGNORECASE):
            return name
    return "room"


@lru_cache(maxsize=1)
def _load_catalog() -> tuple:
    try:
        data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    except Exception:
        return ()
    raw_themes = data.get("themes") if isinstance(data, dict) else None
    if not isinstance(raw_themes, list):
        return ()
    out = []
    for item in raw_themes:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        description = str(item.get("description") or "")
        scenario = str(item.get("scenario") or "")
        keywords = item.get("japaneseKeywords") or []
        if not isinstance(keywords, list):
            keywords = [str(keywords)]
        tags = _pose_tags_for_blob(_normalize(" ".join([title, description, scenario])))
        out.append(
            {
                "id": str(item.get("id") or ""),
                "title": title,
                "category": str(item.get("category") or ""),
                "intensity": str(item.get("intensity") or ""),
                "description": description,
                "scenario": scenario,
                "keywords": tuple(str(k).strip() for k in keywords if str(k).strip()),
                "pose_tags": tuple(tags),
                "content_blob": _normalize(" ".join([description, scenario])),
            }
        )
    return tuple(out)


def catalog_size() -> int:
    return len(_load_catalog())


def match_theme_library(
    user_input: str, classification: Optional[Dict[str, Any]] = None, limit: int = 4
) -> List[Dict[str, Any]]:
    """Return the best matching theme profiles for free-form user input."""
    raw = _normalize(user_input)
    compact = _compact(raw)
    if not compact:
        return []
    in_bigrams = _bigrams(compact)
    cls = classification or {}
    partner = cls.get("partner") or cls.get("mode")
    coercive = cls.get("coercive")

    scored: List[Dict[str, Any]] = []
    for theme in _load_catalog():
        title_compact = _compact(theme["title"])
        title_bigrams = _bigrams(title_compact)
        score = 0
        reason = []
        if title_compact and title_compact in compact:
            score += 120
            reason.append("title_exact")
        elif len(compact) >= 6 and title_compact and compact in title_compact:
            score += 30
            reason.append("title_contained")
        overlap = len(title_bigrams & in_bigrams)
        if overlap:
            score += overlap * 8
            reason.append(f"title_bigrams={overlap}")
        content_overlap = len((_bigrams(_compact(theme["content_blob"])) & in_bigrams) - _STOP_BIGRAMS)
        if content_overlap:
            score += content_overlap
            reason.append(f"content_bigrams={content_overlap}")
        kw_hits = 0
        for kw in theme["keywords"]:
            kc = _compact(kw)
            if len(kc) >= 2 and kc in compact:
                kw_hits += 1
        if kw_hits:
            score += kw_hits * 10
            reason.append(f"keywords={kw_hits}")
        if coercive is not None:
            cat = theme["category"] or ""
            if coercive and cat == "强制凌辱":
                score += 10
                reason.append("coercive_match")
            if (not coercive) and cat in ("纯性爱", "多人派对", "轻情色", "户外野战", "女同情欲") and cat != "强制凌辱":
                score += 4
        if partner in ("multi", "multi_male"):
            if any(x in theme["title"] for x in ("双男", "轮奸", "轮辱", "多人", "三男", "群")):
                score += 8
        if partner == "lesbian" and theme["category"] == "女同情欲":
            score += 12
        if score >= 22:
            scored.append({"score": score, "reasons": reason, "theme": theme})

    scored.sort(key=lambda x: (-x["score"], len(_compact(x["theme"]["title"])), x["theme"]["id"]))
    chosen: List[Dict[str, Any]] = []
    seen_titles = set()
    for row in scored:
        title_key = _compact(row["theme"]["title"])
        if title_key in seen_titles:
            continue
        seen_titles.add(title_key)
        theme = row["theme"]
        chosen.append(
            {
                "id": theme["id"],
                "title": theme["title"],
                "category": theme["category"],
                "intensity": theme["intensity"],
                "description": theme["description"],
                "scenario": theme["scenario"],
                "pose_tags": list(theme["pose_tags"]),
                "score": row["score"],
                "reasons": row["reasons"],
            }
        )
        if len(chosen) >= max(1, int(limit)):
            break
    return chosen


def _dedupe(items: Iterable[str]) -> List[str]:
    result = []
    for item in items:
        if item and item not in result:
            result.append(item)
    return result


def _choose_remaining_positions(
    anchor: str,
    available: Iterable[str],
    defaults: List[str],
    tags: List[str],
) -> List[str]:
    allowed = [p for p in available if p != anchor]
    ordered = []
    for tag in tags:
        alias = {"doggy": "doggy", "prone_bone": "doggy"}.get(tag, tag)
        if alias in allowed and alias not in ordered:
            ordered.append(alias)
    for tag in tags:
        if tag in ("side_lying", "missionary") and tag in allowed and tag not in ordered:
            ordered.append(tag)
    for default in defaults:
        if default in allowed and default not in ordered:
            ordered.append(default)
    for fallback in ("side_lying", "missionary", "cowgirl", "doggy", "standing_bent_over"):
        if fallback in allowed and fallback not in ordered:
            ordered.append(fallback)
    result = ordered[:2]
    while len(result) < 2:
        filler = next((p for p in (defaults + ["side_lying", "missionary", "cowgirl"]) if p != anchor and p not in result), None)
        if filler is None:
            break
        result.append(filler)
    return result


def build_pose_plan(
    user_input: str,
    classification: Optional[Dict[str, Any]] = None,
    matched: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Build a grounded pose plan for the current theme."""
    cls = classification or {}
    partner = str(cls.get("partner") or cls.get("mode") or "single_male")
    coercive = bool(cls.get("coercive"))
    matches = matched if matched is not None else match_theme_library(user_input, cls)
    tags: List[str] = []
    for row in matches:
        for tag in row.get("pose_tags") or []:
            if tag not in tags:
                tags.append(tag)
    input_tags = detect_pose_tags(user_input)
    for tag in input_tags:
        if tag not in tags:
            tags.append(tag)

    scene_text = _normalize(user_input)
    for row in matches[:2]:
        scene_text += " " + _normalize(row.get("description", "")) + " " + _normalize(row.get("scenario", ""))
    scene = _detect_scene(scene_text)
    input_compact = _compact(user_input)
    top_is_exact_library_theme = bool(
        matches
        and matches[0].get("title")
        and _compact(matches[0]["title"]) in input_compact
        and "double_penetration" in (matches[0].get("pose_tags") or [])
    )
    explicit_dp = "double_penetration" in input_tags or top_is_exact_library_theme
    if not explicit_dp:
        tags = [t for t in tags if t != "double_penetration"]
    matched_title = matches[0]["title"] if matches else ""

    plan: Dict[str, Any] = {
        "partner": partner,
        "coercive": coercive,
        "matched_themes": [m["title"] for m in matches],
        "matched_ids": [m["id"] for m in matches],
        "pose_tags": tags,
        "scene_anchor": scene,
        "explicit_dp": explicit_dp,
        "foreplay": "",
        "anchor": "",
        "position2": "",
        "position3": "",
        "afterglow": "crying_threat" if coercive else "intimate_afterglow",
    }

    if partner in ("multi", "multi_male"):
        plan["foreplay"] = "double_oral"
        plan["anchor"] = "spit_roast"
        if explicit_dp:
            plan["position2"] = "side_lying_dp"
            plan["position3"] = "missionary"
        else:
            # Prefer the library's own floor poses, then the two most stable
            # multi-man poses.  Never choose cowgirl/reverse cowgirl with a
            # second man standing over a lying man's head.
            pool = []
            if "side_lying" in tags or "spit_roast" in tags:
                pool.append("side_lying")
            if "missionary" in tags:
                pool.append("missionary")
            if not pool:
                pool = ["side_lying", "missionary"]
            if len(pool) == 1:
                pool.append("missionary" if pool[0] != "missionary" else "side_lying")
            plan["position2"], plan["position3"] = pool[0], pool[1]
        plan["allowed_positions"] = [
            "double_oral",
            "spit_roast",
            "side_lying_dp" if explicit_dp else "side_lying",
            "missionary",
        ]
        return plan

    if partner == "lesbian":
        preferred: List[str] = []
        for tag in ("cunnilingus", "facesitting", "scissoring", "69", "toy_cowgirl"):
            if tag in tags and tag not in preferred:
                preferred.append(tag)
        defaults = ["cunnilingus", "facesitting", "scissoring"]
        for d in defaults:
            if d not in preferred:
                preferred.append(d)
        plan["foreplay"] = preferred[0]
        plan["anchor"] = preferred[1]
        plan["position2"] = preferred[2]
        plan["position3"] = preferred[3] if len(preferred) > 3 else preferred[0]
        plan["allowed_positions"] = ["cunnilingus", "facesitting", "scissoring", "69", "toy_cowgirl"]
        return plan

    if partner == "solo":
        plan["foreplay"] = "self_touch"
        plan["anchor"] = "self_touch"
        plan["position2"] = "self_touch"
        plan["position3"] = "self_touch"
        plan["allowed_positions"] = ["self_touch"]
        return plan

    # Single man.  Coercive themes into scaffold/wall/desk may use the stable
    # standing-bent-over anchor, otherwise prefer the matched library pose.
    standing_scene = scene in ("scaffold", "wall", "desk")
    if coercive and (standing_scene or "standing_bent_over" in tags):
        if "standing_bent_over" in tags or scene == "scaffold" or not (
            "doggy" in tags or "missionary" in tags or "cowgirl" in tags
        ):
            anchor = "standing_bent_over"
        elif "doggy" in tags:
            anchor = "doggy"
        elif "missionary" in tags:
            anchor = "missionary"
        else:
            anchor = "cowgirl"
    else:
        anchor = ""
        for candidate in ("missionary", "cowgirl", "side_lying", "doggy", "standing_bent_over"):
            if candidate in tags:
                anchor = candidate
                break
        if not anchor:
            if scene in ("scaffold", "wall", "desk"):
                anchor = "standing_bent_over"
            elif scene in ("bed", "room", "sofa", "shower"):
                anchor = "missionary"
            else:
                anchor = "doggy"
    available = ["cowgirl", "missionary", "side_lying", "doggy", "standing_bent_over"]
    defaults = ["cowgirl", "missionary"] if scene not in ("outdoor", "floor", "warehouse") else ["doggy", "missionary"]
    remaining = _choose_remaining_positions(anchor, available, defaults, tags)
    plan["foreplay"] = "oral"
    plan["anchor"] = anchor
    plan["position2"] = remaining[0]
    plan["position3"] = remaining[1] if len(remaining) > 1 else ("missionary" if anchor != "missionary" else "cowgirl")
    plan["allowed_positions"] = ["oral", anchor, plan["position2"], plan["position3"], "oral", "missionary", "cowgirl"]
    return plan


_SINGLE_MALE_POSITION_DEFINITIONS = {
    "missionary": (
        "woman lies on her back on the floor; exactly one man kneels between her slightly spread "
        "legs and enters her vagina, holding her hips; both bodies are supported, no second man"
    ),
    "side_lying": (
        "woman lies on her side with her legs bent and slightly apart; exactly one man lies on his "
        "side behind her in spoon position with both hips on the floor and enters her vagina from "
        "behind; both bodies rest on the floor, no one is lifted and no second man is present"
    ),
}


def position_definition(position: str, partner: Optional[str] = None) -> str:
    if partner == "single_male" and position in _SINGLE_MALE_POSITION_DEFINITIONS:
        return _SINGLE_MALE_POSITION_DEFINITIONS[position]
    return POSITION_DEFINITIONS.get(position, position)


def _def_line(position: str, partner: Optional[str] = None) -> str:
    return f"- {position}: {position_definition(position, partner)}"


def build_theme_library_block(
    user_input: str,
    classification: Optional[Dict[str, Any]] = None,
    matched: Optional[List[Dict[str, Any]]] = None,
    plan: Optional[Dict[str, Any]] = None,
) -> str:
    """Render the theme-library match + mandatory staging plan for LLM prompts."""
    cls = classification or {}
    matches = matched if matched is not None else match_theme_library(user_input, cls)
    the_plan = plan if plan is not None else build_pose_plan(user_input, cls, matches)
    partner = the_plan.get("partner", "single_male")
    lines = ["", "=== THEME LIBRARY MATCH (server-side, mandatory) ==="]
    if matches:
        lines.append("Matched theme profiles (title | category | intensity | library pose tags):")
        for m in matches:
            tags = ", ".join(m.get("pose_tags") or []) or "unclassified"
            desc = (m.get("description") or "").replace("\n", " ")[:120]
            lines.append(f"- {m['title']} | {m.get('category')} | {m.get('intensity')} | {tags} | {desc}")
        lines.append("Library use: borrow only the pose/staging families and intensity from these matches. The location, characters, outfit, props, actions and all coercive details MUST still come from the user's theme text; never replace the user's setting with the library example.")
    else:
        lines.append("No high-confidence theme match; use the generic CLASSIFICATION and the deterministic staging plan below.")
    lines.append(
        "STAGING PLAN (mandatory): "
        f"partner={partner}; consent={'coercive' if cls.get('coercive') else 'consensual'}; "
        f"foreplay_shots_7_9={the_plan['foreplay']}; anchor_shots_10_12={the_plan['anchor']}; "
        f"position2_shots_13_19={the_plan['position2']}; position3_shots_20_24={the_plan['position3']}; "
        f"scene_anchor={the_plan['scene_anchor']}; explicit_double_penetration={'yes' if the_plan['explicit_dp'] else 'no'}"
    )
    lines.append("Supported position definitions for this plan:")
    for pos in _dedupe([the_plan["foreplay"], the_plan["anchor"], the_plan["position2"], the_plan["position3"]]):
        lines.append(_def_line(pos, partner))
    if partner in ("multi", "multi_male"):
        lines.append(
            "MULTI-MAN STAGING HARD RULES: exactly two adult men remain visible from SHOT7 through SHOT24. "
            "Use ONLY the grounded positions in the staging plan. NEVER use cowgirl/reverse cowgirl with a second man, "
            "NEVER place one man standing or kneeling over the head/torso of a man lying underneath the woman, "
            "and NEVER use standing/held/carried/lifted/one-legged/acrobatic pairings. "
            "At SHOT13 BOTH men release ALL binding from her and everyone moves to the floor; from SHOT13-24 all three rest on the floor/bed and no rope restricts her limbs."
        )
        if the_plan.get("explicit_dp"):
            lines.append("DOUBLE PENETRATION: the theme explicitly requests simultaneous two-man penetration. Use side_lying_dp exactly as defined in the plan; otherwise never add double penetration.")
        else:
            lines.append("DOUBLE PENETRATION: NOT requested by default; do not use it unless the user theme explicitly says so.")
    elif partner == "single_male":
        lines.append(
            "SINGLE-MAN STAGING RULES: exactly one man for penetration. From SHOT13 onward she is untied and every position must be grounded (lying/kneeling/sitting with two supports); "
            "standing_bent_over is allowed only with both feet and both hands firmly supported; no lifted/one-leg/carried/acrobatic poses."
        )
        if the_plan.get("anchor") == "standing_bent_over":
            lines.append("ANCHOR: use standing_bent_over only for SHOT10-12 with her hands on a fixed waist-height support; release binding at SHOT13 and move to the plan's floor positions.")
    elif partner == "lesbian":
        lines.append("LESBIAN STAGING: no male penetration or male genitals. Use the plan's supported floor/bed positions.")
    elif partner == "solo":
        lines.append("SOLO STAGING: no partner of any gender appears; use supported self-touch positions only.")
    if cls.get("coercive"):
        lines.append(
            "COERCIVE TONE: from SHOT13 onward keep her restrained only by situation/overwhelming presence, never by rope; "
            "SHOT25-26 must show visible distress/crying or dazed aftermath; NEVER write smile, grin, laugh, wink, aroused consent or 'accepts' for SHOT25-26."
        )
    lines.append("==============================================")
    return "\n".join(lines)


__all__ = [
    "POSITION_DEFINITIONS",
    "position_definition",
    "build_pose_plan",
    "build_theme_library_block",
    "catalog_size",
    "detect_pose_tags",
    "match_theme_library",
    "theme_requires_double_penetration",
]
