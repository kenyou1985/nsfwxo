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

function stripContradictoryClauses(text: string): string {
  const kept: string[] = [];
  for (const raw of text.split(/[,;]\s*/)) {
    const part = raw.replace(MOSS_SAFETY_RE, '').trim();
    if (!part) continue;
    if (MOSS_CLOTH_RE.test(part) && !KEEP_WHEN_EXPLICIT_RE.test(part)) continue;
    kept.push(part);
  }
  return kept.join(', ');
}

export function normalizeMossPrompt(prompt: string): string {
  if (!prompt) return prompt;
  const explicit = MOSS_EXPLICIT_RE.test(prompt);
  let text = prompt.replace(MOSS_ANCHOR_RE, (_match, inner: string) => {
    const value = String(inner || '').trim();
    return explicit ? stripContradictoryClauses(value) : value;
  });
  text = explicit
    ? stripContradictoryClauses(text)
    : text.replace(MOSS_SAFETY_RE, '');
  return text.replace(/\s{2,}/g, ' ').replace(/,\s*,+/g, ', ').replace(/^[\s,;]+|[\s,;]+$/g, '');
}
