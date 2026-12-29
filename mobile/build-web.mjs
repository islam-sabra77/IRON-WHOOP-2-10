// Copies IRON's screens into mobile/www, which `cap sync` puts inside the iPhone app.
// The app uses the same files as trainiron.com. Only what the app can't or shouldn't use changes here:
// fonts come from inside the app, the website-only parts (offline worker, install tags, reports page) stay out,
// and the security policy allows only IRON's own server, its video page and YouTube's thumbnails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..'), out = path.join(here, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
for (const dir of ['js', 'css', 'img']) fs.cpSync(path.join(root, dir), path.join(out, dir), { recursive: true });
fs.copyFileSync(path.join(root, 'icon-512.png'), path.join(out, 'icon-512.png'));

// ---------- fonts ----------
const font = (family, pkg, file, extra, range) => {
  fs.copyFileSync(path.join(here, 'node_modules/@fontsource-variable', pkg, 'files', file), path.join(out, 'fonts', file));
  return `@font-face{font-family:'${family}';font-style:normal;font-display:block;${extra}src:url(../fonts/${file}) format('woff2');unicode-range:${range}}`;
};
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0';
const ARABIC = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';
fs.writeFileSync(path.join(out, 'css/fonts.css'), [
  font('Archivo', 'archivo', 'archivo-latin-wdth-normal.woff2', 'font-weight:100 900;font-stretch:62% 125%;', LATIN),
  font('Archivo', 'archivo', 'archivo-latin-ext-wdth-normal.woff2', 'font-weight:100 900;font-stretch:62% 125%;', LATIN_EXT),
  font('Cairo', 'cairo', 'cairo-arabic-wght-normal.woff2', 'font-weight:200 1000;', ARABIC),
  font('Cairo', 'cairo', 'cairo-latin-wght-normal.woff2', 'font-weight:200 1000;', LATIN),
].join('\n') + '\n');

// ---------- index.html ----------
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const drop = (re) => { if (!re.test(html)) throw new Error('index.html changed: ' + re); html = html.replace(re, ''); };
drop(/<link rel="manifest"[^>]*>\n/);
drop(/<link rel="apple-touch-icon"[^>]*>\n/);
drop(/<meta name="apple-mobile-web-app-capable"[^>]*>\n/);
drop(/<meta name="mobile-web-app-capable"[^>]*>\n/);
drop(/<link rel="preconnect"[^>]*>\n<link rel="preconnect"[^>]*>\n/);
if (!/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/.test(html)) throw new Error('index.html changed: fonts');
html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="css/fonts.css">');
const self = "'self' capacitor://localhost";
const csp = [`default-src ${self}`, `script-src ${self}`, `style-src ${self} 'unsafe-inline'`, `font-src ${self}`,
  `img-src ${self} data: blob: https://i.ytimg.com`, `media-src ${self} blob:`, 'frame-src https://trainiron.com',
  `connect-src ${self} blob:`, "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
html = html.replace('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n`);
if (/https:\/\/fonts\.|manifest/.test(html.replace(csp, ''))) throw new Error('index.html still loads something from the web');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('mobile/www ready:', fs.readdirSync(path.join(out, 'js')).length, 'scripts');
