// The Sunday debrief (energy + warning signs → green light or a recovery week), the Sunday
// scorecard, the Chain grid, and the Home banners and strip the weekly routine adds.
import { html, useState } from '../vendor/preact-htm.js';
import { WARNING_SIGNS, CUT_ORDER, debriefId, weekLabel } from './routine.js';
import { put } from './store.js';
import { feedback } from './fx.js';
import { Card, Sheet, useApp } from './components.js';
import { fmtMoney, parseDate } from './util.js';

const fmtHours = h => (h == null ? '—' : `${Math.round(h * 10) / 10}h`);

export function DebriefSheet({ onClose }) {
  const { game, toast } = useApp();
  const d = game.debrief;
  const existing = d.current;
  const [energy, setEnergy] = useState(existing?.energy ?? null);
  const [signs, setSigns] = useState(existing?.signs ?? []);
  const row = d.scoreWeek(game.week);
  const prevLow = d.previous && Number(d.previous.energy) <= 5;
  const lowEnergy = energy != null && energy <= 5 && prevLow;
  const count = signs.length + (lowEnergy ? 1 : 0);
  const overload = count >= 2;

  function save() {
    if (energy == null) return;
    put({
      ...(existing ?? {}), id: debriefId(game.week), type: 'debrief', week: game.week, energy, signs,
      at: existing?.at ?? Date.now(), snapshot: { gig: row.gig, gym: row.gym, sprints: row.sprints, sleep: row.sleep },
    });
    feedback(overload ? 'shift' : 'quest', 'double');
    toast(overload ? '🛟 Debrief filed · next week is a recovery week' : '✅ Debrief filed · green light for next week');
    onClose();
  }

  return html`<${Sheet} title=${`🗺️ Sunday debrief · week of ${weekLabel(game.week)}`} onClose=${onClose}>
    <div class="form">
      <div class="score-row">
        <div><b>${fmtMoney(row.gig)}</b><span>Gig $</span></div>
        <div><b>${row.gym}</b><span>Gym</span></div>
        <div><b>${row.sprints}</b><span>Sprints</span></div>
        <div><b>${fmtHours(row.sleep)}</b><span>Avg sleep</span></div>
      </div>
      <div class="field"><span>Energy this week, 1–10</span>
        <div class="chip-row energy">
          ${Array.from({ length: 10 }, (_, i) => i + 1).map(n => html`<button type="button" class=${'chip-btn' + (energy === n ? ' on' : '') + (n <= 5 ? ' low' : '')} onClick=${() => setEnergy(n)}>${n}</button>`)}
        </div>
        ${prevLow && html`<span class="tiny muted">Last Sunday was ${d.previous.energy}/10. Another 5 or lower counts as a warning sign.</span>`}
      </div>
      <div class="field"><span>Warning signs this week</span>
        <div class="checklist">
          ${WARNING_SIGNS.map(w => {
            const on = signs.includes(w.id);
            return html`<button type="button" class=${'check-item' + (on ? ' on bad' : '')} aria-pressed=${on} onClick=${() => setSigns(on ? signs.filter(x => x !== w.id) : [...signs, w.id])}>
              <span class="check-box">${on ? '!' : ''}</span><span>${w.label}</span>
            </button>`;
          })}
        </div>
      </div>
      ${energy != null && html`<div class=${'verdict' + (overload ? ' bad' : ' good')}>
        ${overload
          ? html`<b>⚠️ Overloaded (${count} signs).</b> Next week is a recovery week. Cut in this order: ${CUT_ORDER.map((c, i) => html`<div class="small">${i + 1}. ${c}</div>`)}<div class="small">Never sleep, the gym, or the two-sprint minimum.</div>`
          : html`<b>✅ Green light.</b> ${count ? '1 warning sign: keep an eye on it.' : 'No warning signs.'} Keep the plan.`}
      </div>`}
      <div class="form-actions">
        <button type="button" class="btn ghost" onClick=${onClose}>Cancel</button>
        <button type="button" class="btn primary grow" disabled=${energy == null} onClick=${save}>${existing ? 'Update debrief' : 'File the debrief'}</button>
      </div>
    </div>
  <//>`;
}

// The doc's Sunday scorecard, filled in from your logs.
export function Scorecard() {
  const { game } = useApp();
  const [open, setOpen] = useState(false);
  const rows = game.debrief.rows;
  return html`<${Card} title="🗺️ Sunday scorecard" right=${html`<button class="link small" onClick=${() => setOpen(true)}>${game.debrief.current ? 'Edit debrief' : 'File debrief'}</button>`}>
    <div class="scorecard">
      <div class="sc-row head"><span>Week of</span><span>Gig $</span><span>Gym</span><span>Sprints</span><span>Sleep</span><span>Energy</span></div>
      ${rows.map(r => html`<div class=${'sc-row' + (r.verdict?.overload ? ' bad' : '')}>
        <span>${weekLabel(r.week)}</span><span>${fmtMoney(r.gig)}</span><span>${r.gym}</span><span>${r.sprints}</span><span>${fmtHours(r.sleep)}</span>
        <span>${r.energy ?? '—'}${r.verdict?.overload ? ' ⚠️' : ''}</span>
      </div>`)}
    </div>
    <p class="tiny muted">File the debrief in Sunday's reset. Two or more warning signs (energy 5 or lower two Sundays running counts as one) makes the next week a recovery week.</p>
    ${open && html`<${DebriefSheet} onClose=${() => setOpen(false)} />`}
  <//>`;
}

// ---- The Chain ----

const LINKS = [
  ['sleep', '😴', 'Sleep 7.5h+, lights out on time'],
  ['gym', '🏋️', 'Gym'],
  ['sprints', '📖', '2 study sprints (weekdays)'],
  ['macros', '📊', 'MacroFactor day (bonus)'],
  ['keystone', '⭐', 'Tomorrow’s keystone set (bonus)'],
];

export function ChainCard() {
  const { game } = useApp();
  const chain = game.chain;
  const [pick, setPick] = useState(chain.today?.date);
  const day = chain.days.find(x => x.date === pick);
  const weeks = [];
  for (let i = 0; i < chain.days.length; i += 7) weeks.push(chain.days.slice(i, i + 7));
  return html`<${Card} title="⛓️ The Chain" right=${html`<span class="muted small">${chain.streak} day${chain.streak === 1 ? '' : 's'} · best ${chain.best}</span>`}>
    <p class="muted small">One link a day: sleep on time, the gym, and 2 study sprints on weekdays. Don't break the chain.</p>
    <div class="chain-grid" role="grid" aria-label="Last 12 weeks">
      <div class="chain-row head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(l => html`<span>${l}</span>`)}</div>
      ${weeks.map(w => html`<div class="chain-row">
        ${w.map(x => {
          const partial = !x.linked && (x.sleep || x.gym || (!x.weekend && x.sprintCount > 0));
          const cls = x.pre ? 'pre' : x.future ? 'future' : x.linked ? 'on' : partial ? 'part' : x.today ? 'open' : 'off';
          return html`<button class=${'chain-cell ' + cls + (x.today ? ' today' : '') + (x.date === pick ? ' picked' : '')} disabled=${x.pre || x.future}
            onClick=${() => setPick(x.date)} aria-label=${`${x.date}: ${x.linked ? 'linked' : 'not linked'}`}></button>`;
        })}
      </div>`)}
    </div>
    ${day && !day.pre && html`<div class="chain-day">
      <b>${parseDate(day.date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</b>
      ${LINKS.map(([k, icon, label]) => html`<span class=${day[k] ? 'good-text' : 'muted'} title=${label}>${icon} ${k === 'sprints' && !day.weekend ? `${day.sprintCount}/2` : day[k] ? '✓' : '·'}</span>`)}
    </div>`}
  <//>`;
}

// ---- Home: today's link, the Safe House and recovery weeks ----

export function TodayStrip() {
  const { game } = useApp();
  const t = game.chain.today;
  if (!t || t.pre) return null;
  return html`<a class="today-strip" href="#/stats" aria-label="Today's chain link">
    <span class=${'strip-chain' + (t.linked ? ' on' : '')}>⛓️ ${game.chain.streak}</span>
    ${LINKS.map(([k, icon, label]) => html`<span class=${'strip-item' + (t[k] ? ' on' : '') + (k === 'macros' || k === 'keystone' ? ' bonus' : '')} title=${label}>
      ${icon}${k === 'sprints' && !t.weekend ? html`<small>${Math.min(t.sprintCount, 2)}/2</small>` : ''}
    </span>`)}
    ${game.circadian.streak > 0 && html`<span class=${'strip-item' + (game.circadian.active ? ' on' : '')} title="Nights in a row on rhythm (5 = Circadian Lock)">🌙<small>${game.circadian.streak}/5</small></span>`}
  </a>`;
}

export function RoutineBanners() {
  const { game } = useApp();
  const out = [];
  if (game.debrief.recovery) {
    out.push(html`<div class="banner warn">🛟 <b>Recovery week.</b> Last Sunday's debrief flagged overload. Cut, in order: ${CUT_ORDER.slice(0, 2).join(', then ').toLowerCase()}. Never sleep, the gym or the 2-sprint minimum.</div>`);
  }
  const sh = game.safeHouse;
  if (sh) {
    const until = new Date(sh.end).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    out.push(sh.broken
      ? html`<div class="banner">🏠 <b>Safe House breached.</b> Work was logged in the no-work window, so no −20 stress this week.</div>`
      : html`<div class="banner good">🏠 <b>Safe House</b> until ${until}: no gig or IT work. Gym, the reset and meal prep only. Hold it for −20 stress.</div>`);
  }
  return out;
}
