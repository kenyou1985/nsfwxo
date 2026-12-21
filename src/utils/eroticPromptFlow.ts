/**
 * Deterministic flow cleanup for 情色创作 (erotic creation) H3 prompts.
 *
 * The LLM writes each shot independently, so the assembled film drifts:
 *  - wardrobe resets / repeated undressing ("peels the gingham off" three times)
 *  - a state line that describes the END of a shot instead of its START, so a
 *    shot says "he is fully nude" while the prose still has him dressed, and
 *    "intercourse is already in progress" on the very shot where it starts
 *  - more than one ejaculation
 *  - structural noise: `[Shot 10]` glued to the previous paragraph, literal
 *    `passionate_hot` tokens, duplicated boilerplate constraint sentences
 *
 * This pass is theme-agnostic: it only tracks monotonic state (dressed →
 * partially nude → nude, intercourse started) and removes contradictions. It
 * never invents actions, garments or dialogue.
 */

const SHOT_RE = /\[Shot\s+(\d+)\]\s*(\d{2}:\d{2}(?:\.\d{3})?)/g;

interface ShotBlock {
  header: string;
  body: string;
}

type Cover = 'dressed' | 'partial' | 'nude';

interface FlowState {
  woman: Cover;
  man: Cover;
  manPresent: boolean;
  intercourse: boolean;
}

const COVER_RANK: Record<Cover, number> = { dressed: 0, partial: 1, nude: 2 };
const maxCover = (a: Cover, b: Cover): Cover => (COVER_RANK[b] > COVER_RANK[a] ? b : a);

// ─── sentence helpers ─────────────────────────────────────────────────────────

const ABBREV_RE = /(?:^|\s)(St|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|e\.g|i\.e)\.\s/gi;

function splitSentences(text: string): string[] {
  const held: string[] = [];
  const protectedText = text.replace(ABBREV_RE, (m) => {
    held.push(m);
    return `\u0000${held.length - 1}\u0000`;
  });
  return protectedText
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim())
    .map((s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => held[Number(i)]));
}

const joinSentences = (parts: string[]): string =>
  parts.join(' ').replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();

// ─── structure ───────────────────────────────────────────────────────────────

function splitPrompt(text: string): { head: string; shots: ShotBlock[]; tail: string } {
  // The LLM sometimes emits the whole header block twice (subject_definitions,
  // summary, retention_analysis, detailed_description, then again). Keep the
  // first occurrence of every top-level section and drop the repeats.
  const cleaned = dedupeSections(text);
  const matches = [...cleaned.matchAll(SHOT_RE)];
  if (!matches.length) return { head: cleaned, shots: [], tail: '' };
  const head = cleaned.slice(0, matches[0].index);
  const shots: ShotBlock[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    // Headers are machine-read by the canvas splitter: always three decimals.
    const stamp = m[2].includes('.') ? m[2] : `${m[2]}.000`;
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    shots.push({ header: `[Shot ${m[1]}] ${stamp}`, body: cleaned.slice(start, end) });
  }
  const last = shots[shots.length - 1];
  const tailMatch = last.body.match(/\n?(?=(?:overall_soundscape|non_diegetic_music|speaker_mapping)\s*:)/i);
  let tail = '';
  if (tailMatch && tailMatch.index !== undefined) {
    tail = last.body.slice(tailMatch.index).trim();
    last.body = last.body.slice(0, tailMatch.index);
  }
  return { head, shots, tail };
}

const TOP_SECTIONS = ['subject_definitions', 'summary', 'retention_analysis', 'detailed_description'] as const;

function dedupeSections(text: string): string {
  let out = text;
  for (const name of TOP_SECTIONS) {
    const re = new RegExp(`^${name}\\s*:`, 'gmi');
    const hits = [...out.matchAll(re)];
    // drop repeats from the LAST one backwards so indices stay valid
    for (let i = hits.length - 1; i >= 1; i--) {
      const start = hits[i].index ?? 0;
      const nextHeader = out.slice(start + name.length).search(new RegExp(`^(?:${TOP_SECTIONS.join('|')}|\\[Shot\\s+\\d+\\]|overall_soundscape|non_diegetic_music|speaker_mapping)\\s*[:\\[]`, 'm'));
      const end = nextHeader >= 0 ? start + name.length + nextHeader : out.length;
      out = `${out.slice(0, start)}${out.slice(end)}`;
    }
  }
  return out;
}

// ─── head: subject definitions must not pre-narrate the undress ──────────────

function fixHead(head: string): string {
  const summaryIdx = head.search(/^summary\s*:/m);
  const subjectPart = summaryIdx >= 0 ? head.slice(0, summaryIdx) : '';
  const rest = summaryIdx >= 0 ? head.slice(summaryIdx) : head;
  // In the subject block only identity stays; narrating the entrance / undress /
  // nudity there is a spoiler that fights the shot sequence.
  const fixedSubject = subjectPart
    ? joinSentences(splitSentences(subjectPart).filter((sentence) => {
      const narrates = /\b(strips?|undress\w*|fully nude|naked|foreplay|sexual stage|from the [a-z -]+ beat onward|enters? (?:in|from))\b/i.test(sentence);
      const aboutCharacter = /<Picture\s+[12]>|\bthe man\b|\bthe woman\b/i.test(sentence);
      return !(narrates && aboutCharacter);
    }))
    : '';
  // Literal prompt tokens leak into the prose everywhere; they are not words.
  return `${fixedSubject}${fixedSubject ? '\n\n' : ''}${rest}`
    .replace(/\bpassionate_hot\b/gi, 'passionate')
    .replace(/\bhard_NSFW\b/gi, 'hardcore')
    .replace(/\bfully_preserved\b/gi, 'fully preserved')
    .replace(/\bNo clothing reset, no position rewind\.\s*/gi, '');
}

// ─── per-shot text cleanup ──────────────────────────────────────────────────

const STATE_LINE_RE = /Current state at this shot:[^\n]*\n?/gi;

function cleanShotBody(raw: string): string {
  let b = raw.replace(STATE_LINE_RE, ' ');
  // literal model tokens leaking into prose
  b = b.replace(/\bpassionate_hot\b/gi, 'passionate').replace(/\bhard_NSFW\b/gi, 'hardcore');
    b = b.replace(/(\w)_(\w)/g, '$1 $2');
  // meta instructions that are not picture
  b = b.replace(/\bNo clothing reset, no position rewind\.\s*/gi, '');
  b = b.replace(/\bFirst frame is this live [^.]+\.\s*/gi, '');
  b = b.replace(/\bnot the reference still\.?/gi, '');
  // grammar repairs seen repeatedly in generated output
  b = b.replace(/\bthe (swimsuit|thong|shirt|trousers|dress|skirt|bra|panties|ponytail|face|mouth|penis|hips?) of (<Picture \d+>)/gi, "$2's $1");
  b = b.replace(/\bthe (mouth) of (<Picture \d+) is/gi, "$2's $1 is");
    b = b.replace(/\bstanding rear vagina position\b/gi, 'standing rear-entry position');
    b = b.replace(/\b(standing|kneeling|prone|lying) rear (?:anus|vagina|anal) position\b/gi, '$1 rear-entry position');
  b = b.replace(/\bout of the (anus|vagina) and into the \1\b/gi, 'out and back into the $1');
  b = b.replace(/\bA palm then slaps the left cheek of the face, then the right, not the chest\./gi, 'A palm slaps her left cheek, then her right.');
  // one style tail per shot
  let styleKept = false;
  b = b.replace(/(?:Cinematic\s*)?8K\s*HDR(?:\s*,\s*(?:stable [a-z ]+|shallow focus|handheld[ a-z]*))?(?:\s*,\s*60fps)?\.?/gi, () => {
    if (styleKept) return '';
    styleKept = true;
    return 'Cinematic 8K HDR, 60fps.';
  });
  b = b.replace(/Cinematic 8K HDR, 60fps\.(?=\s*,?\s*60fps)/gi, 'Cinematic 8K HDR, 60fps.');
  b = b.replace(/^[\s.,;:]+/, '');
  b = b.replace(/\b(?:the|a|an)\s+(?:man|woman|male|female)\s+(?:is|was|remains?|stays?)\s+(?=still|fully|nude|dressed)/gi, '');
  b = b.replace(/\bthe the\b/gi, 'the');
  b = b.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  return b;
}

// ─── state detection ────────────────────────────────────────────────────────

function detectWomanCover(body: string): Cover {
  // Per sentence, and only when the sentence is about <Picture 1> / her: a
  // generic "now fully nude" in the man's undress beat must not mark the woman
  // nude, which then deleted her real undress from the next shot.
  let cover: Cover = 'dressed';
  for (const sentence of splitSentences(body)) {
    // "leaving <Picture 1> nude except the hair tie" is about her even though
    // the same sentence also names <Picture 2> as the one undressing her.
    const explicitlyHer = /\bleaving (?:<Picture\s+1>|her) nude\b|\bnude except\b|<Picture\s+1>[^.]{0,60}\bnude\b/i.test(sentence);
    const aboutWoman = explicitlyHer
      || ((/<Picture\s+1>|\bshe\b|\bher\b|\bthe woman\b/i.test(sentence)) && !/<Picture\s+2>/i.test(sentence));
    if (!aboutWoman) continue;
    if (/\b(?:fully|completely) nude\b|\bnaked\b|\bnude except\b|\bleaving (?:<Picture 1>|her) nude\b|\bno clothing on either body\b/i.test(sentence)) cover = maxCover(cover, 'nude');
    else if (/\btopless\b|\bbreasts? (?:bare|exposed)\b|\b(?:swimsuit|thong|dress|shirt|bra)[^.]{0,30}\b(?:waist|knees|bunched)\b|\bupper body (?:fully )?nude\b/i.test(sentence)) cover = maxCover(cover, 'partial');
  }
  return cover;
}

function detectManCover(body: string): Cover {
  let cover: Cover = 'dressed';
  for (const sentence of splitSentences(body)) {
    const aboutMan = /<Picture\s+2>|\bhe\b|\bhis\b|\bthe man\b/i.test(sentence) && !/<Picture\s+1>/i.test(sentence);
    if (!aboutMan) continue;
    if (/\b(?:fully nude|completely nude|naked)\b/i.test(sentence)
      || /\b(?:erect|hard) (?:penis|cock)\b[^.]{0,40}\b(?:fully exposed|uncovered|visible)\b/i.test(sentence)
      || /\bsheds? the remaining clothes\b/i.test(sentence)) cover = maxCover(cover, 'nude');
    else if (/\b(?:shirtless|topless|bare-chested|unbuttoned)\b/i.test(sentence)) cover = maxCover(cover, 'partial');
  }
  return cover;
}

function detectManPresent(body: string): boolean {
  return /<Picture 2>|\bthe man\b|\bhe\b/i.test(body);
}

function detectIntercourse(body: string): boolean {
  return /\b(?:penis|cock)\b[^.]{0,50}\b(?:into|inside|enters?|entered|buried|sheathed|impale)\b|\b(?:vaginal|anal) (?:sex|penetration|intercourse)\b|\bpenetrat\w+\b/i.test(body);
}

function updateState(state: FlowState, body: string): void {
  state.woman = maxCover(state.woman, detectWomanCover(body));
  state.man = maxCover(state.man, detectManCover(body));
  state.manPresent = state.manPresent || detectManPresent(body);
  const intercourse = detectIntercourse(body);
  // Genital contact means both are naked whatever the prose forgot to say.
  if (intercourse || SHEATHED_RE.test(body)) {
    state.woman = maxCover(state.woman, 'nude');
    state.man = maxCover(state.man, 'nude');
  }
  SHEATHED_RE.lastIndex = 0;
  state.intercourse = state.intercourse || intercourse;
}

// ─── reconciliation ────────────────────────────────────────────────────────

const RETAINED_ACCESSORY = /\b(harness|shibari|clamp|chain|cuff|blindfold|gag|collar|leash|rope|spreader|hair tie|ponytail|ring)\b/i;
const DRESSED_CLAIM = /\b(still (?:fully )?dressed|still wearing|still in the (?:same )?(?:swimsuit|outfit)|intact swimsuit|wears? the complete|swimsuit still at|still-on swimsuit|still fully in the swimsuit)\b/i;
const REMOVAL_ACTION = /\b(peels?|pulls? (?:off|down)|drags? (?:off|down)|strips?|sheds?|takes? off|slides? (?:off|down)|kicks? off|unbuttons?|unzips?|discards?)\b/i;
const GARMENT_WORD = /\b(swimsuit|bikini|one-piece|monokini|leotard|gingham|thong|bra|panties|shirt|trousers|pants|dress|skirt|stockings|underwear)\b/i;
function reconcileBody(body: string, entering: FlowState): string {
  const sentences = splitSentences(body);
  const kept: string[] = [];
  for (const sentence of sentences) {
    const accessoryOnly = RETAINED_ACCESSORY.test(sentence) && !GARMENT_WORD.test(sentence);
    if (entering.woman === 'nude' && !accessoryOnly) {
      if (DRESSED_CLAIM.test(sentence)) continue;
      // re-stripping a garment that is already gone (keep semen/aftermath lines,
      // which have no removal verb)
      if (GARMENT_WORD.test(sentence) && REMOVAL_ACTION.test(sentence)) continue;
    }
    if (entering.man === 'nude'
      && /(<Picture 2>|\bhe\b|\bthe man\b)[^.]{0,80}\b(strips?|sheds?|unbuttons?|unzips?|takes? off|pulls? (?:off|down))\b/i.test(sentence)
      && !RETAINED_ACCESSORY.test(sentence)) {
      continue;
    }
    // wardrobe state claims that contradict the tracked state
    if (entering.woman !== 'dressed' && /still fully dressed|intact swimsuit|still fully in the swimsuit/i.test(sentence)) {
      continue;
    }
    kept.push(sentence);
  }
  return joinSentences(kept);
}

// ─── contact line: exactly once, only while penetration is ongoing ─────────

const SHEATHED_RE = /\bHis erect penis stays fully sheathed inside her (?:anus|vagina), pelvis flush to pelvis with no visible gap\./gi;
const WITHDRAW_RE = /\b(pulls? (?:the )?(?:penis|cock) (?:free|out)|withdraw\w*|eases? the penis from|pulls? out|ejaculat\w*|semen|spurts?|cumshot)\b/i;

function enforceContactLine(body: string): string {
  const existing = body.match(SHEATHED_RE)?.[0];
  SHEATHED_RE.lastIndex = 0;
  let out = body.replace(SHEATHED_RE, '').replace(/\s{2,}/g, ' ');
  if (!existing || WITHDRAW_RE.test(out)) return out;
  // Keep the hole the model already chose: re-inferring it flipped a locked
  // anal scene back to vaginal between shots.
  const hole = /\b(vagina|vaginal)\b/i.test(existing) && !/\b(anus|anal)\b/i.test(existing) ? 'vagina' : 'anus';
  return out.replace(/\s*$/, ` His erect penis stays fully sheathed inside her ${hole}, pelvis flush to pelvis with no visible gap.`);
}

// ─── climax: one ejaculation, on the last shot ─────────────────────────────

const EJAC_RE = /\b(ejaculat\w*|cumshot)\b/i;

function enforceSingleClimax(shots: ShotBlock[]): void {
  const has = shots.map((s) => EJAC_RE.test(s.body));
  const last = has.lastIndexOf(true);
  if (last < 0) return;
  shots.forEach((shot, i) => {
    if (i === last || !has[i]) return;
    // Soften instead of deleting: dropping every sentence of a shot left empty
    // shot bodies, but a second visible ejaculation breaks the film.
    // Remove the WHOLE sentence that describes the extra ejaculation. Partial
    // replacements used to leave fragments like "pumping White This is the only
    // reaches a hard climax." which H3 reads as gibberish audio.
    shot.body = shot.body
      .split(/(?<=[.!?])\s+/)
      .map((sent) => {
        if (!EJAC_RE.test(sent) && !/\b(?:semen|cum)\b/i.test(sent)) return sent;
        if (i === last) return sent;
        return 'She shudders through a hard climax.';
      })
      .filter((sent, idx, arr) => !(sent === 'She shudders through a hard climax.' && arr[idx - 1] === sent))
      .join(' ');
  });
}

// ─── state line ────────────────────────────────────────────────────────────

function stateLine(state: FlowState): string {
  // Once penetration has happened nothing can still be "dressed".
  const womanState: Cover = state.intercourse ? maxCover(state.woman, 'nude') : state.woman;
  const manState: Cover = state.intercourse ? maxCover(state.man, 'nude') : state.man;
  const woman = womanState === 'nude'
    ? 'fully nude'
    : womanState === 'partial'
      ? 'partially nude (topless / lower clothing may remain)'
      : 'still dressed';
  const man = manState === 'nude'
    ? 'fully nude'
    : manState === 'partial'
      ? 'partially nude'
      : 'still dressed';
  const manPart = state.manPresent ? `; he is ${man}` : '';
  const sexPart = state.intercourse ? '; intercourse is already in progress' : '';
  return `Current state at this shot: she is ${woman}${manPart}${sexPart}.`;
}

function cleanTail(tail: string): string {
  return tail
    // a truncated abbreviation at a cut ("the wooden creak of the St. All sound…")
    .replace(/\b(St|Mr|Mrs|Ms|Dr|Prof)\.(?=\s+(?:All|The|A|An|No|Every|Each|Her|His|She|He)\b)/g, '')
    .replace(/\bwooden creak of the\s+All sound/gi, 'wooden creak. All sound')
    // the sheathed/contact clause is shot body language, never music/soundscape
    .replace(SHEATHED_RE, '')
    // music field must stay a value, not a sentence
    .replace(/^(non_diegetic_music\s*:\s*)(?:N\/A|None)?[^\n]*/gim, '$1N/A')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function enforceSingleSquirt(shots: ShotBlock[]): void {
  const SQUIRT_RE = /A clear jet of squirt sprays from her vulva[^.]*\./gi;
  const hits = shots.map((s) => SQUIRT_RE.test(s.body));
  const climaxIdx = shots.map((s) => /orgasm|climax|高潮|ejaculat/i.test(s.body)).lastIndexOf(true);
  const keep = climaxIdx >= 0 && hits[climaxIdx] ? climaxIdx : hits.lastIndexOf(true);
  shots.forEach((shot, i) => {
    if (hits[i] && i !== keep) shot.body = shot.body.replace(SQUIRT_RE, '').replace(/\s{2,}/g, ' ');
  });
}

// ─── entry point ──────────────────────────────────────────────────────────

export function normalizeEroticFlow(raw: string): string {
  const text = String(raw || '');
  if (!text) return text;
  const { head, shots, tail } = splitPrompt(text);
  if (!shots.length) return text;

  const fixedHead = fixHead(head);
  enforceSingleClimax(shots);
  enforceSingleSquirt(shots);

  const state: FlowState = { woman: 'dressed', man: 'dressed', manPresent: false, intercourse: false };
  const rendered: string[] = [];

  for (const shot of shots) {
    let body = cleanShotBody(shot.body);
    // The state line describes the START of the shot: render it before the
    // actions of this shot update the machine (the old code printed the state
    // AFTER updating, so a shot that starts dressed claimed "fully nude").
    const entering: FlowState = { ...state };
    // A shot that already shows genital contact cannot claim "still dressed":
    // the state line would contradict its own prose.
    if (detectIntercourse(body) || SHEATHED_RE.test(body)) {
      entering.woman = 'nude';
      entering.man = 'nude';
      entering.intercourse = true;
    }
    SHEATHED_RE.lastIndex = 0;
    body = reconcileBody(body, entering);
    body = enforceContactLine(body);
    // Never leave an empty shot: H3 collapses the timeline when a shot has no
    // action, and the neighbours then repeat each other.
    if (body.replace(/Cinematic 8K HDR[^.]*\./gi, '').trim().length < 20) {
      body = `${body.trim()} The same continuous action carries over from the previous shot without resetting position.`.trim();
    }
    rendered.push(`${shot.header}\n${stateLine(entering)}\n${body.trim()}`.trim());
    updateState(state, body);
  }

  const out = [fixedHead, rendered.join('\n\n'), cleanTail(tail)].filter(Boolean).join('\n\n');
  return out.replace(/\n{3,}/g, '\n\n').trimEnd();
}
