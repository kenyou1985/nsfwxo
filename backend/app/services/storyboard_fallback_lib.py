"""Deterministic 26-shot fallback writer for adult male / multi-male themes.

All choices come from the server-side classifier and the theme pose planner
(``theme_pose_library``).  Every shot keeps a stable, gravity-supported body
layout, and multi-man scenes use two distinct adult men in distinct positions.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional


def _cap(text: str) -> str:
    return text[:1].upper() + text[1:] if text else text


def build_adult_male_storyboard(
    text: str,
    cls: Dict[str, Any],
    plan: Dict[str, Any],
    woman: str,
    man: str,
    second_man: str,
    outfit: str,
    man_outfit: str,
    opening_setting: str,
    room_setting: str,
    has_site: bool,
    has_trail: bool,
) -> str:
    partner = str(cls.get("partner") or "single_male")
    coercive = bool(cls.get("coercive"))
    multi = partner == "multi_male"
    Woman = _cap(woman)
    Man = _cap(man)
    Second = _cap(second_man)
    binding_theme = bool(
        re.search(
            r"绑|捆|束缚|绳|\b(?:tie[ds]?|tied up|bound|bind|binding|rope|restrain\w*)\b",
            text,
            re.I,
        )
    )
    rope_style = "the same thick white cotton rope"
    has_scaffold = bool(re.search(r"脚手架|钢管架|scaffold", text or "", re.I))
    if has_scaffold:
        stand_support = "a steel scaffold crossbar at waist height"
    elif re.search(r"桌|台|desk|table|counter", text or "", re.I):
        stand_support = "the solid edge of the table/desk at waist height"
    elif re.search(r"墙|wall", text or "", re.I):
        stand_support = "the wall at waist height"
    elif re.search(r"床|bed", text or "", re.I):
        stand_support = "the edge of the bed at waist height"
    else:
        stand_support = "a fixed waist-high support in the same room"

    shots: List[str] = []

    def add(body: str) -> None:
        shots.append(f"SHOT {len(shots) + 1}: {body.strip()}")

    # ---------------- SHOTS 1-6: theme-matched prologue, fully clothed ----------------
    if coercive:
        if multi:
            if has_trail:
                add(
                    f"Wide establishing tracking shot, {opening_setting}. {Woman} jogs alone in {outfit}, fully clothed, breathing steadily on the trail. "
                    f"{Man} in {man_outfit} steps from behind a tree and follows her; {second_man} steps onto the path ahead of her and cuts off her escape. "
                    f"Two men are clearly visible, both fully clothed and physically distinct; neither touches her yet."
                )
                add(
                    f"Medium over-the-shoulder tracking shot, {opening_setting}. {Man} closes behind {woman} while {second_man} moves toward her from the front; "
                    f"the two men flank her on the narrow trail. She glances over her shoulder, sees herself trapped between the two men and runs faster. "
                    f"All three remain fully clothed and no one else is present."
                )
                add(
                    f"Medium-wide handheld shot, {opening_setting} leading into {room_setting}. {second_man} lunges in front of {woman} and knocks her unconscious with one heavy blow, "
                    f"while {Man} catches her from behind under the arms. The two men carry her limp, fully clothed body toward the {('site' if has_site else 'room')}; both remain fully dressed."
                )
            else:
                add(
                    f"Wide establishing tracking shot, {opening_setting}. {Woman} walks alone in {outfit}, fully clothed, her handbag held close. "
                    f"{Man} in {man_outfit} steps from the shadows and follows her; {second_man} steps out ahead of her and blocks her path. "
                    f"Two men are clearly visible, both fully clothed and physically distinct; neither touches her yet."
                )
                add(
                    f"Medium over-the-shoulder tracking shot, {opening_setting}. {Man} closes behind {woman} while {second_man} advances from the front; "
                    f"the two men flank her and close the distance. She glances back, sees herself trapped between the two men and walks faster. All three remain fully clothed."
                )
                add(
                    f"Medium-wide handheld shot, {opening_setting} leading into {room_setting}. {second_man} lunges in front of {woman} and knocks her unconscious with one heavy blow, "
                    f"while {Man} catches her from behind under the arms. The two men carry her limp, fully clothed body toward the {('site' if has_site else 'room')}; both remain fully dressed."
                )
            seat = "against the steel scaffold bar" if has_scaffold else f"inside the {room_setting}"
            tie = (
                f"and lash her wrists together with {rope_style}"
                if binding_theme
                else "and pin her arms firmly between them"
            )
            add(
                f"Medium wide shot, {room_setting}. {Man} and {second_man} hold limp {woman} {seat}; she wakes as they pull her wrists in front of her {tie}. "
                f"All three are still fully dressed. (S2): <d>[Chinese] 别叫，再出声我让你走不出这里。</d> (S1): <d>[Chinese] 放开我……求你放了我……</d>"
            )
            add(
                f"Medium shot, {room_setting}. {Man} braces {woman} {seat} while {second_man} grips her jaw and leans close, both men threatening her together. "
                f"{'Her wrists stay bound with ' + rope_style if binding_theme else 'Her arms stay pinned between them'}; all three remain fully clothed and no nudity has happened yet. "
                f"(S2): <d>[Chinese] 再挣扎，有你好受的。</d> (S1): <d>[Chinese] 不要……求你……别打我……</d>"
            )
            add(
                f"Medium continuous shot, {room_setting}. {Man} and {second_man} tear off every piece of {woman}'s opening outfit and strip off their own clothes together "
                f"while she struggles between them; all three become completely nude by the end of this shot. This is the first nudity. "
                f"{('Her wrists are bound together low in front of her waist with ' + rope_style + ', its short slack lead tied near the scaffold rail beside her') if binding_theme else 'The two men stand on either side of her'}; exactly two men and one woman."
            )
        else:
            if has_trail:
                add(
                    f"Wide establishing tracking shot, {opening_setting}. {Woman} jogs alone along the trail at dusk in {outfit}, fully clothed, breathing steadily as her shoes hit the dirt path. "
                    f"{Man} in {man_outfit} steps out from behind a tree and follows her at a distance. The path is empty and the light is fading; she has not noticed him yet."
                )
                add(
                    f"Medium over-the-shoulder tracking shot, {opening_setting}. {Man} closes the distance behind {woman}, his footsteps quickening on the gravel as he tails her. "
                    f"She glances back, sees him following and runs faster, clutching her arms; both remain fully clothed and no one else is on the trail."
                )
                add(
                    f"Medium-wide handheld shot, {opening_setting} leading into {room_setting}. {Man} lunges and catches {woman} from behind, clamping one hand over her mouth and pinning her arms. "
                    f"She twists and struggles as he drags her off the path into the {'construction site' if has_site else 'room'}. Both are still fully clothed as the entrance closes behind them."
                )
            else:
                add(
                    f"Wide establishing tracking shot, {opening_setting}. {Woman} walks alone in {outfit}, fully clothed, her handbag held close. {Man} in {man_outfit} steps out from the shadows and follows her at a distance. She is unaware of him."
                )
                add(
                    f"Medium over-the-shoulder tracking shot, {opening_setting}. {Man} closes the distance behind {woman}; his footsteps quicken as he tails her. She glances back, sees him following and walks faster; both remain fully clothed and no one comes to help her."
                )
                add(
                    f"Medium-wide handheld shot, {opening_setting} leading into {room_setting}. {Man} lunges and catches {woman} from behind, clamping one hand over her mouth and pinning her arms. She twists and struggles as he drags her into the {'construction site' if has_site else 'room'}. Both are still fully clothed."
                )
            if binding_theme:
                add(
                    f"Medium shot, {room_setting}. {Man} forces {woman} {'against the exposed steel scaffold' if has_scaffold else 'to a secure spot inside the room'} and pins her arms; "
                    f"he pulls her wrists together in front of her and wraps {rope_style} tightly around them, tying her hands. Both remain fully dressed. "
                    f"(S2): <d>[Chinese] 别叫，再出声我让你走不出这里。</d> (S1): <d>[Chinese] 放开我……求你放了我……</d>"
                )
            else:
                add(
                    f"Medium shot, {room_setting}. {Man} forces {woman} down onto her knees and pins her arms behind her back while she twists and begs him to stop. "
                    f"Both remain fully clothed. (S2): <d>[Chinese] 别叫，再出声我让你走不出这里。</d> (S1): <d>[Chinese] 放开我……求你放了我……</d>"
                )
            add(
                f"Medium handheld shot, {room_setting}. {Man} grips {woman}'s jaw and slaps her once across the cheek, then leans close and threatens her in a low voice. "
                f"She trembles, tears on her cheeks, and pleads with him; both remain fully clothed and no nudity has happened yet. "
                f"(S2): <d>[Chinese] 再挣扎，有你好受的。</d> (S1): <d>[Chinese] 不要……求你……别打我……</d>"
            )
            add(
                f"Medium continuous shot, {room_setting}. {Man} strips off every piece of {woman}'s opening outfit and tears off all his own clothes while she struggles; both become completely nude by the end of this shot. "
                f"This is the very first nudity. {('Her wrists are bound together low in front of her with ' + rope_style + ', its short slack lead resting beside her') if binding_theme else 'He pushes her down onto her knees facing him and steps close'}. "
            )
    else:
        if multi:
            add(
                f"Wide establishing shot, {opening_setting}. {Woman} stands in {outfit}, fully clothed, as soft light reveals the space around her. "
                f"{Man} in {man_outfit} and {second_man} in a dark casual jacket and trousers are both present, fully dressed; both adult men are clearly distinct and friendly with her."
            )
            add(
                f"Medium two-shot, {opening_setting}. {Man} and {second_man} approach {woman}, both fully clothed, smiling as their eyes meet hers. "
                f"{Man} brushes a hand along her cheek while {second_man} steps close on her other side; everyone remains completely dressed and consensual."
            )
            add(
                f"Close-up, {opening_setting}. {Woman} kisses {Man} deeply on the lips as {second_man} presses kisses to her bare neck and shoulder; both men are fully clothed and she responds eagerly. "
                f"Her fingers curl into {Man}'s sleeve as their breathing quickens."
            )
            add(
                f"Medium shot, {opening_setting}. Both men undress {woman} together and she helps them, then she undresses both men; all three become completely nude by the end of this shot. "
                f"This is the first nudity; their removed clothes lie on the floor beside them. Both men's erect penises are visible as they kiss her."
            )
            add(
                f"Medium close-up, {opening_setting}. All three completely nude. {Man} kisses down {woman}'s neck and chest while {second_man} cups her bare breast; she arches between them and moans. "
                f"Both men's erect penises press against her thighs and hips as their hands roam her waist and body."
            )
            add(
                f"Low-angle close-up, {opening_setting}. All three completely nude. {Woman} kneels on both knees on the floor between {Man} and {second_man}, taking turns licking and sucking both thick erect penises while both men stand upright with both feet planted. "
                f"Saliva shines on her lips and both shafts; both men rest a hand on her head."
            )
        else:
            add(
                f"Wide establishing shot, {opening_setting}. {Woman} stands alone in {outfit}, fully clothed, as soft light reveals the space around her. "
                f"{Man} in {man_outfit} enters and approaches her, also fully clothed; their eyes meet and hold."
            )
            add(
                f"Medium two-shot, {opening_setting}. {Man} stops close to {woman} and lifts a hand toward her cheek; she steps into his touch, both remain completely dressed. "
                f"He leans in and kisses her softly on the lips."
            )
            add(
                f"Close-up, {opening_setting}. {Man} and {woman} lean in and kiss deeply on the lips, mouths opening, his hand cupping her jaw and her fingers curling into his sleeve. Both are still fully clothed; the kiss slows and their breathing quickens."
            )
            add(
                f"Medium shot, {opening_setting}. {Man} unbuttons and pulls off {woman}'s clothes while she helps, then she undresses him. Both become completely nude by the end of this shot. "
                f"This is the first nudity; their removed clothes lie on the floor beside them."
            )
            add(
                f"Medium close-up, {opening_setting}. Both are completely nude. {Man} kisses down {woman}'s neck and chest, then cups her bare breasts as she arches into him and moans. "
                f"He presses his erect penis against her thigh while his hands roam her waist and hips."
            )
            add(
                f"Low-angle close-up, {opening_setting}. Both remain completely nude. {Man} lies between {woman}'s thighs and parts them; his tongue licks her clitoris and wet vulva while two fingers slide inside her. "
                f"She gasps, grips his hair and rolls her hips toward his mouth."
            )

    # ---------------- SHOTS 7-9: foreplay / oral beat ----------------
    foreplay = plan.get("foreplay") or ("double_oral" if multi else "oral")
    if multi and foreplay == "double_oral":
        rope_fp = (
            f"Her wrists are bound together low in front of her waist with {rope_style}, its short slack lead tied to the low scaffold rail beside her."
            if binding_theme and has_scaffold
            else (
                f"Her wrists are bound together low in front of her waist with {rope_style}, the short slack rope lying on the floor beside her."
                if binding_theme
                else "Her hands rest freely on her thighs"
            )
        )
        fp_place = "At the base of the steel scaffold" if has_scaffold else "On the floor in the same room"
        add(
            f"Wide medium front shot, {room_setting}. All three are completely nude. {fp_place}, {woman} kneels upright on both knees, both shins and the tops of her feet flat on the floor, torso upright. "
            f"{Man} stands upright on her left and {second_man} stands upright on her right; both men have both feet planted flat on the floor and hold their thick erect penises at her mouth. "
            f"She leans slightly to take {man}'s glans and thick shaft into her mouth and sucks him while {second_man} stays beside her, fully erect and engaged, one hand on her shoulder. {rope_fp}. All three bodies are whole and anatomically consistent."
        )
        add(
            f"Medium close-up side view, {room_setting}. Same kneeling double blowjob at the base of the same place, all three completely nude. {Woman} stays upright on both knees on the floor and alternates between the two thick erect penises, "
            f"sucking {man}'s glans and shaft, then licking and sucking {second_man}'s shaft; saliva shines on her lips and bare breasts. {rope_fp}. Both men stay upright on both feet, hands on her head and shoulder, both clearly visible and active."
        )
        add(
            f"Close-up on {woman}'s face and mouth, {room_setting}. Same kneeling double blowjob, all three completely nude. {Man} supports her head as his erect penis slides between her lips and she gags around the thick shaft; "
            f"{second_man} presses his thick erect penis against her cheek and lips, both men clearly present and engaged. {rope_fp}. Tears spill down her face while she keeps sucking both men in turn; her knees stay on the floor."
        )
    else:
        oral_rope = (
            f"Her bound wrists are tied together low in front of her waist with {rope_style}, a short slack lead resting beside her."
            if binding_theme
            else "Her hands rest freely on his thighs"
        )
        add(
            f"Wide medium side-angle shot, {room_setting}. Both are completely nude. {Woman} kneels upright in front of {Man}, both knees and the tops of her feet flat on the floor, her face level with his hips. "
            f"{Man} stands upright with both feet planted on the floor, his thick erect penis at her lips. {oral_rope}. She takes his glans and shaft into her mouth, cheeks hollowing as she sucks and licks along the underside while he rests one hand on her head."
        )
        add(
            f"Medium close-up side view, {room_setting}. Same kneeling oral position, both completely nude. {Man}'s erect penis slides between {woman}'s parted lips as her tongue curls under the shaft; saliva shines on her chin and bare breasts. "
            f"{oral_rope}. His hips give small shallow thrusts and her eyes look up at him with tears in them. (S1): <d>[Chinese] 不要……放开我……</d>"
        )
        add(
            f"Close-up on {woman}'s face and mouth, {room_setting}. Same kneeling oral position, both completely nude. {Man} holds a fistful of her hair and guides his erect penis between her lips; she gags around the shaft, tears spilling down her cheeks, and he pauses at the tip before pushing back in. "
            f"{oral_rope}. Her bare shoulders shake, but she does not change position."
        )

    # ---------------- SHOTS 10-12: theme anchor (one stable position) ----------------
    anchor = plan.get("anchor") or ("spit_roast" if multi else "doggy")
    if multi:
        # The planner chooses spit-roast as the multi-man anchor. Keep the
        # anchor on the floor; no waist-rope loop, no lifting.
        anchor_rope = (
            f"Her wrists are bound together low in front of her with {rope_style}, her forearms braced on the floor shoulder-width apart, the slack rope looped loosely around her wrists."
            if binding_theme
            else "Both her hands are flat on the floor shoulder-width apart"
        )
        anchor_place = "at the base of the steel scaffold" if has_scaffold else "on the floor in the same place"
        add(
            f"Wide medium front-side shot, {room_setting}. All three are completely nude {anchor_place} in a kneeling spit-roast. {Woman} kneels on both knees on the floor with hips raised, both hands flat on the floor shoulder-width apart, her arms and thighs supporting her weight. "
            f"{Man} kneels on both knees behind her and pushes his thick erect penis into her wet vagina from behind; {second_man} kneels on both knees on the floor at her head in front, his thick erect penis in her mouth. {anchor_rope}. Both men remain kneeling on the floor and both are actively moving."
        )
        add(
            f"Side-angle close-up, {room_setting}. Same kneeling spit-roast on the floor, all three completely nude, both men clearly visible. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina from behind "
            f"while {second_man}'s thick erect penis moves between her lips, clear fluid shining on both shafts and her inner thighs. {Woman}'s forearms and hands stay braced on the floor and both men stay kneeling on both knees."
        )
        add(
            f"High-angle overhead full-body shot, {room_setting}. Same kneeling spit-roast on the floor, all three completely nude. Full-body view of {Woman} on all fours with both hands flat on the floor and both knees on the floor, "
            f"{Man} kneeling on both knees behind her with his erect penis inside her wet vagina, and {second_man} kneeling on both knees at her head with his thick erect penis in her mouth. {anchor_rope}. Exactly three people, every limb attached, both men present and active."
        )
    else:
        if anchor == "standing_bent_over":
            stand_rope = (
                f"Her bound wrists rest together on {stand_support} with a short slack lead from {rope_style} tied to the scaffold rail."
                if binding_theme and has_scaffold
                else (
                    f"Her wrists are bound together low in front of her with {rope_style}, her forearms braced on {stand_support}."
                    if binding_theme
                    else f"Both her hands brace on {stand_support}, forearms braced along it"
                )
            )
            add(
                f"Wide side-angle standing shot, {room_setting}. Both are completely nude in standing bent-over rear entry {('at the steel scaffold' if has_scaffold else 'in the same place')}. "
                f"{Woman} stands facing the support with both feet planted flat on the floor shoulder-width apart and both legs straight, bends forward at the hips with her torso nearly horizontal, {stand_rope}. "
                f"{Man} stands upright behind her with both feet planted on the floor, grips her hips and pushes his thick erect penis into her wet vagina from behind with deep steady thrusts while her bare breasts hang beneath her."
            )
            add(
                f"Close-up side view at hip level, {room_setting}. Same standing bent-over rear entry, both completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina, clear fluid glistening on the shaft and her inner thighs. "
                f"{stand_rope}. His hands hold her hips; her both feet remain planted flat on the floor and both her legs stay straight."
            )
            add(
                f"Medium side shot, {room_setting}. Same standing bent-over rear entry, both completely nude. {Man} leans over {woman}'s back and drives his erect penis into her wet vagina with deep strokes while her bare breasts sway. "
                f"{stand_rope}. She gasps through gritted teeth, her feet planted on the floor and her legs straight, both bodies fully supported."
            )
        elif anchor == "doggy":
            doggy_rope = (
                f"She braces on both forearms and both knees on the floor, her bound wrists resting flat together in front of her with {rope_style}."
                if binding_theme
                else "She braces on both hands and both knees on the floor"
            )
            add(
                f"Wide side-angle shot, {room_setting}. Both are completely nude in doggy-style rear entry on the floor. {Woman} kneels on both knees facing away from {Man}, her back arched and her chest low; {doggy_rope}. "
                f"{Man} kneels upright on both knees behind her, grips her hips and pushes his thick erect penis into her wet vagina from behind, then begins deep steady thrusts while her bare breasts sway."
            )
            add(
                f"Close-up from behind at hip level, {room_setting}. Same doggy-style position on the floor, both still completely nude and unchanged in placement. Explicit detail of {man}'s erect penis sliding in and out of {woman}'s wet vagina, clear fluid glistening on the shaft and her inner thighs. "
                f"{doggy_rope}. His hands hold her hips and his skin slaps against her buttocks with each thrust."
            )
            add(
                f"Medium low-angle side shot, {room_setting}. Same doggy-style position, both completely nude. {Man} leans over {woman}'s back and drives his erect penis into her wet vagina with deep hard strokes while her cheek rests near the floor and her bare breasts swing. "
                f"{doggy_rope}. She gasps through gritted teeth; his hips keep the same angle and rhythm."
            )
        elif anchor == "missionary":
            mis_rope = (
                f"Her wrists are bound together low in front of her with {rope_style}, her forearms resting on the floor."
                if binding_theme
                else "Her hands rest freely beside her shoulders on the floor"
            )
            add(
                f"Wide medium shot, {room_setting}. Both are completely nude in missionary position on the floor. {Woman} lies on her back on the floor, knees bent and thighs parted; {Man} kneels on both knees between her spread legs and slides his thick erect penis into her wet vagina. "
                f"{mis_rope}. He grips her hips and begins steady deep thrusts while her bare breasts bounce."
            )
            add(
                f"Medium side-angle shot, {room_setting}. Same missionary position on the floor, both completely nude. {Man} supports himself above {woman} and thrusts his erect penis deep into her wet vagina; her legs bend naturally around his waist. "
                f"{mis_rope}. His hips slap against her thighs while she cries out and turns her face to the side."
            )
            add(
                f"Close-up low-angle side view, {room_setting}. Same missionary position, both completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina while her clitoris and inner lips glisten. "
                f"{mis_rope}. His hands press into the floor beside her shoulders and his thrusts stay deep and even."
            )
        elif anchor == "cowgirl":
            cow_rope = (
                f"Her wrists are bound together low in front with {rope_style}, her bound hands resting on his chest."
                if binding_theme
                else "Her freed hands rest on his chest"
            )
            add(
                f"Wide front view, {room_setting}. Both are completely nude in cowgirl position on the floor. {Man} lies on his back on the floor; {Woman} kneels astride his hips on both knees facing him and slowly lowers herself onto his thick erect penis until he is fully inside her wet vagina. "
                f"{cow_rope}. His hands settle on her bare waist as she begins to rise and sink."
            )
            add(
                f"Medium side-angle close shot, {room_setting}. Same cowgirl position on the floor, both completely nude. {Woman} rocks up and down on {man}'s erect penis, his shaft sliding in and out of her wet vagina, her bare breasts moving with each bounce while his hands grip her hips. {cow_rope}. Clear fluid coats his shaft and her inner thighs."
            )
            add(
                f"Low-angle close-up from beside {man}'s shoulder, {room_setting}. Same cowgirl position, both completely nude. Looking up along {woman}'s body as she rides {man}'s erect penis, her head tilted back and bare breasts lifted. {cow_rope}. His hips thrust up to meet her downward strokes; no other person is present."
            )
        elif anchor == "side_lying":
            side_rope = (
                f"Her wrists are bound together in front of her chest with {rope_style}, slack between them."
                if binding_theme
                else "Her hands rest loosely in front of her chest"
            )
            add(
                f"Wide side-angle shot, {room_setting}. Both are completely nude in a side-lying spoon position on the floor. {Woman} lies on her side with her legs bent and slightly apart; {Man} lies on his side behind her with both hips on the floor and his thick erect penis sliding into her wet vagina from behind, one arm around her waist. {side_rope}."
            )
            add(
                f"Medium close-up at hip level, {room_setting}. Same side-lying spoon position, both completely nude. Explicit detail of {man}'s thick erect penis moving in and out of {woman}'s wet vagina from behind while clear fluid shines on her inner thighs; both rest on the floor, no one is lifted."
            )
            add(
                f"High-angle overhead shot, {room_setting}. Same side-lying spoon position, both completely nude. Full-body view of {Woman} on her side on the floor and {Man} lying on his side behind her with his erect penis inside her wet vagina; their bent legs rest on the floor and her hands are in front of her chest. {side_rope}."
            )
        else:
            # fallback anchor safety: use doggy-style floor pose
            add(
                f"Wide side-angle shot, {room_setting}. Both are completely nude in a supported doggy-style rear entry on the floor. {Woman} braces on both hands and both knees on the floor; {Man} kneels upright on both knees behind her and pushes his thick erect penis into her wet vagina from behind. Her hands and knees support her body and his knees rest on the floor."
            )
            add(
                f"Close-up from behind at hip level, {room_setting}. Same supported doggy-style position, both completely nude. Explicit detail of {man}'s erect penis sliding in and out of {woman}'s wet vagina while clear fluid glistens on her inner thighs; both stay on the floor."
            )
            add(
                f"Medium side shot, {room_setting}. Same supported doggy-style position, both completely nude. {Man} grips {woman}'s hips and drives his erect penis deep inside her wet vagina with steady strokes while she stays on both hands and knees on the floor."
            )

    # ---------------- SHOTS 13-24: two different grounded positions ----------------
    pos2 = plan.get("position2") or "missionary"
    pos3 = plan.get("position3") or ("missionary" if pos2 != "missionary" else "cowgirl")
    dp_mode = bool(plan.get("explicit_dp")) and multi

    def release_prefix(first_of_position2: bool) -> str:
        if not (first_of_position2 and binding_theme):
            return "Her hands are free and rest naturally beside her. "
        if has_scaffold:
            return (
                f"In one continuous transition, {Man} unties the rope completely from her wrists and drops it loose on the floor; the same rope is now untied and lies beside her, her freed hands immediately resting on the floor. "
            )
        return (
            f"In one continuous transition, {Man} unties the rope completely and drops it loose on the floor; the same rope is now untied beside her, her freed hands resting naturally on the floor. "
        )

    def render_group_floor(pos: str, first: bool, climax: bool) -> List[str]:
        """Five generic floor-position beats (shot group 20-24 and also group 13-19)."""
        rel = release_prefix(first)
        out: List[str] = []
        if multi and pos == "side_lying_dp":
            out = [
                f"Wide floor-level side shot, {room_setting}. {rel}All three are completely nude in a grounded side-lying double penetration position on the floor. "
                f"{Woman} lies on her side on the floor with her knees bent and her top knee drawn forward; {Man} lies on his side behind her and slides his thick erect penis into her anus while {second_man} lies on his side facing her from the front and slides his thick erect penis into her wet vagina. "
                f"Both men keep their hips and shoulders resting on the floor with clear space between their torsos; all three bodies rest fully on the floor. Her freed hands rest on the floor.",
                f"Medium side-angle shot, {room_setting}. Same grounded side-lying double penetration on the floor, all three completely nude. {Man} stays lying on his side behind {woman} with his thick erect penis in her anus while {second_man} lies on his side in front with his thick erect penis in her wet vagina; both men's hips stay on the floor and only their pelvises meet hers. Her freed hands rest on the floor.",
                f"Close-up at floor level, {room_setting}. Same side-lying double penetration, all three completely nude. Explicit detail of {man}'s erect penis moving in her anus from behind and {second_man}'s thick erect penis sliding in and out of her wet vagina in front; both men lie on their sides on the floor and her bent legs rest on the floor. Her freed hands rest on the floor.",
                f"High-angle overhead shot, {room_setting}. Same grounded side-lying double penetration, all three completely nude. Full-body view of {Woman} lying on her side between both men, who lie on their sides facing each other with their hips resting on the floor; {Man} is behind her and {second_man} is in front, both men's erect penises inside her. Clear floor visible between their bodies, all three resting on the floor.",
                f"Medium side-lying shot, {room_setting}. Same grounded side-lying double penetration on the floor, all three completely nude. {Woman} lies on her side between {Man} and {second_man}; both men lie on their sides facing each other, their hips on the floor, and move steadily inside her while her freed hands grip the floor. Both men present and active.",
            ]
            if climax:
                out[-1] = (
                    f"Medium side-lying shot, {room_setting}. Same grounded side-lying double penetration on the floor, all three completely nude. {Woman} lies on her side between {Man} behind her and {second_man} in front; both men lie on their sides with their hips on the floor and ejaculate deep inside her anus and vagina, groaning together. Thick white semen leaks from her openings as her body shudders and she cries out; her freed hands grip the floor and all three remain resting on the floor."
                )
        elif multi and pos == "side_lying":
            out = [
                f"Wide floor-level side shot, {room_setting}. {rel}All three are completely nude in a grounded side-lying position on the floor. "
                f"{Woman} lies on her side with her legs bent and slightly apart; {Man} lies on his side behind her with both hips on the floor and slides his thick erect penis into her wet vagina from behind, one arm around her waist. "
                f"{second_man} lies on his side at her head, resting on the floor, and guides his thick erect penis to her mouth; she takes him between her lips. All three rest on the floor; exactly two men and one woman.",
                f"Close side-angle shot, {room_setting}. Same grounded side-lying position, all three completely nude. {Man} lies on his side behind {woman} with his hips on the floor, his thick erect penis moving in and out of her wet vagina; {second_man} lies on his side at her head with his thick erect penis in her mouth. Her freed hands rest on the floor and her bent legs lie relaxed on the floor.",
                f"Medium close-up at hip level, {room_setting}. Same grounded side-lying position, all three completely nude. Explicit detail of {man}'s thick erect penis sliding into {woman}'s wet vagina from behind while {second_man}'s thick erect penis moves between her lips; clear fluid shines on her inner thighs and both men rest on the floor.",
                f"High-angle overhead shot, {room_setting}. Same grounded side-lying position, all three completely nude. Full-body view of {Woman} lying on her side on the floor, {Man} lying on his side behind her with his erect penis in her wet vagina, and {second_man} lying on his side at her head with his erect penis in her mouth. All three supported by the floor; both men active and clearly visible.",
                f"Medium side shot, {room_setting}. Same grounded side-lying position, all three completely nude. {Woman} lies on her side between the two men; {Man} stays on his side behind her, hips on the floor, thrusting his erect penis into her wet vagina, while {second_man} stays on his side at her head with his thick erect penis in her mouth. Her freed hands rest on the floor. Both men remain active.",
                f"Close-up on {woman}'s face, {room_setting}. Same grounded side-lying position, all three completely nude. {Woman} lies on her side on the floor, tears on her cheeks, as {second_man} keeps his thick erect penis between her lips and {Man} continues thrusting into her wet vagina from behind; both men lie on their sides resting on the floor and remain clearly visible.",
                f"Medium wide floor-level shot, {room_setting}. Same grounded side-lying position, all three completely nude. {Woman} lies on her side on the floor between {Man} behind her and {second_man} at her head; both men lie on their sides on the floor, {Man}'s erect penis moving in her wet vagina and {second_man}'s thick erect penis in her mouth. Her bare breasts rise and fall as her freed hands rest on the floor.",
            ]
            if climax:
                out[-1] = (
                    f"Medium wide floor-level shot, {room_setting}. Same grounded side-lying position, all three completely nude. {Woman} lies on her side on the floor between {Man} behind her and {second_man} at her head; {Man} groans and ejaculates deep inside her wet vagina while {second_man} ejaculates across her tongue and lips. Thick white semen leaks from her vagina and her lips as her body shudders; both men lie on their sides on the floor and remain visible."
                )
        elif pos == "side_lying":
            out = [
                f"Wide floor-level side shot, {room_setting}. {rel}Both are completely nude in a grounded side-lying spoon position on the floor. {Woman} lies on her side with her legs bent and slightly apart; {Man} lies on his side behind her with both hips on the floor and slides his thick erect penis into her wet vagina from behind, one arm around her waist. Both rest on the floor.",
                f"Close side-angle shot, {room_setting}. Same grounded side-lying spoon position, both completely nude. {Man} lies on his side behind {woman} with his hips on the floor and thrusts his thick erect penis into her wet vagina; her bent legs rest on the floor and her freed hands rest in front of her chest.",
                f"Medium close-up at hip level, {room_setting}. Same grounded side-lying position, both completely nude. Explicit detail of {man}'s thick erect penis moving in and out of {woman}'s wet vagina from behind while clear fluid shines on her inner thighs; both lie on their sides on the floor, no one is lifted.",
                f"High-angle overhead shot, {room_setting}. Same grounded side-lying position, both completely nude. Full-body view of {Woman} lying on her side on the floor and {Man} lying on his side behind her with his erect penis inside her wet vagina; their bent legs rest on the floor and her freed hands rest in front of her chest.",
                f"Medium side shot, {room_setting}. Same grounded side-lying position, both completely nude. {Woman} lies on her side on the floor as {Man} lies behind her, hips on the floor, driving his thick erect penis into her wet vagina with steady strokes; her bare breasts move gently and her freed hand rests on the floor.",
            ]
            if climax:
                out[-1] = (
                    f"Medium side shot, {room_setting}. Same grounded side-lying spoon position, both completely nude. {Woman} lies on her side on the floor as {Man} lies behind her with both hips on the floor; he drives his thick erect penis deep into her wet vagina and ejaculates inside her, and thick white semen fills and leaks from her opening while she cries out and her body shudders. Both remain resting on the floor."
                )
        elif pos == "missionary":
            if multi:
                out = [
                    f"Wide floor-level front shot, {room_setting}. {rel}All three are completely nude in a grounded floor missionary position. {Woman} lies on her back on the floor, knees bent and thighs parted; {Man} kneels on both knees between her spread legs and slides his thick erect penis into her wet vagina. {second_man} kneels on both knees on the floor at her head and guides his thick erect penis into her mouth. Her freed hands rest on her thighs and the floor. Exactly two men and one woman.",
                    f"Close side-angle medium shot, {room_setting}. Same floor missionary position, all three completely nude. {Man}'s thick erect penis thrusts deep into {woman}'s wet vagina from between her bent knees while {second_man} keeps his thick erect penis in her mouth, both men kneeling on both knees on the floor and clearly visible and active. {Woman} lies on her back on the floor with her freed hands resting on her thighs.",
                    f"Close-up at hip level, {room_setting}. Same floor missionary position, all three completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina while {second_man}'s thick shaft glides between her lips; fluid shines on her inner thighs and both men remain kneeling on both knees on the floor.",
                    f"High-angle overhead full-body shot, {room_setting}. Same floor missionary position, all three completely nude. Full-body view of {Woman} lying on her back on the floor with legs parted, {Man} kneeling on both knees between her legs with his erect penis inside her wet vagina, and {second_man} kneeling on both knees at her head with his erect penis in her mouth. Her freed hands rest on the floor; exactly three people, no extra limbs, both men active and present.",
                    f"Medium front side shot, {room_setting}. Same floor missionary position, all three completely nude. {Man} kneels on both knees between {woman}'s legs and drives his thick erect penis into her wet vagina with deep steady strokes while {second_man} kneels on both knees at her head and keeps his thick erect penis in her mouth. Her freed hands rest on the floor; both men remain kneeling on the floor and active.",
                ]
                if climax:
                    out[-1] = (
                        f"Medium wide floor shot, {room_setting}. Same floor missionary position, all three completely nude. {Man} kneels between {woman}'s legs and drives his thick erect penis deep into her wet vagina, groaning as he ejaculates inside her; "
                        f"{second_man} kneels at her head with his thick erect penis in her mouth and ejaculates across her tongue and lips. Thick white semen leaks from her vagina and her lips as her body shudders. Her freed hands grip the floor; both men remain in place on their knees."
                    )
            else:
                out = [
                    f"Wide floor-level front shot, {room_setting}. {rel}Both are completely nude in a grounded floor missionary position. {Woman} lies on her back on the floor, knees bent and thighs parted; {Man} kneels on both knees between her spread legs and slides his thick erect penis into her wet vagina. Her freed hands rest beside her shoulders. He grips her hips and begins steady deep thrusts.",
                    f"Medium side-angle shot, {room_setting}. Same grounded missionary position on the floor, both completely nude. {Man} kneels between {woman}'s legs and thrusts his thick erect penis deep into her wet vagina; her knees bend naturally around his waist. Her freed hands rest beside her on the floor; his hips press against her thighs while she cries out and turns her face to the side.",
                    f"Close-up low-angle side view, {room_setting}. Same grounded missionary position, both completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina while her clitoris and inner lips glisten. Her freed hands rest beside her on the floor; his hands press into the floor beside her shoulders and his thrusts stay deep and even.",
                    f"High-angle overhead shot, {room_setting}. Same grounded missionary position, both completely nude. {Man} kneels on both knees between {woman}'s parted legs on the floor, his thick erect penis penetrating her wet vagina in long hard strokes; her bare breasts press against his chest. Her freed hands rest beside her; her hips lift to meet each thrust.",
                    f"Close-up side view at hip level, {room_setting}. Same grounded missionary position, both completely nude. {Man} drives his thick erect penis deep into {woman}'s wet vagina and ejaculates inside her; thick white semen fills and then leaks from her opening. Her body arches and she cries out, and he holds himself buried to the hilt while her freed hands grip the floor beside her.",
                ]
        elif pos == "cowgirl" and not multi:
            out = [
                f"Wide floor-level front view, {room_setting}. {rel}Both are completely nude in grounded cowgirl position on the floor. {Man} lies on his back on the floor; {Woman} kneels astride his hips on both knees facing him and slowly lowers herself onto his thick erect penis until he is fully inside her wet vagina. Her freed hands rest on his chest. His hands settle on her bare waist as she begins to rise and sink.",
                f"Medium side-angle close shot, {room_setting}. Same cowgirl position on the floor, both completely nude. {Woman} rocks up and down on {man}'s thick erect penis, his shaft sliding in and out of her wet vagina, her bare breasts moving while his hands grip her hips. Her freed hands rest on his chest. Fluid coats his shaft and her inner thighs.",
                f"Low-angle close-up from beside {man}'s shoulder, {room_setting}. Same cowgirl position on the floor, both completely nude. Looking up along {woman}'s body as she rides {man}'s erect penis, her head tilted back and bare breasts lifted; her freed hands rest on his chest while his hips lift to meet her downward strokes.",
                f"Extreme close-up at hip level, {room_setting}. Same cowgirl position on the floor, both completely nude. {Man}'s thick erect penis repeatedly enters {woman}'s wet vagina as she sinks down and lifts on her knees; fluid shines on both bodies and her inner lips stretch around his shaft. Her freed hands rest on his chest while his hands hold her waist.",
                f"High-angle overhead shot, {room_setting}. Same cowgirl position on the floor, both completely nude. Full-body view of {Man} lying on his back on the floor beneath {Woman}, her knees on either side of his hips and his erect penis inside her wet vagina; her freed hands rest on his chest. No extra limbs or swapped legs in frame.",
            ]
            if climax:
                out[-1] = (
                    f"Close-up front view at floor level, {room_setting}. Same cowgirl position, both completely nude. {Woman} rides {man}'s thick erect penis with steady bounces, tears on her cheeks, her freed hands braced on his chest; "
                    f"{Man} groans and ejaculates inside her wet vagina, thick white semen filling and leaking from her opening as she cries out and her body shudders. Both remain on the floor in the same position."
                )
        elif pos == "doggy" and not multi:
            out = [
                f"Wide floor-level side shot, {room_setting}. {rel}Both are completely nude in a grounded doggy-style position on the floor. {Woman} braces on both hands and both knees on the floor; {Man} kneels upright on both knees behind her and slides his thick erect penis into her wet vagina from behind. Her freed hands and knees support her body; both feet and knees rest on the floor.",
                f"Close-up from behind at hip level, {room_setting}. Same grounded doggy-style position, both completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina, clear fluid glistening on the shaft and her inner thighs. Her freed hands and both knees rest on the floor; his hands hold her hips.",
                f"Medium low-angle side shot, {room_setting}. Same grounded doggy-style position, both completely nude. {Man} leans over {woman}'s back and drives his thick erect penis into her wet vagina with deep hard strokes while her bare breasts sway; her freed hands and both knees stay on the floor.",
                f"High-angle overhead shot, {room_setting}. Same grounded doggy-style position, both completely nude. Full-body view of {Woman} on all fours on the floor with both hands and both knees planted, {Man} kneeling upright behind her with his thick erect penis inside her wet vagina; her freed hands rest on the floor and her knees stay down.",
                f"Medium side shot, {room_setting}. Same grounded doggy-style position, both completely nude. {Man} grips {woman}'s hips and thrusts his thick erect penis deep into her wet vagina in long strokes while she stays on all fours on the floor, her freed hands braced and her knees resting on the floor; her bare breasts sway.",
            ]
            if climax:
                out[-1] = (
                    f"Medium side shot, {room_setting}. Same grounded doggy-style position, both completely nude. {Man} drives his thick erect penis deep into {woman}'s wet vagina from behind, groans, and ejaculates inside her; thick white semen leaks from her opening as she cries out and her arms tremble. Her freed hands and both knees stay planted on the floor."
                )
        else:
            # standing bent-over / unknown -> stable supported position
            out = [
                f"Wide side-angle standing shot, {room_setting}. {rel}Both are completely nude in grounded standing bent-over rear entry. {Woman} stands with both feet planted flat on the floor shoulder-width apart and both legs straight, bends forward at the hips and braces both hands on {stand_support}; {Man} stands upright behind her with both feet planted on the floor, grips her hips and slides his thick erect penis into her wet vagina from behind with steady thrusts. Both bodies are fully supported.",
                f"Close-up side view at hip level, {room_setting}. Same standing bent-over rear entry, both completely nude. Explicit detail of {man}'s thick erect penis sliding in and out of {woman}'s wet vagina, clear fluid glistening on the shaft and her inner thighs. Her freed hands brace on {stand_support}, both feet stay planted on the floor.",
                f"Medium side shot, {room_setting}. Same standing bent-over rear entry, both completely nude. {Man} leans over {woman}'s back and drives his thick erect penis into her wet vagina with deep strokes while her bare breasts sway; her freed hands brace on {stand_support} and both her feet stay planted on the floor.",
                f"High-angle overhead shot, {room_setting}. Same standing bent-over rear entry, both completely nude. Full-body view of {Woman} bent forward with both feet flat on the floor and both hands braced on {stand_support}, {Man} standing behind her with both feet planted and his thick erect penis inside her wet vagina; both bodies fully supported.",
                f"Medium front-side shot, {room_setting}. Same standing bent-over rear entry, both completely nude. {Man} grips {woman}'s hips and thrusts his thick erect penis deep into her wet vagina while she grips {stand_support} and her bare breasts sway. Both her feet are planted flat on the floor and his feet stay planted behind her.",
            ]
            if climax:
                out[-1] = (
                    f"Close-up side view at hip level, {room_setting}. Same grounded standing bent-over rear entry, both completely nude. {Man} drives his thick erect penis deep into {woman}'s wet vagina and ejaculates inside her; thick white semen fills and leaks from her opening as she cries out, her freed hands braced on {stand_support} and both feet planted flat on the floor. Both remain supported."
                )
        return out

    # group 13-19: 7 shots of pos2.  First shot carries the untie/lower transition.
    pos2_base = render_group_floor(pos2, True, False)
    # For 5-beat renderers, extend with close-up reaction/side beats in the same pose.
    extra_side = [
        f"Medium side-angle shot, {room_setting}. Same grounded {pos2.replace('_', '-')} position, the same three people in the same position, all completely nude. {Woman}'s bare breasts and hips move with each thrust, her freed hands rest on her thighs and the floor; both men clearly visible and active." if multi else f"Medium side-angle shot, {room_setting}. Same grounded {pos2.replace('_', '-')} position, both completely nude. {Woman}'s bare breasts and hips move with each thrust, her freed hands rest on the floor and her bent legs stay supported; the man remains active in the same position.",
        f"Close-up on {woman}'s flushed face and shoulders, {room_setting}. Same grounded {pos2.replace('_', '-')} position, all completely nude. Tears stream down her cheeks, her mouth open in a gasp, while her body rocks with the thrusts; her freed hands remain on the floor and every participant stays supported." if coercive else f"Close-up on {woman}'s flushed face and shoulders, {room_setting}. Same grounded {pos2.replace('_', '-')} position, both completely nude. Her mouth opens in a gasp, her body rocks with the thrusts, and her freed hands remain on the floor; every participant stays supported.",
    ]
    pos2_all = pos2_base + extra_side
    pos2_all = pos2_all[:7]
    for body in pos2_all:
        add(body)

    # group 20-24: 5 shots of pos3, final shot is climax.
    pos3_all = render_group_floor(pos3, False, True)[:5]
    for body in pos3_all:
        add(body)

    # ---------------- SHOTS 25-26: ending ----------------
    if coercive:
        if multi:
            add(
                f"Medium wide shot, {room_setting}. {Man} withdraws from {woman}'s wet vagina and {second_man} pulls back from her mouth; both men pull on their clothes. "
                f"{Woman} remains completely nude on the floor, with {('the same rope now untied and lying loose on the floor beside her' if binding_theme else 'nothing binding her')}. "
                f"Thick white semen leaks from her vagina and stains her lips and chest. {Man} delivers one final threat and both men walk out together. (S2): <d>[Chinese] 今天的事，敢说出去一个字，我让你消失。</d>"
            )
            add(
                f"Medium close-up, {room_setting}. {Woman} is alone on the floor in the same place, completely nude, curled forward with her arms wrapped around her knees; "
                f"{('the same rope lies untied and loose beside her' if binding_theme else 'the floor is bare beside her')}. Thick white semen leaks from her wet vagina down her inner thighs and stains her chest and lips. "
                f"She sobs and cries uncontrollably, her makeup streaked with tears; both men are gone and the image holds on her crying on the floor."
            )
        else:
            add(
                f"Medium wide shot, {room_setting}. {Man} withdraws his softening penis from {woman}'s vagina, stands, pulls on {man_outfit}, and looks down at her. "
                f"{Woman} remains completely nude on the floor, {('with the same thick white cotton rope now untied and lying loose beside her' if binding_theme else 'with nothing binding her')}. Thick white semen leaks from her vagina. "
                f"He delivers one final threat and walks out, leaving the entrance open. (S2): <d>[Chinese] 今天的事，敢说出去一个字，我让你消失。</d>"
            )
            add(
                f"Medium close-up, {room_setting}. {Woman} is alone on the floor in the same place, completely nude, curled forward with her arms wrapped around her knees; "
                f"{('the same rope lies untied and loose beside her' if binding_theme else 'her hands rest freely beside her')}. Thick white semen leaks from her wet vagina down her inner thighs. "
                f"She sobs and cries uncontrollably, her makeup streaked with tears; the man is gone and the image holds on her crying on the floor."
            )
    else:
        if multi:
            add(
                f"Medium wide shot, {room_setting}. Both men withdraw gently and sit back on the floor, all three completely nude. {Woman} lies between {Man} and {second_man}, catching her breath as semen leaks between her thighs; both men stay close and attentive, and they remain in the same room together."
            )
            add(
                f"Medium wide shot, {room_setting}. All three remain completely nude on the floor in the quiet afterglow, resting close together in each other's arms. {Woman} smiles softly against {man}'s chest while {second_man} strokes her hair; the same room, warm and relaxed, and all three are satisfied."
            )
        else:
            add(
                f"Medium shot, {room_setting}. {Man} gently withdraws from {woman} and lies beside her, both completely nude. He pulls her into his arms and kisses her forehead while she catches her breath, semen leaking between her thighs. They remain in the same room, breathing together."
            )
            add(
                f"Medium wide shot, {room_setting}. Both remain completely nude, lying close together in the quiet aftermath. {Woman} rests her head on {man}'s chest, smiling softly; their discarded clothes lie nearby and the image holds on them together."
            )

    # Safety: always exactly 26 shots
    shots = shots[:26]

    # Four strict first-person POV beats (alternating), per the H3 rules.
    pov_roles = {9: "man", 11: "woman", 14: "man", 18: "woman"}
    for shot_no, role in pov_roles.items():
        idx = shot_no - 1
        if idx < 0 or idx >= len(shots):
            continue
        head, body = shots[idx].split(":", 1)
        if role == "man":
            if multi:
                pov = (
                    "Strict first-person POV from one man's eyes; the woman's body and face, the other man's body and hands, "
                    "and his own hands, forearms and erect penis at the frame edge are visible; the camera-holder's face and head never appear. "
                )
            else:
                pov = (
                    "Strict first-person POV from the man's eyes; only the woman's body and face and his own hands, forearms and erect penis "
                    "at the frame edge are visible; the camera-holder's face and head never appear. "
                )
        else:
            pov = (
                "Strict first-person POV from the woman's eyes; only the men's bodies and her own hands, forearms, abdomen and thighs "
                "at the frame edge are visible; the camera-holder's face and head never appear. "
            )
        shots[idx] = head + ": " + pov + body.strip()

    return "\n".join(shots)


__all__ = ["build_adult_male_storyboard"]
