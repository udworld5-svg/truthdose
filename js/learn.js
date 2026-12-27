// Learn mode logic: builds the practice quiz from the lessons and scores answers.

import { LESSONS } from './learn-data.js';
import { RED_FLAGS, RED_FLAG_ORDER } from './redflags.js';

// One question per lesson. Deterministic, so tests and the quiz always match.
export function buildQuiz() {
  return LESSONS.map((lesson, i) => {
    const correct = RED_FLAGS[lesson.id].name;
    const distractors = [3, 6, 9].map((offset) => {
      const id = RED_FLAG_ORDER[(RED_FLAG_ORDER.indexOf(lesson.id) + offset) % RED_FLAG_ORDER.length];
      return RED_FLAGS[id].name;
    });
    // Place the correct answer in a rotating position.
    const options = distractors.slice();
    options.splice(i % 4, 0, correct);
    const example = lesson.examples[2];
    return {
      id: 'q-' + lesson.id,
      lessonId: lesson.id,
      question: 'Which red flag is in this message?',
      message: example.text,
      options,
      answer: correct,
      explanation: example.why + ' ' + RED_FLAGS[lesson.id].whatToDo
    };
  });
}

export function scoreQuiz(quiz, answers) {
  let score = 0;
  const results = quiz.map((q, i) => {
    const given = answers[i] ?? null;
    const correct = given === q.answer;
    if (correct) score++;
    return { id: q.id, given, correct, answer: q.answer, explanation: q.explanation };
  });
  return { score, total: quiz.length, percent: Math.round((score / quiz.length) * 100), results };
}
