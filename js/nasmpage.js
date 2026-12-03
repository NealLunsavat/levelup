// The NASM tab: today's lessons and their deadline, the projected finish date that moves as you
// log, the course map, and the exam campaign. Lessons are logged as 'lesson' records.
import { html, useState } from '../vendor/preact-htm.js';
import { CHAPTER_XP, DAILY_TARGET_LATE_XP, DAILY_TARGET_XP, LESSON_XP, isCrit } from './rpgMath.js';
import { NASM_SECTIONS, fmtClock } from './routine.js';
import { questionsFor } from './nasm.js';
import { put, remove } from './store.js';
import { feedback } from './fx.js';
import { Bar, Card, Sheet, celebrate, useApp } from './components.js';
import { NumInput } from './logsheet.js';
import { NasmCampaign } from './campaigncards.js';
import { daysBetween, parseDate } from './util.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDay = (date, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => parseDate(date).toLocaleDateString([], opts);
const fmtIn = ms => {
  const m = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
};
const lessonName = l => (l.quiz ? `Ch ${l.chapter} quiz` : `Ch ${l.chapter} · Lesson ${l.lesson}/${l.of}`);
const stepShort = l => (l.quiz ? 'quiz' : `L${l.lesson}`);
const stepRange = u => (u.count === 1 ? `Ch ${u.from.chapter} ${stepShort(u.from)}`
  : u.from.chapter === u.to.chapter ? `Ch ${u.from.chapter} · ${stepShort(u.from)}–${stepShort(u.to)}`
  : `Ch ${u.from.chapter} ${stepShort(u.from)} → Ch ${u.to.chapter} ${stepShort(u.to)}`);
const scoreClass = n => (n == null ? 'muted' : n >= 80 ? 'good-text' : n >= 70 ? '' : 'bad-text');

// Save the nasm record (course settings live there).
function useNasmSave() {
  const { data } = useApp();
  const rec = data.nasm ?? { id: 'nasm', type: 'nasm' };
  return patch => put({ ...rec, id: 'nasm', type: 'nasm', ...patch });
}

// Tick lessons off in order: tapping a later lesson finishes every one before it too. A chapter quiz
// asks for your score; lessons past a quiz you haven't taken wait for it.
function useLessons() {
  const { game, data, toast, crit } = useApp();
  const c = game.nasm.course;
  const [quizFor, setQuizFor] = useState(null); // the quiz step being scored
  const quizBefore = i => c.chapters.find(ch => ch.quizAt >= c.pointer && ch.quizAt < i);

  // After saving: celebrate a chapter, the day's target, or just the lesson.
  function report(saved, upTo, steps, label, baseXP) {
    const critHit = isCrit(saved.id);
    const chapterDone = c.chapters.find(ch => c.pointer < ch.end && ch.end <= upTo + 1);
    const hitNow = c.today.target > 0 && c.today.done < c.today.target && c.today.done + steps >= c.today.target;
    if (critHit) crit();
    else feedback(chapterDone || hitNow ? 'levelup' : 'log', chapterDone ? 'heavy' : 'double');
    if (chapterDone) {
      celebrate();
      toast(`📗 Chapter ${chapterDone.n} cleared! +${CHAPTER_XP} INT`);
    } else if (hitNow) {
      toast(`🎯 Today's target hit! +${Date.now() <= c.today.deadline ? DAILY_TARGET_XP : DAILY_TARGET_LATE_XP} INT`);
    } else toast(`📘 ${label} · +${Math.round(baseXP * game.multiplierNow) * (critHit ? 2 : 1)} INT`);
  }

  const finish = lesson => {
    if (lesson.index < c.pointer) return;
    const blocker = quizBefore(lesson.index);
    if (blocker) {
      toast(`📝 Take the Chapter ${blocker.n} quiz first`);
      return setQuizFor(c.lessonAt(blocker.quizAt));
    }
    if (lesson.quiz) return setQuizFor(lesson);
    const count = lesson.index - c.pointer + 1;
    const saved = put({ type: 'log', kind: 'lesson', skill: 'study', date: game.today, createdAt: Date.now(), count, chapter: lesson.chapter, lesson: lesson.lesson });
    report(saved, lesson.index, count, lessonName(lesson), LESSON_XP * count);
  };

  function saveQuiz(score) {
    const q = quizFor;
    setQuizFor(null);
    const now = Date.now();
    // Any lessons of the chapter you hadn't ticked yet count as done first.
    const before = q.index - c.pointer;
    if (before > 0) put({ type: 'log', kind: 'lesson', skill: 'study', date: game.today, createdAt: now - 1, count: before, chapter: q.chapter, lesson: q.of });
    const saved = put({ type: 'log', kind: 'quiz', skill: 'study', date: game.today, createdAt: now, chapterQuiz: q.chapter, score, topic: `Chapter ${q.chapter} quiz` });
    report(saved, q.index, before + 1, `Chapter ${q.chapter} quiz: ${score}%`, 20 + score / 2);
  }

  // Undo the most recent lesson or chapter quiz logged today.
  const todays = data.logs.filter(l => l.date === game.today && (l.kind === 'lesson' || (l.kind === 'quiz' && l.chapterQuiz)));
  const undo = () => {
    const mine = [...todays].sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!mine) return;
    if (mine.kind === 'lesson' && (Number(mine.count) || 1) > 1) put({ ...mine, count: mine.count - 1 });
    else remove(mine.id);
    feedback('tick');
  };
  const sheet = quizFor && html`<${QuizSheet} q=${quizFor} onSave=${saveQuiz} onClose=${() => setQuizFor(null)} />`;
  return { finish, undo, canUndo: todays.length > 0, sheet };
}

// The score from the chapter quiz's percentage meter.
function QuizSheet({ q, onSave, onClose }) {
  const [score, setScore] = useState('');
  const ok = score !== '' && score >= 0 && score <= 100;
  return html`<${Sheet} title=${`📝 Chapter ${q.chapter} quiz`} onClose=${onClose}>
    <div class="form">
      <p class="muted small">${q.title}. Enter the percentage from the quiz meter: +${CHAPTER_XP} INT for clearing the chapter, plus 20 + half your score.</p>
      <label class="field"><span>Score (%)</span><${NumInput} places=${0} value=${score} placeholder="e.g. 85" onChange=${v => setScore(v === '' ? '' : Math.min(100, v))} /></label>
      <div class="form-actions">
        <button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
        <button type="button" class="btn primary grow" disabled=${!ok} onClick=${() => onSave(score)}>Clear Chapter ${q.chapter}</button>
      </div>
    </div>
  <//>`;
}

export function NasmPage() {
  const { game } = useApp();
  const c = game.nasm.course;
  return html`<div class="page">
    <div class="section-head"><h2>📘 NASM CPT</h2><span class="muted small">${c.chapters.reduce((n, x) => n + Math.max(0, x.quizAt - Math.max(c.pointer, x.start)), 0)} lessons + ${c.chapters.length - c.chaptersDone.length} quizzes to go</span></div>
    ${!c.started && html`<${StartPoint} first />`}
    <${CourseHero} />
    <${TodayLessons} />
    <${FinishLine} />
    <${CourseMap} />
    <${AmbushPool} />
    <${NasmCampaign} />
  </div>`;
}

function CourseHero() {
  const { game } = useApp();
  const c = game.nasm.course;
  const ahead = c.ahead;
  return html`<${Card} class="course-hero">
    <div class="hero-row">
      <div class="hero-main">
        <div class="kicker">${c.finished ? 'COURSE COMPLETE' : 'NOW ON'}</div>
        <div class="hero-title">${c.finished ? '🎓 Every chapter done' : c.current.quiz ? `Chapter ${c.current.chapter} · Chapter quiz` : `Chapter ${c.current.chapter} · Lesson ${c.current.lesson} of ${c.current.of}`}</div>
        ${!c.finished && html`<div class="muted small">${c.current.title}</div>`}
      </div>
      <div class="hero-pct"><b>${Math.round(c.pct * 100)}%</b><span class="tiny muted">${c.pointer}/${c.total} steps</span></div>
    </div>
    <${Bar} pct=${c.pct} color="var(--cyan)" />
    <div class="hero-stats">
      <div><b>${c.chaptersDone.length}/${c.chapters.length}</b><span>Chapters</span></div>
      <div><b>${fmtDay(c.finishDate, { month: 'short', day: 'numeric' })}</b><span>${c.finished ? 'Finished' : 'Projected finish'}</span></div>
      <div><b class=${ahead >= 0 ? 'good-text' : 'bad-text'}>${ahead === 0 ? 'On time' : `${Math.abs(ahead)}d ${ahead > 0 ? 'early' : 'late'}`}</b><span>vs ${fmtDay(c.targetDate, { month: 'short', day: 'numeric' })}</span></div>
      <div><b>🔥 ${c.streak}</b><span>Day streak</span></div>
    </div>
  <//>`;
}

function TodayLessons({ compact = false }) {
  const { game } = useApp();
  const c = game.nasm.course;
  const t = c.today;
  const { finish, undo, canUndo, sheet } = useLessons();
  const now = game.now;
  const next = t.lessons.find(l => !l.done);
  const deadlineText = t.target > 0
    ? t.status === 'hit' ? '✓ Target hit' : t.status === 'late' ? '✓ Hit late' : now <= t.deadline ? `Due ${fmtClock(c.due)} · ${fmtIn(t.deadline - now)} left` : `⌛ Past ${fmtClock(c.due)}`
    : 'No target today';
  const right = html`<span class=${'small ' + (t.status === 'overdue' ? 'bad-text' : t.status === 'hit' || t.status === 'late' ? 'good-text' : 'muted')}>${deadlineText}</span>`;

  if (c.finished) {
    return compact ? null : html`<${Card} title="🎯 Today's lessons">
      <p class="small">All ${c.total} lessons are done. Act II: drill the high-yield topics and take full practice exams.</p>
    <//>`;
  }

  if (compact) {
    return html`<${Card} title="📘 Today's lessons" right=${right} class="lessons-compact">
      <div class="row-between">
        <span class="small">${t.target > 0 ? html`<b>${Math.min(t.done, t.target)}/${t.target}</b> done` : html`<b>${t.done}</b> extra done`} · next: ${next ? lessonName(next) : '—'}</span>
        <a class="link small" href="#/nasm">Plan ›</a>
      </div>
      <${Bar} pct=${t.target ? Math.min(1, t.done / t.target) : 0} color="var(--cyan)" thin />
      <div class="form-actions">
        ${next && html`<button class="btn small primary" onClick=${() => finish(next)}>✓ Finished ${lessonName(next)}</button>`}
        <span class="tiny muted">Finish line: <b>${fmtDay(c.finishDate, { month: 'short', day: 'numeric' })}</b></span>
      </div>
      ${sheet}
    <//>`;
  }

  return html`<${Card} title="🎯 Today's lessons" right=${right}>
    ${t.target > 0
      ? html`<p class="muted small">${t.target} step${t.target === 1 ? '' : 's'} due by <b>${fmtClock(c.due)}</b> (a lesson or a chapter quiz): +${LESSON_XP} INT a lesson, +${DAILY_TARGET_XP} INT for hitting the target on time (+${DAILY_TARGET_LATE_XP} later today). Extra lessons move your finish date up.</p>`
      : html`<p class="muted small">${DOW[parseDate(game.today).getDay()]} isn't a study day, so nothing's due. Any lesson you do today is banked and moves your finish date up.</p>`}
    ${t.status === 'overdue' && html`<div class="banner warn small">⌛ Past the deadline. Finishing today still gets +${DAILY_TARGET_LATE_XP} INT and keeps your streak.</div>`}
    <div class="lesson-list">
      ${t.lessons.map(l => html`<button class=${'lesson' + (l.done ? ' on' : '') + (l.bonus ? ' bonus' : '')} onClick=${() => (l.done ? null : finish(l))} disabled=${l.done} aria-pressed=${l.done}>
        <span class="check-box">${l.done ? '✓' : ''}</span>
        <span class="grow">${l.quiz
          ? html`<b>📝 Ch ${l.chapter} · Chapter quiz</b>${l.done ? html` <span class=${'small ' + scoreClass(l.score)}>${l.score != null ? `${l.score}%` : 'no score'}</span>` : ''}`
          : html`<b>Ch ${l.chapter} · Lesson ${l.lesson}</b> <span class="tiny muted">of ${l.of}</span>`}<br /><span class="tiny muted">${l.title}</span></span>
        <span class="reward">${l.bonus ? 'Bonus' : l.quiz ? `+${CHAPTER_XP}` : `+${LESSON_XP}`}</span>
      </button>`)}
    </div>
    ${canUndo && html`<button class="link tiny" onClick=${undo}>Undo the last one</button>`}
    ${sheet}
  <//>`;
}

export const LessonsToday = () => html`<${TodayLessons} compact />`;

function FinishLine() {
  const { game } = useApp();
  const c = game.nasm.course;
  const save = useNasmSave();
  const [edit, setEdit] = useState(false);
  const toggleDay = d => {
    const days = c.studyDays.includes(d) ? c.studyDays.filter(x => x !== d) : [...c.studyDays, d].sort();
    if (days.length) save({ studyDays: days });
  };
  const ahead = c.ahead;
  return html`<${Card} title="🏁 Finish line" right=${html`<button class="link small" onClick=${() => setEdit(!edit)}>${edit ? 'Done' : 'Change plan'}</button>`}>
    <div class="finish">
      <div class="finish-date">
        <span class="tiny muted">${c.finished ? 'FINISHED' : 'PROJECTED FINISH'}</span>
        <b>${fmtDay(c.finishDate, { weekday: 'short', month: 'long', day: 'numeric' })}</b>
        <span class="small muted">${c.finished ? '' : `${daysBetween(game.today, c.finishDate)} days from today`}</span>
      </div>
      <div class=${'finish-vs ' + (ahead >= 0 ? 'good' : 'bad')}>
        ${ahead > 0 ? `${ahead} day${ahead === 1 ? '' : 's'} ahead of` : ahead < 0 ? `${-ahead} day${ahead === -1 ? '' : 's'} behind` : 'Right on'} your target, ${fmtDay(c.targetDate, { month: 'short', day: 'numeric' })}
      </div>
    </div>
    <p class="tiny muted">${c.pace} lesson${c.pace === 1 ? '' : 's'} a day on ${c.studyDays.map(d => DOW[d]).join(', ')}. Miss a day and the date slides back; do extra and it moves up.</p>
    ${!c.finished && c.paceNeeded != null && c.paceNeeded > c.pace && html`<div class="row-between pace-hint">
      <span class="small">To still hit ${fmtDay(c.targetDate, { month: 'short', day: 'numeric' })}: <b>${c.paceNeeded} a day</b></span>
      <button class="btn small" onClick=${() => save({ pace: c.paceNeeded })}>Use ${c.paceNeeded}/day</button>
    </div>`}
    ${edit && html`<div class="plan-edit">
      <div class="field"><span>Lessons per study day (a chapter quiz counts as one)</span>
        <div class="stepper">
          <button type="button" class="btn small" onClick=${() => save({ pace: Math.max(1, c.pace - 1) })}>−</button>
          <b>${c.pace}</b>
          <button type="button" class="btn small" onClick=${() => save({ pace: c.pace + 1 })}>+</button>
        </div>
      </div>
      <div class="field"><span>Study days</span>
        <div class="chip-row">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<button type="button" class=${'chip-btn' + (c.studyDays.includes(d) ? ' on' : '')} onClick=${() => toggleDay(d)}>${DOW[d]}</button>`)}</div>
      </div>
      <div class="row">
        <label class="field"><span>Lessons due by</span><input type="time" value=${c.due} onChange=${e => e.target.value && save({ due: e.target.value })} /></label>
        <label class="field"><span>Target finish</span><input type="date" value=${c.targetDate} onChange=${e => save({ targetDate: e.target.value || null })} /></label>
      </div>
      <p class="tiny muted">The target starts as the end of Act I (3 weeks before the exam), leaving time to drill and take practice exams.</p>
    </div>`}
    ${c.upcoming.length > 0 && html`<div class="upcoming">
      <div class="tiny muted">COMING UP</div>
      ${c.upcoming.map(u => html`<div class="up-row">
        <span>${fmtDay(u.date)}</span>
        <span class="small">${stepRange(u)}</span>
      </div>`)}
    </div>`}
  <//>`;
}

// Set where you are in the course (also used the first time you open the tab).
function StartPoint({ first = false, onDone }) {
  const { game } = useApp();
  const c = game.nasm.course;
  const save = useNasmSave();
  const cur = c.current ?? { chapter: c.chapters.length, lesson: c.chapters.at(-1).steps };
  const [ch, setCh] = useState(cur.chapter);
  const [ls, setLs] = useState(cur.lesson);
  const chapter = c.chapters[ch - 1];
  function apply() {
    // Lessons logged in the app stay; the starting point shifts so you land where you said.
    const want = chapter.start + Math.min(ls, chapter.steps) - 1;
    const base = Math.max(0, want - (c.pointer - c.baseline));
    const at = c.lessonAt(Math.min(base, c.total - 1));
    save({ startAt: base >= c.total ? { chapter: c.chapters.length, lesson: c.chapters.at(-1).steps + 1 } : { chapter: at.chapter, lesson: at.lesson } });
    feedback('quest', 'double');
    onDone?.();
  }
  const body = html`<div class="form">
    <div class="row">
      <label class="field"><span>Chapter</span>
        <select value=${ch} onChange=${e => { setCh(Number(e.target.value)); setLs(1); }}>
          ${c.chapters.map(x => html`<option value=${x.n}>${x.n}. ${x.title}</option>`)}
        </select>
      </label>
      <label class="field"><span>Next lesson</span>
        <select value=${ls} onChange=${e => setLs(Number(e.target.value))}>
          ${Array.from({ length: chapter.lessons }, (_, i) => html`<option value=${i + 1}>Lesson ${i + 1} of ${chapter.lessons}</option>`)}
          <option value=${chapter.steps}>The chapter quiz</option>
        </select>
      </label>
    </div>
    <button class="btn primary" onClick=${apply}>${first ? 'Start from here' : 'Move me here'}</button>
  </div>`;
  if (!first) return body;
  return html`<${Card} title="📍 Where are you in the course?" class="notice-card">
    <p class="muted small">Pick the next lesson (or chapter quiz) you haven't done.</p>
    ${body}
  <//>`;
}

function CourseMap() {
  const { game } = useApp();
  const c = game.nasm.course;
  const save = useNasmSave();
  const { data } = useApp();
  const [edit, setEdit] = useState(false);
  const [moving, setMoving] = useState(false);
  const setCount = (ch, n) => save({ lessonCounts: { ...(data.nasm?.lessonCounts ?? {}), [ch.n - 1]: Math.max(1, Math.min(40, n)) } });
  const sections = [...new Set(c.chapters.map(x => x.section))];
  return html`<${Card} title="🗺️ Course map" right=${html`<button class="link small" onClick=${() => setEdit(!edit)}>${edit ? 'Done' : 'Edit lessons'}</button>`}>
    ${edit && html`<p class="tiny muted">Lessons per chapter (each chapter also ends with its quiz). Your targets and finish date update right away.</p>`}
    ${sections.map(sec => html`<div class="course-section">
      <div class="tiny muted">SECTION ${sec} · ${NASM_SECTIONS[sec].toUpperCase()}</div>
      ${c.chapters.filter(x => x.section === sec).map(x => {
        const done = Math.max(0, Math.min(x.lessons, c.pointer - x.start));
        const quizDone = c.pointer >= x.end;
        const score = c.quizScores[x.n];
        const state = quizDone ? 'done' : done > 0 || (c.current?.chapter === x.n) ? 'current' : 'todo';
        return html`<div class=${'ch-row ' + state}>
          <span class="ch-n">${state === 'done' ? '✓' : x.n}</span>
          <span class="grow"><span class="small">${x.title}</span>
            ${!edit && html`<${Bar} pct=${(done + (quizDone ? 1 : 0)) / x.steps} color="var(--cyan)" thin />`}
          </span>
          ${edit ? html`<span class="stepper small">
              <button type="button" class="btn small" onClick=${() => setCount(x, x.lessons - 1)}>−</button>
              <b>${x.lessons}</b>
              <button type="button" class="btn small" onClick=${() => setCount(x, x.lessons + 1)}>+</button>
            </span>`
            : html`<span class="ch-meta"><span class="tiny muted">${done}/${x.lessons}</span>${quizDone && html`<span class=${'tiny ' + scoreClass(score)}>📝 ${score != null ? `${score}%` : '—'}</span>`}</span>`}
        </div>`;
      })}
    </div>`)}
    <div class="form-actions">
      <button class="link small" onClick=${() => setMoving(!moving)}>${moving ? 'Cancel' : '📍 Set where I am'}</button>
    </div>
    ${moving && html`<${StartPoint} onDone=${() => setMoving(false)} />`}
  <//>`;
}

function AmbushPool() {
  const { game, data } = useApp();
  const c = game.nasm.course;
  const pool = questionsFor(c.chaptersDone);
  const fights = data.ambushes.filter(a => a.date >= game.fresh.date);
  const wins = fights.filter(a => a.correct).length;
  return html`<${Card} title="⚔️ Random encounters">
    ${c.chaptersDone.length
      ? html`<p class="small">Ambushes during your IT shift ask about the <b>${c.chaptersDone.length} chapter${c.chaptersDone.length === 1 ? '' : 's'}</b> you've finished: <b>${pool.length}</b> questions in the pool. Every chapter you clear adds its questions.</p>`
      : html`<p class="small">Ambushes are off until you finish Chapter ${c.current?.chapter ?? 1}. After that they only ask about chapters you've done.</p>`}
    ${fights.length > 0 && html`<div class="tiny muted">This season: ${wins}/${fights.length} won (${Math.round((wins / fights.length) * 100)}%)</div>`}
  <//>`;
}
