// Runs on the Mac beside the simulated iPhone: takes the picture at each stop of sim.js, then lets the app go on.
// Stops where Apple asks something (FINGER) are handed to IronUITests.swift. Usage: node pictures.mjs SIMULATOR FOLDER [SERVER]
import { execFile } from 'node:child_process';
import fs from 'node:fs';
const [sim, dir, api = 'http://localhost:8790'] = process.argv.slice(2);
const FINGER = ['ask-alerts', 'alert-arrives', 'sign-in-sheet', 'share', 'photos-no', 'photos-yes', 'coach-link', 'coach-link-closed', 'health-no', 'health-allow', 'health-seed', 'done'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (path) => { const r = await fetch(api + path); return r.text(); };
// a picture that can't be taken is only missed, it never stops the run
const shot = (name) => new Promise((r) => execFile('xcrun', ['simctl', 'io', sim, 'screenshot', `${dir}/${name}.png`], { timeout: 25000 }, (e) => r(!e)));
const picture = async (name) => { if (!await shot(name) && !await shot(name)) console.log('no picture of ' + name); };
const look = (mode) => new Promise((r) => execFile('xcrun', ['simctl', 'ui', sim, 'appearance', mode], { timeout: 30000 }, () => r()));
// IRON is asked for by the phone only once; this makes the question come again
const forget = () => new Promise((r) => execFile('xcrun', ['simctl', 'privacy', sim, 'reset', 'photos-add', 'com.trainiron.app'], { timeout: 60000 }, (e) => { if (e) console.log('the answer about Photos stays: ' + e.message); r(); }));
fs.mkdirSync(dir, { recursive: true });
let last = 0, num = '00';
for (;;) {
  try {
    const want = await get('/__test/snap'); if (want) { if (want === 'dark' || want === 'light') await look(want); else if (want === 'forget-photos') await forget(); else await picture(num + '-' + want); await get('/__test/snap?done=1'); }
    const s = JSON.parse(await get('/__test/stop'));
    if (s.n !== last && s.state === 'picture') {
      last = s.n; num = String(s.n).padStart(2, '0'); await picture(num + '-' + s.name);
      await get(`/__test/stop?n=${s.n}&state=${FINGER.includes(s.name) || s.name.startsWith('live-') ? 'finger' : 'go'}`);
    }
  } catch (e) { /* the server isn't up yet */ }
  await sleep(200);
}
