// Captures the Breast lesson's illustrations and 3D views (light theme) as transparent PNGs for the PowerPoint version.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const A = __dirname + '/assets/';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1159, height: 830 }, deviceScaleFactor: 3, colorScheme: 'light', reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(180000);
  await p.goto('file:///home/user/-/lessons/breast-lesson.html#2'); await p.waitForTimeout(600);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await p.addStyleTag({ content: '.lbl3d,.hint,.seg3d,.modeTag,.dock,#prog{display:none!important} html,body,#viewport,.stage,.slide,.slide::after,.card,.v3d{background:transparent!important;border-color:transparent!important;box-shadow:none!important}' });
  const have = n => fs.existsSync(A + n + '.png');
  async function go(n, wait) { await p.evaluate(n => { location.hash = '#' + n; }, n); await p.waitForTimeout(wait || 2200); }
  async function shot(sel, name) { const el = await p.$('.slide.active ' + sel); const r = await el.boundingBox(); await p.screenshot({ path: A + name + '.png', omitBackground: true, clip: r }); console.log('ok', name); }
  async function pick(sel, wait) { await p.evaluate(s => document.querySelector('.slide.active ' + s).click(), sel); await p.waitForTimeout(wait || 6500); }
  const svgs = [[5, '.cyc:nth-child(1) > svg', 'cycle'], [5, '.cyc:nth-child(2) > svg', 'noncycle'], [16, '.lym svg', 'lymphedema'], [18, '.endart', 'ribbon']];
  for (const [n, sel, name] of svgs) { if (have(name)) continue; await go(n); await shot(sel, name); }
  if (!have('anatomy')) { await go(1, 6500); await shot('.v3d canvas', 'anatomy'); }
  if (!have('anat-lymph')) { await go(3, 4000); await pick('[data-group="lymph"] [data-v="5"]'); await shot('.v3d canvas', 'anat-lymph'); }
  await go(6, 4000);
  for (const v of [1, 2, 3, 4]) { if (have('lesion-' + v)) continue; await pick('[data-group="benign"] [data-v="' + v + '"]'); await shot('.v3d canvas', 'lesion-' + v); }
  await go(12, 4000);
  for (const v of [5, 0]) { if (have('lesion-' + v)) continue; await pick('[data-group="cancer"] [data-v="' + v + '"]'); await shot('.v3d canvas', 'lesion-' + v); }
  await go(15, 4000);
  for (const v of [1, 2, 3, 4]) { if (have('surg-' + v)) continue; await pick('[data-group="surg"] [data-v="' + v + '"]', 7000); await shot('.v3d canvas', 'surg-' + v); }
  await b.close();
})();
