// Codemagic tells GitHub only which steps passed, so each area of the app gets a step of its own.
// Usage: node area.mjs web home,settings,...   (test files; "rest" is every file no other step names)
//        node area.mjs phone "sign|passkey"    (words in the names of the iPhone checks)
import fs from 'node:fs';
const [kind, what] = process.argv.slice(2);
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log('That part did not run to its end.'); process.exit(1); } };
let all;
if (kind === 'web') {
  all = [];
  const walk = (s, file) => { for (const t of s.specs || []) all.push({ file: (t.file || file).replace(/^.*\//, '').replace('.spec.mjs', ''), name: t.title, ok: t.ok, info: t.ok ? '' : (t.tests || []).flatMap((x) => x.results || []).flatMap((r) => r.errors || (r.error ? [r.error] : [])).slice(0, 1).map((e) => 'line ' + ((e.location || {}).line || '?') + ': ' + String(e.message || '').replace(/\u001b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').slice(0, 300)).join('') }); for (const x of s.suites || []) walk(x, x.file || file); };
  walk(read('/tmp/web.json'), '');
  const named = fs.readFileSync('codemagic.yaml', 'utf8').match(/area web [a-z,-]+/g).flatMap((x) => x.slice(9).split(','));
  all = all.filter((t) => (what === 'rest' ? !named.includes(t.file) : what.split(',').includes(t.file)));
} else all = read('/tmp/report.json').filter((t) => new RegExp(what, 'i').test(t.name));
const bad = all.filter((t) => !t.ok);
console.log(`${all.length} checks, ${bad.length} failed`); bad.forEach((t) => console.log(`FAILED ${t.file ? t.file + ': ' : ''}${t.name}${t.info ? '  [' + t.info + ']' : ''}`));
process.exit(all.length && !bad.length ? 0 : 1);
