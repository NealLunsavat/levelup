// Progress systems from the weekly routine: the Circadian Lock, the Chain, the NASM and Far Cry
// campaigns, the Safe House and the Sunday debrief. Like everything else, these are recomputed
// from your records, so they always agree across devices.
import { CIRCADIAN_LOCK_NIGHTS, QUEST_GRACE_MIN } from './rpgMath.js';
import {
  CUT_ORDER, DEFAULT_CHAPTERS, EXAM_PLAN_DATE, FAR_CRY, FAR_CRY_DEFAULT_BASELINE, FAR_CRY_WEEKLY_HOURS,
  ROUTINE_START, ROUTINE_TRACK_FROM, SPRINT_MINIMUM, countSprints, nasmActs, safeHouseFor, sleepCheck,
} from './routine.js';
import { addDays, dayOfWeek, daysBetween, parseDate, sum, weekStart } from './util.js';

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

export function evaluateChain(byDate, mains, today) {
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
      pre: d < ROUTINE_START, future: d > today, today: d === today,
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

// ---- NASM campaign: three acts counted back from the exam ----

export function evaluateNasm(logs, nasm, settings, today) {
  const total = Number(nasm?.chaptersTotal) || DEFAULT_CHAPTERS;
  const baseline = Number(nasm?.baseline) || 0;
  const chapters = logs.filter(l => l.kind === 'chapter');
  const done = Math.min(total, baseline + chapters.length);
  const left = total - done;
  const exam = settings.examDate || null;
  const acts = nasmActs(exam || EXAM_PLAN_DATE).map(a => ({
    ...a, status: today > a.end ? 'done' : !a.start || today >= a.start ? 'current' : 'next',
  }));
  const act = acts.find(a => a.status === 'current') ?? null;

  // Act I's quota: the chapters left at the start of this week, spread over the weeks left in Act I.
  const week = weekStart(today);
  const thisWeek = chapters.filter(l => l.date >= week).length;
  const weeksLeft = Math.max(1, Math.ceil((daysBetween(week, acts[0].end) + 1) / 7));
  const quota = left + thisWeek === 0 ? 0 : today > acts[0].end ? left + thisWeek : Math.ceil((left + thisWeek) / weeksLeft);

  // Exam ready: your last two full practice exams were both 80% or higher.
  const fulls = logs.filter(l => l.kind === 'quiz' && l.full).sort((a, b) => a.createdAt - b.createdAt);
  let run80 = 0;
  for (let i = fulls.length - 1; i >= 0 && fulls[i].score >= 80; i--) run80++;

  return {
    total, baseline, done, left, pct: total ? done / total : 0,
    exam, planDate: EXAM_PLAN_DATE, examIn: exam ? daysBetween(today, exam) : null,
    acts, act, quota, thisWeek, weeksLeft,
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
