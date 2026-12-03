# LevelUp: your life as an RPG

A free web app that turns your day into XP. It runs on iPhone, iPad and Mac from the home screen or Dock, works offline, and can optionally sync between your devices.

- **Character sheet**: overall level, **HP** (max 100) and **Gold**, plus five attributes: 💪 STR (Physique), 🧠 INT (Knowledge), 🎨 TECH (Creative), 🎥 CHA (Brand), 💰 CRED (Wealth)
- **Daily Dungeon**: the weekly routine as time-gated quests that unlock and lock with the clock, seven days a week. Clear them for XP, Gold and HP; miss the Iron Dungeon and lose HP.
- **Focus Lockdown and Just 5**: timed study sprints you start in one tap, with park-it notes and an honest distraction check
- **Main Quest**: one high-stakes task a day, planned the night before, due by 9 PM, with a First Blood bonus
- **The Chain, Circadian Lock, Safe House and Sunday debrief**: progression for sleep, the gym, study sprints and recovery
- **Daily quests**: flexible daily goals you set yourself, with a streak. Each can run on specific days, so rest days don't break it.
- **Weekly quests**: bigger goals that reset every Monday; many track themselves from your logs
- **Critical hits, Overdrive and the Bounty Board**: surprise double rewards, a 2× XP mode for perfect days, and micro-bounties during IT downtime
- **Debt bosses**: each debt's balance is its HP and every payment is an attack. +500 XP when one goes down.
- **Gig and IT shifts** (DoorDash, Spark Driver, LanceSoft), with $/hour
- **NASM** campaign (three acts to the exam, chapter quota, exam readiness), countdown and quiz-score chart
- **Art** daily anime drawing prompt and a focus breakdown · **Content** shoots and edits
- **Gym** workouts and a PR board · **Food** calories and protein, or a daily MacroFactor check-in
- **Stress & Cyberpsychosis**: a burnout meter driven by your bedtime, sleep and the weekly Safe House
- **NASM Ambush**: surprise pop-quiz encounters during your IT shift
- **Career Skill Tree**: Certified → The Floor → Book of Business → The 8-Week Program, each unlocking daily career quests
- **Loot Shop**: spend Gold on real things from your wishlist (10 Gold = $1)
- **Goals**: final goals broken into a ranked hit list of sub-goals, with a prime target on Home
- **Stats**: the Chain, Sunday scorecard, focus stats, 14-day XP chart, attributes, stress log and 34 achievements

## The weekly routine (from Dec 2, 2026)

The app runs on Neal's Weekly Routine: sleep is the anchor, the gym is every day, NASM study happens in timed sprints, and Far Cry is earned. Days before Dec 2 keep the old schedule and rules, so your history scores exactly as it did. All of the routine lives as data in `js/routine.js`.

## The Daily Dungeon

Each quest only counts if you log it **during its window** (or up to 60 minutes after it closes). ★ = core quest (clear them all for Overdrive). Optional quests never count as missed.

| Mon–Thu | Fri | Sat | Sun | Quest | Clear it by | Reward |
|---|---|---|---|---|---|---|
| 6:00–7:30 | 6:00–7:30 | 7:30–9:00 | 8:00–9:30 | 🏋️ The Iron Dungeon ★ (today's split) | a workout | +50 STR, +10 Gold · miss: −15 HP |
| 8:15–9:00 | | | | 📚 The Archive ★ | 30 min NASM study | +40 INT |
| 9:00–9:45 | | | | 🎬 The Creator's Studio (optional Flex) | 20 min content or drawing | +30 CHA or TECH |
| 10:00–1:30 | 4:30–7:30 PM | 10:00–2:00 | 4:30–8:00 PM | 🚗 The Hustle Wastes ★ | a gig shift | +25 CRED, +1 Gold per $1 |
| 2:00–6:00 | 9:00–2:00 | | | 🖥️ IT Headquarters ★ | an IT shift | +25 CRED · Stealth Mission, NASM Ambush, Bounty Board |
| | | | 10:15–11:00 | 🗺️ Sunday Reset | debrief filed, dashes scheduled, meal prep planned | +25 CRED, +25 INT |
| | | | 11:00–11:45 | 📝 NASM Weekly Quiz ★ | a practice quiz | +60 INT |
| | | 5:00–8:00 PM | | 🌆 Saturday Dinner Dash (optional) | a gig shift | +40 CRED, but it breaks the Safe House |
| 7:00–8:45 | 8:15–10:00 | | | 🎮 Tavern Rest (earned) | Far Cry, **after** the gym + 2 study sprints | Mental Reset: +5% XP tomorrow |
| 8:45–9:30 | | | 8:00–9:30 | 🌙 Night Protocol | gym bag, phone across the room, caffeine cutoff, tomorrow's keystone | +10 HP, Save State: +5% XP in tomorrow's Iron Dungeon |

- **Far Cry is earned**: rest logged before you've done the gym and 2 study sprints that day shows as "played before earning it" and gives no Mental Reset.
- **Stealth Mission**: NASM study logged during the IT shift. Once you've logged 2 hours in that shift, all of it earns **1.5× INT**.
- Every quest cleared heals **+5 HP**. HP never goes above 100.
- **Change the times** in Settings → Daily Dungeon times (Mon–Thu, Fri, Sat and Sun separately). New times apply from that day on; past days keep the times they had.

## Focus Lockdown and Just 5

- **🎯 Focus** on Home starts a timed sprint: **Just 5** (5 min), **Tickets** (12), **Quiet** (25) or **Deep** (45). The main quest's **🚀 Launch** uses the minutes you planned.
- **The 2:25 launch**: five steps (protein-first lunch, walk, phone dark, open the Next note, one target) before an IT-shift sprint: +10 XP.
- Start, then put the phone away. Coming back to the app mid-sprint asks why: **a ticket** (park it), **allowed**, or **distracted** (−3 HP).
- **Park it**: write "Stopped at / Next", switch to the work task, then resume with a fresh 12-minute sprint. The **Next** line shows on Home.
- When the timer ends: Just 5 offers **Keep going** (+20 min, Momentum +25 XP) or stop guilt-free (+5 XP). Any full run with no distractions is **flawless** (+15 XP). Urges you wrote on your sticky note are +2 XP each (up to +10).
- Finishing saves the session (study sprints count toward the 2-a-day minimum; a sprint is 12+ minutes) and the run's bonus XP. Stats shows runs, flawless runs, your ghost streak and urges parked.

## Quests by the day and the week

- **⭐ Main Quest**: the single most important thing today, set the night before as tomorrow's **keystone**, with when, where, how long and what "done" means. Clear it by **9:00 PM** for **+300 XP and +50 Gold**; miss it and lose **25 HP**. Start it within 10 minutes of its time with Launch: **+40 XP**. Clear it before any other work that day: **🩸 First Blood, +100 XP**.
- **Daily quests**: your flexible daily goals (edit them in Settings). Clearing every one scheduled keeps your streak.
- **Weekly quests** reset every Monday. Each one either counts your taps or **tracks itself** from what you log. When one is complete, tap **Claim**. Edit them in Settings → Weekly quests.
- **🎯 Bounty Board**: appears on Home only during your IT shift. Small, specific micro-tasks worth +20 XP each.

## Progression from the routine

- **⛓️ The Chain**: one link a day for sleep (7.5h+, lights out on time) + the gym + 2 study sprints on weekdays. The strip on Home shows today's link; Stats shows the last 12 weeks, your streak and your best.
- **🌙 Circadian Lock**: in bed and up within 30 minutes of plan 5 nights in a row = **+5% XP** until a night goes off rhythm.
- **🏠 Safe House**: no gig or IT work from Saturday 2 PM to Sunday 4:30 PM = **−20 stress**.
- **🗺️ Sunday debrief**: energy 1–10 and the warning signs. Two or more signs (energy 5 or lower two Sundays in a row counts as one) makes next week a **recovery week**: cut the Saturday dinner dash first, then one weekday gig block, then the Flex block. Never sleep, the gym or the 2-sprint minimum. Stats keeps the Sunday scorecard (gig $, gym, sprints, average sleep, energy).
- **🎓 NASM campaign** (Study page): three acts counted back from the exam (plan: week of Feb 8, 2027): the Chapter Grind, High-Yield Drills, and the Boss Rush. Log **📗 Chapter finished** (+60 INT) to fill a weekly chapter quota. Practice quizzes marked **Full timed practice exam** are worth more, and two in a row at 80%+ means you're exam ready.
- **🎮 Far Cry campaign** (Rest page): all five main stories, filled in from Tavern rest logs, with a finish date at 13 hours a week. Finishing a main story: +100 XP.

## Momentum mechanics

- **⚡ Critical hits**: every log has a 1 in 10 chance to crit for **double XP and Gold**. The roll is tied to the entry's id, so it never changes afterwards.
- **⚡ Sandevistan Overdrive**: clear every core (★) quest of the day and everything you earn for the rest of that day is **2× XP**, with the whole app shifting to an amber theme until midnight.
- **💾 Save State**: finishing the Night Protocol gives +5% XP in the next morning's Iron Dungeon.
- The numbers are in `js/rpgMath.js`.

## Goals: operations and the hit list

Each final goal is an **operation**. You break it into **targets** (sub-goals) and rank them in a stack: #1 is the **prime target**, then "on deck", then "queued". The Goals tab also holds the Career tree (switch at the top of the page).

| Target type | How it's measured |
|---|---|
| 💳 Debt | Linked to a debt boss. Its balance is the target's HP, and every payment you log is an attack. |
| 📈 Number | A number to reach (dollars saved, hours, pounds...). Update it with **+ Progress**. |
| ✅ Milestone | Done or not done. |

- **Ranking**: debts rank themselves by **interest cost** (balance × APR ÷ 12, shown as ≈ $/month on each card), highest first. New debts slot in automatically, and 🔥 Most interest re-ranks with today's balances. You can also sort by highest APR or smallest balance, or move targets by hand with ▲▼ (that switches the list to manual).
- Balances, payments and APRs accept cents (up to 2 decimal places), and payoffs are matched to the exact cent.
- **Rewards**: +150 XP per target, **+100 more if it was the prime target** when it fell (everything ranked above it was already cleared), and +1,000 XP for finishing the operation. Debt targets still pay the usual debt-boss XP and Gold too.
- **Operation progress**: when every target is money, it's dollars cleared out of the total (so four cards adding up to $8,000 show as one $8,000 goal). Otherwise it's the average of the targets.
- **Optional extras**: a deadline (shows a countdown and the pace needed to finish on time) and a reward you're promising yourself.
- The prime target of each operation shows on Home with a one-tap **Attack / + Progress / Done** button.
- Numbers live in `js/rpgMath.js` (`TARGET_XP`, `PRIME_BONUS_XP`, `OPERATION_XP`).

## Look and feel

- **Themes** (Settings → This device). *Auto* follows your day: 🩸 Iron Dungeon (red/black) from 4:00 AM, ⚡ Neon (yellow) from 9:00 AM, 🌃 Night City (cyan/purple) from 5:00 PM. You can also lock in any one of them.
- **Sound effects** are synthesized retro blips (no audio files) for logs, quests, ambushes, purchases and a fanfare for level-ups. They respect the iPhone's silent switch and mix with your music.
- **Haptics**: a tap you can feel on iPhone (iOS 18+; iPhones have no vibration API for web apps, so this uses the native switch control's haptic). Android uses `navigator.vibrate`.
- **Character build**: a radar chart of your five attributes on the Stats and Skills pages, outlined against your build from 4 weeks ago.
- **Quick log** bar on Home for one-tap Shift / Study / Workout / Meal / Sleep.
- **Keyboard shortcuts** (Mac): `1` Quest board, `2` Loot Shop, `3` Skill tree, `4` Stats, `5` Skills, `6` Goals, `0` Settings, `N` log something, `?` list. They work with or without ⌘ in the Dock app.
- **App shortcuts**: right-click the Dock icon (Chrome-installed on Mac) or long-press on Android for Log shift / Log study / Log workout / Loot Shop. iPhone doesn't support these for web apps, so use the Quick log bar there.

## Levels and Gold

- XP needed for each level is `100 × level^1.5`: 100 for level 1→2, 282 for 2→3, 3,162 for 10→11. Early levels fly by; later ones are a grind. Attributes level up on the same curve.
- **Gold**: +1 per $1 earned driving, +1 per $1 of debt paid off, +10 for the Iron Dungeon and +5 per NASM Ambush won.
- All of these numbers live in `js/rpgMath.js`.

## Stress and Cyberpsychosis

Sleep is logged for the morning you woke up and checked against that night's lights-out: 9:30 PM on work nights, 10:30 PM Friday, 10:45 PM Saturday (wake-up 5:15, or 6:30 on weekends).

| Event | Stress |
|---|---|
| In bed 30+ minutes past lights-out | +25 |
| Under 7.5 hours of sleep | +15 |
| Weekend wake-up after 7:00 AM (social jet lag) | +10 |
| 7.5+ hours with lights out on time | −15 |
| Holding the Safe House (no gig or IT work Sat 2 PM–Sun 4:30 PM) | −20 |
| A perfect nutrition day | −10 |

At **100% stress you get Cyberpsychosis**: −20% on all XP you earn while it lasts, and the Loot Shop locks for 24 hours. The only cures are **a full night (7.5+ hours, lights out on time)** or a **perfect nutrition day** (calories within ±5% of your target with your protein goal hit, from meals or a MacroFactor check-in). A perfect nutrition day also earns +60 STR.

## NASM course (the NASM tab)

- **Course map:** the 23 chapters of the 7th edition with their real lesson counts (146 lessons), each ending in a chapter quiz. Your quiz score (from the quiz's percentage meter) shows on each chapter. *Set where I am* moves your starting point.
- **Today's lessons:** on study days (Mon–Fri by default) you get a target of N lessons (default 3), due by 7:00 PM. Tick them off in order (a chapter quiz counts as one and asks for your score): +15 INT a lesson, +60 INT for clearing a chapter plus 20 + half the quiz score, +30 INT for hitting the target by the deadline (+15 if later that day). Hitting it keeps the lesson streak going.
- **Finish line:** the projected finish date assumes today's target gets done before the deadline, then N lessons every study day after that. Missing a day pushes the date back and extra lessons pull it forward. It's compared with your target date (the end of Act I unless you change it).
- **Ambushes:** random encounters during the IT shift only ask questions from chapters you've finished. There are none until Chapter 1 is done.

## Late clears

If a Daily Dungeon window has closed, you can still clear the quest:
- **Did it on time:** you just logged it late. The quest gets the full reward.
- **Did it late:** the quest clears with no miss penalty and half the reward.

Quests you missed yesterday show up under *↩︎ Yesterday* on the quest board.

## Seasons and reminders

- **Season (Settings):** a fresh start. Only what happens from the season's first day counts toward level, XP, HP, Gold, stress, streaks and achievements. Older logs are kept, and debt balances, NASM progress and Far Cry hours still use them. The current season started on Dec 3, 2026. *Count all history instead* undoes it.
- **Reminders (Settings):** builds a calendar file with your quest windows, the NASM lesson deadline and lights-out, each with alerts. Add it to an iCloud calendar and the alerts reach the iPhone, iPad and Mac with LevelUp closed.

## NASM Ambush (IT shift)

Twice per IT shift, at random times, an encounter pops up when you open the app: one NASM CPT multiple-choice question (108 in the bank, only from chapters you have finished, focusing on ones you haven't answered correctly yet). **Right: +50 INT, +5 Gold. Wrong: −5 HP.** You can retreat and come back to it until the shift ends. Questions live in `js/nasm.js`.

## Career Skill Tree

| Node | Requires | Unlocks |
|---|---|---|
| 🎓 Certified | INT Level 10 + pass the NASM exam | Equinox Job Hunt quests |
| 🏟️ The Floor | Certified + Equinox job secured | Floor Interaction dailies |
| 📒 Book of Business | The Floor + 5 IRL clients | The Online Brand quests |
| 🚀 The 8-Week Program | Book of Business + CHA Level 15 | High-ticket online sales quests |

Mark the real-life milestones (exam passed, job secured, client count) on the Career page. Each unlocked node adds 4 daily career quests to your Home screen (+40 XP each). Nodes and quests live in `js/career.js`.

## Loot Shop

Add things you want IRL with their price; each costs **10 Gold per $1**. The Purchase button unlocks once you have the Gold. Buying deducts it, fires confetti and gives you permission to buy it for real. Mis-click? Undo it from the Trophy case to get the Gold back.

## How XP works

| Activity | XP | Attribute |
|---|---|---|
| Study session | 2 per minute (×1.5 on a Stealth Mission) | INT |
| Practice quiz | 20 + half your score | INT |
| Drawing session | 2 per minute | TECH |
| Content session (shoot / edit) | 2 per minute | CHA |
| Workout | 30 + 2 per minute | STR |
| Personal record | 75 | STR |
| Meal or MacroFactor check-in | 10 | STR |
| Perfect nutrition day | +60 | STR |
| NASM Ambush won | +50 | INT |
| Career quest | +40 | CRED or CHA |
| Gig shift | 1 per $2 earned + 5 per hour | CRED |
| IT shift | 10 per hour | CRED |
| Debt payment | 1 per $2 paid | CRED |
| Each daily quest cleared | +25 | that quest's skill |
| All of today's daily quests cleared | +100 | overall only |
| Main Quest cleared by 9 PM | +300 (+50 Gold) | the attribute you pick |
| Weekly quest claimed | its listed reward | its attribute(s) |
| Micro-bounty | +20 | its attribute |
| Critical hit (1 in 10) | ×2 XP and Gold on that entry | |
| Overdrive | ×2 on everything until midnight | |
| Protein goal hit | +40 | STR |
| Debt boss defeated | +500 | CRED |

XP, HP and Gold are always recalculated from your logs, so you can tweak any number in `js/game.js`, `js/dungeon.js` or `js/rpgMath.js` and your whole history re-scores.

---|---|
| Study / drawing session | 2 per minute |
| Workout | 30 + 2 per minute |
| Personal record | 75 |
| Gig shift | 1 per $2 earned + 5 per hour |
| Debt payment | 1 per $2 paid |
| Practice quiz | 20 + half your score |
| Meal logged | 10 |
| Each daily quest cleared | +25 |
| All of today's quests cleared | +100 |
| Protein goal hit | +40 |
| Debt boss defeated | +500 |

XP is always recalculated from your logs, so you can tweak any number in `js/game.js` and your whole history re-scores.

---

## 1. Put it online (free, about 5 minutes)

An iPhone can only install a web app from an `https://` address, so the folder needs a free host. The easiest is **GitHub Pages**:

1. Make a free account at github.com and create a **new repository** (e.g. `levelup`).
2. Upload everything in this `levelup` folder (drag the files into "Add file → Upload files"). You don't need `serve.py` or this README.
3. In the repo go to **Settings → Pages**, set *Source* to "Deploy from a branch", choose `main` and `/ (root)`, and save.
4. After a minute your app is live at `https://<your-username>.github.io/levelup/`.

The code is public on a free GitHub plan, but your **data is not**. It lives on your devices (and in your own Supabase project if you turn on sync).

> Other free options: Netlify Drop (drag the folder onto app.netlify.com/drop) or Cloudflare Pages.

## 2. Install it

- **iPhone / iPad**: open the link in Safari → Share button → **Add to Home Screen**.
- **Mac**: open it in Safari → File → **Add to Dock**. (In Chrome: the install icon in the address bar.)

It opens full-screen like a normal app and works offline.

## 3. Sync between devices (optional, free)

Without sync, each device keeps its own separate progress. To share one save across your iPhone, iPad and Mac:

1. Create a free project at **supabase.com** (any name and region; save the database password somewhere).
2. Open **SQL Editor → New query**, paste the contents of `supabase.sql`, and click **Run**.
3. Go to **Project Settings → API** (or "API Keys") and copy the **Project URL** and the **anon / publishable** key. *Never* use the `service_role` / secret key.
4. In LevelUp, open **Settings → Sync across devices**, paste both values, and tap **Connect**.
5. Tap **Create account** with your email and a password. Confirm the email Supabase sends you, then **Sign in**.
6. On each other device: paste the same URL and key, then **Sign in** with the same email.

Sync runs automatically a couple of seconds after each change, whenever you open the app, and every 5 minutes.

Good to know:
- Free Supabase projects **pause after about a week with no activity**. If you take a break, open the Supabase dashboard and click *Restore*; your data is still there.
- Use **Settings → Export backup** now and then. It's your safety net either way.
- If your phone is offline, everything still works and syncs when you're back online.

---

## Making changes

- Run it locally: `python3 serve.py`, then open http://localhost:8123
- Game balance (XP values, level curve, achievements): `js/game.js`
- Default quests and targets: `DEFAULTS` in `js/store.js`
- **After changing any file, bump `CACHE` in `sw.js`** (e.g. `levelup-v2`) and re-upload. Installed copies update the next time they're opened online.

## Files

| File | What it does |
|---|---|
| `index.html`, `manifest.webmanifest`, `icons/` | The page and its home-screen app identity |
| `sw.js` | Offline support (service worker) |
| `js/store.js` | Saves everything on the device; mergeable records for sync |
| `js/rpgMath.js` | XP curve, Gold economy, HP and multipliers |
| `js/routine.js` | The weekly routine as data: gym split, sleep targets, sprints, Safe House, NASM acts, Far Cry |
| `js/dungeon.js` | The Daily Dungeon schedule (routine and pre-routine) and time-gating |
| `js/campaigns.js` | The Chain, Circadian Lock, NASM and Far Cry campaigns, Safe House and Sunday debrief rules |
| `js/focus.js` | Focus Lockdown and Just 5: setup, the running timer and the Home card |
| `js/debrief.js`, `js/campaigncards.js` | The Sunday debrief, scorecard, Chain grid and Home strip; the NASM and Far Cry campaign cards |
| `js/game.js` | Attributes, skills, XP rules, daily quests, streaks, achievements; builds your character from your logs |
| `js/weekly.js`, `js/boards.js` | Weekly quest tracking, and the Main Quest, Bounty Board and Weekly quests sections on Home |
| `js/questboard.js` | The Daily Dungeon quest board |
| `js/burnout.js` | Stress, Cyberpsychosis and nutrition scoring |
| `js/nasm.js`, `js/ambush.js` | NASM question bank, encounter timing, and the Ambush pop-up |
| `js/career.js`, `js/skilltree.js` | Career nodes and quest packs, and the Career page |
| `js/shop.js` | The Loot Shop |
| `js/goals.js`, `js/goalspage.js` | Goal scoring, and the Goals page with its ranked hit list |
| `js/fx.js`, `js/theme.js` | Sound effects and haptics, and the time-based themes |
| `js/sync.js` | Optional Supabase sync |
| `js/app.js` | Navigation, layout, level-up celebrations |
| `js/pages.js`, `js/settings.js`, `js/logsheet.js`, `js/components.js` | The screens |
| `vendor/preact-htm.js` | Tiny UI library (Preact + htm), bundled so no build step is needed |
