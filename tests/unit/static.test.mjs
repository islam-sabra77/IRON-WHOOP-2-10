// Fast checks that need no browser: every script parses, the service worker caches every app file,
// and index.html loads every script in order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).sort();

test('every script parses', () => {
  for (const f of [...jsFiles.map((f) => 'js/' + f), 'sw.js']) execFileSync(process.execPath, ['--check', path.join(root, f)]);
  for (const f of fs.readdirSync(path.join(root, 'netlify/functions'))) execFileSync(process.execPath, ['--check', path.join(root, 'netlify/functions', f)]);
});

test('index.html loads every script, in order', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="js\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(srcs, jsFiles);
});

test('the service worker caches every app file', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const f of jsFiles) assert.ok(sw.includes("'js/" + f + "'"), 'sw.js is missing js/' + f);
  assert.ok(sw.includes("'css/app.css'"));
});

test('scripts share one scope without duplicate top-level names', () => {
  const seen = new Map();
  for (const f of jsFiles) {
    const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
    for (const m of src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)) {
      assert.ok(!seen.has(m[1]), `${m[1]} is declared in both ${seen.get(m[1])} and ${f}`);
      seen.set(m[1], f);
    }
  }
});

test('the app version shown in Settings matches the offline cache version', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const VERSION = 'iron-([^']+)'/)[1];
  const app = fs.readFileSync(path.join(root, 'js/09-errors.js'), 'utf8').match(/const SW_VERSION='([^']+)'/)[1];
  assert.equal(app, sw, 'bump SW_VERSION in js/09-errors.js together with VERSION in sw.js');
});

test('the security policy lets the offline cache fetch every outside host it caches', () => {
  const ext = JSON.parse(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const EXTERNAL = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const csp = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1];
  const connect = (csp.match(/connect-src ([^;]+)/) || [])[1] || '';
  for (const h of ext) assert.ok(connect.includes('https://' + h), 'connect-src must allow ' + h + ' (the service worker fetches it)');
});

test('the legal pages name who runs IRON, in both languages, with no placeholders left', () => {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const h2 = (s) => (s.match(/<h2/g) || []).length;
  for (const [en, ar] of [['privacy.html', 'privacy-ar.html'], ['terms.html', 'terms-ar.html']]) {
    for (const f of [en, ar]) {
      const s = read(f);
      assert.ok(!/\[(Owner|Country|contact)/i.test(s), f + ' still has a placeholder');
      assert.match(s, /mailto:[^"]+@/, f + ' has a contact email');
    }
    assert.equal(h2(read(ar)), h2(read(en)), ar + ' has the same sections as ' + en);
    assert.match(read(en), new RegExp('href="' + ar + '"'));
    assert.match(read(ar), new RegExp('href="' + en + '"'));
  }
});

test('the privacy pages name everything IRON asks WHOOP for, in both languages', () => {
  const words = {
    'read:recovery': [/resting heart rate, blood oxygen and skin temperature/, /التعافي:/],
    'read:cycles': [/Daily strain:/, /الإجهاد اليومي:/],
    'read:sleep': [/Sleep:/, /النوم:/],
    'read:workout': [/Workouts:/, /التمارين:/],
    'read:body_measurement': [/height, weight and maximum heart rate/, /الطول والوزن وأقصى معدل/],
    'read:profile': [/basic profile, which includes your name and email/, /ملفك الأساسي، وفيه اسمك وبريدك/],
  };
  const login = fs.readFileSync(path.join(root, 'netlify/functions/whoop-login.mjs'), 'utf8');
  const asked = login.match(/scope: '([^']+)'/)[1].split(' ').filter((x) => x !== 'offline');
  const [en, ar] = ['privacy.html', 'privacy-ar.html'].map((f) => fs.readFileSync(path.join(root, f), 'utf8'));
  for (const x of asked) {
    assert.ok(words[x], x + ' is new: name it in privacy.html and privacy-ar.html, then here');
    assert.match(en, words[x][0]); assert.match(ar, words[x][1]);
  }
});

test('the privacy pages say what IRON reads from Apple Health and what the AI review gets, in both languages', () => {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), en = read('privacy.html'), ar = read('privacy-ar.html'), swift = read('mobile/ios/App/Iron/IronHealth.swift');
  assert.deepEqual([...swift.matchAll(/HK(?:Category|Quantity)Type\(\.(\w+)\)/g)].map((m) => m[1]).sort(), ['heartRate', 'heartRateVariabilitySDNN', 'sleepAnalysis'], 'a new kind of data needs new privacy words first');
  for (const w of [/<b>Sleep:<\/b> its times and stages/, /<b>Heart rate variability<\/b> while you slept/, /<b>Heart rate<\/b> while you slept/, /last 90 nights/, /body fat, nutrition totals, how much of your supplements and habits/]) assert.match(en, w);
  for (const w of [/<b>النوم:<\/b> أوقاته ومراحله/, /<b>تغيّر معدل ضربات القلب<\/b>/, /<b>معدل ضربات القلب<\/b>/, /آخر 90 ليلة/, /ونسبة الدهون ومجاميع التغذية ومدى التزامك بمكملاتك وعاداتك/]) assert.match(ar, w);
  assert.match(read('js/49-health.js'), /HK_DAYS = 90\b/);
  for (const f of ['mobile/ios/App/App/Info.plist', 'mobile/ios/App/Iron/en.lproj/InfoPlist.strings', 'mobile/ios/App/Iron/ar.lproj/InfoPlist.strings']) for (const k of ['NSHealthShareUsageDescription', 'NSHealthUpdateUsageDescription']) assert.ok(read(f).includes(k), f + ' lacks ' + k);
});

test('every AI request goes through the permission question', () => {
  const ai = /[^i]fetch\('\/api\/(ask|coach|meal-photo|inbody-read|plan-ai)'/;
  for (const f of jsFiles) assert.ok(!ai.test(fs.readFileSync(path.join(root, 'js', f), 'utf8')), 'js/' + f + ' must use aiFetch');
});

test('the iPhone project: the app keeps its id, and its native side has every call the screens make', () => {
  const swift = fs.readFileSync(path.join(root, 'mobile/ios/App/Iron/IronPlugin.swift'), 'utf8');
  const has = new Set([...swift.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => m[1]));
  const js = jsFiles.map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
  const used = new Set([...js.matchAll(/n(?:Call|Quiet|Pk)\('(\w+)'/g)].map((m) => m[1]));
  assert.ok(used.size > 10);
  for (const m of used) assert.ok(has.has(m), 'IronPlugin.swift is missing ' + m);
  for (const m of has) assert.ok(swift.includes('@objc func ' + m + '('), m + ' is listed but not written');
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'mobile/capacitor.config.json'), 'utf8')).appId, 'com.trainiron.app');
});

test('trainiron.com is linked to the iPhone app', () => {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const link = JSON.parse(read('.well-known/apple-app-site-association'));
  const id = link.webcredentials.apps[0];
  assert.match(id, /^[A-Z0-9]{10}\./);
  assert.ok(read('codemagic.yaml').includes('BUNDLE_ID: ' + id.slice(11)), 'the link names another app than codemagic.yaml');
  assert.deepEqual(link.applinks.details[0].appIDs, [id]);
  assert.match(read('netlify.toml'), /for = "\/\.well-known\/apple-app-site-association"\s+\[headers\.values\]\s+Content-Type = "application\/json"/);
});
