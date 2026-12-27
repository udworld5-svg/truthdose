// TruthDose app: wires the check flow, learn mode and dashboard to the pure modules in js/.

import { loadClassifier } from './js/classifier.js';
import { detectRedFlags } from './js/redflags.js';
import { detectType, decideVerdict, truthNote, TYPE_NAMES, VERDICTS } from './js/verdict.js';
import { LESSONS, LESSON_BY_ID } from './js/learn-data.js';
import { buildQuiz, scoreQuiz } from './js/learn.js';
import { forwardWarning, buildSafeReply } from './js/reply.js';
import { createStore } from './js/storage.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

const store = createStore();
let classifier = null;
let classifierError = null;
let currentResult = null;
const quiz = buildQuiz();
let quizState = { index: 0, answers: [], selected: null, done: false };

// ------------------------- classifier -------------------------
async function initClassifier() {
  try {
    classifier = await loadClassifier('./model/classifier.json');
  } catch (err) {
    classifierError = err;
    console.warn('Classifier not loaded, rules only:', err.message);
  }
}

// ------------------------- check flow -------------------------
function analyze(text) {
  const flags = detectRedFlags(text);
  const type = detectType(text, classifier);
  const decision = decideVerdict(text, flags, classifier);
  const note = truthNote(type, decision.verdict);
  return {
    text, type, typeName: TYPE_NAMES[type] || type,
    flags, ...decision,
    verdictName: VERDICTS[decision.verdict].name,
    verdictShort: VERDICTS[decision.verdict].short,
    ...note
  };
}

function confidenceText(conf) {
  if (conf >= 80) return 'High';
  if (conf >= 60) return 'Medium';
  return 'Low';
}

function renderResult(r) {
  const root = $('#result');
  const warn = forwardWarning(r);
  const reply = buildSafeReply(r);
  const flagsHtml = r.flags.length
    ? `<div class="result-block" data-testid="flags-block">
         <h3>Red flags found (${r.flags.length})</h3>
         <ul class="flag-list" data-testid="flag-list">
           ${r.flags.map((f) => `<li class="flag-item" data-flag="${esc(f.id)}">
             <strong>${esc(f.name)}<span class="flag-evidence">found: “${esc(f.evidence)}”</span></strong>
             <p>${esc(f.explanation)}</p>
             <p class="todo">What to do: ${esc(f.whatToDo)}</p>
           </li>`).join('')}
         </ul>
       </div>`
    : `<div class="result-block" data-testid="flags-block">
         <h3>Red flags found (0)</h3>
         <ul class="flag-list" data-testid="flag-list"></ul>
         <p class="empty-note">No red flags were found in this message.</p>
       </div>`;

  const warnHtml = warn.show
    ? `<div class="result-block warn-box" data-testid="forward-warning">
         <h3>⛔ ${esc(warn.title)}</h3>
         <p>Sharing a false health claim can harm someone you love. Reasons:</p>
         <ul data-testid="forward-reasons">${warn.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
       </div>`
    : '';

  const replyHtml = warn.show
    ? `<div class="result-block reply-box" data-testid="reply-block">
         <h3>Safe reply to send back</h3>
         <p class="muted">Copy this and send it to the person who forwarded the claim. It is calm and respectful.</p>
         <pre class="reply-text" data-testid="safe-reply" id="safe-reply">${esc(reply)}</pre>
         <button type="button" class="btn primary small" data-testid="copy-reply" id="copy-reply">Copy safe reply</button>
         <span class="copy-status" data-testid="copy-status" id="copy-status" role="status" aria-live="polite"></span>
       </div>`
    : '';

  const modelNote = r.model
    ? `Classifier: ${esc(VERDICTS[r.model.label] ? VERDICTS[r.model.label].name : r.model.label)} (${Math.round((r.model.probs[r.model.label] || 0) * 100)}%). ${esc(r.reason)}`
    : `Rules only (classifier not loaded). ${esc(r.reason)}`;

  root.innerHTML = `
    <section class="verdict-card" data-testid="verdict-card" data-verdict="${esc(r.verdict)}">
      <p class="verdict-eyebrow">TruthDose verdict</p>
      <p class="verdict-name" data-testid="verdict-name">${esc(r.verdictName)}</p>
      <p class="verdict-sub" data-testid="verdict-short">${esc(r.verdictShort)}</p>
      <div class="meter" role="progressbar" aria-label="Confidence" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${r.confidence}">
        <div class="meter-fill" style="width:${r.confidence}%"></div>
      </div>
      <div class="verdict-meta">
        <span data-testid="confidence">Confidence: ${r.confidence}% (${confidenceText(r.confidence)})</span>
        <span class="chip-type" data-testid="claim-type">Claim type: ${esc(r.typeName)}</span>
      </div>
    </section>
    ${flagsHtml}
    <div class="result-block truth-box" data-testid="truth-block">
      <h3>What is actually true</h3>
      <p data-testid="truth">${esc(r.truth)}</p>
      <p class="next-step" data-testid="next-step"><strong>Safe next step:</strong> ${esc(r.nextStep)}</p>
    </div>
    ${warnHtml}
    ${replyHtml}
    <div class="result-block how-box" data-testid="how">
      <p><strong>How this was decided:</strong> ${modelNote}</p>
      <p>${esc(r.disclaimer)}</p>
    </div>
  `;
  const copyBtn = $('#copy-reply');
  if (copyBtn) copyBtn.addEventListener('click', () => copyReply(reply));
}

async function copyReply(text) {
  const status = $('#copy-status');
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch (e) { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { ok = false; }
  }
  if (status) status.textContent = ok ? 'Copied! Paste it in your chat.' : 'Could not copy. Select the text and copy it.';
}

function onCheck() {
  const input = $('#claim-input');
  const errEl = $('#input-error');
  const text = input.value.trim();
  if (text.length < 8) {
    errEl.textContent = 'Please paste a health claim first. It needs at least 8 characters.';
    errEl.hidden = false;
    input.focus();
    return;
  }
  errEl.hidden = true;
  currentResult = analyze(text);
  renderResult(currentResult);
  store.recordCheck(currentResult);
  const card = $('[data-testid="verdict-card"]');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ------------------------- tabs -------------------------
function activateTab(name) {
  $$('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
  });
  ['check', 'learn', 'dashboard'].forEach((v) => {
    $('#view-' + v).hidden = v !== name;
  });
  if (name === 'learn') renderLessons();
  if (name === 'dashboard') renderDashboard();
  window.scrollTo({ top: 0 });
}

// ------------------------- learn mode -------------------------
function renderLessons() {
  const root = $('#lessons');
  const read = store.load().lessonsRead;
  root.innerHTML = LESSONS.map((l) => {
    const isRead = read.includes(l.id);
    return `<article class="lesson" data-testid="lesson" data-lesson="${esc(l.id)}">
      <button type="button" class="lesson-toggle" data-testid="lesson-toggle" data-lesson="${esc(l.id)}" aria-expanded="false" aria-controls="body-${esc(l.id)}">
        <span>
          <h3>${esc(l.name)}${isRead ? '<span class="lesson-read">Read</span>' : ''}</h3>
          <p class="lesson-tagline">${esc(l.tagline)}</p>
        </span>
        <span class="chev" aria-hidden="true">▾</span>
      </button>
      <div class="lesson-body" id="body-${esc(l.id)}" hidden>
        <p>${esc(l.explanation)}</p>
        <h3>How to spot it</h3>
        <ul>${l.howToSpot.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <h3>3 examples</h3>
        <div class="example-list" data-testid="examples">
          ${l.examples.map((ex) => `<div class="example"><div class="msg">${esc(ex.text)}<span class="flag-evidence">why: ${esc(ex.why)}</span></div></div>`).join('')}
        </div>
        <p class="lesson-todo">What to do: ${esc(l.whatToDo)}</p>
      </div>
    </article>`;
  }).join('');
  $$('.lesson-toggle', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const lesson = btn.dataset.lesson;
      const body = $('#body-' + lesson);
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      body.hidden = open;
      if (!open) {
        store.markLessonRead(lesson);
        if (!btn.querySelector('.lesson-read')) {
          const tag = document.createElement('span');
          tag.className = 'lesson-read';
          tag.textContent = 'Read';
          btn.querySelector('h3').appendChild(tag);
        }
      }
      updateLessonProgress();
    });
  });
  updateLessonProgress();
  renderQuiz();
}

function updateLessonProgress() {
  const n = store.load().lessonsRead.length;
  const el = $('#lessons-progress');
  if (el) el.textContent = `${n} of ${LESSONS.length} lessons read`;
}

// ------------------------- quiz -------------------------
function renderQuiz() {
  const root = $('#quiz');
  if (!root) return;
  if (quizState.done) {
    const res = scoreQuiz(quiz, quizState.answers);
    const q = store.load().quiz;
    root.innerHTML = `<div class="quiz-result" data-testid="quiz-result">
        <p class="quiz-progress">Quiz complete</p>
        <p class="score-big" data-testid="quiz-score">${res.score} / ${res.total}</p>
        <p>${esc(res.percent >= 80 ? 'Excellent! You can spot the red flags.' : res.percent >= 50 ? 'Good start. Read the lessons and try again.' : 'Keep learning. Read the lessons, then try again.')}</p>
        <p class="muted" data-testid="quiz-best">Best score: ${q.best ? `${q.best.score} / ${q.best.total}` : res.score + ' / ' + res.total} · Streak: ${q.streak} day${q.streak === 1 ? '' : 's'}</p>
        <ul class="review-list" data-testid="quiz-review">
          ${res.results.map((r, i) => `<li class="review-item ${r.correct ? 'ok' : 'no'}">
            <strong>Q${i + 1}: ${r.correct ? 'Correct' : 'Answer: ' + esc(r.answer)}</strong>
            <div>${esc(r.explanation)}</div>
          </li>`).join('')}
        </ul>
        <div class="quiz-actions" style="justify-content:center">
          <button type="button" class="btn primary small" data-testid="quiz-retry" id="quiz-retry">Try again</button>
        </div>
      </div>`;
    $('#quiz-retry').addEventListener('click', () => {
      quizState = { index: 0, answers: [], selected: null, done: false };
      renderQuiz();
    });
    return;
  }
  const i = quizState.index;
  const q = quiz[i];
  root.innerHTML = `<div data-testid="quiz-question">
      <p class="quiz-progress" data-testid="quiz-progress">Question ${i + 1} of ${quiz.length}</p>
      <p><strong>${esc(q.question)}</strong></p>
      <blockquote class="quiz-message" data-testid="quiz-message">${esc(q.message)}</blockquote>
      <div class="quiz-options" role="group" aria-label="Answer options">
        ${q.options.map((o) => `<button type="button" class="quiz-option" data-testid="quiz-option" data-option="${esc(o)}">${esc(o)}</button>`).join('')}
      </div>
      <div id="quiz-feedback"></div>
      <div class="quiz-actions">
        <button type="button" class="btn ghost small" id="quiz-skip" data-testid="quiz-skip">Skip</button>
      </div>
    </div>`;
  $$('.quiz-option', root).forEach((btn) => {
    btn.addEventListener('click', () => answerQuestion(btn.dataset.option));
  });
  $('#quiz-skip').addEventListener('click', () => answerQuestion(null));
}

function answerQuestion(option) {
  const i = quizState.index;
  const q = quiz[i];
  quizState.answers[i] = option;
  quizState.selected = option;
  const correct = option === q.answer;
  $$('.quiz-option').forEach((btn) => {
    btn.disabled = true;
    if (btn.dataset.option === q.answer) btn.classList.add('correct');
    if (btn.dataset.option === option && !correct) btn.classList.add('wrong');
    if (btn.dataset.option === option) btn.classList.add('selected');
  });
  const fb = $('#quiz-feedback');
  fb.innerHTML = `<div class="quiz-feedback ${correct ? 'ok' : 'no'}" data-testid="quiz-feedback" role="status">
      <strong>${correct ? 'Correct!' : (option === null ? 'Skipped.' : 'Not quite.')} Answer: ${esc(q.answer)}.</strong>
      <div>${esc(q.explanation)}</div>
    </div>
    <div class="quiz-actions">
      <button type="button" class="btn primary" data-testid="quiz-next" id="quiz-next">${i + 1 < quiz.length ? 'Next question' : 'See my score'}</button>
    </div>`;
  $('#quiz-next').addEventListener('click', () => {
    if (quizState.index + 1 >= quiz.length) {
      quizState.done = true;
      const res = scoreQuiz(quiz, quizState.answers);
      store.recordQuiz(res.score, res.total);
    } else {
      quizState.index += 1;
    }
    renderQuiz();
  });
}

// ------------------------- dashboard -------------------------
function renderDashboard() {
  const s = store.stats();
  const root = $('#dashboard');
  const q = s.quiz;
  const vNames = s.verdictNames;
  const maxVerdict = Math.max(1, ...Object.values(s.byVerdict));

  const verdictBars = ['misleading', 'needs_evidence', 'supported'].map((v) => `
    <div class="bar-row">
      <span>${esc(vNames[v].name)}</span>
      <div class="bar-track"><div class="bar-fill ${v}" style="width:${Math.round((s.byVerdict[v] / maxVerdict) * 100)}%"></div></div>
      <span class="bar-count">${s.byVerdict[v]}</span>
    </div>`).join('');

  const typeRows = Object.keys(s.byType).length
    ? Object.entries(s.byType).sort((a, b) => b[1].total - a[1].total).map(([t, c]) => `
        <tr>
          <td>${esc(s.typeNames[t] || t)}</td>
          <td class="num">${c.misleading}</td>
          <td class="num">${c.needs_evidence}</td>
          <td class="num">${c.supported}</td>
          <td class="num"><strong>${c.total}</strong></td>
        </tr>`).join('')
    : `<tr><td colspan="5" class="empty-note">No checks yet. Check a claim to see it here.</td></tr>`;

  const topFlags = s.topFlags.slice(0, 6);
  const maxFlag = Math.max(1, ...topFlags.map((f) => f.count));
  const flagsHtml = topFlags.length
    ? topFlags.map((f) => `
        <div class="bar-row">
          <span>${esc(f.name)}</span>
          <div class="bar-track"><div class="bar-fill flags" style="width:${Math.round((f.count / maxFlag) * 100)}%"></div></div>
          <span class="bar-count">${f.count}</span>
        </div>`).join('')
    : '<p class="empty-note">No red flags seen yet.</p>';

  const recentHtml = s.recent.length
    ? `<ul class="recent-list" data-testid="dash-recent">${s.recent.map((c) => `
        <li class="recent-item">
          <span class="badge ${esc(c.verdict)}">${esc(vNames[c.verdict] ? vNames[c.verdict].name : c.verdict)}</span>
          <span>${esc(s.typeNames[c.type] || c.type)}</span>
          <div class="snip">${esc(c.snippet)}…</div>
        </li>`).join('')}</ul>`
    : '<p class="empty-note">Your last 5 checks will appear here. Everything stays on this device.</p>';

  root.innerHTML = `
    <div class="card">
      <h2>Your dashboard</h2>
      <p class="muted">Saved only in this browser. No account, no cloud.</p>
      <div class="dash-grid">
        <div class="stat-card"><div class="stat-num" data-testid="dash-total">${s.totalChecks}</div><div class="stat-label">Claims checked</div></div>
        <div class="stat-card"><div class="stat-num" data-testid="dash-lessons">${s.lessonsRead} / ${s.lessonsTotal}</div><div class="stat-label">Lessons read</div></div>
        <div class="stat-card"><div class="stat-num" data-testid="dash-quiz-best">${q.best ? `${q.best.score} / ${q.best.total}` : '–'}</div><div class="stat-label">Best quiz score</div></div>
        <div class="stat-card"><div class="stat-num" data-testid="dash-streak">${q.streak}</div><div class="stat-label">Day streak (quiz)</div></div>
      </div>
    </div>
    <div class="card">
      <h2>Verdicts</h2>
      ${verdictBars}
    </div>
    <div class="card">
      <h2>Verdicts by claim type</h2>
      <table class="type-table" data-testid="dash-types">
        <thead><tr><th>Type</th><th class="num">Misleading</th><th class="num">Needs ev.</th><th class="num">Supported</th><th class="num">Total</th></tr></thead>
        <tbody>${typeRows}</tbody>
      </table>
    </div>
    <div class="card">
      <h2>Red flags seen most</h2>
      <div data-testid="dash-flags">${flagsHtml}</div>
    </div>
    <div class="card">
      <h2>Quiz progress</h2>
      <p>Attempts: <strong data-testid="dash-quiz-attempts">${q.attempts}</strong> · Last score: <strong data-testid="dash-quiz-last">${q.last ? `${q.last.score} / ${q.last.total}` : '–'}</strong></p>
      <p class="muted">Read lessons in Learn mode and take the practice quiz to build your streak.</p>
    </div>
    <div class="card">
      <h2>Recent checks</h2>
      ${recentHtml}
    </div>
    <div class="card">
      <button type="button" class="btn ghost small" id="reset-btn" data-testid="reset-btn">Clear my local data</button>
      <span class="copy-status" id="reset-status" role="status"></span>
    </div>`;
  $('#reset-btn').addEventListener('click', () => {
    store.reset();
    renderDashboard();
    const st = $('#reset-status');
    if (st) st.textContent = 'Local data cleared.';
  });
}

// ------------------------- offline status & service worker -------------------------
function setNetStatus() {
  const el = $('#net-status');
  if (!el) return;
  const online = navigator.onLine;
  el.textContent = online ? 'Online' : 'Offline: app still works';
  el.classList.toggle('offline', !online);
}

async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    const el = $('#net-status');
    if (el && navigator.onLine) el.textContent = 'Offline ready';
    document.documentElement.dataset.offlineReady = 'true';
  } catch (e) {
    console.warn('Service worker registration failed:', e.message);
  }
}

// ------------------------- init -------------------------
function init() {
  $$('.tab').forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = $$('.tab');
      const i = tabs.indexOf(tab);
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      activateTab(next.dataset.tab);
    });
  });

  $('#check-btn').addEventListener('click', onCheck);
  $('#claim-input').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') onCheck();
  });
  $$('.chip[data-example]').forEach((chip) => {
    chip.addEventListener('click', () => {
      $('#claim-input').value = chip.dataset.example;
      onCheck();
    });
  });

  window.addEventListener('online', setNetStatus);
  window.addEventListener('offline', setNetStatus);
  setNetStatus();
  registerSW();
  initClassifier();
}

init();

// Expose for tests and debugging (pure modules live in js/).
window.__truthdose = { analyze, store, get classifier() { return classifier; }, get classifierError() { return classifierError; } };
