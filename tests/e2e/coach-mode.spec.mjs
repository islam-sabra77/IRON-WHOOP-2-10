import { test, expect } from '@playwright/test';
import { openApp, noErrors, localPhone } from './helpers.mjs';

// Two phones: a coach and a client, talking through the real /api/coachlink on the test server.
test('a coach invites a client, sees their progress, sends a plan, and the client uses it', async ({ browser }) => {
  const coachCtx = await browser.newContext(), clientCtx = await browser.newContext();
  const coach = await coachCtx.newPage(), client = await clientCtx.newPage();
  await openApp(coach);
  await coach.evaluate(() => { UI.tab = 'more'; rerender(); });
  await coach.click('[data-a="tab"][data-v="coaching"]');
  await coach.click('[data-a="cprole"][data-v="clients"]');
  await coach.click('.cxhero [data-a="cpadd"]');
  await coach.fill('#cmlabel', 'Omar');
  await coach.click('#panel [data-a="cmnew"]');
  await expect(coach.locator('#cminv')).toBeVisible();
  const url = await coach.inputValue('#cminv');
  expect(url).toMatch(/#coach=[a-f0-9]{24}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);

  const clientErrors = []; client.on('pageerror', (e) => clientErrors.push(e.message));
  await localPhone(client);
  await client.goto(url);
  await expect(client.locator('#onb')).toContainText('Your coach'); // a new person sees why they are here
  await expect(client.locator('#onb')).toContainText('is waiting.');
  expect(await client.evaluate(() => location.hash)).toBe(''); // the key leaves the address bar at once
  await client.click('[data-a="obskip"]');
  await expect(client.locator('#panel')).toContainText('Your coach invited you', { timeout: 10_000 });
  // the coach's open page follows by itself: opened, then joined
  await expect(coach.locator('#view')).toContainText('Omar opened the invite', { timeout: 25_000 });
  await client.click('#panel [data-a="cmsh"][data-v="food"]'); // keep food private
  await client.click('#panel [data-a="cmjoin"]');
  await client.waitForFunction(() => S.coachLink && S.coachLink.lastPush > 0);
  expect(await client.evaluate(() => S.coachLink.share.food)).toBeFalsy();
  await expect(client.locator('#panel')).toContainText('You’re connected');

  await expect(coach.locator('.cxhero')).toContainText('needs a first plan', { timeout: 25_000 });
  await coach.click('.cxhero [data-a="bxopenb"]');
  await coach.click('[data-a="bxbegin"][data-v="draft"]');
  // open the first session and replace its first exercise
  await coach.locator('[data-a="bxsess"]').first().click();
  await coach.locator('.bxexh').first().click();
  const before = await coach.evaluate(() => UI.cm.pkg.plan.tpls[cpAt().k].blocks[0].i[0][0]);
  await coach.locator('.bxex.open [data-a="bxpick"]').click();
  await coach.locator('#panel .lkadd').nth(1).click();
  const swapped = await coach.evaluate(() => UI.cm.pkg.plan.tpls[cpAt().k].blocks[0].i[0][0]);
  expect(swapped).not.toBe(before);
  await coach.click('.backlink[data-a="cpback"]');
  await coach.click('[data-a="bxstep"][data-v="food"]');
  await coach.fill('input[data-f="n.tp"]', '175');
  await coach.fill('#bxhab', 'Walk after dinner');
  await coach.click('[data-a="bxhabadd"]');
  await coach.locator('.cxseg [data-v="send"]').click();
  await coach.fill('textarea[data-f="note"]', 'Start light this week.');
  await coach.click('[data-a="bxsend"]');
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
  await client.evaluate(() => cpOpen('me'));
  await Promise.all([client.waitForEvent('load'), client.click('[data-a="cmundo"]')]);
  expect(await client.evaluate(() => S.prof)).toBeNull();
  await client.evaluate(() => cpOpen('me'));
  await client.click('[data-a="cmleave"]');
  await client.waitForFunction(() => !S.coachLink);
  await coach.evaluate(() => cmRefresh(true));
  expect(await coach.evaluate(() => cmFlags(cmClients()[0]))).toEqual(['Link ended']);
  expect(clientErrors).toEqual([]);
  noErrors(coach);
  await coachCtx.close(); await clientCtx.close();
});

const makeInvite = async (page, name) => page.evaluate(async (n) => (await cmNewClient(n)).url, name);

test('an invite shows at once in a page that is already open, by link or pasted in', async ({ browser }) => {
  const a = await browser.newContext(), b = await browser.newContext(), coach = await a.newPage(), client = await b.newPage();
  await openApp(coach); await openApp(client);
  const url = await makeInvite(coach, 'Omar'), hash = url.slice(url.indexOf('#'));
  await client.evaluate(() => settingsSheet());
  await client.evaluate((h) => { location.hash = h; }, hash); // the same page, no reload
  await expect(client.locator('#panel')).toContainText('Your coach invited you');
  expect(await client.evaluate(() => location.hash)).toBe('');
  await client.click('#panel [data-a="cmnojoin"]');
  await client.evaluate(() => cpOpen('me'));
  await client.fill('#cmpaste', 'hello'); await client.click('#view [data-a="cmpaste"]');
  await expect(client.locator('#toast')).toContainText('isn’t an IRON invite');
  await client.fill('#cmpaste', 'Join me on IRON ' + url); await client.click('#view [data-a="cmpaste"]');
  await expect(client.locator('#panel')).toContainText('Your coach invited you');
  await client.click('#panel [data-a="cmjoin"]');
  await expect(client.locator('#panel')).toContainText('You’re connected');
  // the same link again: already connected
  await client.evaluate((h) => cmTake(h), hash);
  await expect(client.locator('#view')).toContainText('Waiting for your first plan');
  // someone else with a used link hears it at once
  const other = await browser.newContext(), late = await other.newPage(); await openApp(late);
  await late.evaluate((h) => cmTake(h), hash);
  await expect(late.locator('#toast')).toContainText('already used or has expired');
  await expect(late.locator('#sheet')).toHaveClass(/hide/);
  noErrors(coach); noErrors(client); noErrors(late); await a.close(); await b.close(); await other.close();
});

test('a second coach replaces the first after a clear note, and your own invite says so', async ({ browser }) => {
  const a = await browser.newContext(), b = await browser.newContext(), coach = await a.newPage(), client = await b.newPage();
  await openApp(coach); await openApp(client);
  const one = await makeInvite(coach, 'One'), two = await makeInvite(coach, 'Two');
  await coach.evaluate((u) => cmTake(u.slice(u.indexOf('#'))), one);
  await expect(coach.locator('#panel')).toContainText('You made this invite yourself');
  await coach.click('#panel [data-a="cmnojoin"]');
  await client.evaluate((u) => cmTake(u.slice(u.indexOf('#'))), one);
  await client.click('#panel [data-a="cmjoin"]'); await expect(client.locator('#panel')).toContainText('You’re connected');
  await client.evaluate((u) => cmTake(u.slice(u.indexOf('#'))), two);
  await expect(client.locator('#panel')).toContainText('You already have a coach');
  await client.click('#panel [data-a="cmjoin"]'); await expect(client.locator('#panel')).toContainText('You’re connected');
  await coach.evaluate(() => cmRefresh(true));
  await expect.poll(async () => { await coach.evaluate(() => cmRefresh(true)); return coach.evaluate(() => cmClients().map((c) => c.label + ':' + !!c.gone + ':' + !!c.joined).join(' ')); }).toBe('One:true:false Two:false:true');
  noErrors(coach); noErrors(client); await a.close(); await b.close();
});
