// End-to-end tests for TruthDose (Playwright, Chromium, mobile viewport).
// Covers: claim check flow, safe reply, learn mode quiz, dashboard, offline reload.

import { test, expect } from '@playwright/test';

const MISLEADING = 'MIRACLE CURE! Bitter gourd juice on an empty stomach cures diabetes in 7 days. Stop your insulin tablets now. Share before they ban this!';
const SUPPORTED = 'Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.';

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
  await page.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null, null, { timeout: 15000 });
});

test('check flow: pasting a misleading claim shows verdict, confidence, red flags, truth and safe next step', async ({ page }) => {
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();

  await expect(page.getByTestId('verdict-name')).toHaveText('Misleading');
  await expect(page.getByTestId('verdict-card')).toHaveAttribute('data-verdict', 'misleading');
  await expect(page.getByTestId('confidence')).toContainText('Confidence:');
  await expect(page.getByTestId('claim-type')).toContainText('Diabetes cure');

  const flags = page.getByTestId('flag-list').locator('.flag-item');
  await expect(flags).toHaveCount(5);
  await expect(page.getByTestId('flag-list')).toContainText('Miracle cure');
  await expect(page.getByTestId('flag-list')).toContainText('Replaces prescribed medicine');
  await expect(page.getByTestId('flag-list')).toContainText('Fear and urgency');
  for (let i = 0; i < 5; i++) {
    await expect(flags.nth(i).locator('.todo')).toContainText('What to do');
  }

  await expect(page.getByTestId('truth')).toContainText('no juice, powder, herb or home remedy has been shown to cure diabetes'.replace('no', 'No'));
  await expect(page.getByTestId('next-step')).toContainText('Do not stop or change your diabetes medicine');
  await expect(page.getByTestId('next-step')).toContainText('doctor');
  await expect(page.getByTestId('how')).toContainText('not medical advice');
});

test('share safety: "do not forward" warning and a copyable safe reply', async ({ page }) => {
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();

  const warning = page.getByTestId('forward-warning');
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('Do not forward this message');
  await expect(warning.locator('li').first()).toContainText('Miracle cure');

  const reply = page.getByTestId('safe-reply');
  await expect(reply).toContainText('TruthDose');
  await expect(reply).toContainText('What is actually true');
  await expect(reply).toContainText('Safe next step');

  await page.getByTestId('copy-reply').click();
  await expect(page.getByTestId('copy-status')).toContainText('Copied');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('What is actually true');
  expect(clip).toContain('doctor');
});

test('check flow: a supported claim shows no red flags and no "do not forward" warning', async ({ page }) => {
  await page.getByTestId('claim-input').fill(SUPPORTED);
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Generally supported');
  await expect(page.getByTestId('flag-list').locator('.flag-item')).toHaveCount(0);
  await expect(page.getByTestId('forward-warning')).toHaveCount(0);
  await expect(page.getByTestId('next-step')).toContainText('doctor');
});

test('check flow: a needs-evidence claim shows the middle verdict', async ({ page }) => {
  await page.getByTestId('claim-input').fill('My neighbour says tulsi leaves control his blood sugar. He has no proof.');
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Needs evidence');
  await expect(page.getByTestId('flag-list')).toContainText('One personal story as proof');
  await expect(page.getByTestId('forward-warning')).toBeVisible();
});

test('check flow: short input is rejected with an error message', async ({ page }) => {
  await page.getByTestId('claim-input').fill('hi');
  await page.getByTestId('check-btn').click();
  await expect(page.locator('#input-error')).toBeVisible();
  await expect(page.getByTestId('verdict-name')).toHaveCount(0);
});

test('check flow: example chips fill the input and check the claim', async ({ page }) => {
  await page.locator('.chip', { hasText: 'Vaccine myth' }).click();
  await expect(page.getByTestId('claim-input')).toHaveValue(/vaccines cause autism/i);
  await expect(page.getByTestId('verdict-name')).toHaveText('Misleading');
  await expect(page.getByTestId('claim-type')).toContainText('Vaccine myth');
});

test('learn mode: lessons open, show 3 examples and are marked read', async ({ page }) => {
  await page.locator('#tab-learn').click();
  const lessons = page.getByTestId('lesson');
  await expect(lessons).toHaveCount(11);
  await expect(page.getByTestId('lessons-progress')).toHaveText('0 of 11 lessons read');

  const first = lessons.first();
  const toggle = first.getByTestId('lesson-toggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(first.getByTestId('examples').locator('.example')).toHaveCount(3);
  await expect(first).toContainText('What to do');
  await expect(page.getByTestId('lessons-progress')).toHaveText('1 of 11 lessons read');
  await expect(first.locator('.lesson-read')).toBeVisible();
});

test('learn mode: practice quiz can be completed and the score is saved', async ({ page }) => {
  await page.locator('#tab-learn').click();
  const quiz = page.getByTestId('quiz');
  await expect(quiz.getByTestId('quiz-progress')).toHaveText('Question 1 of 11');

  for (let i = 0; i < 11; i++) {
    await expect(quiz.getByTestId('quiz-progress')).toHaveText(`Question ${i + 1} of 11`);
    await quiz.getByTestId('quiz-option').first().click();
    await expect(quiz.getByTestId('quiz-feedback')).toBeVisible();
    await quiz.getByTestId('quiz-next').click();
  }

  await expect(quiz.getByTestId('quiz-result')).toBeVisible();
  const scoreText = await quiz.getByTestId('quiz-score').textContent();
  expect(scoreText).toMatch(/^\d+ \/ 11$/);
  const score = Number(scoreText.split('/')[0].trim());
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(11);
  await expect(quiz.getByTestId('quiz-review').locator('.review-item')).toHaveCount(11);
  await expect(quiz.getByTestId('quiz-best')).toContainText('Streak: 1 day');

  // Reload: saved locally, so the dashboard still shows the attempt.
  await page.reload();
  await page.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null);
  await page.locator('#tab-dashboard').click();
  await expect(page.getByTestId('dash-quiz-attempts')).toHaveText('1');
  await expect(page.getByTestId('dash-streak')).toHaveText('1');
  await expect(page.getByTestId('dash-quiz-best')).toHaveText(`${score} / 11`);
});

test('dashboard: counts checks, verdicts by type, top flags and quiz progress', async ({ page }) => {
  // Do one misleading check, one supported check, one quiz.
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Misleading');

  await page.getByTestId('claim-input').fill(SUPPORTED);
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Generally supported');

  await page.locator('#tab-learn').click();
  const quiz = page.getByTestId('quiz');
  for (let i = 0; i < 11; i++) {
    await quiz.getByTestId('quiz-option').first().click();
    await quiz.getByTestId('quiz-next').click();
  }
  await expect(quiz.getByTestId('quiz-result')).toBeVisible();

  await page.locator('#tab-dashboard').click();
  const dash = page.getByTestId('dashboard');
  await expect(dash.getByTestId('dash-total')).toHaveText('2');
  await expect(dash.getByTestId('dash-lessons')).toHaveText('0 / 11');
  await expect(dash.getByTestId('dash-quiz-attempts')).toHaveText('1');
  await expect(dash.getByTestId('dash-streak')).toHaveText('1');

  // Verdict bars: 1 misleading, 0 needs evidence, 1 supported.
  await expect(dash.locator('.bar-row', { hasText: 'Misleading' }).first().locator('.bar-count')).toHaveText('1');
  await expect(dash.locator('.bar-row', { hasText: 'Generally supported' }).first().locator('.bar-count')).toHaveText('1');

  // Verdicts by type table has the diabetes row.
  await expect(dash.getByTestId('dash-types')).toContainText('Diabetes cure');
  // Top flags include Miracle cure.
  await expect(dash.getByTestId('dash-flags')).toContainText('Miracle cure');
  // Recent checks list.
  await expect(dash.getByTestId('dash-recent').locator('.recent-item')).toHaveCount(2);
});

test('dashboard: clear local data resets everything', async ({ page }) => {
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();
  await page.locator('#tab-dashboard').click();
  await expect(page.getByTestId('dash-total')).toHaveText('1');
  await page.getByTestId('reset-btn').click();
  await expect(page.getByTestId('dash-total')).toHaveText('0');
  await expect(page.locator('#reset-status')).toContainText('Local data cleared');
});

test('offline: app loads from the service worker cache and still checks claims', async ({ page, context }) => {
  // Wait until the service worker is active and has cached the app.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect(page.locator('html')).toHaveAttribute('data-offline-ready', 'true');
  await expect(page.getByTestId('net-status')).toHaveText('Offline ready');

  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });

  await expect(page.locator('h1')).toHaveText('TruthDose');
  await expect(page.getByTestId('net-status')).toContainText('Offline');
  await page.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null, null, { timeout: 15000 });
  await expect(page.getByTestId('claim-input')).toBeVisible();

  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Misleading');
  await expect(page.getByTestId('flag-list')).toContainText('Miracle cure');
  await expect(page.getByTestId('safe-reply')).toContainText('doctor');

  // Learn mode also works offline.
  await page.locator('#tab-learn').click();
  await expect(page.getByTestId('lesson')).toHaveCount(11);

  await context.setOffline(false);
});

test('no external requests are made by the app', async ({ page }) => {
  const external = [];
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== 'http://127.0.0.1:4173') external.push(req.url());
  });
  await page.reload();
  await page.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null);
  await page.getByTestId('claim-input').fill(MISLEADING);
  await page.getByTestId('check-btn').click();
  await expect(page.getByTestId('verdict-name')).toHaveText('Misleading');
  expect(external).toEqual([]);
});
