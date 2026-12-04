// Focus Lockdown and Just 5: a timed sprint you start here, then put the phone away.
// The run lives on this device until you finish it; finishing saves a 'focus' record (bonus XP)
// and the session log (normal XP), which sync like everything else.
// Coming back to the app mid-sprint asks why, honestly: a ticket (park it), allowed, or distracted (−3 HP).
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { focusBonuses, logXP } from './game.js';
import { CRIT_MULTIPLIER, FOCUS_BREACH_HP, FOCUS_XP, isCrit } from './rpgMath.js';
import { SPRINT_MINIMUM, SPRINT_MIN_MINUTES } from './routine.js';
import { put, uid } from './store.js';
import { feedback, play } from './fx.js';
import { Card, Sheet, celebrate, useApp } from './components.js';
import { dayOfWeek, todayStr } from './util.js';

export const SIZES = [
  { id: 'just5', name: 'Just 5', minutes: 5, desc: 'Too tired to start? Do five minutes. Stopping after is allowed.' },
  { id: 'tickets', name: 'Tickets', minutes: 12, desc: 'Some tickets: flashcards and chapter quiz questions' },
  { id: 'quiet', name: 'Quiet', minutes: 25, desc: 'Quiet shift: continue the chapter, then 3 points from memory' },
  { id: 'deep', name: 'Deep', minutes: 45, desc: 'A full block: a chapter’s worth of lessons' },
];
const SIZE = Object.fromEntries(SIZES.map(s => [s.id, s]));
export const WORK = [
  { kind: 'study', skill: 'study', label: '📖 NASM' },
  { kind: 'draw', skill: 'art', label: '✏️ Draw' },
  { kind: 'content', skill: 'content', label: '🎬 Content' },
  { kind: null, skill: null, label: '⭐ Other' },
];
export const KIND_OF_ATTR = { int: 'study', tech: 'draw', cha: 'content' };
export const LAUNCH_STEPS = [
  'Ate protein-first, moderate carbs',
  'Walked 3–5 min, refilled water',
  'Phone dark: Work Focus on, phone in the bag',
  'Opened the Next note and the NASM course on the work computer',
  'Wrote one target on a sticky note',
];
const MOMENTUM_MINUTES = 20; // Just 5 → "keep going" adds this much
const CHECK_AFTER_MS = 20000; // away this long mid-sprint = you picked the phone up

// ---- The run, kept in this device's storage ----

const KEY = 'levelup:run';
const listeners = new Set();
let current = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
})();
function setRun(r) {
  current = r;
  if (r) localStorage.setItem(KEY, JSON.stringify(r));
  else localStorage.removeItem(KEY);
  listeners.forEach(fn => fn(r));
}
const update = patch => current && setRun({ ...current, ...patch });
function useRun() {
  const [r, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => listeners.delete(set);
  }, []);
  return r;
}
// Opening Focus while a sprint is running brings that sprint back instead of starting another.
export const runActive = () => !!current;
export const expandRun = () => update({ minimized: false });

const fmtClock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---- Setup ----

// `initial`: { kind, size, minutes, target, mainRun, launch }
export function FocusSetup({ initial = {}, onClose }) {
  const { game } = useApp();
  const work0 = WORK.find(w => w.kind === (initial.kind === undefined ? 'study' : initial.kind)) ?? WORK[0];
  const [work, setWork] = useState(work0);
  const planned = Number(initial.minutes) || 0;
  const [size, setSize] = useState(initial.size ?? (planned && !SIZES.some(s => s.minutes === planned) ? 'planned' : SIZES.find(s => s.minutes === planned)?.id ?? 'tickets'));
  const [target, setTarget] = useState(initial.target ?? '');
  const it = game.dungeonToday.find(q => q.id === 'it');
  const atWork = !!it && game.now >= it.start - 15 * 60000 && game.now <= it.end;
  const [showLaunch, setShowLaunch] = useState(!!initial.launch || atWork);
  const [steps, setSteps] = useState([]);
  const minutes = size === 'planned' ? planned : SIZE[size].minutes;
  const launched = steps.length === LAUNCH_STEPS.length;

  function start() {
    const now = Date.now();
    setRun({
      id: uid(), size, minutes, kind: work.kind, skill: work.skill, target: target.trim(),
      startedAt: now, endsAt: now + minutes * 60000,
      launch: launched, mainRun: !!initial.mainRun, keptGoing: false, urges: 0, breaches: [],
    });
    feedback('shift', 'heavy');
    onClose();
  }

  return html`<${Sheet} title="🎯 Focus Lockdown" onClose=${onClose}>
    <div class="form">
      <label class="field"><span>One target</span>
        <input type="text" placeholder="e.g. Ch. 15 quiz + 20 flashcards" value=${target} onInput=${e => setTarget(e.target.value)} />
      </label>
      ${game.next?.next && html`<p class="focus-nextline small">↪ Next: <b>${game.next.next}</b>${game.next.stopped ? html` <span class="muted">(stopped at ${game.next.stopped})</span>` : ''}</p>`}
      <div class="field"><span>Working on</span>
        <div class="chip-row">${WORK.map(w => html`<button type="button" class=${'chip-btn' + (w === work ? ' on' : '')} onClick=${() => setWork(w)}>${w.label}</button>`)}</div>
      </div>
      <div class="field"><span>Sprint size</span>
        <div class="size-grid">
          ${planned > 0 && !SIZES.some(s => s.minutes === planned) && html`<button type="button" class=${'size' + (size === 'planned' ? ' on' : '')} onClick=${() => setSize('planned')}>
            <b>${planned}</b><span>Planned</span></button>`}
          ${SIZES.map(s => html`<button type="button" class=${'size' + (size === s.id ? ' on' : '') + (s.id === 'just5' ? ' just5' : '')} onClick=${() => setSize(s.id)}>
            <b>${s.minutes}</b><span>${s.name}</span></button>`)}
        </div>
        <span class="tiny muted">${size === 'planned' ? 'The time you planned for your main quest.' : SIZE[size].desc}</span>
      </div>

      <div class="launch">
        <button type="button" class="launch-head" onClick=${() => setShowLaunch(!showLaunch)} aria-expanded=${showLaunch}>
          <span>🚀 The 2:25 launch ${launched ? '· ✓ +' + FOCUS_XP.launch + ' XP' : ''}</span><span class="muted">${showLaunch ? '▾' : '▸'}</span>
        </button>
        ${showLaunch && html`<div class="checklist">
          ${LAUNCH_STEPS.map((label, i) => {
            const on = steps.includes(i);
            return html`<button type="button" class=${'check-item' + (on ? ' on' : '')} aria-pressed=${on} onClick=${() => { setSteps(on ? steps.filter(x => x !== i) : [...steps, i]); play('tick'); }}>
              <span class="check-box">${on ? '✓' : ''}</span><span>${label}</span>
            </button>`;
          })}
          <p class="tiny muted">Do all five before the timer for +${FOCUS_XP.launch} XP. Then the easiest two minutes first.</p>
        </div>`}
      </div>

      <p class="tiny muted">Start, then put the phone away. Picking it up mid-sprint asks why: a ticket (park it), allowed, or distracted (−${FOCUS_BREACH_HP} HP). A full run with no distractions is flawless: +${FOCUS_XP.flawless} XP.</p>
      <div class="form-actions">
        <button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
        <button type="button" class=${'btn primary grow' + (size === 'just5' ? ' just5-btn' : '')} onClick=${start}>▶ ${size === 'just5' ? 'Just 5 minutes' : `Start · ${minutes} min`}</button>
      </div>
    </div>
  <//>`;
}

// ---- The "Stopped at / Next" line ----

export function NextLineSheet({ onClose, onSaved, title = '📝 Park it' }) {
  const { game } = useApp();
  const [stopped, setStopped] = useState('');
  const [next, setNext] = useState(game.next?.next ?? '');
  function save(e) {
    e.preventDefault();
    put({ id: 'next', type: 'next', stopped: stopped.trim(), next: next.trim(), at: Date.now() });
    feedback('tick');
    onSaved?.();
    onClose();
  }
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <form class="form" onSubmit=${save}>
      <p class="muted small">Finish your sentence, write one line, then switch. It cuts the leftover thoughts that drag on your next task.</p>
      <label class="field"><span>Stopped at</span><input type="text" placeholder="e.g. p. 312, overactive muscles table" value=${stopped} onInput=${e => setStopped(e.target.value)} /></label>
      <label class="field"><span>Next</span><input type="text" placeholder="e.g. finish the table, then the Ch. 6 quiz" value=${next} onInput=${e => setNext(e.target.value)} /></label>
      <div class="form-actions">
        <button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
        <button type="submit" class="btn primary grow">Save the line</button>
      </div>
    </form>
  <//>`;
}

// ---- The running sprint ----

export function FocusRun() {
  const ctx = useApp();
  const r = useRun();
  const [now, setNow] = useState(Date.now());
  const [park, setPark] = useState(false);
  const [clearMain, setClearMain] = useState(true);
  const rang = useRef(null);

  useEffect(() => {
    if (!r) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [!!r]);

  // Leaving the app is fine (that's the point). Coming back while the timer is still running means
  // you picked the phone up, so it asks why.
  useEffect(() => {
    const check = () => {
      const run = current;
      if (!run) return;
      const t = Date.now();
      if (document.visibilityState === 'hidden') {
        if (t < run.endsAt) update({ hiddenAt: t });
        return;
      }
      setNow(t);
      if (run.hiddenAt && t - run.hiddenAt >= CHECK_AFTER_MS && t < run.endsAt) update({ hiddenAt: null, checkIn: t, minimized: false });
      else if (run.hiddenAt) update({ hiddenAt: null });
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  const done = !!r && now >= r.endsAt;
  // While the full-screen timer is up, the page behind it doesn't scroll.
  const covering = !!r && (!r.minimized || done || !!r.checkIn);
  useEffect(() => {
    document.body.classList.toggle('locked', covering);
    return () => document.body.classList.remove('locked');
  }, [covering]);
  useEffect(() => {
    if (done && rang.current !== `${r.id}:${r.endsAt}`) {
      rang.current = `${r.id}:${r.endsAt}`;
      if (document.visibilityState === 'visible') feedback('quest', 'double');
    }
  }, [done]);

  if (!r) return null;
  const left = r.endsAt - now;
  const total = r.endsAt - r.startedAt;
  const label = r.size === 'planned' ? 'Main quest' : SIZE[r.size]?.name ?? 'Sprint';
  const kindLabel = WORK.find(w => w.kind === r.kind)?.label ?? '⭐ Other';
  const main = ctx.game.main;

  if (r.minimized && !done && !r.checkIn) {
    return html`<button class="focus-pill" onClick=${() => update({ minimized: false })} aria-label="Show the focus timer">
      <span class="focus-pill-dot"></span>${fmtClock(left)} · ${kindLabel}
    </button>`;
  }

  // Save the run, its session log and (optionally) the main quest.
  function finish({ completed, parked = false }) {
    const end = Math.min(Date.now(), r.endsAt);
    const minutes = Math.max(0, Math.round((end - r.startedAt) / 60000));
    const date = todayStr(new Date(r.startedAt));
    let log = null;
    if (r.kind && minutes >= 1) {
      const it = ctx.game.dungeonToday.find(q => q.id === 'it');
      const stealth = r.kind === 'study' && !!it && r.startedAt >= it.start && r.startedAt <= it.graceEnd;
      log = put({
        type: 'log', kind: r.kind, skill: r.skill, date, minutes, createdAt: Date.now(),
        ...(r.target ? (r.kind === 'study' ? { topic: r.target } : { note: r.target }) : {}),
        ...(stealth ? { stealth: true } : {}), ...(r.mainRun ? { mainRun: true } : {}), focusId: r.id,
      });
    }
    const rec = {
      id: r.id, type: 'focus', date, size: r.size, kind: r.kind, skill: r.skill, target: r.target,
      planned: Math.round(total / 60000), minutes, startedAt: r.startedAt, endedAt: Date.now(),
      completed, parked, keptGoing: !!r.keptGoing, launch: !!r.launch, mainRun: !!r.mainRun,
      urges: r.urges || 0, breaches: r.breaches || [], logId: log?.id ?? null,
    };
    put(rec);
    const cleared = completed && r.mainRun && clearMain && main.status === 'active';
    if (cleared) put({ ...main.rec, doneAt: Date.now() });
    setRun(null);

    const crit = !!log && isCrit(log.id) && logXP(log) > 0;
    const bonus = focusBonuses(rec, main.rec).reduce((t, b) => t + b[1], 0);
    const xp = Math.round(((log ? logXP(log) * (crit ? CRIT_MULTIPLIER : 1) : 0) + bonus) * ctx.game.multiplierNow);
    if (cleared) {
      celebrate();
      feedback('levelup', 'heavy');
    } else if (crit) ctx.crit();
    else feedback(completed ? 'win' : 'log', 'double');
    const sprint = log && log.kind === 'study' && minutes >= SPRINT_MIN_MINUTES;
    ctx.toast(`🎯 ${parked ? 'Parked' : completed ? 'Sprint complete' : 'Logged'} · ${minutes} min${xp ? ` · +${xp} XP` : ''}${sprint ? ` · sprint ${ctx.game.sprintsToday + 1}` : ''}`);
  }

  function answer(kind) {
    if (kind === 'distracted') {
      update({ checkIn: null, breaches: [...(r.breaches || []), r.checkIn] });
      feedback('hit', 'heavy');
      ctx.toast(`💔 Distracted · −${FOCUS_BREACH_HP} HP. Back to it.`);
    } else if (kind === 'ticket') {
      update({ checkIn: null });
      setPark(true);
    } else {
      update({ checkIn: null });
      play('tap');
    }
  }

  function endEarly() {
    if (!confirm('End this sprint now? The minutes so far still get logged.')) return;
    finish({ completed: false });
  }

  const pct = Math.max(0, Math.min(1, 1 - left / total));
  const C = 2 * Math.PI * 54;
  const previewRec = { ...r, minutes: Math.round(total / 60000), completed: true, date: todayStr(new Date(r.startedAt)) };
  const bonuses = focusBonuses(previewRec, main.rec);

  let body;
  if (r.checkIn) {
    body = html`<div class="focus-check">
      <div class="focus-check-title">📡 Signal detected</div>
      <p>You're back on your phone with ${fmtClock(r.endsAt - r.checkIn)} left in the sprint. Why?</p>
      <button class="btn" onClick=${() => answer('ticket')}>📝 A ticket landed · park it</button>
      <button class="btn" onClick=${() => answer('allowed')}>✅ Allowed (manager, family, the timer)</button>
      <button class="btn danger-text" onClick=${() => answer('distracted')}>😬 Just checking · −${FOCUS_BREACH_HP} HP</button>
    </div>`;
  } else if (done && r.size === 'just5' && !r.keptGoing) {
    body = html`<div class="focus-done">
      <div class="focus-done-title">5 minutes. You started.</div>
      <p class="muted small">That was the whole job. Keep going for a real sprint, or stop here guilt-free.</p>
      <button class="btn primary" onClick=${() => { update({ keptGoing: true, endsAt: r.endsAt + MOMENTUM_MINUTES * 60000 }); feedback('shift'); }}>🔥 Keep going · +${MOMENTUM_MINUTES} min (+${FOCUS_XP.momentum} XP)</button>
      <button class="btn" onClick=${() => finish({ completed: true })}>Stop here · +${FOCUS_XP.just5} XP</button>
    </div>`;
  } else if (done) {
    body = html`<div class="focus-done">
      <div class="focus-done-title">Sprint complete</div>
      <div class="field"><span>Urges you wrote down instead of acting on</span>
        <div class="stepper">
          <button class="btn small" onClick=${() => update({ urges: Math.max(0, (r.urges || 0) - 1) })} aria-label="One fewer urge">−</button>
          <b>${r.urges || 0}</b>
          <button class="btn small" onClick=${() => update({ urges: (r.urges || 0) + 1 })} aria-label="One more urge">+</button>
        </div>
      </div>
      <div class="dq-rewards">${bonuses.map(([name, xp]) => html`<span class="reward good">+${xp} ${name}</span>`)}</div>
      ${r.mainRun && main.status === 'active' && html`<button type="button" class=${'toggle' + (clearMain ? ' on' : '')} onClick=${() => setClearMain(!clearMain)} aria-pressed=${clearMain}>
        <span class="toggle-dot"></span><span><b>⭐ Main quest cleared too</b><br /><span class="tiny muted">${main.rec.title}</span></span>
      </button>`}
      <button class="btn primary" onClick=${() => finish({ completed: true })}>Claim the sprint</button>
    </div>`;
  } else {
    body = html`
      <div class="focus-actions">
        <button class="btn small" onClick=${() => { update({ urges: (r.urges || 0) + 1 }); play('tick'); }}>🧠 Urge parked (${r.urges || 0})</button>
        <button class="btn small" onClick=${() => setPark(true)}>📝 Park it</button>
        <button class="btn small ghost" onClick=${endEarly}>End early</button>
      </div>
      <button class="link tiny" onClick=${() => update({ minimized: true })}>Minimize</button>`;
  }

  return html`<div class=${'focus-overlay' + (done ? ' done' : '')} role="dialog" aria-modal="true" aria-label="Focus Lockdown">
    <div class="focus-kicker">FOCUS LOCKDOWN · ${label.toUpperCase()}${r.keptGoing ? ' · MOMENTUM' : ''}</div>
    <div class="focus-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" class="ring-bg" />
        <circle cx="60" cy="60" r="54" class="ring-fg" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - pct)} />
      </svg>
      <div class="focus-time">${done ? '✓' : fmtClock(left)}<small>${kindLabel}</small></div>
    </div>
    ${r.target && html`<div class="focus-target">${r.target}</div>`}
    ${ctx.game.next?.next && ctx.game.next.next !== r.target && !done && html`<div class="focus-nextline small">↪ Next: ${ctx.game.next.next}</div>`}
    ${(r.breaches?.length ?? 0) > 0 && html`<div class="tiny bad-text">💔 ${r.breaches.length} distraction${r.breaches.length === 1 ? '' : 's'} · not flawless</div>`}
    ${body}
    ${park && html`<${NextLineSheet} onClose=${() => setPark(false)} onSaved=${() => finish({ completed: false, parked: true })} />`}
  </div>`;
}

// ---- Home card: today's sprints, the Next line, and one-tap starts ----

export function FocusCard() {
  const { game, openFocus } = useApp();
  const [editNext, setEditNext] = useState(false);
  const weekday = ![0, 6].includes(dayOfWeek(game.today));
  const n = game.sprintsToday;
  const lastParked = game.focusToday.at?.(-1)?.parked;
  const stats = game.focusStats;
  return html`<${Card} title="🎯 Focus" class="focus-card" right=${html`<span class="muted small">${weekday ? `Sprints ${n}/${SPRINT_MINIMUM}` : `${n} sprint${n === 1 ? '' : 's'} · optional today`}</span>`}>
    ${weekday && html`<div class="sprint-pips">
      ${Array.from({ length: Math.max(SPRINT_MINIMUM, n) }, (_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}
      <span class="tiny muted">${n >= SPRINT_MINIMUM ? 'Minimum hit: the chain holds' : `${SPRINT_MINIMUM - n} more ${SPRINT_MIN_MINUTES}+ min NASM sprint${SPRINT_MINIMUM - n === 1 ? '' : 's'} keeps the chain alive`}</span>
    </div>`}
    <div class="focus-next-row">
      <span class="grow small">${game.next?.next ? html`↪ Next: <b>${game.next.next}</b>` : html`<span class="muted">No Next line yet. Write one at 5:50 for tomorrow.</span>`}</span>
      <button class="link tiny" onClick=${() => setEditNext(true)}>${game.next?.next ? 'Edit' : 'Write it'}</button>
    </div>
    <div class="form-actions">
      <button class="btn just5-btn" onClick=${() => openFocus({ kind: 'study', size: 'just5', target: game.next?.next ?? '' })}>▶ Just 5</button>
      <button class="btn primary grow" onClick=${() => openFocus(lastParked ? { kind: 'study', size: 'tickets', target: game.next?.next ?? '' } : { kind: 'study', target: game.next?.next ?? '' })}>
        ${lastParked ? '↪ Resume · fresh 12 min' : '🎯 Start a sprint'}
      </button>
    </div>
    ${stats.starts > 0 && html`<div class="tiny muted">👻 Ghost streak ${stats.ghost} · ${stats.flawless} flawless of ${stats.starts} runs · ${stats.urges} urges parked</div>`}
    ${editNext && html`<${NextLineSheet} title="↪ The Next line" onClose=${() => setEditNext(false)} />`}
  <//>`;
}
