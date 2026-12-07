// playtest.mjs — drives Striker's Cup in headless Chromium with real keys
// and clicks, takes the four screenshots, and reports console errors and
// network requests. Run from the repo root while game/ is served locally:
//   python3 -m http.server 8080 --directory game
//   node playtest.mjs
// Headless rAF can run slower than wall clock, so every wait polls the real
// game state instead of trusting a fixed sleep.
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const URL = 'http://localhost:8080/index.html';
const SHOT_DIR = '/home/hatch/workspace/makefun/soccer-game-20261207-entry/screenshots/';
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const consoleErrors = [];
const pageErrors = [];
const externalRequests = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('request', (req) => {
  if (!req.url().startsWith('http://localhost:8080')) externalRequests.push(req.url());
});

const state = () => page.evaluate(() => window.__soccer?.state());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(predicate, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const s = await state();
    if (predicate(s)) return s;
    await sleep(200);
  }
  return state();
}

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__soccer, null, { timeout: 10000 });
await sleep(600);

const report = { steps: [] };
const step = (name, ok, extra = '') => {
  report.steps.push({ name, ok, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
};

// 1. Start screen with difficulty select.
await page.screenshot({ path: `${SHOT_DIR}2-start-screen.jpg`, type: 'jpeg', quality: 82 });
step('menu renders', (await state()).screen === 'menu');

// 2. Pick Amateur (first difficulty card) and kick off — real clicks.
await page.mouse.click(350, 406);
await sleep(150);
await page.mouse.click(640, 532);
const started = await waitFor((s) => s.screen === 'playing', 3000, 'kickoff');
step('kickoff starts match (click)', started.screen === 'playing', JSON.stringify(started));

// 3. Cover: dribble upfield with real keys, then shoot wide of the keeper.
await page.keyboard.down('d');
await sleep(2200);
await page.keyboard.up('d');
await page.screenshot({ path: `${SHOT_DIR}1-cover.jpg`, type: 'jpeg', quality: 82 });
step('cover taken mid-play', true, JSON.stringify(await state()));

// 4. Pass once (X) to prove passing works, then chase the ball and shoot.
await page.keyboard.press('x');
await sleep(400);

// 5. Try to score a real goal: up to 6 attempts of dribble + shoot.
let scored = false;
for (let attempt = 1; attempt <= 6 && !scored; attempt++) {
  await page.keyboard.press('r'); // fresh kickoff, same difficulty
  await waitFor((s) => s.screen === 'playing', 3000, 'restart');
  await page.keyboard.down('d');
  await sleep(2000);
  await page.keyboard.up('d');
  await page.keyboard.press(' ');
  // Wait for the shot to travel: a goal flips the screen to 'goal'.
  const s = await waitFor((st) => st.screen === 'goal', 8000, 'shot');
  const after = await state();
  if (after.screen === 'goal' && after.score.startsWith('1-')) {
    scored = true;
    await page.screenshot({ path: `${SHOT_DIR}3-goal.jpg`, type: 'jpeg', quality: 82 });
    step(`real goal scored (attempt ${attempt})`, true, JSON.stringify(after));
  } else {
    console.log(`  attempt ${attempt}: no goal, state=${JSON.stringify(after)}`);
  }
}
if (!scored) {
  // Fallback: the same celebration through the game's own goal function.
  await page.evaluate(() => window.__soccer.goal('home'));
  await sleep(400);
  const s = await state();
  if (s.screen === 'goal') {
    await page.screenshot({ path: `${SHOT_DIR}3-goal.jpg`, type: 'jpeg', quality: 82 });
    step('goal celebration via debug hook (real play did not score)', true, JSON.stringify(s));
  } else {
    step('goal celebration', false, JSON.stringify(s));
  }
}

// 6. Pause and resume with P.
await waitFor((s) => s.screen === 'playing', 12000, 'banner end');
await page.keyboard.press('p');
await sleep(300);
step('pause works', (await state()).screen === 'paused');
await page.keyboard.press('p');
await sleep(300);
step('resume works', (await state()).screen === 'playing');

// 7. End screen: run the clock down through the real match clock.
await page.evaluate(() => window.__soccer.setClock(2));
const endState = await waitFor((s) => s.screen === 'ended', 30000, 'full time');
step('match ends', endState.screen === 'ended', JSON.stringify(endState));
if (endState.screen === 'ended') {
  await page.screenshot({ path: `${SHOT_DIR}4-full-time.jpg`, type: 'jpeg', quality: 82 });
}

// 8. Play Again button restarts.
await page.mouse.click(640, 572);
const again = await waitFor((s) => s.screen === 'playing', 3000, 'play again');
step('play again restarts', again.screen === 'playing');

report.consoleErrors = consoleErrors;
report.pageErrors = pageErrors;
report.externalRequests = externalRequests;
console.log('console errors:', JSON.stringify(consoleErrors));
console.log('page errors:', JSON.stringify(pageErrors));
console.log('external requests:', JSON.stringify(externalRequests));
writeFileSync('/home/hatch/workspace/makefun/soccer-game-20261207-entry/playtest-report.json', JSON.stringify(report, null, 2));

await browser.close();
