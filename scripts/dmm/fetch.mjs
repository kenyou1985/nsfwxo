// Fetch the newest DMM AV titles (default: last 3 JST days) with full detail.
// Usage: node scripts/dmm/fetch.mjs [days=3] [outFile=research/dmm/dmm-<today>.json]
// Output: research/dmm/dmm-<today>.json  (list + detail merged, cleaned description)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchNewContents, fetchContentDetail, cleanDescription, sleep } from './dmm-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const days = Number(process.argv[2] || 3);
const nowJst = new Date(Date.now() + 9 * 3600 * 1000);
const todayJst = nowJst.toISOString().slice(0, 10);
const minJst = new Date(nowJst.getTime() - (days - 1) * 86400 * 1000).toISOString().slice(0, 10);
const outFile = process.argv[3] || path.join(ROOT, 'research/dmm', `dmm-${todayJst}.json`);

console.log(`[dmm] window (JST): ${minJst} .. ${todayJst} (${days} days)`);
const list = await fetchNewContents(minJst);
console.log(`[dmm] list items: ${list.length}`);

// concurrency pool of 6
const items = [];
let idx = 0;
async function worker() {
  for (;;) {
    const i = idx++;
    if (i >= list.length) break;
    const c = list[i];
    try {
      const pc = await fetchContentDetail(c.id);
      const item = {
        id: pc.id,
        title: pc.title,
        description: cleanDescription(pc.description),
        descriptionRaw: pc.description || '',
        genres: (pc.genres || []).map((g) => ({ id: g.id, name: g.name })),
        actresses: (pc.actresses || []).map((a) => a.name),
        maker: pc.maker?.name || '',
        label: pc.label?.name || '',
        series: pc.series?.name || '',
        directors: (pc.directors || []).map((d) => d.name),
        durationSec: pc.duration || 0,
        releaseStatus: pc.releaseStatus || '',
        deliveryStartDate: pc.deliveryStartDate || '',
        makerReleasedAt: pc.makerReleasedAt || '',
        contentType: pc.contentType || '',
        deliveryStartAt: c.deliveryStartAt,
        contentTypeList: c.contentType,
        url: `https://video.dmm.co.jp/av/content/?id=${pc.id}`,
        packageImage: pc.packageImage?.largeUrl || pc.packageImage?.mediumUrl || '',
        sampleImages: (pc.sampleImages || []).slice(0, 10).map((s) => s.largeImageUrl || s.imageUrl).filter(Boolean),
        sampleMovie: pc.sample2DMovie?.highestMovieUrl || pc.sample2DMovie?.hlsMovieUrl || '',
        wishlistCount: pc.wishlistCount ?? null,
      };
      items.push(item);
      console.log(`  [${items.length}/${list.length}] ${item.id} ${item.releaseStatus} desc=${item.description.length} genres=${item.genres.length} ${item.title.slice(0, 28)}`);
    } catch (e) {
      console.error(`  FAILED ${c.id}: ${e.message}`);
    }
    await sleep(120);
  }
}
await Promise.all(Array.from({ length: 6 }, () => worker()));
items.sort((a, b) => (a.deliveryStartAt < b.deliveryStartAt ? 1 : -1));
fs.writeFileSync(outFile, JSON.stringify({ fetchedAt: new Date().toISOString(), window: { days, minJst, todayJst }, count: items.length, items }, null, 1));
console.log(`[dmm] saved ${items.length} items -> ${outFile}`);
