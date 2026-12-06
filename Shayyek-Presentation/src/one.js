const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('file:///home/user/-/Shayyek-Presentation/Shayyek-Presentation.html#4', { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2600);
await p.screenshot({ path: process.argv[2] }); await b.close(); })();
