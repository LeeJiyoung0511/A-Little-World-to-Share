/**
 * 네이버 클립 프로필의 공개 영상 목록을 수집합니다 (Playwright 필요: npm i -D playwright && npx playwright install chromium).
 * 사용: node scripts/fetch-naver-clips.cjs aligo_sifum
 * 결과: scripts/naver-clips.raw.json  →  다음 단계: node scripts/import-naver-clips.mjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const clipId = process.argv[2] || 'aligo_sifum';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 1000 } });
  const cards = new Map();
  p.on('response', async (r) => {
    if (!r.url().includes('creatorhub-api.naver.com') || !r.url().includes('/feed/content')) return;
    try {
      const body = (await r.json()).body || {};
      for (const c of body.cards || []) if (c.content?.mediaId) cards.set(c.content.mediaId, c.content);
    } catch { /* ignore */ }
  });
  await p.goto(`https://clip.naver.com/@${clipId}?tab=all&filter=all`, { waitUntil: 'networkidle', timeout: 60000 });
  let last = -1;
  for (let i = 0; i < 40 && cards.size !== last; i++) { last = cards.size; await p.mouse.wheel(0, 4000); await p.waitForTimeout(1500); }
  const total = await p.evaluate(() => document.body.innerText.match(/콘텐츠\s*(\d+)/)?.[1]);
  const out = [...cards.values()].map((c) => ({
    mediaId: c.mediaId, publishedAt: c.publishedTime, description: c.description, thumbnail: c.thumbnailImageUrl,
    width: c.videoQuality?.width, height: c.videoQuality?.height, duration: c.videoQuality?.duration,
    places: (c.stickers || []).filter((s) => String(s.type).startsWith('place')).map((s) => ({
      naverPlaceId: s.placeId, name: s.title, address: s.address, categories: s.categories, lat: s.coordinates?.latitude, lng: s.coordinates?.longitude,
    })),
  }));
  fs.writeFileSync(__dirname + '/naver-clips.raw.json', JSON.stringify(out, null, 1));
  console.log(`수집 ${out.length}개 (프로필 표시 콘텐츠 수: ${total ?? '?'})`);
  await b.close();
})();
