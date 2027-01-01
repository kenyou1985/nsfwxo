// Shared DMM (video.dmm.co.jp) GraphQL helper for the theme research scripts.
// No login required; only the age-check cookies are sent.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GQL_URL = 'https://api.video.dmm.co.jp/graphql';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const COOKIE = 'age_check_done=1; ckcy=1';

const avSearchBody = JSON.parse(fs.readFileSync(path.join(__dirname, 'avsearch.json'), 'utf8'));
const contentPageBody = JSON.parse(fs.readFileSync(path.join(__dirname, 'contentpage.json'), 'utf8'));

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function postGql(body, referer) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(GQL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': UA,
          Cookie: COOKIE,
          Origin: 'https://video.dmm.co.jp',
          Referer: referer,
        },
        body: JSON.stringify(body),
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      const js = await res.json();
      if (js.errors) throw new Error('GraphQL errors: ' + JSON.stringify(js.errors).slice(0, 300));
      return js;
    } catch (e) {
      if (attempt === 3) throw e;
      await sleep(800 * (attempt + 1) * 2);
    }
  }
}

/** One page of the newest-first AV list (sorted by DELIVERY_START_DATE). */
export async function fetchAvSearchPage(offset, limit = 120) {
  const variables = { ...avSearchBody.variables, offset, limit, hasFacet: false };
  const js = await postGql({ operationName: 'AvSearch', query: avSearchBody.query, variables }, 'https://video.dmm.co.jp/av/list/?sort=date');
  const result = js.data.legacySearchPPV.result;
  return { contents: result.contents, pageInfo: result.pageInfo };
}

/** Fetch the delivery list until items older than `minDateJst` (YYYY-MM-DD, JST). */
export async function fetchNewContents(minDateJst) {
  const all = [];
  let offset = 0;
  for (;;) {
    const { contents, pageInfo } = await fetchAvSearchPage(offset);
    all.push(...contents);
    const oldest = contents.length ? contents[contents.length - 1].deliveryStartAt.slice(0, 10) : '';
    if (!pageInfo.hasNext || contents.length < 120 || oldest < minDateJst) break;
    offset += 120;
    await sleep(350);
  }
  // Filter strictly: deliveryStartAt is JST ISO with +09:00 offset, so take the first 10 chars.
  return all.filter((c) => c.deliveryStartAt.slice(0, 10) >= minDateJst);
}

/** Fetch one content detail (description, genres, actresses, duration, ...). */
export async function fetchContentDetail(id) {
  const variables = { ...contentPageBody.variables, id };
  const js = await postGql({ operationName: 'ContentPageData', query: contentPageBody.query, variables }, `https://video.dmm.co.jp/av/content/?id=${id}`);
  return js.data.ppvContent;
}

/** Clean the marketing HTML of a description into readable plain Japanese text. */
export function cleanDescription(html) {
  if (!html) return '';
  let s = String(html);
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/p>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  s = s.replace(/●/g, '');
  s = s.replace(/[ \t]+/g, ' ');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s;
}

/** japaneseKeywords from DMM genres: drop format-only noise, keep at most `max`. */
const FORMAT_NOISE = new Set([
  'ハイビジョン', '4K', '8K', 'VR専用', '単体作品', '4時間以上作品', '16時間以上作品', '8時間以上作品',
  'ベスト', '総集編', 'セット商品', '独占配信', '配信限定', '限定配信', 'プレステージ', '規格宅配', 'ダウンロードエディション',
  '特典映像', '先行配信', '新作', '最新作', '準新作', 'おすすめ', '独占先行', '独占最新作', '期間限定', 'セール',
  'コスプレ', // keep as valid tag below; noise set is checked by exact name only
]);
export function genreKeywords(genres, max = 5) {
  const names = (genres || []).map((g) => g.name);
  const kept = names.filter((n) => !FORMAT_NOISE.has(n) || n === 'コスプレ');
  return kept.slice(0, max);
}

export const unique = (arr) => [...new Set(arr)];
