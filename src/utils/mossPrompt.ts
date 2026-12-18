/**
 * MOSS Image is a plain-text T2I workflow. Krea2-style [ANCHOR] blocks and
 * "covered/no nudity" safety clauses fight the explicit scene prompt, which
 * makes MOSS ignore undressing/sex actions. Keep the identity text, but drop
 * the contradictory wardrobe/safety clauses when the scene is explicit.
 */
const MOSS_EXPLICIT_RE = /\b(nude|naked|undress(?:ed|ing)?|topless|bare\s+breasts?|penetrat\w*|intercourse|blowjob|fellatio|cunnilingus|pussy|vagina|penis|cock|cum|semen|orgasm|masturbat\w*)\b/i;
const MOSS_ANCHOR_RE = /\[ANCHOR:\s*([\s\S]*?)\]/gi;
const MOSS_SAFETY_RE = /\b(?:no\s+nudity|no\s+cleavage|breasts?\s+covered|neckline\s+closed|robe\s+closed|nipples?\s+covered|no\s+explicit\s+\w+|no\s+genitals?)\b/gi;
const MOSS_CLOTH_RE = /\b(?:blouse|skirt|t-shirt|shirt|dress|stockings|heels|lingerie|bra|panties|underwear|uniform|outfit|blazer|jacket|coat|pants|jeans|suit|robe|camisole|handbag|clothing|clothed|wearing|dressed\s+in)\b/i;
const KEEP_WHEN_EXPLICIT_RE = /\b(undress|removed|off|discarded|nude|naked|topless|bare)\b/i;

const MOSS_LOCK_RE = /\bWardrobe lock for this panel only:[^.]*\.?/gi;

function stripContradictoryClauses(text: string): string {
  // A per-panel wardrobe lock is an intentional state statement, not a
  // contradictory safety clause: preserve it verbatim.
  const locks = text.match(MOSS_LOCK_RE) || [];
  const body = text.replace(MOSS_LOCK_RE, ' ');
  const kept: string[] = [];
  for (const raw of body.split(/[,;]\s*/)) {
    const part = raw.replace(MOSS_SAFETY_RE, '').trim();
    if (!part) continue;
    if (MOSS_CLOTH_RE.test(part) && !KEEP_WHEN_EXPLICIT_RE.test(part)) continue;
    kept.push(part);
  }
  return [kept.join(', '), ...locks].join(' ').trim();
}

/**
 * Explicitness is judged PER LINE, not on the whole prompt. A 9-panel sheet
 * mixes clothed opening/foreplay panels with explicit later ones; a global test
 * would strip the clothing clauses of the clothed panels too, which is exactly
 * how "出场就全裸" happens. Each panel line keeps its own wardrobe wording
 * unless that panel itself is explicit.
 */
export function normalizeMossPrompt(prompt: string): string {
  if (!prompt) return prompt;
  // Panel lines are structured data ("Panel N (row R, column C): People: ...")
  // and must survive intact: the clause stripper would delete the label and
  // fields that mention people or clothes, silently dropping panels and
  // breaking the grid. Only safety negations are removed from them.
  const segments = prompt.split('\n').map((segment) => {
    if (/^\s*Panel\s*\d+\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\)\s*:/i.test(segment)) {
      return segment.replace(MOSS_SAFETY_RE, '')
        .replace(/[ \t]{2,}/g, ' ').replace(/,\s*,+/g, ', ');
    }
    if (!MOSS_EXPLICIT_RE.test(segment)) {
      // Not explicit: only drop "no nudity"-style safety clauses, keep clothes.
      return segment.replace(MOSS_SAFETY_RE, '');
    }
    let text = segment.replace(MOSS_ANCHOR_RE, (_match, inner: string) =>
      stripContradictoryClauses(String(inner || '').trim()),
    );
    text = stripContradictoryClauses(text);
    return text.replace(/[ \t]{2,}/g, ' ').replace(/,\s*,+/g, ', ').replace(/^[\s,;]+|[\s,;]+$/g, '');
  });
  return enforceMossGridLayoutFirst(segments.join('\n'));
}

const MOSS_LAYOUT_START_RE = /strict\s+\d+\s*[x×]\s*\d+\s+grid|OUTPUT\s+(?:LAYOUT\s*[—–-]\s*MANDATORY|FORMAT)\s*:/i;
const MOSS_LAYOUT_END_RE = /Keep the grid boundaries and tile count fixed\./i;

/**
 * MOSS is a diffusion model: the first tokens of the prompt decide the canvas
 * composition. For a composite grid sheet the layout directive must therefore
 * be the FIRST thing the model reads. When a scene/quality prefix (e.g.
 * "realistic photography, ... SHOT 1 — WIDE ESTABLISHING: ...") precedes it,
 * MOSS renders that single shot full-bleed and ignores the 3×3 block entirely.
 * This moves the layout block to index 0 without dropping any content.
 */
export function enforceMossGridLayoutFirst(prompt: string): string {
  if (!prompt) return prompt;
  const startMatch = prompt.match(MOSS_LAYOUT_START_RE);
  if (!startMatch || startMatch.index === undefined) return prompt;
  const start = startMatch.index;
  const rest = prompt.slice(start);
  const endMatch = rest.match(MOSS_LAYOUT_END_RE);
  let end: number;
  if (endMatch && endMatch.index !== undefined) {
    end = start + endMatch.index + endMatch[0].length;
  } else {
    const panelIdx = rest.search(/\bPanel\s*1\b/);
    end = panelIdx > 0 ? start + panelIdx : prompt.length;
  }
  const layoutBlock = prompt.slice(start, end).trim();
  const before = prompt.slice(0, start).trim();
  // The first Panel line sits right after the layout block; re-attaching it to
  // the header line would corrupt its "Panel N (row, column):" label, so keep
  // that line on its own.
  const afterRaw = prompt.slice(end);
  const lead = afterRaw.match(/^\s*/)?.[0] || '';
  const after = afterRaw.trim();
  const stuckToHeader = !lead.includes('\n') && /^Panel\s*\d+/i.test(after);
  if (stuckToHeader) return [layoutBlock, before].filter(Boolean).join('\n') + '\n' + after;
  return [layoutBlock, before, after].filter(Boolean).join('\n');
}
