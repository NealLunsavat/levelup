// Local-first data store. Everything is a "record": {id, type, updatedAt, deleted?, ...fields}.
// Records merge by id with the newest updatedAt winning, so devices can sync without conflicts.
// Deletes are kept as tombstones ({deleted: true}) so they sync too.

const KEY = 'levelup:records';
const DIRTY_KEY = 'levelup:dirty';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

// Starter data every device seeds with updatedAt 0, so any real edit (local or synced) wins.
const DEFAULTS = [
  { id: 'settings', type: 'settings', name: 'Player', calorieTarget: 2200, proteinTarget: 150, examDate: '' },
  { id: 'q-study', type: 'quest', order: 1, title: 'Study NASM for 30 min', skill: 'study', metric: 'minutes', target: 30, days: ALL_DAYS },
  { id: 'q-gym', type: 'quest', order: 2, title: 'Hit the gym', skill: 'gym', metric: 'count', target: 1, days: [1, 2, 3, 4, 5] },
  { id: 'q-art', type: 'quest', order: 3, title: 'Draw for 20 min', skill: 'art', metric: 'minutes', target: 20, days: ALL_DAYS },
  { id: 'q-food', type: 'quest', order: 4, title: 'Log your MacroFactor day', skill: 'food', metric: 'macrofactor', target: 1, days: ALL_DAYS },
  { id: 'q-earn', type: 'quest', order: 5, title: 'Earn $100 driving', skill: 'finance', metric: 'earned', target: 100, days: [5, 6, 0] },

  // Weekly quests, rebuilt Dec 4, 2026 around the current goals: finish NASM fast, kill the debt,
  // keep the gym and food on track, and keep drawing alive. `track` is 'manual' (tap to count) or a
  // metric from weekly.js that fills in from your logs.
  { id: 'w2-lessons', type: 'weekly', order: 1, title: 'Lesson Lock-In', track: 'targetDays', target: 5, rewards: [{ attr: 'int', xp: 150 }],
    note: 'Hit your daily NASM lesson target on time every study day this week. Each day on target pulls your finish date closer.' },
  { id: 'w2-chapters', type: 'weekly', order: 2, title: 'Chapter Breaker', track: 'chapterQuiz80', target: 2, rewards: [{ attr: 'int', xp: 100 }],
    note: 'Pass 2 chapter quizzes at 80% or higher. At 3 lessons a day that’s about 2 chapters a week.' },
  { id: 'w2-debt', type: 'weekly', order: 3, title: 'Debt Strike', track: 'paid', target: 200, rewards: [{ attr: 'cred', xp: 150 }],
    note: 'Send $200 at your prime debt target this week. Set the amount to fit your budget in Settings.' },
  { id: 'w2-hustle', type: 'weekly', order: 4, title: 'Gig Grind', track: 'earned', target: 300, rewards: [{ attr: 'cred', xp: 100 }],
    note: 'Earn $300 on DoorDash and Spark: the 10 AM blocks Mon–Thu plus the Friday and weekend dinner runs. It funds the Debt Strike.' },
  { id: 'w2-iron', type: 'weekly', order: 5, title: 'Iron Rotation', track: 'rotation', target: 5, rewards: [{ attr: 'str', xp: 150 }],
    note: 'Hit all 5 lifts: Legs, Upper, Lower, Push and Pull. Pick the split as the workout type when you log it. Cardio days are extra.' },
  { id: 'w2-fuel', type: 'weekly', order: 6, title: 'Fuel Discipline', track: 'perfectDays', target: 5, rewards: [{ attr: 'str', xp: 100 }],
    note: '5 MacroFactor days within 5% of your calories with protein hit.' },
  { id: 'w2-sketch', type: 'weekly', order: 7, title: 'Sketchbook', track: 'drawSessions', target: 2, rewards: [{ attr: 'tech', xp: 75 }],
    note: 'Two drawing sessions. The weekday Flex block is gone, so use IT downtime or the weekend.' },

  // Micro-bounties for IT downtime.
  { id: 'b-loomis', type: 'bounty', order: 1, title: 'Draw 15 Loomis heads', attr: 'tech', xp: 20 },
  { id: 'b-pages', type: 'bounty', order: 2, title: 'Read 5 pages of the NASM text', attr: 'int', xp: 20 },
  { id: 'b-linkedin', type: 'bounty', order: 3, title: 'Message 1 Equinox trainer on LinkedIn', attr: 'cha', xp: 20 },
  { id: 'b-cards', type: 'bounty', order: 4, title: 'Review 10 NASM flashcards', attr: 'int', xp: 20 },
  { id: 'b-hands', type: 'bounty', order: 5, title: 'Sketch 5 hands from your own hand', attr: 'tech', xp: 20 },
];

let records = read(KEY, {});
const dirty = new Set(read(DIRTY_KEY, []));
let lastSource = 'local';
const listeners = new Set();

for (const d of DEFAULTS) if (!records[d.id]) records[d.id] = { ...d, updatedAt: 0 };

// Dec 4, 2026: the original weekly quests were retired for a streamlined set. Rewards already claimed stay.
const RETIRED_WEEKLY = ['w-macro', 'w-gauntlet', 'w-arsenal', 'w-mastery', 'w-recon', 'w-davinci', 'w-loomis', 'w-thread', 'w-spark', 'w-teach', 'w-vanguard'];
if (!localStorage.getItem('levelup:weekly-v2')) {
  const at = Date.now();
  for (const id of RETIRED_WEEKLY) {
    const r = records[id];
    if (r && !r.deleted) {
      records[id] = { ...r, deleted: true, updatedAt: at };
      dirty.add(id);
    }
  }
  localStorage.setItem(KEY, JSON.stringify(records));
  localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
  localStorage.setItem('levelup:weekly-v2', '1');
}

// The old "Log 3 meals" quest becomes "Log your MacroFactor day" (only if you never changed it).
const food = records['q-food'];
if (food && !food.deleted && food.title === 'Log 3 meals' && food.metric === 'count') {
  records['q-food'] = { ...food, ...DEFAULTS.find(d => d.id === 'q-food'), updatedAt: Date.now() };
  dirty.add('q-food');
  localStorage.setItem(KEY, JSON.stringify(records));
  localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
}

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(source) {
  lastSource = source;
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
    localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
  } catch (err) {
    console.error('LevelUp could not save', err);
  }
  listeners.forEach(fn => fn(source));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 'local' when the last change came from this device, 'remote' when it came from sync.
export const changeSource = () => lastSource;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const all = type => Object.values(records).filter(r => !r.deleted && r.type === type);

export const get = id => (records[id] && !records[id].deleted ? records[id] : null);

export function put(rec) {
  const prev = records[rec.id];
  const r = { ...rec, id: rec.id || uid(), updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) };
  records[r.id] = r;
  dirty.add(r.id);
  save('local');
  return r;
}

export function remove(id) {
  if (records[id]) put({ ...records[id], deleted: true });
}

// ---- Sync hooks ----

// Returns how many records were new or newer than this device's copy.
export function mergeRemote(list) {
  let changed = 0;
  for (const r of list) {
    if (!r?.id) continue;
    const local = records[r.id];
    if (!local || r.updatedAt > local.updatedAt) {
      records[r.id] = r;
      dirty.delete(r.id);
      changed++;
    } else if (r.updatedAt === local.updatedAt) {
      dirty.delete(r.id);
    }
  }
  if (changed) save('remote');
  else localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
  return changed;
}

export const pendingChanges = () => [...dirty].map(id => records[id]).filter(Boolean);

export function markSynced(list) {
  for (const r of list) if (records[r.id]?.updatedAt === r.updatedAt) dirty.delete(r.id);
  localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
}

// ---- Backup ----

export const exportData = () => ({
  app: 'levelup',
  version: 1,
  exportedAt: new Date().toISOString(),
  records: Object.values(records),
});

export function importData(obj) {
  if (obj?.app !== 'levelup' || !Array.isArray(obj.records)) throw new Error('That is not a LevelUp backup file.');
  let count = 0;
  for (const r of obj.records) {
    if (!r?.id || !r.type) continue;
    const local = records[r.id];
    if (!local || r.updatedAt > local.updatedAt) {
      records[r.id] = r;
      dirty.add(r.id);
      count++;
    }
  }
  save('local');
  return count;
}

// Wipes everything back to the starter data, on every synced device.
export function resetAll() {
  for (const r of Object.values(records)) {
    if (r.deleted) continue;
    const d = DEFAULTS.find(x => x.id === r.id);
    records[r.id] = { ...(d ?? { ...r, deleted: true }), updatedAt: Date.now() };
    dirty.add(r.id);
  }
  for (const d of DEFAULTS) {
    if (records[d.id]?.deleted) {
      records[d.id] = { ...d, updatedAt: Date.now() };
      dirty.add(d.id);
    }
  }
  save('local');
}
