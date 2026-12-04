// The Daily Dungeon: time-gated quests that unlock and lock with the clock.
// A quest only counts if you log it during its window (plus a short grace period).
import { DUNGEON_START, QUEST_GRACE_MIN, STEALTH_MIN_MINUTES } from './rpgMath.js';
import { ROUTINE_START, ROUTINE_TRACK_FROM, SPRINT_MINIMUM, countSprints, gymFor } from './routine.js';
import { dayOfWeek, sum, timeOn } from './util.js';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const MON_THU = [1, 2, 3, 4];
const WEEKDAYS = [1, 2, 3, 4, 5];

// Windows are set per day group: `window` is Mon–Thu, then `friday`, `saturday` and `sunday`.
// A group without its own window falls back to `window`.
// `core` quests count toward Overdrive; `optional` ones never count as missed.

// The week from the routine (Dec 2, 2026 on).
export const DUNGEON = [
  {
    id: 'iron', name: 'The Iron Dungeon', icon: '🏋️', days: ALL, core: true,
    task: date => `Gym: ${gymFor(date).label}. Pre-workout plate 45 min before.`,
    window: ['06:00', '07:30'], saturday: ['07:30', '09:00'], sunday: ['08:00', '09:30'],
    objectives: [{ kind: 'workout', xp: { str: 50 } }],
    gold: 10, penalty: 15,
  },
  {
    id: 'hustle', name: 'The Hustle Wastes', icon: '🚗', days: ALL, core: true,
    task: date => ({
      0: 'DoorDash dinner, your core weekend block.',
      5: 'DoorDash dinner: weekend demand starts Friday evening.',
      6: 'Spark + DoorDash brunch and lunch. Check the apps for weekend incentives first.',
    })[dayOfWeek(date)] ?? 'Spark Now on at 10:00, add DoorDash ~10:45 for the 11–2 rush. Last order 1:00 PM; after 12:45, only drop-offs near work.',
    window: ['10:00', '13:30'], friday: ['16:30', '19:30'], saturday: ['10:00', '14:00'], sunday: ['16:30', '20:00'],
    objectives: [{ kind: 'shift', xp: { cred: 25 } }],
    note: '+1 Gold per $1 earned',
  },
  {
    id: 'it', name: 'IT Headquarters', icon: '🖥️', days: WEEKDAYS, core: true, stealth: true, sprints: true,
    task: date => (dayOfWeek(date) === 5
      ? 'LanceSoft shift: your best study window all week. Do the weekly practice quiz here.'
      : 'LanceSoft shift. 2:25 launch, then NASM sprints between tickets. Minimum: 2 sprints.'),
    window: ['14:00', '18:00'], friday: ['09:00', '14:00'],
    objectives: [{ kind: 'itshift', xp: { cred: 25 } }],
  },
  {
    id: 'reset', name: 'Sunday Reset', icon: '🗺️', days: [0],
    task: 'Review the week, lock in Mon–Fri dashes (DoorDash opens 5 days ahead), plan meal prep',
    sunday: ['10:15', '11:00'], window: ['10:15', '11:00'],
    objectives: [],
    checklist: [
      { id: 'debrief', label: 'Sunday debrief filed (energy + scorecard)', auto: 'debrief' },
      { id: 'dashes', label: 'Scheduled Mon–Fri dashes' },
      { id: 'mealplan', label: 'Planned this week’s meal prep' },
    ],
    xp: { cred: 25, int: 25 },
  },
  {
    id: 'quiz', name: 'NASM Weekly Quiz', icon: '📝', days: [0], core: true,
    task: 'Mixed questions from this week’s chapters. Log it as a practice quiz.',
    sunday: ['11:00', '11:45'], window: ['11:00', '11:45'],
    objectives: [{ kind: 'quiz', xp: { int: 60 } }],
  },
  {
    id: 'sidequest', name: 'Saturday Dinner Dash', icon: '🌆', days: [6], optional: true,
    task: 'Optional: only if energy is 7/10+ and you have no plans. It breaks the Safe House (no −20 stress), and it’s the first thing to cut when overloaded.',
    saturday: ['17:00', '20:00'], window: ['17:00', '20:00'],
    objectives: [{ kind: 'shift', xp: { cred: 40 } }],
    note: '+1 Gold per $1 earned',
  },
  {
    id: 'tavern', name: 'Tavern Rest', icon: '🎮', days: WEEKDAYS, earned: true,
    task: date => (dayOfWeek(date) === 5
      ? 'Far Cry or friends. Earned: gym + 2 study sprints unlocks the controller.'
      : 'Far Cry, earned: gym + 2 study sprints unlocks the controller. No new mission or outpost after 8:30.'),
    window: ['19:00', '20:45'], friday: ['20:15', '22:00'],
    objectives: [{ kind: 'rest' }],
    buff: 'Mental Reset: +5% XP tomorrow',
  },
  {
    // The nightly save state: everything set before lights-out.
    id: 'prep', name: 'Night Protocol', icon: '🌙', days: [0, 1, 2, 3, 4],
    task: 'Wind-down: stage tomorrow, then lights out at 9:30',
    window: ['20:45', '21:30'], sunday: ['20:00', '21:30'],
    objectives: [],
    checklist: [
      { id: 'bag', label: 'Gym bag packed + pre-workout plate ready' },
      { id: 'phone', label: 'Phone on the charger across the room' },
      { id: 'caffeine', label: 'No caffeine after 12:30 PM today' },
    ],
    heal: 10, buff: 'Save State: +5% XP in tomorrow’s Iron Dungeon',
  },
];

// Blocks that left the routine: Mon–Thu 8:15 NASM and 9:00 Flex (from Dec 4, 2026 the morning is
// home from the gym at 8:15, ready by 9, mom to work at 9:30, then gigs at 10). They still score the days they ran.
const RETIRED = [
  {
    id: 'learn', name: 'The Archive', icon: '📚', days: MON_THU, core: true, until: '2026-12-03',
    task: 'NASM Learn: new reading while your brain is sharpest',
    window: ['08:15', '09:00'],
    objectives: [{ kind: 'study', minutes: 30, xp: { int: 40 } }],
  },
  {
    id: 'studio', name: "The Creator's Studio", icon: '🎬', days: MON_THU, optional: true, until: '2026-12-03',
    task: 'Flex block: edit reels, batch posts and replies, draw, or just rest',
    window: ['09:00', '09:45'],
    objectives: [{ kind: 'content', minutes: 20, xp: { cha: 30 } }, { kind: 'draw', minutes: 20, xp: { tech: 30 } }],
  },
];

// The schedule before the routine (kept so past days score exactly as they did).
const LEGACY_DUNGEON = [
  { id: 'iron', name: 'The Iron Dungeon', icon: '🏋️', days: WEEKDAYS, core: true, task: 'Push/Pull/Legs or Upper/Lower + incline cardio', window: ['05:00', '07:30'], objectives: [{ kind: 'workout', xp: { str: 50 } }], gold: 10, penalty: 15 },
  { id: 'hustle', name: 'The Hustle Wastes', icon: '🚗', days: WEEKDAYS, core: true, task: 'DoorDash / Spark Driver run', window: ['09:30', '14:00'], friday: ['14:30', '19:00'], objectives: [{ kind: 'shift', xp: { cred: 25 } }], note: '+1 Gold per $1 earned' },
  { id: 'it', name: 'IT Headquarters', icon: '🖥️', days: WEEKDAYS, core: true, stealth: true, task: 'LanceSoft shift', window: ['14:00', '18:00'], friday: ['09:00', '14:00'], objectives: [{ kind: 'itshift', xp: { cred: 25 } }] },
  { id: 'studio', name: "The Creator's Studio", icon: '🎬', days: WEEKDAYS, core: true, task: '30 min Procreate or 30 min DaVinci Resolve', window: ['18:30', '19:30'], objectives: [{ kind: 'draw', minutes: 30, xp: { tech: 30 } }, { kind: 'content', minutes: 30, xp: { cha: 30 } }] },
  { id: 'tavern', name: 'Tavern Rest', icon: '🍺', days: WEEKDAYS, task: '1 hr Cyberpunk / COD, then log off', window: ['19:30', '20:30'], objectives: [{ kind: 'rest' }], buff: 'Mental Reset: +5% XP tomorrow' },
  {
    id: 'prep', name: 'Inventory Management', icon: '🎒', days: [0, 1, 2, 3, 4], task: 'Save your state: set up tomorrow morning before you sleep', window: ['20:00', '21:00'], objectives: [],
    checklist: [{ id: 'meal', label: 'Prepped cream of rice & whey' }, { id: 'clothes', label: 'Laid out gym clothes' }, { id: 'charge', label: 'Charged iPad & Apple Pencil' }],
    heal: 10, buff: 'Save State: +5% XP in tomorrow’s Iron Dungeon',
  },
];

// The day groups a quest's times are set by, for the Settings editor.
export const DAY_GROUPS = [
  { key: 'window', label: 'Mon–Thu', days: MON_THU },
  { key: 'friday', label: 'Fri', days: [5] },
  { key: 'saturday', label: 'Sat', days: [6] },
  { key: 'sunday', label: 'Sun', days: [0] },
];
const groupKey = dow => (dow === 5 ? 'friday' : dow === 6 ? 'saturday' : dow === 0 ? 'sunday' : 'window');
export const questGroups = q => DAY_GROUPS.filter(g => g.days.some(d => q.days.includes(d)));
export const defaultWindow = (q, key) => q[key] ?? q.window;

// Your own times live in the 'schedule' record as dated versions, so changing them never
// re-scores days that already happened: each date uses the newest version that started on or before it.
// Versions saved before the routine only apply to days before it.
function windowsOn(date, versions) {
  const usable = versions.filter(v => (date >= ROUTINE_START ? v.from >= ROUTINE_START : v.from < ROUTINE_START));
  const v = usable.sort((a, b) => b.from.localeCompare(a.from)).find(v => v.from <= date);
  return v?.windows ?? {};
}

// The quests scheduled on a date, with absolute start/end times, in time order.
export function dungeonFor(date, versions = []) {
  const dow = dayOfWeek(date);
  const routine = date >= ROUTINE_START;
  const custom = windowsOn(date, versions);
  const key = groupKey(dow);
  const list = routine ? [...DUNGEON, ...RETIRED.filter(q => date <= q.until)] : LEGACY_DUNGEON;
  return list.filter(q => q.days.includes(dow)).map(q => {
    const mine = custom[q.id] ?? {};
    const [start, end] = mine[key] ?? q[key] ?? mine.window ?? q.window;
    const s = timeOn(date, start);
    const e = timeOn(date, end);
    return {
      ...q, date, start: s, end: e, graceEnd: e + QUEST_GRACE_MIN * 60000,
      task: typeof q.task === 'function' ? q.task(date) : q.task,
      trackFrom: routine ? ROUTINE_TRACK_FROM : DUNGEON_START,
    };
  }).sort((a, b) => a.start - b.start);
}

// Work out a quest's state at `now` from that day's logs (and, for checklist quests, that day's ticks).
// `checks` = { items: { id: tickedAt }, auto: { keystone, debrief }, claims: { questId: 'ontime' | 'late' } }.
// A log saved with forQuest = this quest counts even after the window: claim 'ontime' ("I did it then,
// logging late") counts as if logged by the window's end; 'late' clears it late, for half the reward.
// status: locked | active | complete | missed | skipped (optional, not done) | unearned (rested before
// earning it) | untracked (before tracking began)
export function evaluateQuest(q, dayLogs, now, checks) {
  const inWindow = l => l.date === q.date && l.createdAt >= q.start && l.createdAt <= q.graceEnd;
  const claimed = l => l.forQuest === q.id && l.date === q.date;
  const timeOf = (at, claim) => (claim === 'ontime' && at > q.end ? q.end : at);
  const isLate = (at, claim) => claim !== 'ontime' && at > q.graceEnd;
  let completedAt = null;
  let late = false;
  const objectives = q.objectives.map(o => {
    const logs = dayLogs
      .filter(l => l.kind === o.kind && (inWindow(l) || claimed(l)))
      .map(l => ({ l, at: timeOf(l.createdAt, l.claim), late: isLate(l.createdAt, l.claim) }))
      .sort((a, b) => a.at - b.at);
    let logged = 0;
    let doneAt = null;
    let doneLate = false;
    for (const x of logs) {
      logged += Number(x.l.minutes) || 0;
      if (!doneAt && (!o.minutes || logged >= o.minutes)) {
        doneAt = x.at;
        doneLate = x.late;
      }
    }
    if (doneAt && (!completedAt || doneAt < completedAt)) {
      completedAt = doneAt;
      late = doneLate;
    }
    return { ...o, logged, done: !!doneAt };
  });

  // Checklist quests clear when every item is ticked during the window (or later, once you've claimed
  // a late clear). Auto items (like tomorrow's keystone) count if they were done any time before the window closed.
  const claim = checks?.claims?.[q.id] ?? null;
  const checklist = q.checklist?.map(c => {
    const raw = c.auto ? checks?.auto?.[c.auto] ?? null : checks?.items?.[c.id] ?? null;
    const at0 = c.auto && raw != null ? Math.max(raw, q.start) : raw;
    const at = at0 != null && claim ? timeOf(at0, claim) : at0;
    const done = at != null && at >= q.start && (at <= q.graceEnd || !!claim);
    return { ...c, at, done, late: done && !!claim && isLate(at0, claim) };
  });
  if (checklist?.every(c => c.done)) {
    completedAt = Math.max(...checklist.map(c => c.at));
    late = checklist.some(c => c.late);
  }

  let status;
  if (completedAt) status = 'complete';
  else if (now < q.start) status = 'locked';
  else if (now <= q.graceEnd) status = 'active';
  else if (q.optional) status = 'skipped';
  else status = q.start >= (q.trackFrom ?? DUNGEON_START) ? 'missed' : 'untracked';

  // Earned quests (Far Cry): the rest only counts once the gym and 2 study sprints came first.
  let unlock;
  if (q.earned) {
    const by = completedAt ?? now;
    unlock = { gym: dayLogs.some(l => l.kind === 'workout' && l.createdAt <= by), sprints: countSprints(dayLogs, by) };
    unlock.ok = unlock.gym && unlock.sprints >= SPRINT_MINIMUM;
    if (status === 'complete' && !unlock.ok) status = 'unearned';
  }

  const out = { ...q, objectives, checklist, status, completedAt, late: status === 'complete' && late, claim, unlock };
  if (q.stealth) {
    const stealthLogs = dayLogs.filter(l => l.kind === 'study' && l.stealth && inWindow(l));
    out.stealthIds = stealthLogs.map(l => l.id);
    out.stealthMinutes = sum(stealthLogs, l => l.minutes);
    out.stealthActive = out.stealthMinutes >= STEALTH_MIN_MINUTES;
  }
  return out;
}
