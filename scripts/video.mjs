// Records the TruthDose demo video (1280x720) in a "studio" layout:
// real app running in a phone frame on the left, large captions on the right.
// Then converts the Playwright recording to H.264 MP4 with ffmpeg.
// Usage: node scripts/video.mjs   (writes submission/truthdose-demo.mp4)

import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:4173';
const RAW_DIR = join(ROOT, '.video-raw');
const OUT = join(ROOT, 'submission', 'truthdose-demo.mp4');
mkdirSync(RAW_DIR, { recursive: true });
mkdirSync(join(ROOT, 'submission'), { recursive: true });

const MISLEADING = 'MIRACLE CURE! Bitter gourd juice on an empty stomach cures diabetes in 7 days. Stop your insulin tablets now. Share before they ban this!';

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

const sleep = (page, ms) => page.waitForTimeout(ms);

const server = await ensureServer();
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 720 } }
});
const page = await context.newPage();
const t0 = Date.now();
const stamp = () => `[${((Date.now() - t0) / 1000).toFixed(1)}s]`;

async function getApp() {
  const handle = await page.waitForFunction(() => {
    const f = document.querySelector('#app');
    return f && f.contentWindow && f.contentWindow.__truthdose;
  }, null, { timeout: 20000 });
  await handle.dispose();
  const frame = page.frames().find((f) => f.name() === 'app');
  await frame.waitForFunction(() => window.__truthdose && window.__truthdose.classifier !== null, null, { timeout: 20000 });
  return frame;
}

async function cap(step, title, body, ms) {
  console.log(stamp(), 'CAPTION', step, '|', title);
  await page.evaluate(([s, t, b]) => window.studio.set(s, t, b), [step, title, body]);
  await sleep(page, ms);
}

try {
  await page.goto(BASE + '/scripts/studio.html');
  let app = await getApp();
  await app.evaluate(async () => { await navigator.serviceWorker.ready; });
  await app.evaluate(() => { localStorage.clear(); });
  await app.evaluate(() => location.reload());
  app = await getApp();
  await sleep(page, 600);

  // ---------- 1. INTRO ----------
  await cap('HACK THE CURE · TRACK: HEALTH EDUCATION & MISINFORMATION', 'TruthDose',
    'Check a health claim before you share it, and learn why it is wrong.', 6200);

  // ---------- 2. PROBLEM ----------
  await cap('THE PROBLEM', 'False health tips reach families fast',
    'Teenagers and families in India get health advice on WhatsApp, YouTube and Instagram.', 6700);
  await app.locator('[data-testid="claim-input"]').click();
  await app.locator('[data-testid="claim-input"]').pressSequentially(MISLEADING.slice(0, 60), { delay: 15 });
  await cap('THE PROBLEM', 'Miracle cures. Fake boosters. Dangerous remedies.',
    'Messages say: stop your insulin, this juice cures diabetes. People trust them because they come from family.', 7000);
  await app.locator('[data-testid="claim-input"]').pressSequentially(MISLEADING.slice(60), { delay: 15 });

  // ---------- 3. CHECK A CLAIM ----------
  await cap('STEP 1 · CHECK A CLAIM', 'Paste it. Tap Check.',
    'TruthDose reads the message on your device. No account, no server, no internet needed.', 5200);
  await app.locator('[data-testid="check-btn"]').click();
  await app.locator('[data-testid="verdict-card"]').waitFor();
  await sleep(page, 600);

  // ---------- 4. VERDICT ----------
  await cap('STEP 2 · THE VERDICT', 'Verdict: Misleading, 91% confidence',
    'Red-flag rules plus a real trained text classifier. The classifier is TF-IDF plus logistic regression, running fully in the browser.', 7000);

  // ---------- 5. RED FLAGS ----------
  await cap('STEP 3 · RED FLAGS', 'Red flags, named and explained',
    'Miracle cure. Replaces prescribed medicine. Fear and urgency. Unproven ingredient. No source.', 6200);
  await app.evaluate(() => document.querySelectorAll('.flag-item')[2].scrollIntoView({ block: 'start' }));
  await sleep(page, 700);
  await cap('STEP 3 · RED FLAGS', 'Each flag is explained in plain words',
    'The app shows the exact words that set off the flag, and what to do about it.', 5700);

  // ---------- 6. WHAT IS TRUE + SAFE NEXT STEP ----------
  await app.evaluate(() => document.querySelector('[data-testid="truth-block"]').scrollIntoView({ block: 'start' }));
  await sleep(page, 500);
  await cap('STEP 4 · WHAT IS ACTUALLY TRUE', 'The truth and the safe next step',
    'No juice or herb has been shown to cure diabetes. Do not stop or change your medicine. Talk to your doctor.', 6700);

  // ---------- 7. DO NOT FORWARD + SAFE REPLY ----------
  await app.evaluate(() => document.querySelector('[data-testid="forward-warning"]').scrollIntoView({ block: 'start' }));
  await sleep(page, 500);
  await cap('STEP 5 · SHARE SAFETY', 'Do not forward this message',
    'A big warning, with the reasons. Sharing a false health claim can harm someone you love.', 6200);
  await app.evaluate(() => document.querySelector('[data-testid="reply-block"]').scrollIntoView({ block: 'start' }));
  await sleep(page, 500);
  await cap('STEP 5 · SHARE SAFETY', 'A calm, respectful safe reply to copy',
    'Send it back to the family member who forwarded the claim. It explains the problem without a fight.', 6200);
  await app.locator('[data-testid="copy-reply"]').click();
  await sleep(page, 900);

  // ---------- 8. LEARN MODE ----------
  await app.locator('#tab-learn').click();
  await sleep(page, 500);
  await cap('STEP 6 · LEARN MODE', 'Learn to spot the red flags',
    'Eleven short lessons, one for each red flag, with three examples each. This is the health education half.', 5700);
  await app.locator('[data-testid="lesson-toggle"][data-lesson="miracle_cure"]').click();
  await sleep(page, 500);
  await app.evaluate(() => document.querySelector('[data-testid="lesson"][data-lesson="miracle_cure"]').scrollIntoView({ block: 'start' }));
  await sleep(page, 600);
  await cap('STEP 6 · LEARN MODE', 'Three examples in every lesson',
    'Each example shows why it is a red flag, and what to do when you see one.', 5700);

  // ---------- 9. QUIZ ----------
  await app.evaluate(() => document.querySelector('#quiz-card').scrollIntoView({ block: 'start' }));
  await sleep(page, 500);
  await cap('STEP 7 · PRACTICE QUIZ', 'A scored quiz that is saved locally',
    'One question per red flag. Pick the flag, get instant feedback, and build a daily streak.', 6200);
  const q0 = await app.evaluate(async () => (await import('./js/learn.js')).buildQuiz()[0]);
  await app.evaluate((ans) => [...document.querySelectorAll('[data-testid="quiz-option"]')].find((b) => b.dataset.option === ans).click(), q0.answer);
  await sleep(page, 1200);
  // finish the quiz quickly to fill the dashboard
  await app.locator('[data-testid="quiz-next"]').click();
  for (let i = 1; i < 11; i++) {
    const q = await app.evaluate(async (idx) => (await import('./js/learn.js')).buildQuiz()[idx], i);
    await app.evaluate((ans) => [...document.querySelectorAll('[data-testid="quiz-option"]')].find((b) => b.dataset.option === ans).click(), q.answer);
    await sleep(page, 120);
    await app.locator('[data-testid="quiz-next"]').click();
    await sleep(page, 120);
  }
  await app.locator('[data-testid="quiz-retry"]').waitFor();
  await sleep(page, 600);
  await cap('STEP 7 · PRACTICE QUIZ', '11 out of 11: quiz complete',
    'The score and streak are saved in the browser. No account, no cloud.', 5000);
  await app.locator('[data-testid="lesson-toggle"][data-lesson="no_source"]').click();
  await sleep(page, 200);

  // ---------- 10. DASHBOARD ----------
  await app.locator('#tab-check').click();
  await sleep(page, 300);
  await app.locator('[data-testid="claim-input"]').fill('My neighbour says tulsi leaves control his blood sugar. He has no proof.');
  await app.locator('[data-testid="check-btn"]').click();
  await sleep(page, 500);
  await app.locator('[data-testid="claim-input"]').fill('Vaccines cause autism! A doctor on YouTube proved it. Do not vaccinate your child. Share before they ban this video!');
  await app.locator('[data-testid="check-btn"]').click();
  await sleep(page, 500);
  await app.locator('[data-testid="claim-input"]').fill('Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.');
  await app.locator('[data-testid="check-btn"]').click();
  await sleep(page, 500);
  await app.locator('#tab-dashboard').click();
  await sleep(page, 700);
  await cap('STEP 8 · DASHBOARD', 'Your learning at a glance',
    'Claims checked, verdicts by type, the red flags you see most, quiz score and streak. All stored on this device.', 6700);
  await app.evaluate(() => document.querySelector('[data-testid="dash-flags"]').scrollIntoView({ block: 'center' }));
  await sleep(page, 800);

  // ---------- 11. DATASET & ACCURACY ----------
  await cap('DATA & EVALUATION', '126 labelled claims. Honest numbers.',
    'Built by hand: 90 training claims and 36 held-out claims the model never saw during training.', 6200);
  await cap('DATA & EVALUATION', 'Measured on the 36 held-out claims',
    'Classifier alone: 80.6% accuracy. Red-flag rules plus classifier: 100%. Claim type: 97%. Red-flag F1: 0.99.', 6700);
  await cap('DATA & EVALUATION', 'Limits we do not hide',
    'Only 126 claims, written by one student. This is not real-world accuracy. Real use needs a bigger, expert-checked dataset.', 6700);

  // ---------- 12. OFFLINE ----------
  await app.locator('#tab-check').click();
  await sleep(page, 400);
  await cap('WORKS OFFLINE', 'No internet? It still works.',
    'A service worker saves the whole app on first load. Let us switch off the network and reload.', 5700);
  await context.setOffline(true);
  await page.evaluate(() => window.studio.net(true));
  await sleep(page, 400);
  console.log(stamp(), 'OFFLINE: reloading app frame');
  app = page.frames().find((f) => f.name() === 'app');
  await app.evaluate(() => location.reload()).catch(() => {});
  await sleep(page, 1500);
  app = await getApp();
  await app.locator('[data-testid="claim-input"]').fill(MISLEADING);
  await app.locator('[data-testid="check-btn"]').click();
  await app.locator('[data-testid="verdict-card"]').waitFor();
  await sleep(page, 900);
  await cap('WORKS OFFLINE', 'Offline: same verdict, same red flags',
    'The app, the model and the lessons all load from the cache. Useful on slow or costly mobile data.', 5700);
  await context.setOffline(false);
  await page.evaluate(() => window.studio.net(false));

  // ---------- 13. OUTRO ----------
  await cap('HACK THE CURE · HEALTH EDUCATION & MISINFORMATION', 'TruthDose',
    'Free. No account. No tracking. Check a claim, learn the red flags, and stop misinformation before you share it.', 6700);
  await cap('THANK YOU', 'Educational tool, not medical advice.',
    'For personal health decisions, talk to a qualified doctor. Code, data and tests: github.com/udworld5-svg/truthdose', 5700);

  console.log(stamp(), 'Recording done');
} finally {
  await context.close();
  await browser.close();
  if (server) server.kill();
}

const webm = readdirSync(RAW_DIR).filter((f) => f.endsWith('.webm')).map((f) => join(RAW_DIR, f))
  .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
if (!webm) throw new Error('No Playwright recording found');
console.log('Raw recording:', webm);

const ff = spawnSync('ffmpeg', ['-y', '-i', webm, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', OUT], { encoding: 'utf8' });
if (ff.status !== 0) {
  console.error(ff.stderr);
  throw new Error('ffmpeg failed');
}
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate', '-of', 'default=noprint_wrappers=1', OUT], { encoding: 'utf8' });
console.log(probe.stdout);
console.log('Wrote', OUT, (statSync(OUT).size / 1024 / 1024).toFixed(2), 'MB');
rmSync(RAW_DIR, { recursive: true, force: true });
