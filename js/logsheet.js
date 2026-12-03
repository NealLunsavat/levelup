// The "log an activity" sheet: pick what you did, fill a short form, earn XP.
import { html, useState } from '../vendor/preact-htm.js';
import { fmtMoney } from './util.js';
import { KINDS, logXP } from './game.js';
import { CHAPTER_XP, CRIT_MULTIPLIER, LESSON_XP, STEALTH_MIN_MINUTES, STEALTH_MULTIPLIER, goldFromLog, isCrit } from './rpgMath.js';
import { FAR_CRY, SLEEP_FLOOR_HOURS, fmtClock, gymFor, lightsOutFor, sleepCheck, wakeTargetFor } from './routine.js';
import { put, remove } from './store.js';
import { feedback, play } from './fx.js';
import { Sheet, useApp } from './components.js';
import { todayStr } from './util.js';

export const ART_FOCUS = ['Proportions', 'Faces', 'Eyes', 'Angles', 'Hands', 'Poses', 'Hair', 'Anatomy', 'Line art', 'Shading'];
const WORKOUT_TYPES = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Cardio', 'Other'];
const PLATFORMS = ['DoorDash', 'Spark Driver', 'Other'];
const CONTENT_TYPES = ['Shoot (Apple Log 2)', 'Edit (DaVinci Resolve)', 'Other'];
const GAMES = [...FAR_CRY.map(g => g.name), 'Cyberpunk 2077', 'Call of Duty', 'Other'];

// Starting values for each kind's choice fields: today's gym split, and the Far Cry game you're on.
const kindDefaults = game => ({
  shift: { platform: 'DoorDash' },
  workout: { category: gymFor(game.today).category },
  content: { category: 'Edit (DaVinci Resolve)' },
  rest: { game: game.farCry.current?.name ?? 'Cyberpunk 2077' },
  lesson: { count: 1 },
});

// Which fields each kind keeps, and which of those are required.
const FIELDS = {
  payment: ['debtId', 'amount'],
  shift: ['platform', 'amount', 'hours', 'miles'],
  itshift: ['hours', 'pay', 'note'],
  study: ['minutes', 'topic', 'stealth'],
  quiz: ['score', 'topic', 'full'],
  lesson: ['count', 'chapter', 'lesson'],
  chapter: ['chapter', 'title'],
  draw: ['minutes', 'focus', 'note'],
  content: ['category', 'minutes', 'note'],
  workout: ['category', 'minutes', 'note'],
  pr: ['exercise', 'weight', 'reps'],
  meal: ['name', 'calories', 'protein'],
  macros: ['calories', 'protein', 'carbs', 'fat'],
  rest: ['game', 'minutes'],
  sleep: ['bedtime', 'hours'],
  career: ['questId', 'title', 'pack'],
  activity: ['minutes', 'note'],
};
const REQUIRED = {
  payment: { debtId: 'a debt', amount: 'an amount' },
  shift: { amount: 'what you earned' },
  itshift: { hours: 'hours worked' },
  study: { minutes: 'minutes' },
  quiz: { score: 'your score' },
  lesson: { count: 'how many lessons' },
  chapter: {},
  draw: { minutes: 'minutes' },
  content: { minutes: 'minutes' },
  workout: { minutes: 'minutes' },
  pr: { exercise: 'the exercise', weight: 'the weight' },
  meal: { name: 'what you ate' },
  macros: { calories: 'calories' },
  rest: { minutes: 'minutes' },
  sleep: { bedtime: 'your bedtime', hours: 'hours slept' },
  career: {},
  activity: { minutes: 'minutes' },
};

export function kindsForSkill(skill) {
  if (skill.custom) return ['activity'];
  return Object.keys(KINDS).filter(k => KINDS[k].skill === skill.id);
}

export function LogSheet({ initial, onClose }) {
  const ctx = useApp();
  const rec = initial.record;
  const onlySkill = initial.skill && ctx.skillMap[initial.skill];
  const onlyKinds = onlySkill ? kindsForSkill(onlySkill) : null;

  const [kind, setKind] = useState(rec?.kind ?? initial.kind ?? (onlyKinds?.length === 1 ? onlyKinds[0] : null));
  const [skillId, setSkillId] = useState(rec?.skill ?? initial.skill ?? null);
  const [f, setF] = useState(() => rec ? { ...rec } : {
    date: initial.date ?? todayStr(),
    // Clearing a dungeon quest after its window ties the log to that quest.
    forQuest: initial.forQuest, claim: initial.claim,
    debtId: initial.debtId ?? ctx.game.bosses.find(b => !b.defeatedOn)?.id ?? '',
    focus: [],
    // Studying while the IT shift is open defaults to a Stealth Mission.
    stealth: initial.stealth ?? ctx.game.dungeonToday.some(q => q.id === 'it' && q.status === 'active'),
  });
  const [error, setError] = useState('');
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));

  if (!kind) {
    const groups = (onlySkill ? [onlySkill] : ctx.skills).map(s => ({ skill: s, kinds: kindsForSkill(s) }));
    return html`<${Sheet} title="What did you do?" onClose=${onClose}>
      ${groups.map(({ skill, kinds }) => html`<div class="pick-group">
        <div class="pick-label" style=${{ color: skill.color }}>${skill.icon} ${skill.name}</div>
        <div class="pick-grid">
          ${kinds.map(k => html`<button class="pick" onClick=${() => { setKind(k); setSkillId(skill.id); }}>
            <span class="pick-icon">${k === 'activity' ? skill.icon : KINDS[k].icon}</span>
            <span>${k === 'activity' ? `${skill.name} session` : KINDS[k].label}</span>
          </button>`)}
        </div>
      </div>`)}
    <//>`;
  }

  const skill = ctx.skillMap[KINDS[kind].skill ?? skillId];
  const label = kind === 'activity' ? `${skill?.name ?? 'Custom'} session` : KINDS[kind].label;
  const v = { ...kindDefaults(ctx.game)[kind], ...f };
  // Preview the XP after today's buffs and a Stealth Mission bonus, matching what buildGame will award.
  const it = ctx.game.dungeonToday.find(q => q.id === 'it');
  const stealthTotal = (it?.stealthMinutes ?? 0) + (Number(v.minutes) || 0) - (rec?.stealth ? Number(rec.minutes) || 0 : 0);
  const stealthBoost = kind === 'study' && v.stealth && it?.status === 'active' && stealthTotal >= STEALTH_MIN_MINUTES;
  const dayBoost = v.date === ctx.game.today ? ctx.game.multiplierNow : 1;
  const preview = Math.round(logXP({ ...v, kind }) * (stealthBoost ? STEALTH_MULTIPLIER : 1) * dayBoost);

  function save(e) {
    e.preventDefault();
    const missing = Object.entries(REQUIRED[kind]).filter(([k]) => {
      const x = v[k];
      return x === '' || x == null || (typeof x === 'number' && x <= 0 && k !== 'score');
    });
    if (missing.length) return setError(`Add ${missing.map(([, name]) => name).join(' and ')}.`);
    const out = { type: 'log', kind, skill: skill?.id ?? skillId, date: v.date || todayStr(), createdAt: rec?.createdAt ?? Date.now() };
    if (rec) out.id = rec.id;
    // mainRun and focusId tie a session to a Focus Lockdown run, so editing it keeps them.
    for (const k of [...FIELDS[kind], 'mainRun', 'focusId', 'forQuest', 'claim']) if (v[k] !== '' && v[k] != null && v[k] !== false) out[k] = v[k];
    const saved = put(out);
    // 1 in 10 logs is a critical hit: double XP and Gold, revealed the moment you save.
    const crit = !rec && isCrit(saved.id) && (logXP(saved) > 0 || goldFromLog(saved) > 0);
    if (crit) ctx.crit();
    else if (!rec) feedback(preview > 0 ? 'log' : 'tick');
    ctx.toast(rec ? 'Saved'
      : crit ? `⚡ CRITICAL HIT! +${preview * CRIT_MULTIPLIER} XP · ${skill?.icon ?? ''} ${skill?.name ?? ''}`
      : preview > 0 ? `+${preview} XP · ${skill?.icon ?? ''} ${skill?.name ?? ''}` : `${KINDS[kind].icon} ${label} logged`);
    onClose();
  }

  function del() {
    if (!confirm('Delete this entry? Its XP will be removed.')) return;
    remove(rec.id);
    play('hit');
    ctx.toast('Deleted');
    onClose();
  }

  const props = { f: v, set };
  return html`<${Sheet} title=${(rec ? 'Edit · ' : '') + label} onClose=${onClose}>
    <form class="form" onSubmit=${save}>
      ${v.forQuest && html`<div class="banner small">${v.claim === 'ontime' ? '✓ Logging late: this counts as done during the quest window.' : '⏰ Done after the window: clears the quest with no miss penalty, for half the quest reward.'}</div>`}
      ${kind === 'payment' && html`<${PaymentFields} ...${props} onClose=${onClose} />`}
      ${kind === 'shift' && html`
        <${Choice} label="Platform" options=${PLATFORMS} value=${v.platform} onChange=${x => set('platform', x)} />
        <div class="row">
          <${Num} label="Earned" k="amount" prefix="$" ...${props} />
          <${Num} label="Hours" k="hours" ...${props} />
          <${Num} label="Miles" k="miles" ...${props} />
        </div>`}
      ${kind === 'itshift' && html`
        <div class="row">
          <${Num} label="Hours" k="hours" ...${props} />
          <${Num} label="Pay (optional)" k="pay" prefix="$" ...${props} />
        </div>
        <${Text} label="Note" k="note" placeholder="e.g. LanceSoft help desk" ...${props} />`}
      ${kind === 'study' && html`
        <${Minutes} ...${props} />
        <${Text} label="Chapter / topic" k="topic" placeholder="e.g. Ch. 7: Flexibility training" ...${props} />
        <button type="button" class=${'toggle' + (v.stealth ? ' on' : '')} onClick=${() => set('stealth', !v.stealth)} aria-pressed=${!!v.stealth}>
          <span class="toggle-dot"></span>
          <span><b>🥷 Stealth Mission</b><br /><span class="tiny muted">Studied during your IT shift. 2 hours in one shift = 1.5× INT. Only counts if logged during the shift.</span></span>
        </button>`}
      ${kind === 'quiz' && html`
        <${Num} label="Score" k="score" suffix="%" ...${props} />
        <${Text} label="Topic" k="topic" placeholder="e.g. Chapters 1–5 review" ...${props} />
        <button type="button" class=${'toggle' + (v.full ? ' on' : '')} onClick=${() => set('full', !v.full)} aria-pressed=${!!v.full}>
          <span class="toggle-dot"></span>
          <span><b>🏁 Full timed practice exam</b><br /><span class="tiny muted">Worth more XP. Two in a row at 80%+ means you're exam ready.</span></span>
        </button>`}
      ${kind === 'lesson' && html`
        <p class="muted small">Lessons finished in the NASM course: +${LESSON_XP} INT each. They count toward today's lesson target on the NASM tab.</p>
        <${Num} label="Lessons" k="count" places=${0} ...${props} />`}
      ${kind === 'chapter' && html`
        <p class="muted small">Finished a whole chapter of the NASM course: +${CHAPTER_XP} INT. It moves you to the end of that chapter on the NASM tab (tick single lessons there).</p>
        <div class="row">
          <${Num} label="Chapter" k="chapter" places=${0} placeholder="15" ...${props} />
          <${Text} label="Title (optional)" k="title" placeholder="e.g. Resistance training concepts" ...${props} />
        </div>`}
      ${kind === 'draw' && html`
        <${Minutes} ...${props} />
        <${Choice} label="Focus (pick any)" multi options=${ART_FOCUS} value=${v.focus || []} onChange=${x => set('focus', x)} />
        <${Text} label="Note" k="note" placeholder="What did you practice?" ...${props} />`}
      ${kind === 'content' && html`
        <${Choice} label="Type" options=${CONTENT_TYPES} value=${v.category} onChange=${x => set('category', x)} />
        <${Minutes} ...${props} />
        <${Text} label="Note" k="note" placeholder="e.g. Color graded leg day B-roll" ...${props} />`}
      ${kind === 'workout' && html`
        <${Choice} label="Type" options=${WORKOUT_TYPES} value=${v.category} onChange=${x => set('category', x)} />
        <${Minutes} ...${props} />
        <${Text} label="Note" k="note" placeholder="e.g. Bench 3×8 @ 155" ...${props} />`}
      ${kind === 'pr' && html`
        <${Text} label="Exercise" k="exercise" placeholder="e.g. Bench press" ...${props} />
        <div class="row">
          <${Num} label="Weight" k="weight" suffix="lb" ...${props} />
          <${Num} label="Reps" k="reps" ...${props} />
        </div>`}
      ${kind === 'meal' && html`<${MealFields} ...${props} />`}
      ${kind === 'macros' && html`
        <p class="muted small">Copy today's totals from MacroFactor. Within ±5% of your ${ctx.data.settings.calorieTarget} kcal target with ${ctx.data.settings.proteinTarget}g+ protein is a perfect day: bonus STR XP, and it cures Cyberpsychosis.</p>
        <div class="row">
          <${Num} label="Calories" k="calories" suffix="kcal" ...${props} />
          <${Num} label="Protein" k="protein" suffix="g" ...${props} />
        </div>
        <div class="row">
          <${Num} label="Carbs" k="carbs" suffix="g" ...${props} />
          <${Num} label="Fat" k="fat" suffix="g" ...${props} />
        </div>`}
      ${kind === 'sleep' && html`<${SleepFields} ...${props} />`}
      ${kind === 'career' && html`<p class="small">🎯 ${v.title}</p>`}
      ${kind === 'rest' && html`
        <${Choice} label="Game" options=${GAMES} value=${v.game} onChange=${x => set('game', x)} />
        <${Minutes} ...${props} />`}
      ${kind === 'activity' && html`
        <${Minutes} ...${props} />
        <${Text} label="Note" k="note" ...${props} />`}

      <label class="field"><span>Date</span><input type="date" value=${v.date} max=${todayStr()} onInput=${e => set('date', e.target.value)} /></label>

      ${error && html`<p class="error">${error}</p>`}
      <div class="form-actions">
        ${rec && html`<button type="button" class="btn ghost danger-text" onClick=${del}>Delete</button>`}
        <button type="submit" class="btn primary grow">${rec ? 'Save' : preview > 0 ? `Claim +${preview} XP` : 'Log it'}</button>
      </div>
    </form>
  <//>`;
}

function PaymentFields({ f, set, onClose }) {
  const { game } = useApp();
  const open = game.bosses.filter(b => !b.defeatedOn || b.id === f.debtId);
  if (!game.bosses.length) {
    return html`<div class="notice">
      <p>Add the debt you're paying off as a <b>boss</b> first. Every payment knocks off some of its HP.</p>
      <a class="btn primary" href="#/skill/finance" onClick=${onClose}>Add a debt boss</a>
    </div>`;
  }
  return html`
    <label class="field"><span>Which debt?</span>
      <select value=${f.debtId} onChange=${e => set('debtId', e.target.value)}>
        <option value="" disabled>Choose a debt</option>
        ${open.map(b => html`<option value=${b.id}>${b.name} (${fmtMoney(b.remaining)} left)</option>`)}
      </select>
    </label>
    <${Num} label="Amount paid" k="amount" prefix="$" f=${f} set=${set} />`;
}

function MealFields({ f, set }) {
  const { data } = useApp();
  // Recent unique meals so repeat meals are one tap.
  const recent = [];
  for (const l of data.logs) {
    if (l.kind !== 'meal' || recent.some(m => m.name.toLowerCase() === l.name.toLowerCase())) continue;
    recent.push(l);
    if (recent.length === 8) break;
  }
  return html`
    ${recent.length > 0 && html`<div class="field"><span>Repeat a recent meal</span><div class="chip-row">
      ${recent.map(m => html`<button type="button" class="chip-btn" onClick=${() => { set('name', m.name); set('calories', m.calories ?? ''); set('protein', m.protein ?? ''); }}>${m.name}</button>`)}
    </div></div>`}
    <${Text} label="What did you eat?" k="name" placeholder="e.g. Chicken rice bowl" f=${f} set=${set} />
    <div class="row">
      <${Num} label="Calories" k="calories" suffix="kcal" f=${f} set=${set} />
      <${Num} label="Protein" k="protein" suffix="g" f=${f} set=${set} />
    </div>`;
}

// Sleep is logged for the morning you woke up, and checked against that night's lights-out.
function SleepFields({ f, set }) {
  const { game } = useApp();
  const date = f.date || game.today;
  const target = lightsOutFor(date);
  const c = f.bedtime && f.hours > 0 ? sleepCheck({ date, bedtime: f.bedtime, hours: f.hours }) : null;
  const notes = c && [
    c.late ? ['bad', '30+ min past lights-out: +25 stress']
      : c.short ? ['bad', `Under ${SLEEP_FLOOR_HOURS}h: +15 stress`]
      : ['good', `${c.hours}h with lights out on time: −15 stress`],
    c.jetLag && ['bad', 'Weekend wake-up after 7:00: social jet lag, +10 stress'],
    c.onRhythm ? ['good', `On rhythm: ${game.circadian.streak + 1 >= 5 ? 'Circadian Lock!' : `night ${Math.min(5, game.circadian.streak + 1)}/5 toward the Circadian Lock`}`] : ['muted', 'Off rhythm: the Circadian Lock count restarts'],
  ].filter(Boolean);
  return html`
    <p class="muted small">Log the night you just woke up from. Its lights-out was <b>${fmtClock(target)}</b>, wake-up <b>${fmtClock(wakeTargetFor(date))}</b>. ${SLEEP_FLOOR_HOURS} hours is the floor.</p>
    <label class="field"><span>Bedtime</span><input type="time" value=${f.bedtime ?? ''} onInput=${e => set('bedtime', e.target.value)} /></label>
    <${QuickNum} label="Hours slept" k="hours" options=${[6.5, 7, 7.5, 8]} f=${f} set=${set} />
    ${c && html`<div class="sleep-check">
      <div class="small">⏰ Up at about <b>${fmtClock(c.wake)}</b></div>
      ${notes.map(([tone, text]) => html`<div class=${'tiny ' + (tone === 'bad' ? 'danger-text' : tone === 'good' ? 'good-text' : 'muted')}>${tone === 'bad' ? '✗' : tone === 'good' ? '✓' : '·'} ${text}</div>`)}
    </div>`}`;
}

function QuickNum({ label, k, options, f, set }) {
  return html`<div class="field">
    <span>${label}</span>
    <div class="chip-row">
      ${options.map(n => html`<button type="button" class=${'chip-btn' + (f[k] === n ? ' on' : '')} onClick=${() => set(k, n)}>${n}</button>`)}
      <${NumInput} class="mini-input" placeholder="Other" label=${label} value=${options.includes(f[k]) ? '' : f[k] ?? ''} onChange=${v => set(k, v)} />
    </div>
  </div>`;
}

function Minutes({ f, set }) {
  return html`<div class="field">
    <span>Minutes</span>
    <div class="chip-row">
      ${[15, 30, 45, 60, 90].map(m => html`<button type="button" class=${'chip-btn' + (f.minutes === m ? ' on' : '')} onClick=${() => set('minutes', m)}>${m}</button>`)}
      <${NumInput} class="mini-input" placeholder="Other" label="Minutes" places=${0} value=${[15, 30, 45, 60, 90].includes(f.minutes) ? '' : f.minutes ?? ''} onChange=${v => set('minutes', v)} />
    </div>
  </div>`;
}

// A number box you can type decimals into (2 places by default). It keeps exactly what you typed on
// screen, so "12." isn't wiped out while the form stores the number 12.
export function NumInput({ value, onChange, class: cls, placeholder, label, places = 2 }) {
  const [draft, setDraft] = useState(null);
  const text = value === '' || value == null ? '' : String(value);
  const shown = draft && draft.value === value ? draft.text : text;
  function onInput(e) {
    let s = e.target.value.replace(/[^\d.]/g, '');
    const [whole, ...rest] = s.split('.');
    s = rest.length && places > 0 ? `${whole}.${rest.join('').slice(0, places)}` : whole;
    if (e.target.value !== s) e.target.value = s;
    const v = s === '' || s === '.' ? '' : Number(s);
    setDraft({ text: s, value: v });
    onChange(v);
  }
  return html`<input class=${cls ?? ''} type="text" inputmode=${places > 0 ? 'decimal' : 'numeric'} autocomplete="off"
    placeholder=${placeholder ?? ''} aria-label=${label} value=${shown} onInput=${onInput} />`;
}

export function Num({ label, k, f, set, prefix, suffix, placeholder, places }) {
  return html`<label class="field"><span>${label}</span>
    <div class="input-wrap">
      ${prefix && html`<em>${prefix}</em>`}
      <${NumInput} value=${f[k] ?? ''} onChange=${v => set(k, v)} placeholder=${placeholder} places=${places} />
      ${suffix && html`<em>${suffix}</em>`}
    </div>
  </label>`;
}

export function Text({ label, k, f, set, placeholder }) {
  return html`<label class="field"><span>${label}</span>
    <input type="text" placeholder=${placeholder ?? ''} value=${f[k] ?? ''} onInput=${e => set(k, e.target.value)} />
  </label>`;
}

export function Choice({ label, options, value, onChange, multi }) {
  const isOn = o => (multi ? value.includes(o) : value === o);
  const toggle = o => onChange(multi ? (isOn(o) ? value.filter(x => x !== o) : [...value, o]) : o);
  return html`<div class="field"><span>${label}</span>
    <div class="chip-row">
      ${options.map(o => html`<button type="button" class=${'chip-btn' + (isOn(o) ? ' on' : '')} onClick=${() => toggle(o)}>${o}</button>`)}
    </div>
  </div>`;
}
