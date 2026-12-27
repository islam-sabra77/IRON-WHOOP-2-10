import { test, expect } from '@playwright/test';
import { openApp, noErrors, localPhone } from './helpers.mjs';

// Two phones: a coach and a client, talking through the real /api/coachlink on the test server.
test('a coach invites a client, sees their progress, sends a plan, and the client uses it', async ({ browser }) => {
  const coachCtx = await browser.newContext(), clientCtx = await browser.newContext();
  const coach = await coachCtx.newPage(), client = await clientCtx.newPage();
  await openApp(coach);
  await coach.evaluate(() => cmHub());
  await coach.click('#panel [data-a="cmclients"]');
  await coach.fill('#cmlabel', 'Omar');
  await coach.click('#panel [data-a="cmnew"]');
  await expect(coach.locator('#cminv')).toBeVisible();
  const url = await coach.inputValue('#cminv');
  expect(url).toMatch(/#coach=[a-f0-9]{24}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);

  const clientErrors = []; client.on('pageerror', (e) => clientErrors.push(e.message));
  await localPhone(client);
  await client.goto(url);
  await expect(client.locator('#onb')).toBeVisible();
  expect(await client.evaluate(() => location.hash)).toBe(''); // the key leaves the address bar at once
  await client.click('[data-a="obskip"]');
  await expect(client.locator('#panel')).toContainText('Your coach invited you', { timeout: 10_000 });
  await client.click('#panel [data-a="cmsh"][data-v="food"]'); // keep food private
  await client.click('#panel [data-a="cmjoin"]');
  await client.waitForFunction(() => S.coachLink && S.coachLink.lastPush > 0);
  expect(await client.evaluate(() => S.coachLink.share.food)).toBeFalsy();

  await coach.evaluate(() => cmRefresh(true));
  await coach.evaluate(() => cmClientsSheet());
  await coach.locator('#panel [data-a="cmopen"]').first().click();
  await expect(coach.locator('#panel')).toContainText('Last 2 weeks');
  await coach.click('#panel [data-a="cmedit"]');
  await expect(coach.locator('#panel')).toContainText('Training');
  // swap an exercise for another of the same movement (the first one that has an alternative)
  const snap = () => coach.evaluate(() => JSON.stringify(UI.cm.pkg.plan.tpls));
  const before = await snap();
  const n = await coach.locator('#panel [data-a="cmswap"]').count();
  for (let i = 0; i < n && (await snap()) === before; i++) await coach.locator('#panel [data-a="cmswap"]').nth(i).click();
  const swapped = await coach.evaluate((b) => { const old = JSON.parse(b), now = UI.cm.pkg.plan.tpls;
    for (const k of Object.keys(now)) for (let x = 0; x < now[k].blocks.length; x++) for (let y = 0; y < now[k].blocks[x].i.length; y++) if (now[k].blocks[x].i[y][0] !== old[k].blocks[x].i[y][0]) return now[k].blocks[x].i[y][0];
    return null; }, before);
  expect(swapped).toBeTruthy();
  await coach.fill('#panel [data-f="tp"]', '175');
  await coach.fill('#cmhab', 'Walk after dinner');
  await coach.click('#panel [data-a="cmhadd"]');
  await coach.fill('#panel textarea[data-f="note"]', 'Start light this week.');
  await coach.click('#panel [data-a="cmsendplan"]');
  await expect(coach.locator('#toast')).toContainText('Plan sent');

  await client.evaluate(() => cmPull());
  await client.evaluate(() => { closeSheet(); UI.tab = 'home'; rerender(); });
  await expect(client.locator('.cmcard')).toContainText('Your coach sent a new plan');
  await client.click('.cmcard [data-a="cmplan"]');
  await expect(client.locator('#panel')).toContainText('Start light this week.');
  await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmapply"]')]);
  const r = await client.evaluate((sw) => ({ src: S.prof.src, has: Object.values(S.prof.plan.tpls).some((t) => t.blocks.some((b) => b.i.some((i) => i[0] === sw))), p: S.nplan.train.p, habit: S.habits.some((h) => h.n === 'Walk after dinner' && h.from === 'coach'), v: S.coachLink.planV, prev: !!S.coachPrev }), swapped);
  expect(r).toEqual({ src: 'coach', has: true, p: 175, habit: true, v: 1, prev: true });

  // the client goes back to their own plan, then leaves; the coach sees the link end
  client.on('dialog', (d) => d.accept());
  await client.evaluate(() => cmClientSheet());
  await Promise.all([client.waitForEvent('load'), client.click('#panel [data-a="cmundo"]')]);
  expect(await client.evaluate(() => S.prof)).toBeNull();
  await client.evaluate(() => cmClientSheet());
  await client.click('#panel [data-a="cmleave"]');
  await client.waitForFunction(() => !S.coachLink);
  await coach.evaluate(() => cmRefresh(true));
  expect(await coach.evaluate(() => cmFlags(cmClients()[0]))).toEqual(['Link ended']);
  expect(clientErrors).toEqual([]);
  noErrors(coach);
  await coachCtx.close(); await clientCtx.close();
});
