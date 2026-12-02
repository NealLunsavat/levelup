// Campaign cards: the NASM exam campaign (Study page) and the Far Cry campaign (Rest page).
import { html, useState } from '../vendor/preact-htm.js';
import { CHAPTER_XP, FAR_CRY_CLEAR_XP } from './rpgMath.js';
import { FAR_CRY_WEEKLY_HOURS, NASM_DOMAINS, NASM_SETUP } from './routine.js';
import { put } from './store.js';
import { feedback } from './fx.js';
import { Bar, Card, celebrate, useApp } from './components.js';
import { NumInput } from './logsheet.js';
import { parseDate } from './util.js';

const fmtDay = date => parseDate(date).toLocaleDateString([], { month: 'short', day: 'numeric' });

export function NasmCampaign() {
  const { game, data, openLog, toast } = useApp();
  const n = game.nasm;
  const [editing, setEditing] = useState(false);
  const rec = data.nasm ?? { id: 'nasm', type: 'nasm' };
  const save = patch => put({ ...rec, id: 'nasm', type: 'nasm', ...patch });
  const setExam = date => {
    put({ ...data.settings, id: 'settings', type: 'settings', examDate: date });
    feedback('quest', 'double');
    toast('📅 Exam planned for the week of Feb 8, 2027');
  };
  const toggle = id => {
    const checks = { ...(rec.checks ?? {}) };
    if (checks[id]) delete checks[id];
    else checks[id] = Date.now();
    save({ checks });
    feedback('tick');
  };

  return html`<${Card} title="🎓 NASM campaign" class="campaign" right=${n.exam ? html`<span class="muted small">${n.examIn > 0 ? `${n.examIn} days to the exam` : n.examIn === 0 ? 'Exam day!' : 'Exam date passed'}</span>` : null}>
    ${!n.exam && html`<div class="notice">
      <p class="small">The plan: sit the exam the week of <b>Feb 8, 2027</b>, about 10 weeks out.</p>
      <button class="btn primary small" onClick=${() => setExam(n.planDate)}>📅 Plan the exam for Feb 8</button>
    </div>`}
    <div class="acts">
      ${n.acts.map(a => html`<div class=${'act ' + a.status}>
        <div class="act-name">${a.name}</div>
        <div class="tiny muted">${a.start ? `${fmtDay(a.start)} – ` : 'Until '}${fmtDay(a.end)}</div>
        <div class="tiny">${a.goal}</div>
      </div>`)}
    </div>

    <div class="campaign-block">
      <div class="row-between"><b>📗 Chapters ${n.done}/${n.total}</b><span class="small muted">${n.left ? `${n.left} left` : 'All done!'}</span></div>
      <${Bar} pct=${n.pct} color="var(--cyan)" />
      ${n.left > 0 && html`<div class="small">This week: <b>${n.thisWeek}/${n.quota}</b> chapters ${n.thisWeek >= n.quota ? '✓ quota hit' : `· ${n.weeksLeft} week${n.weeksLeft === 1 ? '' : 's'} left in Act I`}</div>`}
      <div class="form-actions">
        <button class="btn small primary" onClick=${() => openLog({ kind: 'chapter' })}>📗 Chapter finished · +${CHAPTER_XP} INT</button>
        <button class="link tiny" onClick=${() => setEditing(!editing)}>${editing ? 'Done' : 'Edit counts'}</button>
      </div>
      ${editing && html`<div class="row">
        <label class="field"><span>Chapters in the course</span><${NumInput} places=${0} value=${rec.chaptersTotal ?? n.total} onChange=${v => save({ chaptersTotal: v || n.total })} /></label>
        <label class="field"><span>Done before LevelUp</span><${NumInput} places=${0} value=${rec.baseline ?? 0} onChange=${v => save({ baseline: v || 0 })} /></label>
      </div>`}
    </div>

    <div class="campaign-block">
      <div class="row-between"><b>🏁 Boss Rush readiness</b><span class=${'small ' + (n.ready ? 'good-text' : 'muted')}>${n.ready ? 'EXAM READY' : `${n.run80}/2 in a row at 80%+`}</span></div>
      <div class="ready-pips">
        ${n.recentFulls.length ? n.recentFulls.map(q => html`<span class=${'pip ' + (q.score >= 80 ? 'on' : 'off')} title=${`${q.date}: ${q.score}%`}>${q.score}%</span>`)
          : html`<span class="tiny muted">Log a practice quiz with "Full timed practice exam" on. Two at 80%+ in a row = exam ready.</span>`}
      </div>
    </div>

    <details class="campaign-block">
      <summary><b>🧭 Exam domains</b> <span class="tiny muted">what to drill in Act II</span></summary>
      <div class="mini-table">${NASM_DOMAINS.map(d => html`<div class="mini-row"><span>${d.name}<br /><span class="tiny muted">${d.drill}</span></span><span></span><b>${d.weight}%</b></div>`)}</div>
    </details>

    <div class="campaign-block">
      <b>🛠 Setup this week</b>
      <div class="checklist">
        ${NASM_SETUP.map(s => {
          const on = !!n.checks[s.id];
          return html`<button class=${'check-item' + (on ? ' on' : '')} aria-pressed=${on} onClick=${() => toggle(s.id)}><span class="check-box">${on ? '✓' : ''}</span><span>${s.label}</span></button>`;
        })}
      </div>
    </div>
  <//>`;
}

export function FarCryCampaign() {
  const { game, data, toast } = useApp();
  const fc = game.farCry;
  const rec = data.farcry ?? { id: 'farcry', type: 'farcry' };
  const [editing, setEditing] = useState(false);
  const save = patch => put({ ...rec, id: 'farcry', type: 'farcry', baseline: rec.baseline ?? { 'Far Cry 3': 7.75 }, ...patch });
  function clear(g) {
    if (!confirm(`Finished the ${g.name} main story?`)) return;
    save({ cleared: { ...(rec.cleared ?? {}), [g.name]: Date.now() } });
    celebrate();
    feedback('levelup', 'heavy');
    toast(`🎮 ${g.name} cleared! +${FAR_CRY_CLEAR_XP} XP`);
  }
  const done = new Date(fc.finishAt).toLocaleDateString([], { month: 'short', day: 'numeric' });
  return html`<${Card} title="🎮 Far Cry campaign" class="campaign" right=${html`<span class="muted small">${fc.clears}/${fc.games.length} cleared</span>`}>
    <p class="muted small">Earned play only: gym + 2 study sprints unlocks the controller. At ${FAR_CRY_WEEKLY_HOURS} h a week you finish ${fc.current ? html`all five around <b>${done}</b>` : 'everything'}.</p>
    <div class="farcry">
      ${fc.games.map(g => html`<div class=${'fc-game' + (g.clearedAt ? ' cleared' : g === fc.current ? ' current' : '')}>
        <div class="row-between"><b>${g.clearedAt ? '✓ ' : ''}${g.name}</b><span class="tiny muted">${Math.round(g.played * 10) / 10} / ${g.hours} h</span></div>
        <${Bar} pct=${g.clearedAt ? 1 : g.pct} color="var(--accent)" thin />
        ${g === fc.current && html`<div class="form-actions">
          <button class="btn small" onClick=${() => clear(g)}>🏁 Main story done · +${FAR_CRY_CLEAR_XP} XP</button>
          <button class="link tiny" onClick=${() => setEditing(!editing)}>${editing ? 'Done' : 'Hours before LevelUp'}</button>
        </div>
        ${editing && html`<label class="field"><span>Hours played before tracking</span>
          <${NumInput} value=${rec.baseline?.[g.name] ?? (g.name === 'Far Cry 3' ? 7.75 : 0)} onChange=${v => save({ baseline: { ...(rec.baseline ?? { 'Far Cry 3': 7.75 }), [g.name]: v || 0 } })} />
        </label>`}`}
      </div>`)}
    </div>
    ${fc.current && html`<p class="tiny muted">Log a Tavern rest and pick ${fc.current.name}: the hours count here.</p>`}
  <//>`;
}
