import { test } from '@playwright/test';
import { openApp, liftingDay } from './helpers.mjs';
test('probe: today\'s iPhone build meets a move it does not know', async ({ page }) => {
  const errors = await openApp(page);
  const d = await liftingDay(page);
  for (const what of ['plan', 'log']) {
    errors.length = 0;
    const out = await page.evaluate(({ d, what }) => {
      const k = '', r = {};
      if (what === 'plan') { S.custom = S.custom || { tpls: {} }; S.custom.tpls = JSON.parse(JSON.stringify(T)); for (const t of Object.values(S.custom.tpls)) { const b = (t.blocks || []).at(-1); if (b) b.i[0][0] = 'zzNewMove'; } applyCustom(); }
      else { S.custom = null; S.logs[d] = { s9: { ex: 'zzNewMove', sets: [{ w: '60', r: '5', d: 1 }] } }; S.done[d] = 1; }
      for (const tab of ['home', 'train', 'plan', 'build', 'progress', 'more', 'goals']) { UI.tab = tab; UI.date = d; try { rerender(); r[tab] = 'ok ' + document.getElementById('view').textContent.length + (document.getElementById('view').textContent.includes('zzNewMove') ? ' shows-id' : ''); } catch (e) { r[tab] = 'THROWS ' + e.message; } }
      r.k = String(k); return r;
    }, { d, what }).catch((e) => String(e));
    console.log('PROBE', what, JSON.stringify(out), JSON.stringify(errors));
  }
});
