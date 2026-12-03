// Reminders through your calendar: a web app can't schedule its own notifications on iPhone without
// a push server, but Apple Calendar can. This builds an .ics file of your Daily Dungeon windows, the
// daily NASM lesson deadline and lights-out, each with alerts. Add it to an iCloud calendar once and
// the alerts pop up on the iPhone, iPad and Mac.
import { html, useState } from '../vendor/preact-htm.js';
import { dungeonFor } from './dungeon.js';
import { fmtClock, lightsOutTonight } from './routine.js';
import { feedback } from './fx.js';
import { Card, useApp } from './components.js';
import { addDays, dayOfWeek } from './util.js';

const APP_URL = 'https://neallunsavat.github.io/levelup/';
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PREF_KEY = 'levelup:reminders';

const pad = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

// Fold long lines at 75 bytes, as the iCalendar format requires (never inside a character).
function fold(line) {
  const enc = new TextEncoder();
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const hhmm = ms => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// One weekly event per distinct time slot, with an alert at the start and (optionally) one at the end
// reminding you to log it.
function vevent({ uid, start, minutes, days, summary, description, alarms }) {
  const end = new Date(start.getTime() + minutes * 60000);
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}@levelup`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map(d => BYDAY[d]).join(',')}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    `URL:${APP_URL}`,
  ];
  for (const a of alarms) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(a.text)}`, `TRIGGER:${a.trigger}`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

export function buildCalendar({ schedule, course, today, prefs }) {
  // The next 7 days give one of each weekday with your current times.
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1));
  const slots = new Map();
  const slot = (key, date, base) => {
    const s = slots.get(key);
    if (s) s.days.push(dayOfWeek(date));
    else slots.set(key, { ...base, date, days: [dayOfWeek(date)] });
  };
  for (const date of days) {
    for (const q of dungeonFor(date, schedule)) {
      if (q.optional && !prefs.optional) continue;
      const key = `${q.id}|${hhmm(q.start)}|${hhmm(q.end)}`;
      slot(key, date, { kind: 'quest', q, start: q.start, minutes: Math.round((q.end - q.start) / 60000) });
    }
    if (prefs.lessons && course.isStudyDay(date) && !course.finished) {
      const due = new Date(`${date}T${course.due}`).getTime();
      slot(`lessons|${course.due}`, date, { kind: 'lessons', start: due - 3600000, minutes: 60 });
    }
    if (prefs.sleep) {
      const out = lightsOutTonight(date);
      slot(`sleep|${out}`, date, { kind: 'sleep', start: new Date(`${date}T${out}`).getTime() - 30 * 60000, minutes: 30, out });
    }
  }

  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LevelUp//Reminders//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:LevelUp'];
  for (const [key, s] of slots) {
    const start = new Date(s.start);
    const uid = `levelup-${key.replace(/[|:]/g, '-')}-${s.days.sort().join('')}`;
    if (s.kind === 'quest') {
      const q = s.q;
      const alarms = [{ trigger: 'PT0M', text: `${q.name} starts now: ${q.task}` }];
      if (prefs.logNudge) alarms.push({ trigger: `PT${Math.max(0, s.minutes - 5)}M`, text: `${q.name} ends in 5 min. Log it in LevelUp.` });
      lines.push(...vevent({
        uid, start, minutes: s.minutes, days: s.days, alarms,
        summary: `${q.icon} ${q.name}`,
        description: `${q.task}\nLog it in LevelUp to clear the quest: ${APP_URL}`,
      }));
    } else if (s.kind === 'lessons') {
      lines.push(...vevent({
        uid, start, minutes: s.minutes, days: s.days,
        alarms: [{ trigger: 'PT0M', text: `NASM lessons are due by ${fmtClock(course.due)}. Check today's list in LevelUp.` }],
        summary: `📘 NASM lessons due ${fmtClock(course.due)}`,
        description: `Today's lessons are on the NASM tab: ${APP_URL}#/nasm`,
      }));
    } else {
      lines.push(...vevent({
        uid, start, minutes: s.minutes, days: s.days,
        alarms: [{ trigger: 'PT0M', text: `Lights out at ${fmtClock(s.out)}. Wind down and log your sleep in the morning.` }],
        summary: `😴 Lights out ${fmtClock(s.out)}`,
        description: 'Phone down. 7.5 hours is the floor.',
      }));
    }
  }
  lines.push('END:VCALENDAR');
  return { text: lines.map(fold).join('\r\n') + '\r\n', count: slots.size };
}

const isTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Hand the file over: the share sheet on iPhone/iPad (Save to Files, then open it), a download on the Mac.
async function deliver(text) {
  const name = 'LevelUp reminders.ics';
  const file = new File([text], name, { type: 'text/calendar' });
  if (isTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'LevelUp reminders' });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

const loadPrefs = () => {
  try {
    return { optional: false, lessons: true, sleep: true, logNudge: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') };
  } catch {
    return { optional: false, lessons: true, sleep: true, logNudge: true };
  }
};

export function RemindersCard() {
  const { game, data, toast } = useApp();
  const [prefs, setPrefs] = useState(loadPrefs);
  const set = (k, v) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    localStorage.setItem(PREF_KEY, JSON.stringify(next));
  };
  const c = game.nasm.course;
  async function go() {
    const versions = data.schedule?.versions ?? [];
    const { text, count } = buildCalendar({ schedule: versions, course: c, today: game.today, prefs });
    const how = await deliver(text);
    if (how === 'cancelled') return;
    feedback('quest', 'double');
    toast(how === 'shared' ? `📅 ${count} weekly reminders ready: save the file, then open it` : `📅 ${count} weekly reminders downloaded: open the file to add them`);
  }
  const toggle = (k, label, sub) => html`<button type="button" class=${'toggle' + (prefs[k] ? ' on' : '')} onClick=${() => set(k, !prefs[k])} aria-pressed=${!!prefs[k]}>
    <span class="toggle-dot"></span><span><b>${label}</b><br /><span class="tiny muted">${sub}</span></span>
  </button>`;
  return html`<${Card} title="🔔 Reminders">
    <p class="muted small">Your calendar sends the alerts, so they reach your iPhone, iPad and Mac even with LevelUp closed. You get one repeating event per quest window, with an alert when it starts.</p>
    <div class="form">
      ${toggle('logNudge', 'Log-it nudge', '5 minutes before each window ends: "log it in LevelUp"')}
      ${toggle('lessons', 'NASM lessons', `An hour before lessons are due (${fmtClock(c.due)}) on ${c.studyDays.map(d => DOW[d]).join(', ')}`)}
      ${toggle('sleep', 'Lights out', '30 minutes before lights-out each night')}
      ${toggle('optional', 'Optional quests', 'The Flex block and the Saturday dinner dash')}
      <button class="btn primary" onClick=${go}>📅 Add reminders to Calendar</button>
    </div>
    <details class="howto">
      <summary class="small"><b>How to add them</b></summary>
      <ol class="small">
        <li><b>Easiest, on the Mac:</b> in Calendar, make a new iCloud calendar called LevelUp (File → New Calendar). Then tap the button here and open the downloaded file. Pick the LevelUp calendar when asked. iCloud copies it to your iPhone and iPad.</li>
        <li><b>On iPhone:</b> tap the button, choose Save to Files, then open the file in the Files app and tap Add All.</li>
        <li>Changed your times? Delete the LevelUp calendar and add the file again.</li>
        <li>No alerts? On iPhone go to Settings → Apps → Calendar → Default Alert Times, and allow Calendar notifications.</li>
      </ol>
    </details>
  <//>`;
}
