// The Daily Dungeon quest board: today's time-gated quests, locking and unlocking with the clock.
import { html, useState } from '../vendor/preact-htm.js';
import { ATTRIBUTES, KINDS, prepId } from './game.js';
import { STEALTH_MIN_MINUTES, STEALTH_MULTIPLIER, HP_REGEN_PER_QUEST } from './rpgMath.js';
import { SPRINT_MINIMUM, isRoutineDay } from './routine.js';
import { MainForm } from './boards.js';
import { DebriefSheet } from './debrief.js';
import { put } from './store.js';
import { feedback } from './fx.js';
import { Bar, Card, Empty, Sheet, useApp } from './components.js';
import { dayOfWeek } from './util.js';

// One line on how each day of the routine runs.
const DAY_NOTE = {
  0: 'Gym, reset, quiz, then the dinner dash. Lights out 9:30, back on the 5:15 rhythm.',
  1: 'Gym, learn, drive, work, play. Lights out 9:30.',
  5: 'Friday flips it: work in the morning, then the weekend dinner rush. Lights out 10:30.',
  6: 'Two blocks, then the Safe House from 2 PM: no work until Sunday 4:30. Lights out 10:45.',
};
const dayNote = date => (isRoutineDay(date) ? DAY_NOTE[dayOfWeek(date)] ?? DAY_NOTE[1] : 'Log each quest during its window to clear it.');
const FOCUS_KINDS = ['study', 'draw', 'content'];

const ATTR_NAME = Object.fromEntries(ATTRIBUTES.map(a => [a.id, a.name]));

const fmtTime = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function fmtIn(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}

export function QuestBoard() {
  const { game } = useApp();
  const quests = game.dungeonToday;
  if (!quests.length) {
    return html`<${Card} title="⚔️ Daily Dungeon">
      <${Empty}>The dungeon is closed today. Rest up; daily and weekly quests still count.<//>
    <//>`;
  }
  const counted = quests.filter(q => !['skipped', 'untracked'].includes(q.status));
  const cleared = counted.filter(q => q.status === 'complete').length;
  const core = quests.filter(q => q.core);
  const coreDone = core.filter(q => q.status === 'complete').length;
  return html`<${Card} title="⚔️ Daily Dungeon" right=${html`<span class="muted small">${cleared}/${counted.length} cleared</span>`}>
    <p class="muted small">${dayNote(game.today)}</p>
    ${core.length >= 2 && html`<div class=${'overdrive-meter' + (game.overdrive ? ' on' : '')}>
      <span>⚡ ${game.overdrive ? 'SANDEVISTAN OVERDRIVE ACTIVE · 2× XP until midnight' : `Overdrive ${coreDone}/${core.length}`}</span>
      ${!game.overdrive && html`<span class="pips">${core.map(q => html`<i class=${q.status === 'complete' ? 'on' : q.status === 'missed' ? 'miss' : ''} title=${q.name}></i>`)}</span>
        <span class="tiny muted">Clear ${core.map(q => q.name.replace(/^The /, '')).join(', ')} for 2× XP until midnight</span>`}
    </div>`}
    <div class="dungeon">${quests.map(q => html`<${DungeonQuest} q=${q} key=${q.id} />`)}</div>
    <${Yesterday} />
  <//>`;
}

// Yesterday's missed quests, so a session you did but forgot to log can still be cleared.
function Yesterday() {
  const { game } = useApp();
  const missed = game.dungeonYesterday.filter(q => q.status === 'missed');
  if (!missed.length) return null;
  return html`<details class="yesterday">
    <summary><b>↩︎ Yesterday</b> <span class="tiny muted">${missed.length} missed · clear what you forgot to log</span></summary>
    <div class="dungeon">${missed.map(q => html`<${DungeonQuest} q=${q} key=${'y-' + q.id} past />`)}</div>
  </details>`;
}

// Clearing a quest after its window: "I did it on time, logging late" (full reward), or
// "I did it late" (clears it with no miss penalty, half the reward).
function LateClear({ q }) {
  const { data, openLog } = useApp();
  const [claim, setClaim] = useState(q.claim ?? null);
  const pick = c => {
    setClaim(c);
    if (!q.checklist) return;
    // Checklist quests keep the claim on the day's prep record, then the ticks work again.
    const rec = data.preps.find(p => p.date === q.date);
    put({ ...(rec ?? {}), id: prepId(q.date), type: 'prep', date: q.date, items: rec?.items ?? {}, claims: { ...(rec?.claims ?? {}), [q.id]: c } });
    feedback('tick');
  };
  return html`<div class="late-clear">
    <div class="tiny muted">${q.checklist ? 'Tick it off late:' : 'Clear it late:'}</div>
    <div class="late-seg">
      <button type="button" class=${'late-btn' + (claim === 'ontime' ? ' on' : '')} onClick=${() => pick('ontime')}>✓ Did it on time</button>
      <button type="button" class=${'late-btn' + (claim === 'late' ? ' on' : '')} onClick=${() => pick('late')}>⏰ Did it late · ½ reward</button>
    </div>
    ${claim && !q.checklist && html`<div class="dq-actions">
      ${q.objectives.map(o => html`<button class="btn small primary" onClick=${() => openLog({ kind: o.kind, forQuest: q.id, claim, date: q.date })}>
        ${KINDS[o.kind].icon} Log ${KINDS[o.kind].label.toLowerCase()}
      </button>`)}
    </div>`}
  </div>`;
}

function DungeonQuest({ q, past = false }) {
  const { game, data, openLog, openFocus } = useApp();
  const [sheet, setSheet] = useState(null); // 'keystone' | 'debrief'
  // Tick or untick one item on a checklist quest (like the nightly Night Protocol).
  // Auto items open what they track instead: tomorrow's main quest, or the Sunday debrief.
  const tick = c => {
    if (c.auto) return setSheet(c.auto);
    const rec = data.preps.find(p => p.date === q.date);
    const items = { ...(rec?.items ?? {}) };
    if (items[c.id]) delete items[c.id];
    else items[c.id] = Date.now();
    put({ ...(rec ?? {}), id: prepId(q.date), type: 'prep', date: q.date, items });
    feedback('tick');
  };
  const now = game.now;
  const open = q.status === 'active';
  const overtime = open && now > q.end;

  const status = {
    locked: `🔒 Unlocks in ${fmtIn(q.start - now)}`,
    active: overtime ? `⌛ Grace period: ${fmtIn(q.graceEnd - now)} left` : `⏳ ${fmtIn(q.end - now)} left`,
    complete: q.late ? '✓ Cleared late · ½ reward' : '✓ Cleared',
    missed: q.penalty ? `✗ Missed · −${q.penalty} HP${past ? '' : ' · clear it late below'}` : '✗ Missed',
    skipped: 'Skipped · optional',
    unearned: '🔒 Played before earning it',
    untracked: 'Before tracking began',
  }[q.status];

  const rewards = [
    ...q.objectives.flatMap(o => Object.entries(o.xp ?? {}).map(([a, xp]) => `+${xp} ${ATTR_NAME[a]}`)),
    ...Object.entries(q.xp ?? {}).map(([a, xp]) => `+${xp} ${ATTR_NAME[a]}`),
    q.gold && `+${q.gold} Gold`,
    q.note,
    q.buff,
    `+${q.heal ?? HP_REGEN_PER_QUEST} HP`,
  ].filter(Boolean);

  return html`<div class=${'dq ' + q.status}>
    <div class="dq-time">
      <span>${fmtTime(q.start)}</span>
      <span class="muted">${fmtTime(q.end)}</span>
    </div>
    <div class="dq-body">
      <div class="dq-head">
        <span class="dq-name">${q.icon} ${q.name}</span>
        <span class="dq-status">${status}</span>
      </div>
      ${(open || q.status === 'locked') && html`
        <div class="dq-task muted small">${q.task}</div>
        <div class="dq-rewards">
          ${rewards.map(r => html`<span class="reward">${r}</span>`)}
          ${q.penalty > 0 && html`<span class="reward bad">Miss: −${q.penalty} HP</span>`}
        </div>`}

      ${q.unlock && q.status !== 'untracked' && html`<div class=${'unlock' + (q.unlock.ok ? ' ok' : '')}>
        <span>${q.unlock.ok ? '🔓 Controller unlocked' : '🔒 Controller locked'}</span>
        <span class=${q.unlock.gym ? 'good-text' : ''}>${q.unlock.gym ? '✓' : '·'} Gym</span>
        <span class=${q.unlock.sprints >= SPRINT_MINIMUM ? 'good-text' : ''}>${q.unlock.sprints >= SPRINT_MINIMUM ? '✓' : '·'} Sprints ${Math.min(q.unlock.sprints, SPRINT_MINIMUM)}/${SPRINT_MINIMUM}</span>
      </div>`}

      ${['missed', 'skipped', 'untracked'].includes(q.status) && html`<${LateClear} q=${q} />`}
      ${q.checklist && (open || q.status === 'complete' || q.claim) && html`<div class="checklist">
        ${q.checklist.map(c => html`<button class=${'check-item' + (c.done ? ' on' : '') + (c.auto ? ' auto' : '')} disabled=${!open && !c.auto && !q.claim} aria-pressed=${c.done} onClick=${() => tick(c)}>
          <span class="check-box">${c.done ? '✓' : c.auto ? '›' : ''}</span><span>${c.label}</span>
        </button>`)}
      </div>`}
      ${sheet === 'keystone' && html`<${Sheet} title="⭐ Tomorrow's keystone" onClose=${() => setSheet(null)}>
        <p class="muted small">Set tomorrow's main quest and when and where you'll start it. It ticks this off.</p>
        <${MainForm} slot=${game.mainTomorrow} onDone=${() => setSheet(null)} />
      <//>`}
      ${sheet === 'debrief' && html`<${DebriefSheet} onClose=${() => setSheet(null)} />`}

      ${q.stealth && (open || q.status === 'complete') && html`<div class="stealth">
        <div class="stealth-head">
          <b>🥷 Stealth Mission</b>
          <span class=${'reward' + (q.stealthActive ? ' good' : '')}>${STEALTH_MULTIPLIER}× INT</span>
        </div>
        <${Bar} pct=${q.stealthMinutes / STEALTH_MIN_MINUTES} color="var(--cyan)" thin />
        <div class="tiny muted">${q.stealthActive ? 'Active! Every stealth study session this shift earns 1.5× INT.' : `Study NASM on shift: ${q.stealthMinutes} / ${STEALTH_MIN_MINUTES} min to activate`}</div>
        ${open && html`<button class="btn small" onClick=${() => openLog({ kind: 'study', stealth: true })}>+ Log stealth study</button>`}
      </div>`}

      ${q.id === 'it' && game.encounters.length > 0 && q.status !== 'locked' && html`<div class="tiny muted">
        ⚔️ NASM Ambushes: ${game.encounters.map(e => e.result ? (e.result.correct ? '✅' : '💥') : e.at <= now && open ? '❗' : '·').join(' ')}
        ${open ? ' · they appear when you open the app during your shift' : ''}
      </div>`}
      ${open && html`<div class="dq-actions">
        ${q.objectives.map(o => html`<button class="btn small primary" onClick=${() => openLog({ kind: o.kind })}>
          ${KINDS[o.kind].icon} ${KINDS[o.kind].label}${o.minutes ? ` · ${o.logged}/${o.minutes} min` : ''}
        </button>`)}
        ${q.objectives.filter(o => FOCUS_KINDS.includes(o.kind)).slice(0, 1).map(o => html`<button class="btn small just5-btn" onClick=${() => openFocus({ kind: o.kind, size: 'just5', target: q.name })}>▶ Just 5</button>`)}
        ${q.sprints && html`<button class="btn small" onClick=${() => openFocus({ kind: 'study', size: 'tickets', launch: true, target: game.next?.next ?? '' })}>🚀 2:25 launch</button>`}
      </div>`}
    </div>
  </div>`;
}
