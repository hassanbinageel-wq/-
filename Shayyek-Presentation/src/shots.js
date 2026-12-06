const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file:///home/user/-/Shayyek-Presentation/Shayyek-Presentation.html', { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const n = await p.evaluate(() => document.querySelectorAll('.slide').length);
  for (let i = 0; i < n; i++) {
    await p.waitForTimeout(i === 7 ? 5200 : 2600);
    await p.screenshot({ path: `${out}/s${String(i + 1).padStart(2, '0')}.png` });
    await p.keyboard.press('ArrowLeft');
    await p.waitForTimeout(500);
  }
  console.log('slides', n, 'errors', JSON.stringify(errors));
  await b.close();
})();
