// Renders the share-card image (public/og.png, 1200×630) and the app icons (public/icons/) in headless Chrome.
//   npm run og:image          (needs Chrome; set CHROME_PATH if it is not in the usual place)
// Commit the PNGs: the page has no build step.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((path) => path && existsSync(path));
if (!CHROME) { console.error("Chrome not found: set CHROME_PATH"); process.exit(2); }

const ICON = readFileSync(`${PUBLIC}icon.svg`, "utf8");
const page = (body, css) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0}${css}</style>${body}`;

// a maskable icon keeps its content inside the middle 80 %: same red square, the letter smaller
const MASKABLE = ICON.replace('rx="14"', 'rx="0"').replace('font-size="40"', 'font-size="30"').replace('y="45"', 'y="42.5"');

const OG = page(`
<div class="card">
  <div class="head">${ICON}<div><h1>Vietify</h1><p class="name">Bản đồ âm cho người Việt học ngoại ngữ</p></div></div>
  <table>
    <tr><td class="word" rowspan="3">think</td><td class="step">① Thuần Việt</td><td class="out">thinh-cơ</td></tr>
    <tr><td class="step">② Sát âm</td><td class="out">θinh-k</td></tr>
    <tr><td class="step">③ IPA</td><td class="out ipa">θɪŋk</td></tr>
  </table>
  <p class="pit">⚠️ Người Việt hay đọc <i>think</i> thành “thinh”, “xinh”</p>
  <p class="flags">🇬🇧 🇺🇸 🇫🇷 🇩🇪 🇪🇸 🇲🇽 🇷🇺 🇨🇳 🇯🇵 🇰🇷</p>
</div>`, `
  body{width:1200px;height:630px;background:#faf7f2;font-family:"Noto Sans","DejaVu Sans",sans-serif;color:#2b2620}
  .card{box-sizing:border-box;width:1200px;height:630px;padding:56px 72px}
  .head{display:flex;align-items:center;gap:28px}
  .head svg{width:112px;height:112px}
  h1{margin:0;font-size:72px;color:#b8332a;letter-spacing:-1px}
  .name{margin:4px 0 0;font-size:34px;color:#6b645a}
  table{margin-top:40px;border-collapse:collapse;font-size:38px}
  td{padding:6px 24px 6px 0}
  .word{font-size:64px;font-weight:700;padding-right:48px;vertical-align:middle}
  .step{color:#6b645a;font-size:30px}
  .out{font-weight:700}
  .ipa{font-family:"Noto Sans","Charis SIL","DejaVu Sans",sans-serif}
  .pit{margin:30px 0 0;font-size:30px;color:#8a2b22}
  .flags{margin:22px 0 0;font-size:40px;letter-spacing:4px}`);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
async function shoot(html, size, file, transparent = true) {
  const tab = await browser.newPage();
  await tab.setViewport({ width: size[0], height: size[1] });
  await tab.setContent(html, { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: file, clip: { x: 0, y: 0, width: size[0], height: size[1] }, omitBackground: transparent });
  await tab.close();
  console.log(`${file.slice(PUBLIC.length)} ${size.join("×")}`);
}

mkdirSync(`${PUBLIC}icons`, { recursive: true });
const square = (svg, px) => page(svg, `svg{display:block;width:${px}px;height:${px}px}`);
await shoot(OG, [1200, 630], `${PUBLIC}og.png`, false);
for (const px of [192, 512]) await shoot(square(ICON, px), [px, px], `${PUBLIC}icons/icon-${px}.png`);
await shoot(square(MASKABLE, 512), [512, 512], `${PUBLIC}icons/maskable-512.png`);
await shoot(square(MASKABLE, 180), [180, 180], `${PUBLIC}icons/apple-touch-icon.png`);
await browser.close();
