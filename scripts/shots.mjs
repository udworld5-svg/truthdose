// Takes the 5 submission screenshots with Playwright (mobile viewport, 2x).
// Usage: node scripts/shots.mjs   (needs a local Chromium with system libs, see README)

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:4173';
const OUT = join(ROOT, 'submission', 'shots');
mkdirSync(OUT, { recursive: true });

const MISLEADING = 'MIRACLE CURE! Bitter gourd juice on an empty stomach cures diabetes in 7 days. Stop your insulin tablets now. Share before they ban this!';
const NEEDS = 'My neighbour says tulsi leaves control his blood sugar. He has no proof.';
const SUPPORTED = 'Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.';

async function ensureServer() {
  try {
    const r = await fetch(BASE + '/index.html');
    if (r.ok) return null;
  } catch (e) { /* start a server */ }
  const proc = spawn('python3', ['-m', 'http.server', '4173', '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try {
      const r = await fetch(BASE + '/index.html');
      if (r.ok) return proc;
    } catch (e) { /* retry */ }
  }
  throw new Error('Could not start local server');
}

async function waitReady(page) {
  await page.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null, null, { timeout: 20000 });
}

async function check(page, text) {
  await page.getByTestId('claim-input').fill(text);
  await page.getByTestId('check-btn').click();
  await page.waitForTimeout(350);
}

const server = await ensureServer();
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    permissions: ['clipboard-read', 'clipboard-write']
  });
  const page = await context.newPage();
  await page.goto(BASE + '/index.html');
  await waitReady(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(400);

  // 01: claim typed, before checking
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(OUT, '01-check-claim.png') });
  console.log('01-check-claim.png');

  // 02: verdict + flags
  await page.getByTestId('check-btn').click();
  await page.getByTestId('verdict-card').waitFor();
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-testid="verdict-card"]').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, '02-verdict-flags.png') });
  console.log('02-verdict-flags.png');

  // 03: do-not-forward warning + safe reply
  await page.evaluate(() => document.querySelector('[data-testid="reply-block"]').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, '03-safe-reply.png') });
  console.log('03-safe-reply.png');

  // 04: learn mode quiz with feedback
  await page.locator('#tab-learn').click();
  await page.waitForTimeout(250);
  const q0 = await page.evaluate(async () => (await import('./js/learn.js')).buildQuiz()[0]);
  await page.evaluate((ans) => [...document.querySelectorAll('[data-testid="quiz-option"]')].find((b) => b.dataset.option === ans).click(), q0.answer);
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('#quiz-card').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, '04-learn-quiz.png') });
  console.log('04-learn-quiz.png');

  // Build some real history for the dashboard: finish the quiz, read 2 lessons, check 2 more claims.
  for (let i = 0; i < 11; i++) {
    if (i > 0) {
      const q = await page.evaluate(async (idx) => (await import('./js/learn.js')).buildQuiz()[idx], i);
      await page.evaluate((ans) => [...document.querySelectorAll('[data-testid="quiz-option"]')].find((b) => b.dataset.option === ans).click(), q.answer);
      await page.waitForTimeout(80);
    }
    await page.locator('[data-testid="quiz-next"]').click();
    await page.waitForTimeout(80);
  }
  await page.locator('[data-testid="quiz-retry"]').waitFor();
  for (const id of ['miracle_cure', 'no_source']) {
    await page.locator(`[data-testid="lesson-toggle"][data-lesson="${id}"]`).click();
    await page.waitForTimeout(80);
  }
  await page.locator('#tab-check').click();
  await check(page, NEEDS);
  await check(page, 'Vaccines cause autism! A doctor on YouTube proved it. Do not vaccinate your child. Share before they ban this video!');
  await check(page, SUPPORTED);

  // 05: dashboard (full page, without the fixed tab bar so the long image reads cleanly)
  await page.locator('#tab-dashboard').click();
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: '.tabbar { display: none !important; } .shell { padding-bottom: 16px; }' });
  await page.screenshot({ path: join(OUT, '05-dashboard.png'), fullPage: true });
  console.log('05-dashboard.png (full page)');

  await context.close();
} finally {
  await browser.close();
  if (server) server.kill();
}
console.log('Screenshots written to submission/shots/');
