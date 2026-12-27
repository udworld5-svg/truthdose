// Local storage layer for the dashboard. No account, no server, data stays on the device.

import { LESSONS } from './learn-data.js';
import { RED_FLAGS } from './redflags.js';
import { TYPE_NAMES, VERDICTS } from './verdict.js';

export const STORAGE_KEY = 'truthdose:v1';

export function emptyState() {
  return {
    version: 1,
    checks: [],
    quiz: { attempts: 0, best: null, last: null, streak: 0, lastDate: null },
    lessonsRead: []
  };
}

function todayStr(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

export function createStore(storage) {
  const backend = storage || (typeof localStorage !== 'undefined' ? localStorage : null);

  function load() {
    if (!backend) return emptyState();
    try {
      const raw = backend.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      const base = emptyState();
      return {
        ...base,
        ...parsed,
        checks: Array.isArray(parsed.checks) ? parsed.checks : [],
        quiz: { ...base.quiz, ...(parsed.quiz || {}) },
        lessonsRead: Array.isArray(parsed.lessonsRead) ? parsed.lessonsRead : []
      };
    } catch (e) {
      return emptyState();
    }
  }

  function save(state) {
    if (!backend) return state;
    try { backend.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
    return state;
  }

  function recordCheck(result, now = new Date()) {
    const state = load();
    state.checks.push({
      ts: now.toISOString(),
      type: result.type,
      verdict: result.verdict,
      confidence: result.confidence,
      flags: result.flags.map((f) => f.id),
      snippet: String(result.text || '').slice(0, 80)
    });
    if (state.checks.length > 200) state.checks = state.checks.slice(-200);
    return save(state);
  }

  function recordQuiz(score, total, now = new Date()) {
    const state = load();
    const q = state.quiz;
    const today = todayStr(now);
    q.attempts += 1;
    q.last = { score, total };
    if (q.best === null || score > q.best.score) q.best = { score, total };
    if (q.lastDate === today) {
      // same day: streak stays
    } else if (q.lastDate && daysBetween(q.lastDate, today) === 1) {
      q.streak += 1;
    } else {
      q.streak = 1;
    }
    q.lastDate = today;
    return save(state);
  }

  function markLessonRead(id) {
    const state = load();
    if (!state.lessonsRead.includes(id)) state.lessonsRead.push(id);
    return save(state);
  }

  function reset() {
    return save(emptyState());
  }

  function stats() {
    const state = load();
    const byVerdict = { misleading: 0, needs_evidence: 0, supported: 0 };
    const byType = {};
    const flagCounts = {};
    for (const c of state.checks) {
      if (byVerdict[c.verdict] !== undefined) byVerdict[c.verdict]++;
      if (!byType[c.type]) byType[c.type] = { misleading: 0, needs_evidence: 0, supported: 0, total: 0 };
      byType[c.type][c.verdict] = (byType[c.type][c.verdict] || 0) + 1;
      byType[c.type].total++;
      for (const f of c.flags || []) flagCounts[f] = (flagCounts[f] || 0) + 1;
    }
    const topFlags = Object.entries(flagCounts)
      .map(([id, count]) => ({ id, count, name: RED_FLAGS[id] ? RED_FLAGS[id].name : id }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return {
      state,
      totalChecks: state.checks.length,
      byVerdict,
      byType,
      topFlags,
      quiz: state.quiz,
      lessonsRead: state.lessonsRead.length,
      lessonsTotal: LESSONS.length,
      recent: state.checks.slice(-5).reverse(),
      verdictNames: VERDICTS,
      typeNames: TYPE_NAMES
    };
  }

  return { load, save, recordCheck, recordQuiz, markLessonRead, reset, stats };
}
