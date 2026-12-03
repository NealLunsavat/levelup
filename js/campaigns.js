// Progress systems from the weekly routine: the Circadian Lock, the Chain, the NASM and Far Cry
// campaigns, the Safe House and the Sunday debrief. Like everything else, these are recomputed
// from your records, so they always agree across devices.
import { CIRCADIAN_LOCK_NIGHTS, QUEST_GRACE_MIN } from './rpgMath.js';
import {
  CUT_ORDER, DEFAULT_LESSONS_DUE, DEFAULT_PACE, DEFAULT_STUDY_DAYS, EXAM_PLAN_DATE, FAR_CRY, FAR_CRY_DEFAULT_BASELINE,
  FAR_CRY_WEEKLY_HOURS, NASM_COURSE, ROUTINE_START, ROUTINE_TRACK_FROM, SPRINT_MINIMUM, countSprints, nasmActs,
  safeHouseFor, sleepCheck,
} from './routine.js';
import { addDays, dayOfWeek, daysBetween, parseDate, sum, timeOn, weekStart } from './util.js';

const isWeekend = date => [0, 6].includes(dayOfWeek(date));
const latest = list => list.reduce((a, b) => (!a || b.createdAt > a.createdAt ? b : a), null);

// ---- Circadian Lock: 5 nights in a row in bed and up within 30 minutes of plan = +5% XP ----

export function circadianLocks(logs, today) {
  const byDate = {};
  for (const l of logs) {
    if (l.kind !== 'sleep' || l.createdAt < ROUTINE_TRACK_FROM) continue;
    if (!byDate[l.date] || l.createdAt > byDate[l.date].createdAt) byDate[l.date] = l;
  }
  const periods = [];
  let run = 0;
  let prev = null;
  let open = null;
  // A lock holds until a night is off rhythm, or a whole day passes without a sleep log.
  const lapse = date => parseDate(addDays(date, 2)).getTime();
  for (const date of Object.keys(byDate).sort()) {
    const l = byDate[date];
    if (prev && date !== addDays(prev, 1)) {
      if (open) open.end = lapse(prev);
      open = null;
      run = 0;
    }
    if (sleepCheck(l).onRhythm) {
      run++;
      if (run === CIRCADIAN_LOCK_NIGHTS) periods.push((open = { start: l.createdAt, end: null }));
    } else {
      if (open) open.end = l.createdAt;
      open = null;
      run = 0;
    }
    prev = date;
  }
  if (open) open.end = lapse(prev);
  const streak = prev && prev >= addDays(today, -1) ? run : 0;
  return {
    streak,
    activeAt: t => periods.some(p => t >= p.start && t < p.end),
  };
}

// ---- The Chain: one link a day for sleep + gym (+ 2 study sprints on weekdays) ----

export function evaluateChain(byDate, mains, today, from = ROUTINE_START) {
  const keystoneSet = date => mains.some(m => m.date === addDays(date, 1) && m.title && m.createdAt < parseDate(addDays(date, 1)).getTime() + 6 * 3600000);
  // Up to 12 weeks, Monday to Sunday, starting no earlier than the routine's first week.
  const earliest = weekStart(ROUTINE_START);
  const twelve = addDays(weekStart(today), -77);
  const first = twelve > earliest ? twelve : earliest;
  const days = [];
  for (let d = first; d <= addDays(weekStart(today), 6); d = addDays(d, 1)) {
    const dayLogs = byDate[d] || [];
    const sleepLog = latest(dayLogs.filter(l => l.kind === 'sleep'));
    const sleep = sleepLog ? sleepCheck(sleepLog) : null;
    const sprints = countSprints(dayLogs);
    const weekend = isWeekend(d);
    const links = {
      sleep: !!sleep && !sleep.short && !sleep.late,
      gym: dayLogs.some(l => l.kind === 'workout'),
      sprints: weekend || sprints >= SPRINT_MINIMUM,
      macros: dayLogs.some(l => l.kind === 'macros'),
      keystone: keystoneSet(d),
    };
    days.push({
      date: d, ...links, sprintCount: sprints, weekend,
      linked: links.sleep && links.gym && links.sprints,
      pre: d < from, future: d > today, today: d === today,
    });
  }
  // The streak counts back from today (if it's already linked) or yesterday. Today isn't broken until it's over.
  const tracked = days.filter(x => !x.pre && !x.future);
  let streak = 0;
  for (let i = tracked.length - 1; i >= 0; i--) {
    const x = tracked[i];
    if (x.linked) streak++;
    else if (!x.today) break;
  }
  let best = 0;
  let run = 0;
  for (const x of tracked) {
    if (x.linked) best = Math.max(best, ++run);
    else if (!x.today) run = 0;
  }
  return { days, streak, best, today: days.find(x => x.today) };
}

// ---- NASM course: lessons, the daily target and the projected finish ----

// The course map. Each chapter is its lessons followed by its quiz, laid out as "steps" in one long
// list: a chapter covers steps [start, end), and its quiz is step end − 1.
export function courseMap(nasm) {
  const counts = nasm?.lessonCounts ?? {};
  let off = 0;
  return NASM_COURSE.map((c, i) => {
    const lessons = Math.max(1, Math.round(Number(counts[i]) || c.lessons));
    const ch = { ...c, n: i + 1, lessons, steps: lessons + 1, start: off, end: off + lessons + 1, quizAt: off + lessons };
    off += lessons + 1;
    return ch;
  });
}

// Where you are, worked out from 'lesson' logs (count lessons) and 'chapter' logs (finish a whole
// chapter), on top of where you started. Lessons are numbered 0..total-1 across the whole course.
export function evaluateCourse(logs, nasm, today, now, targetDefault, from = '0000-00-00') {
  const chapters = courseMap(nasm);
  const total = chapters.at(-1).end;
  const chapterHolding = p => chapters.find(c => p < c.end) ?? null;
  const baseChapters = Math.min(chapters.length, Number(nasm?.baseline) || 0);
  // Where you started: a chapter and the lesson you were on, so changing lesson counts never moves you.
  const at = nasm?.startAt;
  const atCh = at && chapters[Math.min(chapters.length, Math.max(1, Number(at.chapter) || 1)) - 1];
  const baseline = atCh ? atCh.start + Math.min(atCh.steps, Math.max(0, (Number(at.lesson) || 1) - 1))
    : baseChapters ? chapters[baseChapters - 1].end : 0;
  const pace = Math.max(1, Math.round(Number(nasm?.pace) || DEFAULT_PACE));
  const studyDays = nasm?.studyDays?.length ? nasm.studyDays : DEFAULT_STUDY_DAYS;
  const due = nasm?.due || DEFAULT_LESSONS_DUE;
  const isStudyDay = d => studyDays.includes(dayOfWeek(d));

  const events = logs
    .filter(l => l.kind === 'lesson' || l.kind === 'chapter' || (l.kind === 'quiz' && l.chapterQuiz))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  let p = baseline;
  const steps = [];
  for (const l of events) {
    const fromP = p;
    if (l.kind === 'lesson') {
      // Lessons step past a chapter quiz you haven't taken (it shows as not scored).
      let n = Math.max(1, Math.round(Number(l.count) || 1));
      while (n > 0 && p < total) {
        if (!chapters.some(c => c.quizAt === p)) n--;
        p++;
      }
    } else if (l.kind === 'quiz') {
      const c = chapters[Number(l.chapterQuiz) - 1];
      if (c) p = Math.max(p, c.end);
    } else {
      const c = l.chapter ? chapters[Number(l.chapter) - 1] : chapterHolding(p);
      if (c) p = Math.max(p, c.end);
    }
    steps.push({ log: l, from: fromP, to: p });
  }
  const pointer = p;
  // Your best score on each chapter quiz.
  const quizScores = {};
  for (const l of events) if (l.kind === 'quiz') quizScores[l.chapterQuiz] = Math.max(quizScores[l.chapterQuiz] ?? 0, Number(l.score) || 0);
  const startOf = d => steps.filter(x => x.log.date < d).at(-1)?.to ?? baseline;

  // Chapters cleared by their quiz or last lesson (a 'chapter' log already carries its own XP).
  const chapterClears = [];
  for (const x of steps) {
    if (x.log.kind === 'chapter') continue;
    for (const c of chapters) if (x.from < c.end && c.end <= x.to) chapterClears.push({ n: c.n, at: x.log.createdAt, date: x.log.date });
  }

  // One study day: its target, and when (if ever) you reached it.
  const dayOf = d => {
    const S = startOf(d);
    const target = isStudyDay(d) ? Math.min(pace, total - S) : 0;
    const daySteps = steps.filter(x => x.log.date === d);
    let hitAt = null;
    for (const x of daySteps) if (hitAt == null && x.to - S >= target) hitAt = x.log.createdAt;
    const deadline = timeOn(d, due);
    const done = (daySteps.at(-1)?.to ?? S) - S;
    let status = 'rest';
    if (target > 0) {
      if (hitAt != null) status = hitAt <= deadline ? 'hit' : 'late';
      else if (d < today) status = 'missed';
      else status = now > deadline ? 'overdue' : 'open';
    } else if (done > 0) status = 'bonus';
    return { date: d, start: S, target, done, hitAt, deadline, status };
  };

  // History since the fresh start (or the first lesson logged), for the streak and the daily bonus.
  const firstLog = events[0]?.date ?? today;
  const historyFrom = firstLog > from ? firstLog : from;
  const days = [];
  for (let d = historyFrom > addDays(today, -120) ? historyFrom : addDays(today, -120); d <= today; d = addDays(d, 1)) days.push(dayOf(d));
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const x = days[i];
    if (x.status === 'hit' || x.status === 'late') streak++;
    else if (x.status === 'missed' || (x.status === 'overdue' && x.date !== today)) break;
  }
  let best = 0;
  let run = 0;
  for (const x of days) {
    if (x.status === 'hit' || x.status === 'late') best = Math.max(best, ++run);
    else if (x.status === 'missed') run = 0;
  }

  const todayInfo = dayOf(today);
  const lessonAt = i => {
    const c = chapterHolding(i);
    if (!c) return null;
    const quiz = i === c.quizAt;
    return { index: i, chapter: c.n, title: c.title, lesson: i - c.start + 1, of: c.lessons, quiz, score: quiz ? quizScores[c.n] ?? null : null, done: i < pointer };
  };
  // Today's list: the target lessons, anything extra you've done, and the next one as a bonus.
  const listEnd = Math.min(total, Math.max(todayInfo.start + todayInfo.target, pointer) + 1);
  const todayLessons = [];
  for (let i = todayInfo.start; i < listEnd; i++) todayLessons.push({ ...lessonAt(i), bonus: i >= todayInfo.start + todayInfo.target });

  // The projected finish: today's target counts as done until its deadline passes, then each
  // study day after today covers `pace` lessons. Miss a day and it slides; bank extra and it moves up.
  const finishedStep = steps.find(x => x.to >= total);
  const assumed = todayInfo.target > 0 && now <= todayInfo.deadline ? Math.max(pointer, todayInfo.start + todayInfo.target) : pointer;
  let finishDate;
  if (pointer >= total) finishDate = finishedStep?.log.date ?? today;
  else if (assumed >= total) finishDate = today;
  else {
    let rem = total - assumed;
    let d = today;
    for (let guard = 0; rem > 0 && guard < 2000; guard++) {
      d = addDays(d, 1);
      if (isStudyDay(d)) rem -= pace;
    }
    finishDate = d;
  }

  // The plan for the coming study days.
  const upcoming = [];
  let q = assumed;
  for (let d = addDays(today, 1), guard = 0; upcoming.length < 7 && q < total && guard < 60; d = addDays(d, 1), guard++) {
    if (!isStudyDay(d)) continue;
    const a = lessonAt(q);
    const b = lessonAt(Math.min(total, q + pace) - 1);
    upcoming.push({ date: d, from: a, to: b, count: Math.min(pace, total - q) });
    q += pace;
  }

  const targetDate = nasm?.targetDate || targetDefault;
  // The pace that would still land on the target date from here.
  let daysLeft = 0;
  for (let d = todayInfo.target > 0 && now <= todayInfo.deadline ? today : addDays(today, 1); d <= targetDate; d = addDays(d, 1)) if (isStudyDay(d)) daysLeft++;
  const paceNeeded = pointer >= total ? 0 : daysLeft ? Math.ceil((total - pointer) / daysLeft) : null;

  const current = pointer >= total ? null : lessonAt(pointer);
  const chaptersDone = chapters.filter(c => c.end <= pointer).map(c => c.n);
  return {
    chapters, total, baseline, pointer, pct: total ? pointer / total : 0, current,
    chaptersDone, finished: pointer >= total,
    pace, studyDays, due, isStudyDay,
    today: { ...todayInfo, lessons: todayLessons },
    days, streak, best, chapterClears,
    finishDate, targetDate, ahead: daysBetween(finishDate, targetDate), paceNeeded, upcoming,
    lessonsLeft: total - pointer,
    quizScores,
    started: events.length > 0 || baseline > 0 || !!at,
    lessonAt,
  };
}

// ---- NASM campaign: three acts counted back from the exam ----

export function evaluateNasm(logs, nasm, settings, today, now = Date.now(), from) {
  const exam = settings.examDate || null;
  const acts = nasmActs(exam || EXAM_PLAN_DATE).map(a => ({
    ...a, status: today > a.end ? 'done' : !a.start || today >= a.start ? 'current' : 'next',
  }));
  const act = acts.find(a => a.status === 'current') ?? null;
  const course = evaluateCourse(logs, nasm, today, now, acts[0].end, from);
  const total = course.chapters.length;
  const done = course.chaptersDone.length;

  // Exam ready: your last two full practice exams were both 80% or higher.
  const fulls = logs.filter(l => l.kind === 'quiz' && l.full).sort((a, b) => a.createdAt - b.createdAt);
  let run80 = 0;
  for (let i = fulls.length - 1; i >= 0 && fulls[i].score >= 80; i--) run80++;

  return {
    total, done, left: total - done, pct: course.pct,
    exam, planDate: EXAM_PLAN_DATE, examIn: exam ? daysBetween(today, exam) : null,
    acts, act, course,
    recentFulls: fulls.slice(-5), run80, ready: run80 >= 2,
    checks: nasm?.checks ?? {},
  };
}

// ---- Far Cry campaign: five main stories at about 13 hours a week ----

export function evaluateFarCry(logs, farcry, now) {
  const baseline = farcry?.baseline ?? FAR_CRY_DEFAULT_BASELINE;
  const cleared = farcry?.cleared ?? {};
  const games = FAR_CRY.map(g => {
    const played = (Number(baseline[g.name]) || 0) + sum(logs.filter(l => l.kind === 'rest' && l.game === g.name), l => l.minutes) / 60;
    return { ...g, played, pct: Math.min(1, played / g.hours), clearedAt: cleared[g.name] ?? null };
  });
  const open = games.filter(g => !g.clearedAt);
  const hoursLeft = sum(open, g => Math.max(0, g.hours - g.played));
  return {
    games,
    current: open[0] ?? null,
    clears: games.length - open.length,
    hoursLeft,
    finishAt: now + (hoursLeft / FAR_CRY_WEEKLY_HOURS) * 7 * 86400000,
    clearedAt: cleared,
  };
}

// ---- Safe House: Saturday 2 PM to Sunday 4:30 PM, no gig or IT work ----

// Logging the Saturday lunch shift in its grace period is fine; work logged after that breaks it.
export const safeHouseBreaks = (logs, sh) =>
  logs.filter(l => (l.kind === 'shift' || l.kind === 'itshift') && l.createdAt > sh.start + QUEST_GRACE_MIN * 60000 && l.createdAt < sh.end);

export function safeHouseNow(logs, today, now) {
  const dow = dayOfWeek(today);
  if (dow !== 6 && dow !== 0) return null;
  const sunday = dow === 6 ? addDays(today, 1) : today;
  const sh = safeHouseFor(sunday);
  if (now < sh.start || now >= sh.end || sh.start < ROUTINE_TRACK_FROM) return null;
  return { ...sh, broken: safeHouseBreaks(logs, sh).length > 0 };
}

// ---- Sunday debrief and scorecard ----

export function evaluateDebriefs(debriefs, byDate, today) {
  const byWeek = Object.fromEntries(debriefs.map(d => [d.week, d]));
  // Two or more warning signs in a week (low energy two Sundays in a row is one of them) = overloaded.
  const verdictOf = week => {
    const d = byWeek[week];
    if (!d) return null;
    const prev = byWeek[addDays(week, -7)];
    const lowEnergy = Number(d.energy) <= 5 && prev != null && Number(prev.energy) <= 5;
    const signs = (d.signs ?? []).length + (lowEnergy ? 1 : 0);
    return { signs, lowEnergy, overload: signs >= 2 };
  };
  const scoreWeek = week => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(d => d <= today);
    const dayLogs = days.flatMap(d => byDate[d] || []);
    const sleeps = days.map(d => latest((byDate[d] || []).filter(l => l.kind === 'sleep'))).filter(Boolean);
    return {
      week,
      gig: sum(dayLogs, l => (l.kind === 'shift' ? l.amount : 0)),
      gym: dayLogs.filter(l => l.kind === 'workout').length,
      sprints: sum(days, d => countSprints(byDate[d] || [])),
      sleep: sleeps.length ? sum(sleeps, l => l.hours) / sleeps.length : null,
      energy: byWeek[week]?.energy ?? null,
      verdict: verdictOf(week),
    };
  };
  const thisWeek = weekStart(today);
  const rows = [];
  for (let w = thisWeek; w >= weekStart(ROUTINE_START) && rows.length < 8; w = addDays(w, -7)) rows.push(scoreWeek(w));
  const last = verdictOf(addDays(thisWeek, -7));
  return {
    rows,
    current: byWeek[thisWeek] ?? null,
    previous: byWeek[addDays(thisWeek, -7)] ?? null,
    recovery: last?.overload ? { signs: last.signs, cut: CUT_ORDER } : null,
    nextWeekRecovery: !!verdictOf(thisWeek)?.overload,
    verdictOf,
    scoreWeek,
  };
}
