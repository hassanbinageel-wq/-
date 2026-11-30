// Editable PowerPoint version of the Breast lesson (A4 landscape, light theme).
// Usage: NODE_PATH=<dir with pptxgenjs, sharp, react, react-dom, react-icons> node build_pptx.js [out.pptx]
// then: python3 fix_ppr.py out.pptx && python3 transitions.py out.pptx
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const fa = require("react-icons/fa6");
const gi = require("react-icons/gi");
const fs = require("fs");
const path = require("path");
const SKILL = fs.readdirSync("/root/.claude/skills/synced").map((d) => "/root/.claude/skills/synced/" + d + "/pptx").find((p) => fs.existsSync(p));
const { applyTheme } = require(SKILL + "/scripts/apply_theme.js");
const ASSETS = path.join(__dirname, "assets");
const OUT = process.argv[2] || path.join(__dirname, "..", "Breast.pptx");
const AUTHOR = "Dr. Ruqaiah Alhebshi";
const LESSON = "Breast";

const THEME = {
  name: "Breast Light", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "2C1A24", lt1: "FFFFFF", dk2: "563D4B", lt2: "FBF5F8", accent1: "D6336C", accent2: "AE3EC9", accent3: "E8590C", accent4: "7950C8", accent5: "12B886", accent6: "0C9A6E", hlink: "AE3EC9", folHlink: "7950C8" }
};
const HEX = THEME.colors;
const MUTED = "8A6C7C", LINE = "F0DCE6", AIR = "4DABF7", RED = "E03131", PUS = "E0A800", TUMOR = "7A2B48";
const TINT = { pink: "FCE6EF", red: "FDE8E8", orchid: "F6E7FA", orange: "FDEDE2", purple: "EFE9FB", green: "E3F7EF", air: "E6F3FD", yellow: "FCF3D6" };

const pres = new pptxgen();
pres.defineLayout({ name: "A4L", width: 11.69, height: 8.27 });
pres.layout = "A4L";
pres.title = LESSON;
pres.author = AUTHOR;
pres.subject = "Breast: anatomy, assessment, benign breast diseases, breast cancer, surgery and postoperative care";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const PART = { 1: C.accent1, 2: C.accent2, 3: C.accent3, 4: C.accent4 };
const PARTHEX = { 1: HEX.accent1, 2: HEX.accent2, 3: HEX.accent3, 4: HEX.accent4 };
const PARTTINT = { 1: TINT.pink, 2: TINT.orchid, 3: TINT.orange, 4: TINT.purple };
const W = 11.69, H = 8.27, M = 0.55;

pres.defineSlideMaster({
  title: "Content", background: { color: C.background2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.72, w: W - 2 * M, h: 0.75, fontSize: 32, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: LESSON + " · " + AUTHOR, options: { x: M, y: H - 0.42, w: 8, h: 0.26, fontSize: 10, color: MUTED, margin: 0 } } }
  ],
  slideNumber: { x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.26, fontSize: 10, color: MUTED, align: "right" }
});
pres.defineSlideMaster({
  title: "Section", background: { color: C.background1 },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.9, y: 3.0, w: 6.6, h: 1.6, fontSize: 44, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } }]
});
pres.defineSlideMaster({ title: "Cover", background: { color: C.background1 }, objects: [] });

/* ---------- helpers ---------- */
const cache = {};
async function asset(n) {
  if (!cache[n]) {
    const f = path.join(ASSETS, n + ".png");
    const { data, info } = await sharp(f).trim().png().toBuffer({ resolveWithObject: true });   // drop the empty margin around each capture
    cache[n] = { w: info.width, h: info.height, data: "image/png;base64," + data.toString("base64") };
  }
  return cache[n];
}
async function img(s, n, x, y, w, h, alt) {
  const a = await asset(n), r = Math.min(w / a.w, h / a.h), iw = a.w * r, ih = a.h * r;
  s.addImage({ data: a.data, x: x + (w - iw) / 2, y: y + (h - ih) / 2, w: iw, h: ih, altText: alt, objectName: "Illustration: " + alt });
}
const iconCache = {};
async function iconPng(I, hex) {
  const k = I.name + hex;
  if (!iconCache[k]) {
    const svg = renderToStaticMarkup(React.createElement(I, { size: 256, color: "#" + hex }));
    iconCache[k] = "image/png;base64," + (await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer()).toString("base64");
  }
  return iconCache[k];
}
async function icon(s, I, x, y, d, circleColor, alt) {   // icon in a coloured circle (the circle stays an editable shape)
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: circleColor }, line: { type: "none" }, objectName: "Icon circle" });
  const p = d * 0.25;
  s.addImage({ data: await iconPng(I, "FFFFFF"), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: alt || "icon", objectName: "Icon: " + (alt || "") });
}
function T(s, text, o) { s.addText(text, Object.assign({ isTextBox: true, margin: 0, fontSize: 16, color: C.text1, valign: "top" }, o)); }
function card(s, x, y, w, h, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.14, objectName: o.name || "Card", fill: { color: o.fill || "FFFFFF" }, line: { color: o.line || LINE, width: 0.75 },
    shadow: o.shadow === false ? undefined : { type: "outer", color: "8A1F4B", opacity: 0.1, blur: 8, offset: 2, angle: 90 } });
}
function tint(s, x, y, w, h, fill, name) { card(s, x, y, w, h, { fill, line: fill, shadow: false, name }); }
function rich(str, base = {}) {   // "plain **bold** plain"
  return str.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((p) => p.startsWith("**") ? { text: p.slice(2, -2), options: Object.assign({}, base, { bold: true }) } : { text: p, options: Object.assign({}, base) });
}
function bullets(s, items, x, y, w, h, o = {}) {
  const runs = [];
  items.forEach((t, i) => { const r = rich(t); r[0].options.bullet = true; r[r.length - 1].options.breakLine = i < items.length - 1; runs.push(...r); }); // fix_ppr.py drops the stray mid-paragraph pPr
  T(s, runs, Object.assign({ x, y, w, h, fontSize: 16, paraSpaceAfter: 7 }, o));
}
function pill(s, x, y, w, h, text, fill, color, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: h / 2, fill: { color: fill }, line: { type: "none" }, objectName: "Pill: " + text });
  T(s, text, { x, y, w, h, align: "center", valign: "middle", fontSize: o.fontSize || 13, bold: true, color });
}
function label(s, text, x, y, w, color) { T(s, text.toUpperCase(), { x, y, w: w || 5, h: 0.3, fontSize: 12, bold: true, color: color || MUTED, charSpacing: 2 }); }
let sec = "";
function section(title) { pres.addSection({ title }); sec = title; }
function content(part, eyebrow, title) {
  const s = pres.addSlide({ masterName: "Content", sectionTitle: sec });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y: 0.36, w: 0.42, h: 0.28, rectRadius: 0.06, fill: { color: PART[part] }, line: { type: "none" }, objectName: "Part number" });
  T(s, "0" + part, { x: M, y: 0.36, w: 0.42, h: 0.28, align: "center", valign: "middle", fontSize: 11, bold: true, color: C.background1 });
  T(s, eyebrow.toUpperCase(), { x: M + 0.55, y: 0.36, w: 7, h: 0.28, valign: "middle", fontSize: 12, bold: true, color: PART[part], charSpacing: 2 });
  s.addText(title, { placeholder: "title" });
  return s;
}
async function divider(part, name, sub, I) {
  const s = pres.addSlide({ masterName: "Section", sectionTitle: sec });
  T(s, "PART " + part, { x: 0.9, y: 2.5, w: 5, h: 0.45, fontSize: 18, bold: true, color: PART[part], charSpacing: 4 });
  s.addText(name, { placeholder: "title" });
  T(s, sub, { x: 0.9, y: 4.75, w: 6.2, h: 1.0, fontSize: 18, color: MUTED });
  s.addShape(pres.shapes.OVAL, { x: 7.75, y: 1.95, w: 3.6, h: 3.6, fill: { color: PARTTINT[part] }, line: { type: "none" }, objectName: "Halo" });
  s.addShape(pres.shapes.OVAL, { x: 8.35, y: 2.55, w: 2.4, h: 2.4, fill: { color: PART[part] }, line: { type: "none" }, objectName: "Icon circle" });
  s.addImage({ data: await iconPng(I, "FFFFFF"), x: 8.9, y: 3.1, w: 1.3, h: 1.3, altText: name, objectName: "Icon: " + name });
}
async function tile(s, x, y, w, h, I, text, colHex, fill, sub) {   // tinted tile: icon on top, centred label
  tint(s, x, y, w, h, fill, text);
  const d = 0.66;
  await icon(s, I, x + (w - d) / 2, y + h * 0.5 - d - 0.08, d, colHex, text);
  T(s, sub ? [{ text, options: { bold: true, breakLine: true } }, { text: sub, options: { italic: true, color: colHex, fontSize: 13 } }] : [{ text, options: { bold: true } }],
    { x: x + 0.1, y: y + h * 0.5 + 0.04, w: w - 0.2, h: h * 0.5 - 0.12, align: "center", valign: "top", fontSize: 16 });
}
async function row(s, x, y, w, h, I, text, colHex, fill, o = {}) {   // tinted row: icon left, label right
  tint(s, x, y, w, h, fill, text.replace(/\*\*/g, ""));
  const d = Math.min(0.5, h - 0.16);
  await icon(s, I, x + 0.14, y + (h - d) / 2, d, colHex, text.replace(/\*\*/g, ""));
  T(s, rich(text, { bold: o.bold !== false }), { x: x + 0.28 + d, y, w: w - d - 0.4, h, valign: "middle", fontSize: o.fontSize || 16 });
}
async function callout(s, x, y, w, h, I, colHex, fill, runs, fontSize) {
  tint(s, x, y, w, h, fill, "Callout");
  const d = Math.min(0.58, h - 0.2);
  await icon(s, I, x + 0.18, y + (h - d) / 2, d, colHex, "");
  T(s, runs, { x: x + 0.36 + d, y, w: w - d - 0.55, h, valign: "middle", fontSize: fontSize || 17 });
}
async function head(s, x, y, I, colHex, text, w) {   // card header: icon + heading
  await icon(s, I, x, y, 0.5, colHex, text);
  T(s, text, { x: x + 0.65, y, w: w || 4, h: 0.5, valign: "middle", fontSize: 19, bold: true, fontFace: "Cambria" });
}
async function presenter(s, x, y) {
  card(s, x, y, 4.6, 1.0, { name: "Presenter card" });
  await icon(s, fa.FaUserDoctor, x + 0.2, y + 0.2, 0.6, HEX.accent1, "Presenter");
  T(s, [{ text: "PRESENTED BY", options: { fontSize: 10, bold: true, color: MUTED, charSpacing: 2, breakLine: true } }, { text: AUTHOR, options: { fontSize: 19, bold: true, fontFace: "Cambria" } }],
    { x: x + 1.0, y, w: 3.5, h: 1.0, valign: "middle" });
}
const B = (t) => ({ text: t, options: { bold: true } }), P = (t) => ({ text: t });

(async () => {
  /* ================= COVER ================= */
  section("Anatomy and assessment");
  let s = pres.addSlide({ masterName: "Cover", sectionTitle: sec });
  s.addShape(pres.shapes.OVAL, { x: 5.9, y: 0.75, w: 6.6, h: 6.6, fill: { color: TINT.pink }, line: { type: "none" }, objectName: "Halo" });
  await img(s, "anatomy", 6.15, 1.0, 5.6, 6.1, "3D model of the breast: lobes, ducts, fat, nipple and lymph nodes");
  T(s, "SURGERY", { x: 0.75, y: 2.0, w: 4, h: 0.3, fontSize: 13, bold: true, color: C.accent1, charSpacing: 4 });
  T(s, "Breast", { x: 0.75, y: 2.4, w: 5.2, h: 1.5, fontSize: 80, bold: true, italic: true, fontFace: "Cambria", color: C.accent1, valign: "middle" });
  pill(s, 0.75, 4.15, 1.2, 0.36, "Anatomy", TINT.pink, HEX.accent1);
  pill(s, 2.05, 4.15, 1.85, 0.36, "Benign diseases", TINT.orchid, HEX.accent2);
  pill(s, 4.0, 4.15, 1.6, 0.36, "Breast cancer", TINT.orange, HEX.accent3);
  pill(s, 0.75, 4.6, 1.1, 0.36, "Surgery", TINT.purple, HEX.accent4);
  await presenter(s, 0.75, 5.4);

  /* ================= PART 1 ================= */
  s = content(1, "Anatomy and assessment", "Introduction");
  await callout(s, M, 1.7, W - 2 * M, 0.9, fa.FaNotesMedical, HEX.accent1, TINT.pink, [P("The breast is a "), B("glandular organ"), P(" located in the "), B("anterior chest wall"), P(".")], 19);
  label(s, "Main functions", M, 2.85);
  const fn = [[fa.FaBottleDroplet, "Milk production", HEX.accent1, TINT.pink], [fa.FaBaby, "Breastfeeding", HEX.accent2, TINT.orchid], [fa.FaVenus, "Secondary sexual characteristics", HEX.accent4, TINT.purple]];
  for (let i = 0; i < 3; i++) await row(s, M + i * 3.6, 3.2, 3.39, 1.1, fn[i][0], fn[i][1], fn[i][2], fn[i][3], { fontSize: 17 });
  card(s, M, 4.6, W - 2 * M, 2.9, { name: "Benign or malignant" });
  T(s, "Breast diseases may be", { x: M, y: 4.85, w: W - 2 * M, h: 0.5, align: "center", fontSize: 22, bold: true, fontFace: "Cambria" });
  tint(s, 2.45, 5.6, 2.9, 1.2, TINT.green, "Benign");
  await icon(s, fa.FaShieldHeart, 2.7, 5.9, 0.6, HEX.accent6, "Benign");
  T(s, "Benign", { x: 3.45, y: 5.6, w: 1.8, h: 1.2, valign: "middle", fontSize: 28, bold: true, fontFace: "Cambria", color: C.accent6 });
  T(s, "or", { x: 5.45, y: 5.6, w: 0.8, h: 1.2, align: "center", valign: "middle", fontSize: 20, italic: true, color: MUTED, fontFace: "Cambria" });
  tint(s, 6.35, 5.6, 3.1, 1.2, TINT.red, "Malignant");
  await icon(s, fa.FaTriangleExclamation, 6.6, 5.9, 0.6, RED, "Malignant");
  T(s, "Malignant", { x: 7.35, y: 5.6, w: 2.0, h: 1.2, valign: "middle", fontSize: 28, bold: true, fontFace: "Cambria", color: RED });

  s = content(1, "Anatomy and assessment", "Breast anatomy");
  card(s, M, 1.7, 5.1, 5.8, { name: "Anatomy model" });
  await img(s, "anatomy", M + 0.2, 1.85, 4.7, 4.8, "3D breast model");
  T(s, [{ text: "3D breast model ", options: { bold: true, color: C.accent1 } }, { text: "· lobes, ducts, fat, nipple", options: { color: MUTED } }], { x: M + 0.2, y: 6.75, w: 4.7, h: 0.5, align: "center", fontSize: 14 });
  label(s, "The breast consists of", 5.85, 1.7);
  const an = [[fa.FaCircleNodes, "**Glandular tissue** (lobes and lobules)", HEX.accent1, TINT.pink], [fa.FaCodeBranch, "**Lactiferous ducts**", HEX.accent2, TINT.orchid], [fa.FaDroplet, "**Fatty tissue**", HEX.accent3, TINT.orange],
    [fa.FaLink, "**Connective tissue**", HEX.accent4, TINT.purple], [fa.FaBullseye, "**Nipple and areola**", HEX.accent1, TINT.pink]];
  for (let i = 0; i < 5; i++) await row(s, 5.85, 2.05 + i * 0.66, 5.29, 0.56, an[i][0], an[i][1], an[i][2], an[i][3], { bold: false, fontSize: 16 });
  card(s, 5.85, 5.4, 5.29, 2.1, { name: "Lymphatic drainage" });
  await img(s, "anat-lymph", 5.95, 5.48, 1.6, 1.94, "Lymphatic drainage to the axillary and internal mammary nodes");
  T(s, "Lymphatic drainage", { x: 7.65, y: 5.55, w: 3.4, h: 0.45, fontSize: 19, bold: true, fontFace: "Cambria", color: C.accent5 });
  bullets(s, ["Mainly to **axillary lymph nodes**.", "Also to **internal mammary lymph nodes**."], 7.7, 6.05, 3.35, 1.3, { fontSize: 15.5 });

  s = content(1, "Anatomy and assessment", "Clinical assessment of breast diseases");
  card(s, M, 1.7, 6.3, 5.8, { name: "History taking" });
  T(s, "1", { x: M + 0.22, y: 1.82, w: 0.5, h: 0.6, fontSize: 30, bold: true, fontFace: "Cambria", color: C.accent1, valign: "middle" });
  T(s, "History taking", { x: M + 0.7, y: 1.82, w: 4, h: 0.6, fontSize: 21, bold: true, fontFace: "Cambria", valign: "middle" });
  const hx = [[fa.FaBolt, "Breast pain", RED, TINT.red], [fa.FaCircleDot, "Breast lump", HEX.accent2, TINT.orchid], [fa.FaDroplet, "Nipple discharge", HEX.accent3, TINT.orange],
    [fa.FaUpRightAndDownLeftFromCenter, "Changes in breast size or shape", HEX.accent4, TINT.purple], [fa.FaHandDots, "Skin changes", HEX.accent3, TINT.orange], [fa.FaPeopleRoof, "Family history of breast cancer", HEX.accent1, TINT.pink]];
  for (let i = 0; i < 6; i++) await tile(s, M + 0.22 + (i % 2) * 2.95, 2.6 + Math.floor(i / 2) * 1.6, 2.85, 1.5, hx[i][0], hx[i][1], hx[i][2], hx[i][3]);
  card(s, 7.04, 1.7, 4.1, 5.8, { name: "Physical examination" });
  T(s, "2", { x: 7.26, y: 1.82, w: 0.5, h: 0.6, fontSize: 30, bold: true, fontFace: "Cambria", color: C.accent4, valign: "middle" });
  T(s, "Physical examination", { x: 7.74, y: 1.82, w: 3.3, h: 0.6, fontSize: 21, bold: true, fontFace: "Cambria", valign: "middle" });
  const pe = [[fa.FaEye, "Inspection", HEX.accent4, TINT.purple], [fa.FaHand, "Palpation of both breasts", HEX.accent1, TINT.pink], [fa.FaCircleNodes, "Examination of axillary lymph nodes", HEX.accent5, TINT.green]];
  for (let i = 0; i < 3; i++) await row(s, 7.26, 2.75 + i * 1.5, 3.66, 1.3, pe[i][0], pe[i][1], pe[i][2], pe[i][3], { fontSize: 17 });

  /* ================= PART 2 ================= */
  section("Benign breast diseases");
  await divider(2, "Benign breast diseases", "Mastalgia · fibroadenoma · breast cysts · mastitis · breast abscess", fa.FaShieldHeart);

  s = content(2, "Benign breast diseases", "Breast pain (mastalgia)");
  await callout(s, M, 1.7, W - 2 * M, 0.8, fa.FaBolt, RED, TINT.red, [B("Mastalgia"), P(" is breast pain that may occur in "), B("one or both breasts"), P(".")], 18);
  const ms = [["cycle", "Cyclical mastalgia", HEX.accent1, ["Related to **menstruation**.", "Usually occurs **before menstruation**."]], ["noncycle", "Non-cyclical mastalgia", HEX.accent4, ["**Not related** to the menstrual cycle.", "May be associated with **cysts**, **infection** or other causes."]]];
  for (let i = 0; i < 2; i++) {
    const x = M + i * 3.6, w = 3.42;
    card(s, x, 2.7, w, 4.8, { name: ms[i][1] });
    T(s, ms[i][1], { x: x + 0.2, y: 2.82, w: w - 0.4, h: 0.5, fontSize: 19, bold: true, fontFace: "Cambria", color: ms[i][2], valign: "middle" });
    await img(s, ms[i][0], x + 0.3, 3.4, w - 0.6, 2.0, ms[i][1]);
    bullets(s, ms[i][3], x + 0.22, 5.55, w - 0.4, 1.85, { fontSize: 15.5 });
  }
  card(s, 7.75, 2.7, 3.39, 4.8, { name: "Management" });
  await head(s, 7.95, 2.85, fa.FaShieldHeart, HEX.accent6, "Management", 2.6);
  const mm = [[fa.FaComments, "Reassurance", HEX.accent4, TINT.purple], [fa.FaHeart, "Supportive bra", HEX.accent1, TINT.pink], [fa.FaPills, "Analgesics", HEX.accent3, TINT.orange], [fa.FaMagnifyingGlass, "Investigate persistent or suspicious symptoms", RED, TINT.red]];
  for (let i = 0; i < 4; i++) await row(s, 7.95, 3.55 + i * 0.95, 2.99, 0.85, mm[i][0], mm[i][1], mm[i][2], mm[i][3], { fontSize: 14.5 });

  s = content(2, "Benign breast diseases", "Benign breast diseases");
  T(s, "Common benign breast conditions include:", { x: M, y: 1.62, w: 8, h: 0.4, fontSize: 17, color: C.text2 });
  const bd = [["lesion-1", "Fibroadenoma", HEX.accent4, TINT.purple], ["lesion-2", "Breast cysts", AIR, TINT.air], [null, "Fibrocystic changes", HEX.accent3, TINT.orange], ["lesion-3", "Mastitis", RED, TINT.red], ["lesion-4", "Breast abscess", PUS, TINT.yellow]];
  for (let i = 0; i < 5; i++) {
    const x = M + i * 2.142, w = 2.02;
    card(s, x, 2.15, w, 4.1, { name: bd[i][1] });
    if (bd[i][0]) await img(s, bd[i][0], x + 0.12, 2.3, w - 0.24, 2.6, "3D breast: " + bd[i][1]);
    else { await icon(s, fa.FaCircleNodes, x + 0.56, 3.0, 0.9, bd[i][2], bd[i][1]); }
    pill(s, x + 0.12, 5.2, w - 0.24, 0.5, bd[i][1], bd[i][3], bd[i][2], { fontSize: 14 });
  }
  await callout(s, M, 6.5, W - 2 * M, 1.0, fa.FaShieldHeart, HEX.accent6, TINT.green, [P("Most benign breast conditions are "), B("not cancerous"), P(".")], 19);

  async function disease(title, def, defIcon, col, tintC, imgName, imgAlt, imgRight, build) {
    const s = content(2, "Benign breast diseases", title);
    await callout(s, M, 1.7, W - 2 * M, 0.8, defIcon, col, tintC, def, 17.5);
    const ix = imgRight ? 7.34 : M, cx = imgRight ? M : 4.44;
    card(s, ix, 2.7, 3.8, 4.8, { name: title + " model" });
    await img(s, imgName, ix + 0.15, 2.85, 3.5, 4.5, imgAlt);
    await build(s, cx, 2.7, 6.7);
    return s;
  }
  await disease("Fibroadenoma", [P("A "), B("common benign breast tumor"), P(", especially in "), B("young women"), P(".")], fa.FaNotesMedical, HEX.accent4, TINT.purple, "lesion-1", "3D breast with a smooth, firm, mobile fibroadenoma", false, async (s, x, y, w) => {
    card(s, x, y, w, 2.3, { name: "Clinical features" });
    await head(s, x + 0.2, y + 0.15, fa.FaMagnifyingGlass, HEX.accent4, "Clinical features");
    T(s, [{ text: "15–35 ", options: { fontSize: 30, bold: true, color: C.accent4, fontFace: "Cambria" } }, { text: "years · usual age", options: { fontSize: 13, color: MUTED } }], { x: x + 0.25, y: y + 0.75, w: 3.2, h: 0.55, valign: "middle" });
    bullets(s, ["**Painless** breast lump.", "**Well-defined** margins."], x + 0.25, y + 1.35, 3.1, 0.9, { fontSize: 15.5 });
    bullets(s, ["**Smooth, firm** and **mobile**."], x + 3.45, y + 1.35, 3.1, 0.9, { fontSize: 15.5 });
    card(s, x, y + 2.5, 3.25, 2.3, { name: "Diagnosis" });
    await head(s, x + 0.2, y + 2.65, fa.FaMagnifyingGlass, HEX.accent2, "Diagnosis", 2.3);
    bullets(s, ["Clinical examination.", "Breast ultrasound.", "Biopsy when indicated."], x + 0.25, y + 3.3, 2.9, 1.4, { fontSize: 15 });
    card(s, x + 3.45, y + 2.5, 3.25, 2.3, { name: "Management" });
    await head(s, x + 3.65, y + 2.65, fa.FaShieldHeart, HEX.accent6, "Management", 2.3);
    bullets(s, ["**Observation** in selected cases.", "**Surgical excision** if large, growing or suspicious."], x + 3.7, y + 3.3, 2.9, 1.4, { fontSize: 14.5 });
  });
  await disease("Breast cysts", [P("Breast cysts are "), B("fluid-filled sacs"), P(" within the breast tissue.")], fa.FaDroplet, AIR, TINT.air, "lesion-2", "3D breast with a fluid-filled cyst", true, async (s, x, y, w) => {
    card(s, x, y, w, 1.75, { name: "Clinical features" });
    await head(s, x + 0.2, y + 0.12, fa.FaMagnifyingGlass, AIR, "Clinical features");
    T(s, [{ text: "35–50 ", options: { fontSize: 28, bold: true, color: AIR, fontFace: "Cambria" } }, { text: "years · usual age", options: { fontSize: 13, color: MUTED } }], { x: x + 0.25, y: y + 0.7, w: 2.9, h: 0.9, valign: "middle" });
    bullets(s, ["May cause **breast pain**.", "**Smooth, round** and **mobile** lump."], x + 3.2, y + 0.72, 3.4, 0.95, { fontSize: 15 });
    card(s, x, y + 1.9, w, 1.1, { name: "Diagnosis" });
    await icon(s, fa.FaMagnifyingGlass, x + 0.2, y + 2.17, 0.5, HEX.accent2, "Diagnosis");
    T(s, [B("Ultrasound"), P(" is the preferred initial imaging test in "), B("younger women"), P(".")], { x: x + 0.85, y: y + 1.9, w: w - 1.0, h: 1.1, valign: "middle", fontSize: 16 });
    card(s, x, y + 3.15, w, 1.65, { name: "Management" });
    await head(s, x + 0.2, y + 3.25, fa.FaShieldHeart, HEX.accent6, "Management");
    const cm = [["Observation", "if simple and asymptomatic"], ["Aspiration", "if painful or symptomatic"], ["Further investigation", "if suspicious"]];
    for (let i = 0; i < 3; i++) { const bx = x + 0.2 + i * 2.13; tint(s, bx, y + 3.85, 2.03, 0.85, TINT.green, cm[i][0]); T(s, [{ text: cm[i][0], options: { bold: true, breakLine: true } }, { text: cm[i][1], options: { fontSize: 12.5, color: C.text2 } }], { x: bx + 0.12, y: y + 3.85, w: 1.85, h: 0.85, valign: "middle", fontSize: 14.5 }); }
  });
  await disease("Mastitis", [P("Mastitis is "), B("inflammation of breast tissue"), P(", commonly associated with "), B("breastfeeding"), P(".")], fa.FaFire, RED, TINT.red, "lesion-3", "3D breast with mastitis: redness and swelling", false, async (s, x, y, w) => {
    card(s, x, y, 3.25, 1.95, { name: "Causes" });
    await head(s, x + 0.2, y + 0.12, fa.FaMagnifyingGlass, HEX.accent3, "Causes", 2.3);
    bullets(s, ["Milk stasis.", "Bacterial infection.", "Nipple cracks."], x + 0.25, y + 0.72, 2.9, 1.2, { fontSize: 15, paraSpaceAfter: 3 });
    card(s, x + 3.45, y, 3.25, 1.95, { name: "Common organism" });
    await head(s, x + 3.65, y + 0.12, fa.FaBacterium, HEX.accent3, "Common organism", 2.4);
    T(s, "Staphylococcus aureus", { x: x + 3.65, y: y + 0.85, w: 2.9, h: 0.8, valign: "middle", fontSize: 18, bold: true, italic: true });
    card(s, x, y + 2.1, w, 1.2, { name: "Clinical features" });
    await head(s, x + 0.2, y + 2.2, fa.FaFire, RED, "Clinical features");
    const cf = [["Breast pain and tenderness", 2.35], ["Redness and swelling", 1.95], ["Fever", .75], ["Malaise", .95]];
    let px = x + 0.2; for (const [t, pw] of cf) { pill(s, px, y + 2.78, pw, 0.38, t, TINT.red, RED, { fontSize: 13 }); px += pw + 0.1; }
    card(s, x, y + 3.45, w, 1.35, { name: "Management" });
    await head(s, x + 0.2, y + 3.52, fa.FaShieldHeart, HEX.accent6, "Management");
    bullets(s, ["**Antibiotics** when bacterial infection is suspected.  **Analgesics**.", "**Continue breastfeeding** or milk expression when possible."], x + 0.25, y + 4.05, w - 0.4, 0.75, { fontSize: 14.5, paraSpaceAfter: 2 });
  });
  await disease("Breast abscess", [P("A breast abscess is a "), B("localized collection of pus"), P(" in breast tissue.")], fa.FaBullseye, PUS, TINT.yellow, "lesion-4", "3D breast with an abscess: pus with inflamed wall", true, async (s, x, y, w) => {
    card(s, x, y, 3.6, 2.0, { name: "Clinical features" });
    await head(s, x + 0.2, y + 0.12, fa.FaFire, RED, "Clinical features", 2.7);
    bullets(s, ["Severe **localized pain**.", "**Redness** and **swelling**.", "**Fever**.  **Fluctuant** mass."], x + 0.25, y + 0.7, 3.25, 1.25, { fontSize: 14.5, paraSpaceAfter: 2 });
    card(s, x + 3.75, y, 2.95, 2.0, { name: "Diagnosis" });
    await head(s, x + 3.95, y + 0.12, fa.FaMagnifyingGlass, HEX.accent2, "Diagnosis", 2.0);
    bullets(s, ["Clinical examination.", "Breast ultrasound."], x + 4.0, y + 0.72, 2.6, 1.2, { fontSize: 14.5 });
    card(s, x, y + 2.15, w, 1.65, { name: "Management" });
    await head(s, x + 0.2, y + 2.22, fa.FaShieldHeart, HEX.accent6, "Management");
    T(s, [{ text: "Drainage", options: { bold: true, bullet: true } }, { text: " (needle aspiration or surgical drainage when needed).", options: { breakLine: true } }, { text: "Antibiotics", options: { bold: true, bullet: true } }, { text: ".  ", options: {} }, { text: "Pain management", options: { bold: true } }, { text: "." }],
      { x: x + 0.25, y: y + 2.78, w: w - 0.4, h: 0.95, fontSize: 15, paraSpaceAfter: 4 });
    await callout(s, x, y + 3.95, w, 0.85, fa.FaTriangleExclamation, RED, TINT.red, [B("Important: "), P("an untreated breast abscess may lead to complications such as "), B("spreading infection"), P(".")], 14.5);
  });

  /* ================= PART 3 ================= */
  section("Breast cancer");
  await divider(3, "Breast cancer", "Risk factors · clinical features · diagnosis · screening", fa.FaRibbon);

  s = content(3, "Breast cancer", "Breast cancer");
  await callout(s, M, 1.7, 6.0, 1.0, fa.FaNotesMedical, HEX.accent3, TINT.orange, [P("Breast cancer is a "), B("malignant tumor"), P(" that develops from "), B("breast cells"), P(".")], 17);
  await callout(s, 6.74, 1.7, 4.4, 1.0, fa.FaRibbon, HEX.accent1, TINT.pink, [P("One of the "), B("most common cancers"), P(" in women.")], 16.5);
  label(s, "Risk factors", M, 2.95);
  const rf = [[fa.FaHourglassHalf, "Increasing age", HEX.accent4, TINT.purple], [fa.FaPeopleRoof, "Family history", HEX.accent1, TINT.pink], [fa.FaDna, "BRCA1 and BRCA2 mutations", HEX.accent2, TINT.orchid],
    [fa.FaRepeat, "Previous breast cancer", HEX.accent3, TINT.orange], [fa.FaWeightScale, "Obesity", HEX.accent3, TINT.orange, "particularly after menopause"], [fa.FaFlask, "Prolonged estrogen exposure", RED, TINT.red]];
  for (let i = 0; i < 6; i++) await tile(s, M + (i % 3) * 3.6, 3.3 + Math.floor(i / 3) * 2.15, 3.42, 2.03, rf[i][0], rf[i][1], rf[i][2], rf[i][3], rf[i][4]);

  s = content(3, "Breast cancer", "Clinical features of breast cancer");
  card(s, M, 1.7, 5.3, 5.8, { name: "Breast cancer model" });
  await img(s, "lesion-0", M + 0.1, 1.9, 2.5, 4.4, "3D breast: normal");
  await img(s, "lesion-5", M + 2.7, 1.9, 2.5, 4.4, "3D breast: hard irregular lump, skin dimpling, nipple retraction, enlarged axillary node");
  pill(s, M + 0.5, 6.6, 1.7, 0.42, "Normal", TINT.green, HEX.accent6);
  pill(s, M + 3.1, 6.6, 1.7, 0.42, "Breast cancer", TINT.orange, HEX.accent3);
  card(s, 6.04, 1.7, 5.1, 4.55, { name: "Warning signs" });
  await head(s, 6.24, 1.85, fa.FaTriangleExclamation, HEX.accent3, "Common warning signs");
  const ws = ["**Hard, irregular** breast lump.", "Usually **painless** lump.", "**Skin dimpling**.", "**Nipple retraction**.", "**Bloody** nipple discharge.", "Changes in **breast shape**.", "**Enlarged axillary** lymph nodes."];
  for (let i = 0; i < 7; i++) {
    const y = 2.5 + i * 0.52;
    s.addShape(pres.shapes.OVAL, { x: 6.3, y: y + 0.06, w: 0.36, h: 0.36, fill: { color: C.accent3 }, line: { type: "none" }, objectName: "Sign number" });
    T(s, String(i + 1), { x: 6.3, y: y + 0.06, w: 0.36, h: 0.36, align: "center", valign: "middle", fontSize: 12, bold: true, color: C.background1 });
    T(s, rich(ws[i]), { x: 6.82, y, w: 4.15, h: 0.48, valign: "middle", fontSize: 16 });
  }
  await callout(s, 6.04, 6.45, 5.1, 1.05, fa.FaTriangleExclamation, RED, TINT.red, [B("Important: "), P("a "), B("painless breast lump"), P(" should "), B("never be ignored"), P(".")], 15.5);

  s = content(3, "Breast cancer", "Diagnosis of breast cancer");
  T(s, "The triple assessment approach includes:", { x: M, y: 1.62, w: 8, h: 0.4, fontSize: 17, color: C.text2 });
  const tr = [["1", "Clinical examination", "Breast and axillary examination.", fa.FaHand, HEX.accent1, TINT.pink], ["2", "Imaging", "Mammography.\nBreast ultrasound.", fa.FaXRay, HEX.accent4, TINT.purple], ["3", "Tissue diagnosis", "Core needle biopsy.", fa.FaSyringe, HEX.accent2, TINT.orchid]];
  for (let i = 0; i < 3; i++) {
    const x = M + i * 3.6, w = 3.39;
    card(s, x, 2.15, w, 3.55, { name: tr[i][1] });
    T(s, tr[i][0], { x: x + 0.2, y: 2.22, w: 0.6, h: 0.7, fontSize: 36, bold: true, fontFace: "Cambria", color: tr[i][4] });
    await icon(s, tr[i][3], x + (w - 0.9) / 2, 2.6, 0.9, tr[i][4], tr[i][1]);
    T(s, tr[i][1], { x: x + 0.15, y: 3.65, w: w - 0.3, h: 0.55, align: "center", valign: "middle", fontSize: 22, bold: true, fontFace: "Cambria" });
    T(s, tr[i][2], { x: x + 0.2, y: 4.25, w: w - 0.4, h: 1.25, align: "center", valign: "top", fontSize: 17 });
    s.addShape(pres.shapes.LINE, { x: x + w / 2, y: 5.7, w: 0, h: 0.5, line: { color: tr[i][4], width: 2 }, objectName: "Connector" });
  }
  s.addShape(pres.shapes.LINE, { x: M + 3.39 / 2, y: 6.2, w: 7.2, h: 0, line: { color: "D9B3C6", width: 2 }, objectName: "Connector" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 2.35, y: 6.45, w: 7.0, h: 0.85, rectRadius: 0.42, fill: { color: C.accent2 }, line: { type: "none" }, objectName: "Confirms diagnosis" });
  s.addImage({ data: await iconPng(fa.FaMicroscope, "FFFFFF"), x: 2.65, y: 6.6, w: 0.55, h: 0.55, altText: "Microscope", objectName: "Icon: microscope" });
  T(s, [B("Histopathological examination"), P(" confirms the diagnosis.")], { x: 3.35, y: 6.45, w: 5.9, h: 0.85, valign: "middle", fontSize: 18, color: C.background1 });

  s = content(3, "Breast cancer", "Breast cancer screening");
  await callout(s, M, 1.7, W - 2 * M, 0.9, fa.FaBinoculars, HEX.accent2, TINT.orchid, [P("Screening aims to detect breast cancer "), B("before symptoms appear"), P(".")], 19);
  label(s, "Methods include", M, 2.85);
  const sm = [[fa.FaXRay, "Mammography", "", HEX.accent2, TINT.orchid], [fa.FaRibbon, "Breast awareness", "", HEX.accent1, TINT.pink], [fa.FaHand, "Clinical breast examination", "in selected settings", HEX.accent4, TINT.purple]];
  for (let i = 0; i < 3; i++) {
    const x = M + i * 3.6, w = 3.39;
    card(s, x, 3.2, w, 2.95, { name: sm[i][1] });
    await icon(s, sm[i][0], x + (w - 0.95) / 2, 3.5, 0.95, sm[i][3], sm[i][1]);
    T(s, sm[i][2] ? [{ text: sm[i][1], options: { bold: true, breakLine: true } }, { text: sm[i][2], options: { fontSize: 14, italic: true, color: sm[i][3], bold: false } }] : [{ text: sm[i][1], options: { bold: true } }],
      { x: x + 0.15, y: 4.65, w: w - 0.3, h: 1.3, align: "center", valign: "middle", fontSize: 21, fontFace: "Cambria" });
  }
  await callout(s, M, 6.4, W - 2 * M, 1.1, fa.FaPeopleRoof, HEX.accent4, TINT.purple, [P("Women with a "), B("strong family history"), P(" may need "), B("earlier risk assessment"), P(" and "), B("individualized screening"), P(".")], 17);

  /* ================= PART 4 ================= */
  section("Surgery and care");
  await divider(4, "Surgery and care", "Surgical management · complications of breast surgery · postoperative care", fa.FaUserDoctor);

  s = content(4, "Surgery and care", "Surgical management of breast cancer");
  T(s, "Common surgical procedures:", { x: M, y: 1.62, w: 8, h: 0.4, fontSize: 17, color: C.text2 });
  const sp = [["surg-1", "1 · Breast-conserving surgery (lumpectomy)", HEX.accent4, TINT.purple, ["Removal of the tumor with a **margin of normal tissue**.", "**Preserves most** of the breast.", "Usually followed by **radiotherapy**."]],
    ["surg-2", "2 · Mastectomy", HEX.accent2, TINT.orchid, ["Removal of the **entire breast**."]],
    ["surg-3", "3 · Axillary lymph node surgery", HEX.accent5, TINT.green, ["**Sentinel lymph node biopsy**.", "**Axillary lymph node dissection** when indicated."]]];
  for (let i = 0; i < 3; i++) {
    const x = M + i * 3.6, w = 3.39;
    card(s, x, 2.1, w, 5.4, { name: sp[i][1] });
    tint(s, x + 0.15, 2.25, w - 0.3, 0.75, sp[i][3], sp[i][1]);
    T(s, sp[i][1], { x: x + 0.25, y: 2.25, w: w - 0.5, h: 0.75, align: "center", valign: "middle", fontSize: 16, bold: true, color: sp[i][2] });
    await img(s, sp[i][0], x + 0.35, 3.1, w - 0.7, 2.35, "3D breast: " + sp[i][1]);
    bullets(s, sp[i][4], x + 0.22, 5.55, w - 0.4, 1.85, { fontSize: 14.5, paraSpaceAfter: 4 });
  }

  s = content(4, "Surgery and care", "Complications of breast surgery");
  T(s, "Possible complications include:", { x: M, y: 1.62, w: 8, h: 0.4, fontSize: 17, color: C.text2 });
  const cx = [[fa.FaDroplet, "Bleeding", RED, TINT.red], [fa.FaBacterium, "Wound infection", HEX.accent3, TINT.orange], [fa.FaCircle, "Seroma formation", AIR, TINT.air], [fa.FaCircleHalfStroke, "Hematoma", HEX.accent2, TINT.orchid],
    [fa.FaPersonArrowUpFromLine || fa.FaPerson, "Shoulder stiffness", HEX.accent4, TINT.purple], [fa.FaBolt, "Pain and altered sensation", HEX.accent3, TINT.orange], [fa.FaHandHoldingMedical, "Lymphedema after axillary surgery", HEX.accent5, TINT.green]];
  for (let i = 0; i < 7; i++) await row(s, M + (i % 2) * 3.4, 2.15 + Math.floor(i / 2) * 1.35, i === 6 ? 6.68 : 3.28, 1.2, cx[i][0], cx[i][1], cx[i][2], cx[i][3], { fontSize: 17 });
  card(s, 7.45, 2.15, 3.69, 5.35, { name: "Lymphedema" });
  T(s, [{ text: "Lymphedema", options: { bold: true, color: C.accent5, fontSize: 22, fontFace: "Cambria", breakLine: true } }, { text: "after axillary surgery", options: { color: MUTED, fontSize: 14 } }], { x: 7.6, y: 2.3, w: 3.4, h: 0.85, align: "center", valign: "middle" });
  await img(s, "lymphedema", 7.75, 3.25, 3.1, 4.05, "Swollen arm on the operated side compared with the other arm");

  s = content(4, "Surgery and care", "Postoperative nursing and medical care");
  card(s, M, 1.7, 5.9, 5.8, { name: "Monitoring" });
  await head(s, M + 0.22, 1.88, fa.FaUserNurse, HEX.accent4, "The physician assistant should monitor", 5);
  const mo = [[fa.FaHeartPulse, "Vital signs", RED, TINT.red], [fa.FaBandage, "Surgical wound", HEX.accent2, TINT.orchid], [fa.FaDroplet, "Drainage amount and color", AIR, TINT.air],
    [fa.FaBacterium, "Signs of infection", HEX.accent3, TINT.orange], [fa.FaGaugeSimple, "Pain level", HEX.accent4, TINT.purple], [fa.FaHand, "Arm movement", HEX.accent5, TINT.green]];
  for (let i = 0; i < 6; i++) await row(s, M + 0.22 + (i % 2) * 2.78, 2.7 + Math.floor(i / 2) * 1.55, 2.68, 1.4, mo[i][0], mo[i][1], mo[i][2], mo[i][3], { fontSize: 16 });
  card(s, 6.64, 1.7, 4.5, 5.8, { name: "Patient education" });
  await head(s, 6.84, 1.88, fa.FaComments, HEX.accent1, "Patient education");
  const pe2 = ["Keep the wound **clean and dry** according to instructions.", "Take **prescribed medications**.", "Attend **follow-up appointments**.", "Report **fever**, increasing **redness** or **swelling**."];
  for (let i = 0; i < 4; i++) {
    const y = 2.75 + i * 1.12;
    s.addShape(pres.shapes.OVAL, { x: 6.86, y: y + 0.15, w: 0.46, h: 0.46, fill: { color: C.accent1 }, line: { type: "none" }, objectName: "Step number" });
    T(s, String(i + 1), { x: 6.86, y: y + 0.15, w: 0.46, h: 0.46, align: "center", valign: "middle", fontSize: 15, bold: true, color: C.background1 });
    T(s, rich(pe2[i]), { x: 7.5, y, w: 3.5, h: 0.95, valign: "middle", fontSize: 16.5 });
  }

  /* ================= END ================= */
  s = pres.addSlide({ masterName: "Cover", sectionTitle: sec });
  await img(s, "ribbon", 5.0, 0.9, 1.7, 2.2, "Breast cancer awareness ribbon");
  T(s, "Thank you", { x: 1, y: 3.2, w: W - 2, h: 1.3, align: "center", valign: "middle", fontSize: 66, bold: true, italic: true, fontFace: "Cambria", color: C.accent1 });
  T(s, LESSON, { x: 1, y: 4.5, w: W - 2, h: 0.5, align: "center", fontSize: 20, color: MUTED });
  await presenter(s, 3.55, 5.35);

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("Wrote " + OUT);
})().catch((e) => { console.error(e); process.exit(1); });
