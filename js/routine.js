// Neal's weekly routine as data: the schedule anchors, the gym split, sleep targets, the NASM
// campaign and the Far Cry campaign. The rules in game.js, dungeon.js and burnout.js read from here.
import { addDays, dayOfWeek, parseDate } from './util.js';

// The routine took over from this date. Days before it keep the old schedule and rules,
// and quests that started before ROUTINE_TRACK_FROM can't cost HP.
export const ROUTINE_START = '2026-12-02';
export const ROUTINE_TRACK_FROM = new Date('2026-12-02T17:00').getTime();
export const isRoutineDay = date => date >= ROUTINE_START;

// ---- Gym: 5 lifts + 2 cardio days ----

// What the Iron Dungeon holds each day (0 = Sunday), and the workout type the log form starts on.
export const GYM_SPLIT = {
  0: { label: 'Legs', category: 'Legs' },
  1: { label: 'Cardio: incline walk (ends 7:00)', category: 'Cardio' },
  2: { label: 'Upper body', category: 'Upper body' },
  3: { label: 'Lower body', category: 'Lower body' },
  4: { label: 'Cardio: incline walk (ends 7:00)', category: 'Cardio' },
  5: { label: 'Push', category: 'Push' },
  6: { label: 'Pull · good filming window', category: 'Pull' },
};
export const gymFor = date => GYM_SPLIT[dayOfWeek(date)];

// ---- Sleep: the anchor ----

export const SLEEP_FLOOR_HOURS = 7.5;
export const BEDTIME_SLACK_MIN = 30; // how far past lights-out still counts as on time

// Lights-out for the night that starts on a given weekday: work nights 9:30, Friday 10:30, Saturday 10:45.
const LIGHTS_OUT = { 0: '21:30', 1: '21:30', 2: '21:30', 3: '21:30', 4: '21:30', 5: '22:30', 6: '22:45' };
// Wake-up on a given weekday: 5:15 on work days, 6:30 on weekends (within about 1¼ h of 5:15).
const WAKE = { 0: '06:30', 1: '05:15', 2: '05:15', 3: '05:15', 4: '05:15', 5: '05:15', 6: '06:30' };
export const SOCIAL_JET_LAG_AFTER = '07:00'; // a weekend wake-up later than this adds stress

export const toMinutes = hhmm => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = mins => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const fmtClock = hhmm => new Date(`2000-01-01T${hhmm}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// A sleep log is dated the day you woke up, so the night it covers started the day before.
export const lightsOutFor = wakeDate => LIGHTS_OUT[dayOfWeek(addDays(wakeDate, -1))];
export const wakeTargetFor = wakeDate => WAKE[dayOfWeek(wakeDate)];
export const lightsOutTonight = date => LIGHTS_OUT[dayOfWeek(date)];
export const wakeTomorrow = date => WAKE[dayOfWeek(addDays(date, 1))];

// Everything about one sleep log, measured against the routine.
export function sleepCheck(log) {
  const hours = Number(log.hours) || 0;
  const target = lightsOutFor(log.date);
  let bed = toMinutes(log.bedtime || target);
  if (bed < 12 * 60) bed += 24 * 60; // after midnight
  const wake = bed + hours * 60;
  const wakeTarget = toMinutes(wakeTargetFor(log.date)) + 24 * 60;
  const bedOff = bed - toMinutes(target);
  const wakeOff = wake - wakeTarget;
  const weekend = [0, 6].includes(dayOfWeek(log.date));
  return {
    hours,
    target,
    wake: fromMinutes(wake),
    wakeTarget: wakeTargetFor(log.date),
    late: bedOff > BEDTIME_SLACK_MIN,
    short: hours < SLEEP_FLOOR_HOURS,
    jetLag: weekend && wake - 24 * 60 > toMinutes(SOCIAL_JET_LAG_AFTER),
    // On rhythm: bed and wake both within 30 minutes of the plan. Five in a row is a Circadian Lock.
    onRhythm: Math.abs(bedOff) <= BEDTIME_SLACK_MIN && Math.abs(wakeOff) <= BEDTIME_SLACK_MIN,
  };
}

// ---- Study sprints ----

export const SPRINT_MIN_MINUTES = 12; // a study log this long counts as one sprint
export const SPRINT_MINIMUM = 2; // the daily minimum that keeps the chain alive on work days
export const countSprints = (dayLogs, before = Infinity) =>
  dayLogs.filter(l => l.kind === 'study' && (Number(l.minutes) || 0) >= SPRINT_MIN_MINUTES && l.createdAt <= before).length;

// ---- The weekly no-work window ----

// Saturday 2:00 PM to Sunday 4:30 PM: only the gym, the Sunday reset and meal prep live inside it.
export function safeHouseFor(sunday) {
  return { start: new Date(`${addDays(sunday, -1)}T14:00`).getTime(), end: new Date(`${sunday}T16:30`).getTime() };
}

// ---- NASM campaign ----

export const EXAM_PLAN_DATE = '2027-02-08'; // the week to sit the exam, from the plan

// The NASM CPT course (7th edition): 6 sections, 23 chapters. Lesson counts are a starting guess:
// set each chapter's real count on the NASM tab and every target and projection follows.
export const DEFAULT_LESSONS = 4;
export const NASM_COURSE = [
  [1, 'The Modern State of Health and Fitness'],
  [1, 'The Personal Training Profession'],
  [2, 'Psychology of Exercise'],
  [2, 'Behavioral Coaching'],
  [3, 'The Nervous, Skeletal, and Muscular Systems'],
  [3, 'The Cardiorespiratory, Endocrine, and Digestive Systems'],
  [3, 'Human Movement Science'],
  [3, 'Exercise Metabolism and Bioenergetics'],
  [3, 'Nutrition'],
  [3, 'Supplementation'],
  [4, 'Health, Wellness, and Fitness Assessments'],
  [4, 'Posture, Movement, and Performance Assessments'],
  [5, 'Integrated Training and the OPT Model'],
  [5, 'Flexibility Training Concepts'],
  [5, 'Cardiorespiratory Training Concepts'],
  [5, 'Core Training Concepts'],
  [5, 'Balance Training Concepts'],
  [5, 'Plyometric (Reactive) Training Concepts'],
  [5, 'Speed, Agility, and Quickness Training Concepts'],
  [5, 'Resistance Training Concepts'],
  [6, 'The Optimum Performance Training Model'],
  [6, 'Exercise Modalities'],
  [6, 'Chronic Health Conditions and Special Populations'],
].map(([section, title]) => ({ section, title, lessons: DEFAULT_LESSONS }));
export const DEFAULT_CHAPTERS = NASM_COURSE.length;
export const NASM_SECTIONS = {
  1: 'Professional Development and Responsibility',
  2: 'Client Relations and Behavioral Coaching',
  3: 'The Science of Exercise',
  4: 'Assessment',
  5: 'Exercise Technique and Training Instruction',
  6: 'Program Design',
};
// The daily lesson plan: how many lessons a study day asks for, which days are study days, and
// the time each day's lessons are due (before the Tavern opens).
export const DEFAULT_PACE = 3;
export const DEFAULT_STUDY_DAYS = [1, 2, 3, 4, 5];
export const DEFAULT_LESSONS_DUE = '19:00';

// The three acts, counted back from the exam date.
export function nasmActs(examDate) {
  const exam = examDate || EXAM_PLAN_DATE;
  return [
    { id: 1, name: 'Act I · The Chapter Grind', goal: 'Finish the remaining chapters', start: null, end: addDays(exam, -22) },
    { id: 2, name: 'Act II · High-Yield Drills', goal: 'Drill the high-yield topics and your weakest domain', start: addDays(exam, -21), end: addDays(exam, -8) },
    { id: 3, name: 'Act III · Boss Rush', goal: 'Timed full practice exams until 80%+ twice in a row', start: addDays(exam, -7), end: exam },
  ];
}

export const NASM_DOMAINS = [
  { name: 'Exercise Technique & Training Instruction', weight: 24, drill: 'Cues, progressions and regressions' },
  { name: 'Program Design', weight: 20, drill: 'OPT model (3 levels, 5 phases) and acute variables per phase' },
  { name: 'Assessment', weight: 16, drill: 'Overhead squat compensations, postural distortion patterns' },
  { name: 'Basic & Applied Sciences, Nutrition', weight: 15, drill: 'Muscle actions, energy systems, calories per gram' },
  { name: 'Client Relations & Behavioral Coaching', weight: 15, drill: 'Stages of change' },
  { name: 'Professional Development & Responsibility', weight: 10, drill: 'Scope of practice and referrals' },
];

export const NASM_SETUP = [
  { id: 'deadline', label: 'Check your 180-day deadline in the NASM portal' },
  { id: 'count', label: 'Count your remaining chapters' },
  { id: 'book', label: 'Book the exam for Feb 8–12 (PSI)' },
  { id: 'cpr', label: 'Book a CPR/AED class for January' },
];

// ---- Far Cry campaign: main-story hours (HowLongToBeat averages) ----

export const FAR_CRY = [
  { name: 'Far Cry 3', hours: 15.5 },
  { name: 'Far Cry 4', hours: 19.5 },
  { name: 'Far Cry 5', hours: 19 },
  { name: 'Far Cry New Dawn', hours: 12 },
  { name: 'Far Cry 6', hours: 23 },
];
export const FAR_CRY_WEEKLY_HOURS = 13;
export const FAR_CRY_DEFAULT_BASELINE = { 'Far Cry 3': 7.75 }; // the plan assumes you're about halfway through

// ---- Sunday debrief ----

export const WARNING_SIGNS = [
  { id: 'alarm', label: 'Slept through the 5:15 alarm, or craved caffeine after lunch' },
  { id: 'dread', label: 'Dreading the gym, or snapping at people' },
  { id: 'sick', label: 'Got sick' },
];
export const CUT_ORDER = ['The Saturday dinner side quest', 'One weekday gig block', 'The Flex block'];

export const debriefId = week => `debrief-${week}`;
export const weekLabel = week => parseDate(week).toLocaleDateString([], { month: 'short', day: 'numeric' });
