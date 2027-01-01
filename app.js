(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const now = new Date();
  const today = now; // the real date; a new day reloads the app (see the timer at the bottom)
  const iso = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const fmt = (d, o) => d.toLocaleDateString('en-GB', o);

  /* ---------- state ---------- */
  const sample = () => ({
    name: 'Trick', word: 'Bloom', currency: '฿', time: 'auto', scene: 'auto', points: 6135, streak: 75, day: iso(today),
    habits: [
      { t: 'Morning walk', e: '🌿', c: 'coral', n: 13, on: true }, { t: '2 litres of water', e: '💧', c: 'gold', n: 5, on: false },
      { t: 'Read 10 pages', e: '📖', c: 'green', n: 22, on: true }, { t: 'Journal 5 min', e: '✏️', c: 'blue', n: 3, on: true },
      { t: 'Stretch', e: '🧘', c: 'lilac', n: 8, on: true }, { t: 'No phone in bed', e: '🌙', c: 'blue', n: 2, on: false },
      { t: 'Study 1 hour', e: '📚', c: 'coral', n: 17, on: true }, { t: 'Sleep by 23:00', e: '😴', c: 'green', n: 4, on: false },
    ],
    water: 4, sleep: 7, steps: 4200,
    week: [[7, 6], [7.5, 8], [8, 6], [7.5, 5], [7, 5], [7, 7]],
    workouts: [['Mon', 'Walk', 30], ['Wed', 'Gym', 60], ['Fri', 'Pilates', 45]],
    saved: 4900, goal: 5000,
    income: [['Salary', 2800], ['Brand deal', 450]],
    budget: [['Home', 950, 800], ['Food', 310, 400], ['Transport', 120, 200], ['Fun', 180, 250], ['Other', 65, 150]],
    nospend: [],
    events: { '2027-1-1': ['New year reset'], '2027-1-8': ['Study plan review'] },
    goals: [{ t: 'Read 24 books', v: 1, of: 24 }, { t: 'Hike 10 new trails', v: 0, of: 10 }, { t: 'Save for a trip', v: 3, of: 12 }],
    mood: {}, notes: {}, approved: {}, todos: [], tx: [], block: { sites: 'youtube.com\nnetflix.com\ndiscord.com\ninstagram.com\ntiktok.com\nfacebook.com\nx.com\ntwitter.com\nreddit.com\ntwitch.tv', apps: 'Discord' }, reset: {}, homework: [], hwDone: {},
  });

  const KEY = 'bloom-planner-v1';
  let S;
  try { S = { ...sample(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = sample(); }
  const back = (n, d = today) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  if (!S.fresh) { // one time: remove the made-up starter numbers; homework, events and your own calendar entries stay
    S.habits.forEach(h => { h.n = 0; h.on = false; });
    const demo = { '2027-1-1': 'New year reset', '2027-1-8': 'Study plan review' };
    for (const [k, v] of Object.entries(demo)) if (S.events[k]) { S.events[k] = S.events[k].filter(x => x !== v); if (!S.events[k].length) delete S.events[k]; }
    Object.assign(S, { fresh: true, points: 0, water: 0, steps: 0, sleep: 0, history: {}, workouts: [], saved: 0, income: [], budget: S.budget.map(b => [b[0], 0, b[2]]), nospend: [], goals: [], day: iso(today) });
    delete S.streak; delete S.week;
  }
  // A new day: keep yesterday in the history, then start clean. Also used on the copy that arrives from another device.
  const roll = st => {
    if (st.day !== iso(today)) {
      (st.history ||= {})[st.day] = [st.sleep, st.water, st.habits.filter(h => h.on).length];
      const skipped = st.day !== iso(back(1));
      st.habits.forEach(h => { if (skipped || !h.on) h.n = 0; h.on = false; });
      st.todos = (st.todos || []).filter(x => !x.done);
      Object.assign(st, { day: iso(today), water: 0, steps: 0, sleep: 0 });
    }
    const monday = iso(back((today.getDay() + 6) % 7));
    if (st.weekOf !== monday) Object.assign(st, { weekOf: monday, workouts: [] });
    // A new month starts the budget from zero. The list of what you bought is kept.
    const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    if (st.budgetMonth && st.budgetMonth !== ym) st.budget.forEach(b => { b[1] = 0; });
    st.budgetMonth = ym;
    (st.income || []).forEach(x => { x[2] ||= ym; });
  };
  if (S.day !== iso(today)) Object.assign(S, { time: 'auto', scene: 'auto' });
  roll(S);
  if (S.block.sites === 'youtube.com\ninstagram.com\ntiktok.com' && !S.block.apps) S.block = { ...S.block, ...sample().block }; // the longer list, unless you edited it
  let sync; // set up further down
  const save = () => { sync?.later(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Storage is full. Clear some entries and try again.'); } };
  save();
  const money = n => esc(S.currency) + Math.round(n).toLocaleString('en-US');

  function toast(msg) {
    const t = Object.assign(document.createElement('div'), { className: 'toast', role: 'status', textContent: msg });
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  }

  /* ---------- scene and time of day ---------- */
  const TIMES = ['dawn', 'day', 'dusk', 'night'];
  const autoTime = () => { const h = new Date().getHours(); return h >= 5 && h < 11 ? 'dawn' : h < 17 && h >= 11 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night'; };
  const time = () => (S.time === 'auto' ? autoTime() : S.time);
  const dayNo = Math.floor((now - now.getTimezoneOffset() * 6e4) / 864e5); // one landscape per day
  function drawScene() {
    const scene = Art.SCENES.includes(S.scene) ? S.scene : Art.SCENES[dayNo % Art.SCENES.length];
    if (document.documentElement.dataset.scene === scene) return;
    document.documentElement.dataset.scene = scene;
    $('#scene').innerHTML = Art.mountain(dayNo, scene);
  }
  const doneCount = () => S.habits.filter(h => h.on).length;
  const streak = () => { // days in a row with at least one habit ticked
    let n = doneCount() ? 1 : 0;
    for (let i = 1; S.history[iso(back(i))]?.[2] > 0; i++) n++;
    return n;
  };
  function moveClimber() {
    const ring = $('.dayring');
    ring.style.setProperty('--p', doneCount() / Math.max(1, S.habits.length)); $('span', ring).textContent = doneCount();
    $$('#garden .bloomer').forEach((f, i) => f.classList.toggle('on', i < doneCount()));
  }
  const applyTime = () => { document.documentElement.dataset.time = time(); };

  if (matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
    addEventListener('pointermove', e => $('#scene').style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)), { passive: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) addEventListener('scroll', () => $('#scene').style.setProperty('--sy', Math.min(scrollY, 700)), { passive: true });
  }

  /* ---------- icons ---------- */
  const I = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    Today: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    Calendar: I('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01"/>'),
    Health: I('<path d="M12 20S3 15 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 15 12 20 12 20z"/><path d="M6 12h3l2-3 2 5 2-2h3"/>'),
    Goals: I('<path d="M2 20l7-11 4 6 3-4 6 9zM9 9V3l4 2-4 2"/>'),
    Finances: I('<circle cx="12" cy="12" r="9"/><path d="M15 9c-1-2-6-2-6 .500s6 2 6 5-5 3-6 1M12 5.500v13"/>'),
    Homework: I('<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a1 1 0 0 0 1 1h14M8 8h7M8 12h5"/>'),
    Events: I('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/>'),
    Habits: I('<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>'),
    Study: I('<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>'),
    More: I('<path stroke-width="3.4" d="M5 12h.01M12 12h.01M19 12h.01"/>'),
    'Year in dots': I('<path stroke-width="3.200" d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01"/>'),
    'Monthly reset': I('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
    Settings: I('<path d="M12 3a9 9 0 1 0 0 18c3 0 1-3 3-4s6 1 6-4c0-6-4-10-9-10z"/><path d="M7 11h.01M10 7h.01M15 7h.01"/>'),
    dawn: I('<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 5v5M9 8l3-3 3 3"/>'),
    day: I('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1"/>'),
    dusk: I('<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v6M9 7l3 3 3-3"/>'),
    night: I('<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>'),
  };

  const shoe = (x, y) => `<g transform="translate(${x} ${y})"><path d="M2 4q8 -3 12 3l12 6q9 2 9 8H2z" fill="#27335c"/><path d="M1 20h35q0 6-6 6H5q-5 0-4-6z" fill="#fff" stroke="#27335c" stroke-width="1.5"/><path d="M13 9l-4 5M18 11l-4 5M23 13l-3 4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g>`;
  const SHOES = `<svg viewBox="0 0 66 36">${shoe(2, 0)}${shoe(28, 8)}</svg>`;

  const hm = h => `${Math.floor(h)}h${h % 1 ? ' 30m' : ''}`;
  const ring = p => `<svg class="arcs" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50"/>${p > 0 ? `<circle cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${Math.min(99.9, p * 100)} 100"/>` : ''}</svg>`;

  const card = (title, hint, body, cls = '') => `<section class="glass card ${cls}"><header><h2>${title}</h2><span>${hint}</span></header>${body}</section>`;
  const head = (title, right = '') => `<div class="page-head"><div><p class="date">${fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${title}</h1></div>${right}</div>`;

  function burst(x, y) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 14; i++) {
      const p = Object.assign(document.createElement('i'), { className: 'spark' });
      const a = (i / 14) * 6.28, r = 28 + Math.random() * 46;
      p.style.cssText = `left:${x}px;top:${y}px;--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px;background:hsl(${[10, 45, 140, 215, 265][i % 5]} 85% 68%)`;
      document.body.append(p);
      setTimeout(() => p.remove(), 800);
    }
  }

  addEventListener('pointerdown', e => {
    const r = Object.assign(document.createElement('i'), { className: 'ripple' });
    r.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
    document.body.append(r);
    setTimeout(() => r.remove(), 600);
  });

  /* ---------- homework and events from data.js ---------- */
  const BRAIN = window.BRAIN_DATA || { homework: [], events: [] };
  const LINKS = window.LINKS_DATA || {};
  const realToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = d => (d ? Math.round((new Date(d + 'T00:00:00') - realToday) / 864e5) : null);
  const badge = n => (n === null ? '' : `<span class="due ${n < 0 ? 'late' : n <= 3 ? 'soon' : ''}">${n < 0 ? `${-n}d late` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`}</span>`);
  const byDate = (x, y) => (x.d || '9999').localeCompare(y.d || '9999');
  const noBrain = () => (window.BRAIN_DATA ? '' : '<p class="empty span12">data.js was not found, so only items you add here are shown.</p>');
  let query = '';
  if (!S.imported && window.BRAIN_DATA) { (BRAIN.done || []).forEach(id => { S.hwDone[id] = true; }); S.imported = true; }
  if (!S.cal && window.BRAIN_DATA) {
    (BRAIN.calendar || []).forEach(e => { const [y, m, d] = e.d.split('-').map(Number); (S.events[`${y}-${m}-${d}`] ||= []).push(e.title); });
    S.cal = true;
  }
  const allHomework = () => [...BRAIN.homework, ...S.homework].sort(byDate);
  const linksOf = e => (LINKS[e.id] || (e.url ? [{ l: 'Details', u: e.url }] : [])).filter(x => /^https:\/\//.test(x.u));
  const isPost = x => /instagram\.com\/(p|reel)\//.test(x.u);
  const eventCards = () => {
    const q = query.trim().toLowerCase();
    const match = (BRAIN.events || []).filter(e => !q || `${e.title} ${e.note || ''} ${(e.tags || []).join(' ')}`.toLowerCase().includes(q));
    const open = match.filter(e => (daysLeft(e.d) ?? 0) >= 0).sort(byDate), closed = match.filter(e => daysLeft(e.d) < 0 && e.d).sort((x, y) => byDate(y, x));
    const draw = e => {
      const links = linksOf(e), post = links.find(isPost);
      const find = 'https://www.google.com/search?q=' + encodeURIComponent(`site:instagram.com ${e.title}`);
      return `<article class="glass card span4 event">
        <div class="row between">${daysLeft(e.d) < 0 && e.d ? '<span class="due">Closed</span>' : badge(daysLeft(e.d)) || '<span></span>'}${e.prize ? `<b class="prize">${esc(e.prize)}</b>` : ''}</div>
        <h2>${esc(e.title)}</h2><p class="muted">${esc(e.date || '')}</p>
        ${e.note || e.warn ? `<details><summary>Details</summary><p>${esc([e.note, e.warn && '⚠ ' + e.warn].filter(Boolean).join('\n\n'))}</p></details>` : ''}
        ${e.d ? `<div class="approve"><button class="btn ${S.approved[e.id] ? 'yes' : 'dark'}" data-act="approve" data-v="${esc(e.id)}" aria-pressed="${!!S.approved[e.id]}">${S.approved[e.id] ? '✓ In calendar' : 'Approve'}</button>${daysLeft(e.d) < 0 || S.approved[e.id] ? `<button class="link" data-act="toport" data-v="${esc(e.id)}">Add to portfolio</button>` : ''}${S.approved[e.id] ? `<a class="gadd" href="${toGoogle(e.title, e.d)}" target="_blank" rel="noopener">Add to Google Calendar ↗</a>` : ''}</div>` : ''}
        <div class="pills foot"><a class="btn${e.d ? '' : ' dark'}" href="${esc(post ? post.u : find)}" target="_blank" rel="noopener noreferrer">${post ? 'Open Instagram post' : 'Find on Instagram'}</a>
          ${links.filter(x => x !== post).map(x => `<a class="btn" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.l)}</a>`).join('')}</div></article>`;
    };
    return (open.map(draw).join('') || '<p class="empty span12">No open events match.</p>')
      + (closed.length ? `<h2 class="span12 closed-title">Closed</h2>${closed.map(draw).join('')}` : '');
  };

  // Homework, shown inside the Study tab: what is open first, the rest folded away.
  let moreHw = false;
  const homeworkCard = () => {
    const all = allHomework(), open = all.filter(h => !S.hwDone[h.id] && h.group !== 'check');
    const rest = [...all.filter(h => !S.hwDone[h.id] && h.group === 'check'), ...all.filter(h => S.hwDone[h.id])];
    const row = h => `<li class="hw ${S.hwDone[h.id] ? 'done' : ''}">
      <button class="check" data-act="hw" data-v="${esc(h.id)}" aria-pressed="${!!S.hwDone[h.id]}" aria-label="Done: ${esc(h.title)}">${I('<path d="M5 12.500l4.500 4.500L19 7.500"/>')}</button>
      <div><h3>${esc(h.title)}</h3><p class="muted">${esc([h.cls, h.due].filter(Boolean).join(' · '))}</p>
      ${h.note || h.warn ? `<details><summary>Details</summary><p>${esc([h.note, h.warn && '⚠ ' + h.warn].filter(Boolean).join('\n\n'))}</p></details>` : ''}</div>
      ${S.hwDone[h.id] ? '' : badge(daysLeft(h.d))}${h.mine ? `<button class="x" data-act="delhw" data-v="${esc(h.id)}" aria-label="Delete">×</button>` : ''}</li>`;
    return card('Homework', `${open.length} to do`, `<form class="row hw-add" data-form="hw"><input name="t" placeholder="Add homework" aria-label="Homework" required maxlength="80"><input name="d" type="date" class="date-in" aria-label="Due date"><button class="btn dark">Add</button></form>
      ${noBrain()}<ul class="list">${open.map(row).join('') || '<li class="empty">Nothing left to do.</li>'}</ul>
      ${rest.length ? `<button class="link" data-act="morehw">${moreHw ? 'Hide' : `Done and to check (${rest.length})`}</button>${moreHw ? `<ul class="list">${rest.map(row).join('')}</ul>` : ''}` : ''}`, 'span7');
  };

  /* ---------- views ---------- */
  let filter = 'All', editing = false, month = today.getMonth(), year = today.getFullYear(), picked = today.getDate(), kind = 'Walk', mins = 30, cat = 0;

  const mk = () => (year === 2027 ? `${month}` : `${year}-${month}`);
  // Which days each habit was done. Older ticks are rebuilt once from the streak.
  const logOf = h => (h.log ||= Array.from({ length: h.n }, (_, i) => ymd(add(today, -i - (h.on ? 0 : 1)))));
  const streakOf = h => { let n = 0; for (let i = h.log.includes(ymd(today)) ? 0 : 1; h.log.includes(ymd(add(today, -i))); i++) n++; return n; };
  const markDay = (h, day, on) => { logOf(h); h.log = h.log.filter(x => x !== day); if (on) h.log.push(day); if (day === ymd(today)) h.on = on; h.n = streakOf(h); };

  const Views = {
    Habits: {
      html() {
        const week = [6, 5, 4, 3, 2, 1, 0].map(i => add(today, -i)), month = Array.from({ length: 28 }, (_, i) => ymd(add(today, i - 27)));
        const rate = h => Math.round((month.filter(d => logOf(h).includes(d)).length / 28) * 100);
        return head('Habits', `<strong class="dotfont">${doneCount()}/${S.habits.length} today</strong>`) + `<div class="grid">
          ${card('This week', 'tap a day to tick it', `<div class="hgrid"><span></span>${week.map(d => `<small class="${ymd(d) === ymd(today) ? 'now' : ''}">${fmt(d, { weekday: 'narrow' })}<b>${d.getDate()}</b></small>`).join('')}<small>🔥</small><small>4 wk</small>
            ${S.habits.map((h, i) => { logOf(h); return `<span class="hname">${h.e} ${esc(h.t)}${editing ? `<button class="x" data-act="delhabit" data-i="${i}" aria-label="Delete ${esc(h.t)}">×</button>` : ''}</span>
              ${week.map(d => `<button class="hday ${h.log.includes(ymd(d)) ? 'on' : ''}" data-act="hday" data-i="${i}" data-v="${ymd(d)}" aria-pressed="${h.log.includes(ymd(d))}" aria-label="${esc(h.t)}, ${fmt(d, { weekday: 'long' })}"></button>`).join('')}
              <b>${h.n}</b><small>${rate(h)}%</small>`; }).join('')}</div>
            ${editing ? '<form class="row add" data-form="habit"><input name="t" placeholder="New habit" aria-label="New habit" required maxlength="40"><button class="btn dark">Add</button></form>' : ''}
            <button class="link" data-act="edit">${editing ? 'Done' : 'Edit habits'}</button>`, 'span12')}</div>`;
      },
    },
    Study: { html: () => X.studyView() },
    Today: {
      html() {
        const h = now.getHours(), day = new Date();
        const hello = { dawn: 'Good morning', day: h < 12 ? 'Good morning' : 'Good afternoon', dusk: 'Good evening', night: 'Good night' }[time()];
        const open = allHomework().filter(x => !S.hwDone[x.id] && x.group !== 'check');
        const due = [...open.filter(x => x.d && daysLeft(x.d) < 0), ...open.filter(x => x.d && daysLeft(x.d) >= 0), ...open.filter(x => !x.d)];
        const plans = [...plansOn(day).filter(p => !p.s), ...plansOn(day).filter(p => p.s).sort((x, y) => x.s.localeCompare(y.s))];
        const comp = (BRAIN.events || []).filter(x => S.approved[x.id] && x.d && daysLeft(x.d) >= 0).sort(byDate)[0];
        const soon = Array.from({ length: 14 }, (_, i) => add(day, i + 1)).flatMap(d => plansOn(d).filter(p => p.c !== 'sunset').map(p => [d, p])).slice(0, 3);
        const done = doneCount(), tick = I('<path d="M5 12.500l4.500 4.500L19 7.500"/>');
        return `<div class="home-top">
            <div><p class="jp" lang="ja">${{ 'Good morning': 'おはようございます', 'Good afternoon': 'こんにちは', 'Good evening': 'こんばんは', 'Good night': 'おやすみなさい' }[hello]}</p>
              <h1>${hello}, ${esc(S.name)}</h1><p class="date">${fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })} · <time id="clock">${day.toTimeString().slice(0, 5)}</time></p></div>
            <button class="glass go-study" data-act="home" data-go="Study">${I('<path d="M8 5l11 7-11 7z"/>')}<span><b>${S.study ? `Studying ${esc(S.study.sub)}` : 'Start studying'}</b><small>${X.studied()} today · ${streak()} day streak</small></span></button>
          </div>
        <div class="grid">
          ${card('Habits', `${done} of ${S.habits.length}`, `<div class="hchips">${S.habits.map((x, i) => `<span><button class="hchip ${x.on ? 'on' : ''}" data-act="habit" data-i="${i}" aria-pressed="${x.on}">${x.e} ${esc(x.t)}</button>${editing ? `<button class="x" data-act="delhabit" data-i="${i}" aria-label="Delete ${esc(x.t)}">×</button>` : ''}</span>`).join('')}</div>
            ${editing ? '<form class="row add" data-form="habit"><input name="t" placeholder="New habit" aria-label="New habit" required maxlength="40"><button class="btn dark">Add</button></form>' : ''}
            <button class="link" data-act="home" data-go="Habits">History and edit</button>`, 'span12')}
          ${card('Due next', `${open.length} homework`, `<ul class="list">${due.slice(0, 4).map(x => `<li class="hw"><button class="check" data-act="hw" data-v="${esc(x.id)}" aria-pressed="false" aria-label="Done: ${esc(x.title)}">${tick}</button><span>${esc(x.title)}</span>${badge(daysLeft(x.d))}</li>`).join('') || '<li class="empty">Nothing due.</li>'}
              ${X.dayItems()}</ul>
            ${due.length > 4 ? `<button class="link" data-act="home" data-go="Study">${due.length - 4} more</button>` : ''}`, 'span7')}
          ${card('Calendar', plans.length ? `${plans.length} today` : 'nothing today', `<ul class="list">${plans.map(p => `<li><button class="link" data-act="calopen" data-k="${p.k}" data-i="${p.i}"><b>${p.s || 'all day'}</b> ${esc(p.t)}</button></li>`).join('')}
              ${soon.map(([d, p]) => `<li><button class="link" data-act="calopen" data-k="${p.k}" data-i="${p.i}">${esc(p.t)}</button><span class="due">${fmt(d, { weekday: 'short', day: 'numeric' })}</span></li>`).join('')}</ul>
            <button class="btn" data-act="calnew" data-v="${ymd(day)}">+ Event</button>`, 'span5')}
          ${card('To-do', `${S.todos.filter(x => !x.done).length} left`, `<ul class="list">${S.todos.map((x, i) => `<li class="hw ${x.done ? 'done' : ''}"><button class="check" data-act="todo" data-i="${i}" aria-pressed="${x.done}" aria-label="Done: ${esc(x.t)}">${tick}</button><span>${esc(x.t)}</span><button class="x" data-act="deltodo" data-i="${i}" aria-label="Delete ${esc(x.t)}">×</button></li>`).join('')}</ul>
            <form class="row" data-form="todo"><input name="t" placeholder="Add a task" aria-label="Add a task" required maxlength="80"><button class="btn dark">Add</button></form>`, 'span4')}
          ${card('Money', 'today', `<strong class="money">${money(S.tx.filter(x => x.d === ymd(day)).reduce((n, x) => n + x.a, 0))}</strong><p class="muted">${money(S.budget.reduce((n, b) => n + b[1], 0))} spent this month</p>
            <form class="row" data-form="capture"><input type="hidden" name="kind" value="spend"><input name="t" placeholder="ข้าว 60" aria-label="What and how much" required maxlength="60"><button class="btn dark">Add</button></form>
            <button class="link" data-act="home" data-go="Finances">Open money</button>`, 'span4')}
        </div>${day.getDay() === 0 ? `<div class="grid">${X.weekCard()}</div>` : ''}`;
      },
    },

    Events: {
      html() {
        return head('Events', `<input type="search" id="find" placeholder="Search events" aria-label="Search events" value="${esc(query)}">`) + `<div class="grid">${noBrain()}</div><div class="grid" id="events">${eventCards()}</div><div class="grid">${X.portfolioCard()}</div>`;
      },
    },

    Calendar: { html: () => calendarHTML() },

    Health: {
      html() {
        const week = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = back(i), [s, w] = i ? S.history[iso(d)] || [0, 0] : [S.sleep, S.water]; return [s, w, 'SMTWTFS'[d.getDay()]]; });
        const a = Math.max(0, S.sleep - 4) / 8, ang = Math.PI * (1 - a), kx = 100 + 80 * Math.cos(ang), ky = 100 - 80 * Math.sin(ang);
        return head('Health', `<strong class="dotfont">${S.workouts.length}/3 workouts</strong>`) + `<div class="grid">
          ${card('Water', 'tap the glass', `<div class="water"><button class="glassbtn" data-act="water" aria-label="Add a glass of water">
              <svg viewBox="0 0 120 176"><ellipse cx="56" cy="170" rx="44" ry="5" fill="#27335c" opacity=".12"/>
              <path d="M58 90L82 8l14 -5" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round"/><path d="M58 90L82 8l14 -5" fill="none" stroke="#ef8f8f" stroke-width="8" stroke-dasharray="6 7" stroke-linejoin="round"/>
              <clipPath id="cup"><path d="M12 36h88l-11 122q-1 8-10 8H33q-9 0-10-8z"/></clipPath>
              <path d="M12 36h88l-11 122q-1 8-10 8H33q-9 0-10-8z" fill="rgba(255,255,255,.32)"/>
              <g clip-path="url(#cup)"><g class="liquid" style="transform:translateY(${164 - (Math.min(8, S.water) / 8) * 112}px)"><path d="M0 0q28 -6 56 0t64 0v140H0z" fill="#86c3f3"/><path d="M0 0q28 -6 56 0t64 0" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="40" cy="34" r="3" fill="#fff" opacity=".6"/><circle cx="68" cy="60" r="2" fill="#fff" opacity=".6"/><circle cx="52" cy="80" r="4" fill="#fff" opacity=".4"/>${S.water ? '<g class="ice">' + [[22, -6, -12], [48, 2, 9], [74, -4, -5]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="23" height="21" rx="6" fill="#fff" opacity=".55"/><path d="M5 6h8" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></g>`).join('') + '</g>' : ''}</g></g>
              <path d="M12 36h88l-11 122q-1 8-10 8H33q-9 0-10-8z" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 48l8 100" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
              <g transform="translate(101 36)"><circle r="17" fill="#ffc93c"/><circle r="13" fill="#ffe58a"/><path d="M0-13V13M-13 0H13M-9-9L9 9M9-9L-9 9" stroke="#fff" stroke-width="1.8"/><circle r="2.5" fill="#fff"/></g></svg></button>
              <div><strong class="dotfont big">${S.water}</strong><span class="muted">of 8 glasses</span><button class="btn" data-act="unwater">Undo</button></div></div>
              <div class="beads">${Array.from({ length: 8 }, (_, i) => `<i class="${i < S.water ? 'f' : ''}"></i>`).join('')}</div>`, 'span4')}
          ${card('Sleep', 'drag the moon', `<div class="dial" tabindex="0" role="slider" aria-label="Hours slept" aria-valuemin="4" aria-valuemax="12" aria-valuenow="${S.sleep}">
              <svg viewBox="0 0 200 122"><path d="M20 100A80 80 0 0 1 180 100" class="track"/><path d="M20 100A80 80 0 0 1 ${kx} ${ky}" class="arc"/><g class="knob" transform="translate(${kx} ${ky})"><circle r="15" fill="#fff"/><path d="M4 -9A10 10 0 1 0 9 5A8 8 0 0 1 4 -9Z" fill="#f4c65c"/></g><text x="20" y="120">4h</text><text x="100" y="48">8h</text><text x="180" y="120">12h</text><text x="125" y="70">z<tspan dy="-6" font-size="8">z</tspan></text><circle cx="100" cy="86" r="16" fill="#fff" opacity=".85"/></svg></div>
              <p><strong class="dotfont big">${S.sleep ? hm(S.sleep) : '–'}</strong> <span class="muted">${!S.sleep ? 'goal 8h' : S.sleep >= 8 ? 'goal reached' : (8 - S.sleep === .5 ? '30m' : hm(8 - S.sleep)) + ' short of 8h'}</span></p>`, 'span4')}
          ${card('This week', 'sleep and water', `<div class="tubes">${week.map(([s, w, day]) => `<div><p><i class="s" style="height:${(s / 10) * 100}%"></i></p><p><i class="w" style="height:${Math.min(1, w / 8) * 100}%"></i></p><span>${day}</span></div>`).join('')}</div><div class="legend"><span class="s">Sleep</span><span class="w">Water</span></div>`, 'span4')}
          ${card('Steps', 'tap the shoes', `<div class="row steps"><div class="donut" >${ring(S.steps / 8000)}<strong class="dotfont">${S.steps.toLocaleString('en-US')}</strong><span>of 8,000</span></div>
              <div class="col"><button class="btn" data-act="steps">+ 1,000</button><button class="btn" data-act="nosteps">Reset</button></div></div>
              <button class="trail" data-act="steps" aria-label="Add 1,000 steps">${Array.from({ length: 10 }, (_, i) => `<i class="${i < S.steps / 800 ? 'f' : ''}"></i>`).join('')}<span style="left:${Math.min(1, S.steps / 8000) * 70}%">${SHOES}</span><b class="finish"></b></button>`, 'span4')}
          ${card('Workouts', 'goal 3 a week', `<div class="row workouts"><div class="donut small" >${ring(S.workouts.length / 3)}<strong class="dotfont">${S.workouts.length}</strong><span>this week</span></div><div>
              <div class="pills">${['Walk', 'Run', 'Gym', 'Yoga', 'Pilates', 'Dance', 'Cycle', 'Swim', 'Other'].map(k => `<button class="btn ${kind === k ? 'dark' : ''}" data-act="kind" data-v="${k}">${k}</button>`).join('')}</div>
              <div class="pills">${[15, 30, 45, 60, 90].map(m => `<button class="btn ${mins === m ? 'dark' : ''}" data-act="mins" data-v="${m}">${m} min</button>`).join('')}</div>
              <button class="btn dark" data-act="log">Log workout</button></div></div>
              <div class="pills">${S.workouts.map(([d, k, m], i) => `<button class="btn faint" data-act="delwork" data-i="${i}" title="Remove">${d} · ${k} ${m}m</button>`).join('')}</div>`, 'span8')}</div>`;
      },
    },

    Goals: {
      html() {
        return head('Goals') + `<div class="grid">${X.mapCard()}
          ${S.goals.map((g, i) => card(esc(g.t), `${g.v} of ${g.of}`, `<div class="climb"><div style="width:${(g.v / g.of) * 100}%"></div></div>
            <div class="row between"><strong class="dotfont big">${Math.round((g.v / g.of) * 100)}%</strong><div class="row"><button class="btn" data-act="goal" data-i="${i}" data-v="-1" aria-label="One step back">−1</button><button class="btn dark" data-act="goal" data-i="${i}" data-v="1">+1 step</button><button class="x" data-act="delgoal" data-i="${i}" aria-label="Delete goal">×</button></div></div>`, 'span6')).join('')}
          ${X.examCards()}</div>`;
      },
    },

    Finances: {
      html() {
        const inn = S.income.reduce((a, x) => a + (x[2] === S.budgetMonth ? x[1] : 0), 0), out = S.budget.reduce((a, x) => a + x[1], 0), p = Math.min(1, S.saved / S.goal);
        const n = new Date(year, month + 1, 0).getDate();
        return head(`Finances · ${fmt(new Date(year, month), { month: 'long' })} ${year}`, monthNav()) + `<div class="grid">
          ${card('Savings jar', `goal ${money(S.goal)}`, `<div class="jar"><span class="lid"></span><em>${esc(S.currency)}</em><span class="body"><span style="height:${p * 100}%"></span></span></div>
              <strong class="dotfont big">${money(S.saved)}</strong><p class="muted">${Math.round((S.saved / S.goal) * 100)}% of your goal</p>
              <div class="pills">${[10, 50, 100].map(v => `<button class="btn" data-act="coin" data-v="${v}">+${v}</button>`).join('')}</div>
              <form class="row" data-form="save"><input name="a" type="number" min="1" placeholder="Amount" required><button class="btn dark">Add</button></form>
              <button class="link" data-act="takeout">Take money out</button>`, 'span4')}
          ${card('This month', '', `<div class="row two"><div class="well">In<strong class="dotfont">${money(inn)}</strong></div><div class="well">Out<strong class="dotfont">${money(out)}</strong></div></div>
              <div class="well row between"><div>Left to spend or save<strong class="dotfont">${money(inn - out)}</strong></div>
                <svg class="pig" viewBox="0 0 120 90"><path d="M22 22l4-18 18 12zM98 22L90 6 76 18z" fill="#f6b8c4"/><ellipse cx="60" cy="48" rx="46" ry="34" fill="#fbe3ea" stroke="#eea3b5" stroke-width="2.5"/><path d="M15 52a46 34 0 0 0 90 0z" fill="#ffe08f"/><path d="M36 76v10M50 80v8M72 80v8M86 74v12" stroke="#f6b8c4" stroke-width="9" stroke-linecap="round"/><path d="M48 18h24" stroke="#c9798c" stroke-width="4" stroke-linecap="round"/><circle cx="84" cy="36" r="3.500" fill="#24304f"/><ellipse cx="103" cy="49" rx="11" ry="9" fill="#f6b8c4"/><path d="M100 49h.01M107 49h.01" stroke="#a35468" stroke-width="3" stroke-linecap="round"/></svg></div>
              <form class="row" data-form="income"><input name="t" placeholder="Income, e.g. allowance" required maxlength="30"><input name="a" type="number" min="1" placeholder="${esc(S.currency)}" required class="narrow"><button class="btn">Add</button></form>
              <ul class="list">${S.income.map(([t, a, m], i) => m !== S.budgetMonth ? '' : `<li><span>${esc(t)}</span><b class="dotfont">${money(a)}</b><button class="x" data-act="delincome" data-i="${i}" aria-label="Delete">×</button></li>`).join('')}</ul>`, 'span8')}
          ${card('Budget', budEdit ? 'change a name or monthly limit' : 'tap a category, then add what you spent', `${budEdit
              ? `${S.budget.map(([t, , max], i) => `<div class="budedit"><input data-bud="${i}" data-f="0" value="${esc(t)}" maxlength="18" aria-label="Category name"><input data-bud="${i}" data-f="2" type="number" min="0" value="${max}" aria-label="Limit for ${esc(t)}"></div>`).join('')}<button class="link" data-act="budadd">+ Add category</button><button class="link" data-act="budreset">Reset this month to 0</button>`
              : S.budget.map(([t, v, max], i) => `<button class="bud ${cat === i ? 'on' : ''}" data-act="cat" data-i="${i}"><span>${esc(t)}</span><span class="bar"><i class="${v > max ? 'over' : ''}" style="width:${Math.min(1, v / (max || 1)) * 100}%"></i></span><span>${money(v)} / ${max}</span></button>`).join('')}
              <button class="link" data-act="budedit">${budEdit ? 'Done' : 'Edit budget'}</button>
              <form class="row" data-form="spend"><input name="t" placeholder="What for?" aria-label="What for" maxlength="40"><input name="a" type="number" min="1" placeholder="${esc(S.currency)} ${S.budget[cat][0]}" aria-label="Amount" required class="narrow"><button class="btn dark">Add</button></form>
              <ul class="list">${S.tx.slice(0, 12).map((x, i) => `<li><span>${esc(x.t)} <small class="muted">${esc(S.budget[x.c]?.[0] || '')} · ${fmt(new Date(x.d + 'T00:00:00'), { day: 'numeric', month: 'short' })}</small></span><b class="dotfont">${money(x.a)}</b><button class="x" data-act="deltx" data-i="${i}" aria-label="Delete">×</button></li>`).join('')}</ul>`, 'span8')}
          ${card('No-spend days', `${S.nospend.filter(k => k.startsWith(mk() + '-')).length} this month`, `<div class="days">${Array.from({ length: n }, (_, i) => `<button class="${S.nospend.includes(`${mk()}-${i + 1}`) ? 'on' : ''}" data-act="nospend" data-v="${mk()}-${i + 1}">${i + 1}</button>`).join('')}</div>`, 'span4')}</div>`;
      },
    },

    'Year in dots': {
      html() {
        const past = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(today.getFullYear(), 0, 1)) / 864e5) + 1, y = today.getFullYear(), len = (new Date(y + 1, 0, 1) - new Date(y, 0, 1)) / 864e5;
        let day = 0;
        return head('Year in dots', `<strong class="dotfont">${Math.max(0, Math.round(len) - past)} days left</strong>`) + `<div class="grid">${card(String(y), 'tap a day that has passed to colour how it felt', `<div class="year">${Array.from({ length: 12 }, (_, m) => `<div><span>${fmt(new Date(y, m), { month: 'short' })}</span>${Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, d) => { day++; const k = `${y === 2027 ? '' : y + '-'}${m + 1}-${d + 1}`; return `<button class="m${S.mood[k] || 0} ${day === past ? 'now' : ''}" data-act="mood" data-v="${k}" ${day > past ? 'disabled' : ''} aria-label="${d + 1} ${fmt(new Date(y, m), { month: 'long' })}"></button>`; }).join('')}</div>`).join('')}</div>
          <div class="legend"><span class="m1">Great</span><span class="m2">Good</span><span class="m3">Okay</span><span class="m4">Hard</span></div>`, 'span12')}</div>`;
      },
    },

    'Monthly reset': {
      html() {
        const r = S.reset[mk()] || {};
        const q = [['wins', 'What went well?'], ['hard', 'What felt heavy?'], ['drop', 'What will you leave behind?'], ['focus', 'One focus for next month']];
        return head(`Monthly reset · ${fmt(new Date(year, month), { month: 'long' })}`, monthNav()) + `<div class="grid">${X.weekCard()}${q.map(([k, t]) => card(t, 'saves as you type', `<textarea data-reset="${k}" aria-label="${t}" placeholder="Write here">${esc(r[k] || '')}</textarea>`, 'span6')).join('')}</div>`;
      },
    },

    Settings: {
      html() {
        return head('Settings') + `<div class="grid">
          ${card('About you', '', `<label>Your name<input data-set="name" value="${esc(S.name)}" maxlength="24"></label><label>Word for 2027<input data-set="word" value="${esc(S.word)}" maxlength="20"></label><label>Currency sign<input data-set="currency" value="${esc(S.currency)}" maxlength="3"></label><label>Savings goal<input data-set="goal" type="number" min="1" value="${S.goal}"></label>`, 'span6')}
          ${card('Sky', 'follows your clock on auto', `<div class="pills">${['auto', ...TIMES].map(t => `<button class="btn ${S.time === t ? 'dark' : ''}" data-act="time" data-v="${t}">${t}</button>`).join('')}</div>
            <p class="muted">Scene, a new one each day on auto</p><div class="vibes">${['auto', ...Art.SCENES].map(t => `<button class="${S.scene === t ? 'on' : ''}" data-act="scene" data-v="${t}" aria-pressed="${S.scene === t}">${Art.thumb(t)}<span>${t}</span></button>`).join('')}</div>
            <h2 class="sub">Your data</h2><p class="muted">Kept on this device, and synced if you turn it on below.</p>`, 'span6')}${sync?.settingsCard() || ''}${X.backupCard()}</div>`;
      },
    },
  };

  /* ---------- one day, everything together ---------- */
  const MOODS = [['Great', '😄'], ['Good', '🙂'], ['Okay', '😐'], ['Hard', '😣']];
  const moodKey = d => `${d.getFullYear() === 2027 ? '' : d.getFullYear() + '-'}${d.getMonth() + 1}-${d.getDate()}`; // same keys as Year in dots
  let blockOpen = false, blocker = false;
  // The Focus Blocker extension (focus-blocker/) listens for this; a web page cannot block anything by itself.
  const pushBlock = () => window.postMessage({ source: 'bloom', until: S.study ? S.study.start + 108e5 : 0, sites: S.block.sites, apps: S.block.apps }, '*');
  addEventListener('message', e => {
    if (e.source !== window || e.data?.source !== 'bloom-blocker') return;
    const first = !blocker; blocker = true; pushBlock();
    if (first && tab === 'Today' && !editing) render();
  });
  setTimeout(() => window.postMessage({ source: 'bloom', hello: true }, '*'), 300);

  // Safari has no such extension: the Bloom Focus app (focus-blocker/) is opened by link instead.
  const macSafari = /^Apple/.test(navigator.vendor) && /Macintosh/.test(navigator.userAgent) && !navigator.maxTouchPoints;
  const clean = (text, re) => text.split('\n').map(x => x.trim().toLowerCase().replace(re, '')).filter(Boolean).join(',');
  const safariBlock = on => {
    if (!macSafari || S.block.mac === false) return;
    const q = new URLSearchParams({ sec: 10800, sites: clean(S.block.sites, /^https?:\/\/|^www\.|\/.*$/g), apps: clean(S.block.apps, /,/g) });
    location.href = on ? `bloomfocus://start?${q.toString().replace(/\+/g, '%20')}` : 'bloomfocus://stop';
  };

  const blockList = () => `<details class="blocklist" ${blockOpen ? 'open' : ''}><summary>Block while studying · ${macSafari ? (S.block.mac === false ? 'off' : 'on') : blocker ? 'blocker on' : 'blocker not installed'}</summary>
      ${macSafari ? `<label class="check-row"><input type="checkbox" data-mac ${S.block.mac === false ? '' : 'checked'}> Block with the Bloom Focus app on this Mac</label>` : ''}
      <label>Sites and domains, one per line<textarea data-block="sites" rows="3" placeholder="youtube.com">${esc(S.block.sites)}</textarea></label>
      <label>Mac apps, one per line<textarea data-block="apps" rows="2" placeholder="Discord">${esc(S.block.apps)}</textarea></label>
      ${blocker || macSafari ? '' : '<p class="muted">On the Mac, load the folder focus-blocker into Chrome. On iPhone, use Screen Time.</p>'}</details>`;
  // What else happened that day, shown under the calendar's Day view.
  function dayLog(d) {
    const now = keyOf(d) === keyOf(today), [sleep, water, habits] = now ? [S.sleep, S.water, doneCount()] : S.history[keyOf(d)] || [];
    const m = MOODS[S.mood[moodKey(d)] - 1], note = S.notes[keyOf(d)];
    const spent = S.tx.filter(x => x.d === ymd(d)).reduce((a, x) => a + x.a, 0);
    const bits = [habits != null && `🌸 ${habits} habits`, water ? `💧 ${water} glasses` : '', sleep ? `🌙 ${hm(sleep)} sleep` : '', m && `${m[1]} ${m[0]}`, spent && `💴 ${money(spent)} spent`].filter(Boolean);
    return bits.length || note ? `<p class="daylog">${bits.map(b => `<span>${b}</span>`).join('')}</p>${note ? `<p class="muted">${esc(note)}</p>` : ''}` : '';
  }

  /* ---------- calendar ---------- */
  // A plan is a string (all day) or { t, s: '15:00', e: '16:00', c: colour }.
  const TONES = ['sakura', 'matcha', 'fuji', 'sunset', 'wisteria'];
  let cur = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const keyOf = d => iso(d), ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const mins0 = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const clockOf = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // Google Calendar plans are read-only here (g: true).
  const plansOn = d => {
    const google = (window.GCAL || []).filter(x => x.d === ymd(d)).map(x => ({ ...x, g: true, c: x.h ? 'sunset' : 'gcal', i: -1, k: keyOf(d) }));
    const own = (S.events[keyOf(d)] || []).map((p, i) => ({ ...(typeof p === 'string' ? { t: p } : p), i, k: keyOf(d) }));
    return [...google, ...own.filter(p => !google.some(x => x.t === p.t))];
  };
  const toGoogle = (t, date, s, e) => {
    const d = date.replace(/-/g, ''), next = ymd(add(new Date(date + 'T00:00:00'), 1)).replace(/-/g, '');
    const when = s ? `${d}T${s.replace(':', '')}00/${d}T${(e || s).replace(':', '')}00` : `${d}/${next}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t)}&dates=${when}&ctz=Asia/Bangkok`;
  };
  const dueOn = d => allHomework().filter(h => h.d === ymd(d));
  const compsOn = d => (BRAIN.events || []).filter(x => S.approved[x.id] && x.d === ymd(d)); // only the ones you approved
  const calView = () => S.calView || (innerWidth < 700 ? 'day' : 'week');

  const chips = d => [
    ...plansOn(d).filter(p => !p.s).map(p => `<button class="cchip ${p.c || 'fuji'}" data-act="calopen" data-k="${p.k}" data-i="${p.i}">${esc(p.t)}</button>`),
    ...dueOn(d).map(h => `<button class="cchip task ${S.hwDone[h.id] ? 'done' : ''}" data-act="hw" data-v="${esc(h.id)}" aria-pressed="${!!S.hwDone[h.id]}" title="${esc(h.title)}"><i></i>${esc(h.title)}</button>`),
    ...compsOn(d).map(x => `<span class="cchip comp" title="${esc(x.title)}">🏆 ${esc(x.title)}</span>`),
  ].join('');
  const dots = d => {
    const c = [...plansOn(d).map(p => p.c || 'fuji'), ...dueOn(d).map(() => 'wisteria'), ...compsOn(d).map(() => 'sunset')].slice(0, 6);
    return `<span class="cdots">${c.map(x => `<i class="${x}"></i>`).join('')}</span>`;
  };

  // Overlapping plans share the column.
  function lanes(list) {
    const out = list.map(p => ({ ...p, a: mins0(p.s), b: Math.max(mins0(p.e || p.s) , mins0(p.s) + 30) })).sort((x, y) => x.a - y.a);
    let group = [], ends = [], last = 0;
    const close = () => { group.forEach(p => { p.n = ends.length; }); group = []; ends = []; };
    out.forEach(p => {
      if (p.a >= last) close();
      let l = ends.findIndex(v => v <= p.a); if (l < 0) l = ends.length;
      ends[l] = p.b; p.l = l; group.push(p); last = Math.max(last, p.b);
    });
    close();
    return out;
  }

  function timeGrid(days) {
    const timed = days.map(d => lanes(plansOn(d).filter(p => p.s)));
    const from = Math.min(7, ...timed.flat().map(p => Math.floor(p.a / 60))), to = Math.max(22, ...timed.flat().map(p => Math.ceil(p.b / 60)));
    const nowM = new Date().getHours() * 60 + new Date().getMinutes(), H = 46;
    return `<div class="tg-wrap"><div class="tg" style="--n:${days.length};--h:${H}px">
      <span></span>${days.map(d => `<button class="tg-day ${keyOf(d) === keyOf(today) ? 'now' : ''}" data-act="calday" data-v="${ymd(d)}"><small>${fmt(d, { weekday: 'short' })}</small><b>${d.getDate()}</b>${dots(d)}</button>`).join('')}
      <span class="tg-label">all day</span>${days.map(d => `<div class="tall">${chips(d)}</div>`).join('')}
      <div class="thours">${Array.from({ length: to - from }, (_, i) => `<span>${clockOf((from + i) * 60)}</span>`).join('')}</div>
      ${days.map((d, n) => `<div class="tcol ${keyOf(d) === keyOf(today) ? 'now' : ''}" data-from="${from}">
        ${Array.from({ length: to - from }, (_, i) => `<button class="tslot" tabindex="-1" data-act="calnew" data-v="${ymd(d)}" data-s="${clockOf((from + i) * 60)}" aria-label="New event ${fmt(d, { day: 'numeric', month: 'short' })} ${clockOf((from + i) * 60)}"></button>`).join('')}
        ${timed[n].map(p => `<button class="tblock ${p.c || 'fuji'}" data-act="calopen" data-k="${p.k}" data-i="${p.i}" style="top:${(p.a / 60 - from) * H}px;height:${(p.b - p.a) / 60 * H - 3}px;left:calc(${p.l / p.n * 100}% + 2px);width:calc(${100 / p.n}% - 4px)"><b>${esc(p.t)}</b><small>${p.s}${p.e ? ` – ${p.e}` : ''}</small></button>`).join('')}
        ${keyOf(d) === keyOf(today) && nowM >= from * 60 && nowM <= to * 60 ? `<i class="tnow" style="top:${(nowM / 60 - from) * H}px"></i>` : ''}</div>`).join('')}
    </div></div>`;
  }

  function monthGrid() {
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1), lead = (first.getDay() + 6) % 7, n = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
    return `<div class="mgrid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="mwd">${d}</span>`).join('')}${'<span></span>'.repeat(lead)}
      ${Array.from({ length: n }, (_, i) => { const d = add(first, i), all = [...plansOn(d).map(p => [p.c || 'fuji', p.t]), ...dueOn(d).map(h => ['wisteria', h.title]), ...compsOn(d).map(x => ['sunset', x.title])];
        return `<button class="mcell ${keyOf(d) === keyOf(today) ? 'now' : ''}" data-act="calday" data-v="${ymd(d)}"><b>${i + 1}</b>${all.slice(0, 2).map(([c, t]) => `<em class="${c}">${esc(t)}</em>`).join('')}${all.length > 2 ? `<small>+${all.length - 2}</small>` : ''}${dots(d)}</button>`; }).join('')}</div>`;
  }

  function planList() {
    const days = Array.from({ length: 60 }, (_, i) => add(cur, i)).filter(d => plansOn(d).length || dueOn(d).length || compsOn(d).length);
    return `<div class="agenda">${days.map(d => `<div class="agenda-day"><button data-act="calday" data-v="${ymd(d)}"><small>${fmt(d, { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${fmt(d, { month: 'short' })}</small></button>
      <div>${plansOn(d).filter(p => p.s).sort((x, y) => x.s.localeCompare(y.s)).map(p => `<button class="cchip ${p.c || 'fuji'}" data-act="calopen" data-k="${p.k}" data-i="${p.i}">${p.s} · ${esc(p.t)}</button>`).join('')}${chips(d)}</div></div>`).join('') || '<p class="empty">Nothing planned in the next 60 days.</p>'}</div>`;
  }

  function calendarHTML() {
    const v = calView(), mon = add(cur, -((cur.getDay() + 6) % 7));
    const title = v === 'month' ? fmt(cur, { month: 'long', year: 'numeric' }) : v === 'day' ? fmt(cur, { weekday: 'long', day: 'numeric', month: 'long' })
      : v === 'plan' ? `From ${fmt(cur, { day: 'numeric', month: 'long' })}` : `${fmt(mon, { day: 'numeric', month: 'short' })} – ${fmt(add(mon, 6), { day: 'numeric', month: 'short' })}`;
    return head('Calendar', `<strong class="cal-title">${title}</strong>`) + `<div class="cal-bar glass">
        <div class="cal-nav"><button data-act="calmove" data-v="-1" aria-label="Previous">‹</button><button data-act="caltoday">Today</button><button data-act="calmove" data-v="1" aria-label="Next">›</button></div>
        <div class="vseg">${['month', 'week', 'day', 'plan'].map(x => `<button class="${v === x ? 'on' : ''}" data-act="calview" data-v="${x}" aria-pressed="${v === x}">${x}</button>`).join('')}</div>
        <label class="btn">Import calendar<input type="file" id="ics" accept=".ics,text/calendar" hidden></label>
        <button class="btn dark" data-act="calnew">+ Event</button></div>
      <section class="glass cal-body">${v === 'month' ? monthGrid() : v === 'plan' ? planList() : v === 'day' ? dayLog(cur) + timeGrid([cur]) : timeGrid(Array.from({ length: 7 }, (_, i) => add(mon, i)))}</section>`;
  }

  function eventDialog({ k, i, date, s = '' }) {
    if (k && i < 0) return window.open('https://calendar.google.com/calendar/r/day/' + k.split('-').join('/'), '_blank', 'noopener'); // edit it in Google
    const p = k ? plansOn(new Date(...k.split('-').map((n, x) => (x === 1 ? n - 1 : +n)))).find(x => x.i === i) : null;
    if (k) { const [y, m, d] = k.split('-').map(Number); date = ymd(new Date(y, m - 1, d)); s = p.s || ''; }
    const end = p ? p.e || '' : s ? clockOf(Math.min(1439, mins0(s) + 60)) : '';
    const el = document.createElement('dialog');
    el.className = 'evsheet glass';
    el.innerHTML = `<form data-form="cal" data-k="${k || ''}" data-i="${i ?? ''}"><h2>${p ? 'Edit event' : 'New event'}</h2>
      <input name="t" placeholder="What is it?" aria-label="Title" required maxlength="60" value="${esc(p?.t || '')}">
      <label>Date<input type="date" name="d" required value="${date}"></label>
      <div class="evtwo"><label>Starts<input type="time" name="s" value="${s}"></label><label>Ends<input type="time" name="e" value="${end}"></label></div>
      <p class="muted">Leave the times empty for all day.</p>
      ${p ? '' : '<label class="check-row"><input type="checkbox" name="hw"> This is homework</label>'}
      <div class="evtones">${TONES.map(c => `<label class="${c}"><input type="radio" name="c" value="${c}" ${(p?.c || 'fuji') === c ? 'checked' : ''} aria-label="${c}"><i></i></label>`).join('')}</div>
      ${p ? `<a class="gadd" href="${toGoogle(p.t, date, p.s, p.e)}" target="_blank" rel="noopener">Add to Google Calendar ↗</a>` : ''}
      <div class="row">${p ? '<button type="button" class="btn" data-x="del">Delete</button>' : ''}<button type="button" class="btn" data-x="close">Cancel</button><button class="btn dark">Save</button></div></form>`;
    el.addEventListener('click', e => {
      const x = e.target.dataset.x;
      if (x === 'del') { removePlan(k, +i); commit(); }
      if (x || e.target === el) el.close();
    });
    el.addEventListener('close', () => el.remove());
    document.body.append(el);
    el.showModal();
  }
  const removePlan = (k, i) => { S.events[k].splice(i, 1); if (!S.events[k].length) delete S.events[k]; };

  // Calendar files (.ics) are read here in the browser; nothing is uploaded. Repeating events come in once.
  function readICS(text) {
    const when = line => {
      const m = line?.match(/(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?$/);
      if (!m) return null;
      const [, y, mo, d, h, mi, z] = m, args = [+y, mo - 1, +d, +(h || 0), +(mi || 0)];
      return { at: z ? new Date(Date.UTC(...args)) : new Date(...args), timed: !!h };
    };
    let added = 0;
    text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).forEach(block => {
      const get = n => block.match(new RegExp(`^${n}[;:].*$`, 'm'))?.[0].trim();
      const t = get('SUMMARY')?.replace(/^SUMMARY[^:]*:/, '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').slice(0, 60);
      const a = when(get('DTSTART')), b = when(get('DTEND'));
      if (!t || !a) return;
      const k = keyOf(a.at), hm2 = d => clockOf(d.getHours() * 60 + d.getMinutes());
      const p = a.timed ? { t, s: hm2(a.at), e: b && keyOf(b.at) === k ? hm2(b.at) : '23:59', c: 'matcha' } : { t, c: 'matcha' };
      const list = (S.events[k] ||= []);
      if (!list.some(x => (x.t || x) === t && (x.s || '') === (p.s || ''))) { list.push(p); added++; }
    });
    return added;
  }

  const monthNav = () => '<div class="row"><button class="round glass" data-act="month" data-v="-1" aria-label="Previous month">‹</button><button class="round glass" data-act="month" data-v="1" aria-label="Next month">›</button></div>';

  /* ---------- rendering ---------- */
  const names = ['Today', 'Study', 'Habits', 'Calendar', 'Finances', 'Events', 'Goals', 'Settings']; // Health, Year in dots and Monthly reset are left out of the menu
  const addLink = location.hash.startsWith('#add=') ? location.hash : ''; // read before go() rewrites the address
  let tab = names.find(n => slug(n) === location.hash.slice(1).replace('homework', 'study')) || 'Today';
  function slug(n) { return n.toLowerCase().replace(/ /g, '-'); }

  function render(enter = false) {
    applyTime();
    drawScene();
    const view = $('#view'), y = scrollY, a = document.activeElement;
    const back = !enter && a && view.contains(a) && a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.i ? `[data-i="${a.dataset.i}"]` : ''}${a.dataset.v ? `[data-v="${CSS.escape(a.dataset.v)}"]` : ''}` : null;
    document.body.dataset.tab = slug(tab);
    view.innerHTML = Views[tab].html();
    view.classList.toggle('enter', enter);
    if (back) $(back, view)?.focus({ preventScroll: true });
    scrollTo(0, enter ? 0 : y);
    moveClimber();
  }
  function go(name) {
    tab = name; editing = false;
    history.replaceState(null, '', '#' + slug(name));
    $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === name ? 'page' : 'false'));
    movePill();
    render(true);
  }
  const MAIN = ['Today', 'Study', 'Habits', 'Calendar', 'Finances'];
  const applyRail = () => { document.body.classList.toggle('wide', !!S.wide); $('.widen').setAttribute('aria-expanded', !!S.wide); };
  applyRail();
  $('#tabs').innerHTML = names.map(n => `<button data-v="${n}" data-tip="${n}" aria-label="${n}" class="${MAIN.includes(n) ? 'main' : 'extra'}">${ICON[n]}<span>${n}</span></button>`).join('')
    + `<button id="more" aria-expanded="false">${ICON.More}<span>More</span></button>`;
  const openMore = on => { document.body.classList.toggle('more-open', on); $('#more').setAttribute('aria-expanded', on); };
  addEventListener('click', e => { if (!e.target.closest('.side')) openMore(false); });
  $('#tabs').insertAdjacentHTML('afterbegin', '<i id="pill" aria-hidden="true"></i>');
  function movePill() {
    const b = $('#tabs [aria-current="page"]');
    if (b) Object.assign($('#pill').style, { width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px`, translate: `${b.offsetLeft}px ${b.offsetTop}px` });
  }
  addEventListener('resize', movePill);
  document.fonts.ready.then(movePill);
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'more') return openMore(!document.body.classList.contains('more-open'));
    openMore(false); go(b.dataset.v);
  });

  /* ---------- actions ---------- */
  let budEdit = false;
  const Act = {
    habit(d, el) {
      if (editing) return;
      const h = S.habits[d.i], r = el.getBoundingClientRect();
      markDay(h, ymd(today), !h.on); S.points = Math.max(0, S.points + (h.on ? 10 : -10));
      if (h.on) {
        burst(r.right - 30, r.top + 30);
        const xp = Object.assign(document.createElement('i'), { className: 'xp', textContent: '+10 XP' });
        xp.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + 60}px`;
        document.body.append(xp); setTimeout(() => xp.remove(), 1100);
      }
      setTimeout(() => $(`.hit[data-i="${d.i}"]`)?.parentElement.classList.add('pop'));
    },
    delhabit: d => S.habits.splice(d.i, 1),
    hday: d => { const h = S.habits[d.i], on = !logOf(h).includes(d.v); markDay(h, d.v, on); if (d.v === ymd(today)) S.points = Math.max(0, S.points + (on ? 10 : -10)); },
    filter: d => { filter = d.v; }, edit: () => { editing = !editing; }, time: d => { S.time = d.v; }, scene: d => { S.scene = d.v; },
    peek: () => { document.body.classList.add('peek'); return false; },
    month: d => { const m = new Date(year, month + +d.v, 1); month = m.getMonth(); year = m.getFullYear(); picked = 1; },
    calview: d => { S.calView = d.v; }, caltoday: () => { cur = new Date(today.getFullYear(), today.getMonth(), today.getDate()); },
    calmove: d => { const v = calView(), n = +d.v; cur = v === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1) : add(cur, n * (v === 'week' ? 7 : v === 'plan' ? 60 : 1)); },
    calday: d => { const [y, m, n] = d.v.split('-').map(Number); cur = new Date(y, m - 1, n); S.calView = 'day'; },
    calnew: d => { eventDialog({ date: d.v || ymd(cur), s: d.s || '' }); return false; },
    calopen: d => { eventDialog({ k: d.k, i: +d.i }); return false; },
    water: () => { S.water = Math.min(12, S.water + 1); }, unwater: () => { S.water = Math.max(0, S.water - 1); },
    steps: () => { S.steps = Math.min(30000, S.steps + 1000); }, nosteps: () => { S.steps = 0; },
    kind: d => { kind = d.v; }, mins: d => { mins = +d.v; },
    log: () => {
      S.workouts.push([fmt(today, { weekday: 'short' }), kind, mins]); S.points += 10;
      const d = new Date(), end = d.getHours() * 60 + d.getMinutes();
      (S.events[keyOf(d)] ||= []).push({ t: `${kind} ${mins} min`, s: clockOf(Math.max(0, end - mins)), e: clockOf(end), c: 'matcha' });
    },
    feel: d => { const k = moodKey(new Date()); S.mood[k] = S.mood[k] === +d.v ? 0 : +d.v; },
    todo: d => { S.todos[d.i].done = !S.todos[d.i].done; }, deltodo: d => { S.todos.splice(d.i, 1); },
    deltx: d => { const [x] = S.tx.splice(d.i, 1); if (x.c != null && String(x.d).startsWith(S.budgetMonth)) S.budget[x.c][1] = Math.max(0, S.budget[x.c][1] - x.a); },
    delwork: d => S.workouts.splice(d.i, 1),
    goal: d => { const g = S.goals[d.i]; g.v = Math.max(0, Math.min(g.of, g.v + +d.v)); }, delgoal: d => S.goals.splice(d.i, 1),
    coin: d => { S.saved += +d.v; setTimeout(() => $('.jar')?.classList.add('drop')); },
    takeout: () => { const a = +prompt(`How much to take out? You have ${S.currency}${S.saved.toLocaleString('en-US')}.`); if (a > 0) S.saved = Math.max(0, S.saved - a); },
    delincome: d => S.income.splice(d.i, 1), cat: d => { cat = +d.i; }, budedit: () => { budEdit = !budEdit; }, budadd: () => { S.budget.push(['New', 0, 100]); }, budreset: () => { if (!confirm('Set this month’s spending to 0 and clear this month’s list?')) return false; S.budget.forEach(b => { b[1] = 0; }); S.tx = S.tx.filter(x => !String(x.d).startsWith(S.budgetMonth)); budEdit = false; },
    nospend: d => { const i = S.nospend.indexOf(d.v); i < 0 ? S.nospend.push(d.v) : S.nospend.splice(i, 1); },
    morehw: () => { moreHw = !moreHw; },
    home: d => { go(d.go || 'Today'); return false; },
    widen: () => { S.wide = !S.wide; applyRail(); save(); setTimeout(movePill, 380); return false; },
    approve: d => { if (S.approved[d.v]) delete S.approved[d.v]; else S.approved[d.v] = true; },
    hw: d => { if (S.hwDone[d.v]) delete S.hwDone[d.v]; else S.hwDone[d.v] = true; },
    delhw: d => { S.homework = S.homework.filter(h => h.id !== d.v); },
    mood: d => { S.mood[d.v] = ((S.mood[d.v] || 0) + 1) % 5; },
  };
  const commit = () => { save(); render(); };
  // Redraw after data changed by itself, but never under someone who is typing.
  const redraw = () => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.querySelector('dialog[open]')) render(); };
  // Another tab saved: take its copy, so this tab never writes old data back over it.
  const pull = () => {
    const raw = localStorage.getItem(KEY);
    if (!raw || raw === JSON.stringify(S)) return;
    const next = JSON.parse(raw);
    Object.keys(S).forEach(k => { if (!(k in next)) delete S[k]; });
    Object.assign(S, next);
    redraw();
  };
  addEventListener('storage', e => { if (e.key === KEY) pull(); });
  addEventListener('pageshow', pull);
  const X = window.Extra({
    S, esc, card, money, toast, commit, save, I, allHomework,
    competitions: () => BRAIN.events || [],
    homework: homeworkCard,
    block: on => { pushBlock(); safariBlock(on); },
    blockList,
    open: (page, date) => { if (date && page === 'Calendar') { const [y, m, d] = date.split('-').map(Number); cur = new Date(y, m - 1, d); S.calView = 'day'; save(); } go(page); },
  });
  Object.assign(Act, X.acts);
  sync = window.BloomSync({
    S, esc, card, toast, roll,
    // what a brand new device starts with, so its untouched defaults never overwrite your data
    pristine: () => { const s = sample(); s.habits.forEach(h => { h.n = 0; h.on = false; }); return { ...s, points: 0, water: 0, steps: 0, sleep: 0, history: {}, workouts: [], saved: 0, income: [], budget: s.budget.map(b => [b[0], 0, b[2]]), nospend: [], goals: [], events: {}, subjects: [], focusLog: [], mistakes: [], exams: [], portfolio: [], map: [], weekly: {} }; },
    changed: () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full */ } redraw(); },
  });
  Object.assign(Act, sync.acts);

  document.addEventListener('click', e => {
    if (document.body.classList.contains('peek') && !e.target.closest('[data-act="peek"]')) return document.body.classList.remove('peek');
    const el = e.target.closest('[data-act]');
    if (el && Act[el.dataset.act](el.dataset, el) !== false) commit();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.body.classList.remove('peek');
    const dial = e.target.closest?.('.dial');
    if (dial && e.key.startsWith('Arrow')) {
      e.preventDefault();
      S.sleep = Math.max(4, Math.min(12, S.sleep + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? .5 : -.5)));
      commit(); $('.dial').focus();
    }
  });

  const FORMS = {
    hw: f => S.homework.push({ id: 'mine-' + Date.now(), title: f.t, cls: f.c, d: f.d, mine: true }),
    habit: f => S.habits.push({ t: f.t, e: '✨', c: ['coral', 'gold', 'green', 'blue', 'lilac'][S.habits.length % 5], n: 0, on: false }),
    cal: (f, form) => {
      const [y, m, d] = f.d.split('-').map(Number), day = new Date(y, m - 1, d);
      if (f.hw) { S.homework.push({ id: 'mine-' + Date.now(), title: f.t, cls: '', d: f.d, mine: true }); cur = day; form.closest('dialog').close(); return; }
      if (form.dataset.k) removePlan(form.dataset.k, +form.dataset.i);
      const s = f.s, e = s && f.e > s ? f.e : s ? clockOf(Math.min(1439, mins0(s) + 60)) : '';
      (S.events[keyOf(day)] ||= []).push(s ? { t: f.t, s, e, c: f.c } : { t: f.t, c: f.c });
      cur = day; form.closest('dialog').close();
    },
    goal: f => S.goals.push({ t: f.t, v: 0, of: Math.max(1, +f.of) }),
    save: f => { S.saved += +f.a; }, income: f => S.income.push([f.t, +f.a, S.budgetMonth]), spend: f => { S.budget[cat][1] += +f.a; S.tx.unshift({ d: ymd(new Date()), c: cat, a: +f.a, t: f.t || S.budget[cat][0] }); },
    todo: f => S.todos.push({ t: f.t, done: false }),
  };
  Object.assign(FORMS, X.forms, sync.forms);
  document.addEventListener('submit', e => {
    e.preventDefault();
    FORMS[e.target.dataset.form](Object.fromEntries(new FormData(e.target)), e.target);
    commit();
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'find') { query = t.value; $('#events').innerHTML = eventCards(); return; }
    if (t.dataset.bud !== undefined) { S.budget[t.dataset.bud][t.dataset.f] = t.dataset.f === '2' ? Math.max(0, +t.value || 0) : t.value; save(); return; }
    if (t.dataset.block) { S.block[t.dataset.block] = t.value; save(); pushBlock(); return; }
    if (t.dataset.note) S.notes[t.dataset.note] = t.value;
    else if (t.dataset.reset) (S.reset[mk()] ||= {})[t.dataset.reset] = t.value;
    else if (t.dataset.set) S[t.dataset.set] = t.dataset.set === 'goal' ? Math.max(1, +t.value || 1) : t.value;
    else return;
    save();
  });

  document.addEventListener('toggle', e => { if (e.target.classList?.contains('blocklist')) blockOpen = e.target.open; }, true);
  document.addEventListener('change', async e => {
    if (e.target.dataset.mac !== undefined) { S.block.mac = e.target.checked; return commit(); }
    if (e.target.id !== 'ics' || !e.target.files[0]) return;
    const n = readICS(await e.target.files[0].text());
    commit();
    toast(n ? `Added ${n} event${n > 1 ? 's' : ''}.` : 'No new events in that file.');
  });

  // Dragging the sleep dial.
  document.addEventListener('pointerdown', e => {
    const dial = e.target.closest('.dial');
    if (!dial) return;
    const box = $('svg', dial).getBoundingClientRect();
    const move = ev => {
      const x = ev.clientX - (box.left + box.width / 2), y = box.top + box.height * (100 / 122) - ev.clientY;
      const a = y < 0 ? (x < 0 ? Math.PI : 0) : Math.atan2(y, x);
      S.sleep = Math.round((4 + (1 - a / Math.PI) * 8) * 2) / 2;
      const tmp = document.createElement('div'); tmp.innerHTML = Views.Health.html();
      dial.innerHTML = $('.dial', tmp).innerHTML; dial.setAttribute('aria-valuenow', S.sleep);
      dial.nextElementSibling.firstElementChild.textContent = hm(S.sleep);
    };
    move(e);
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); commit(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });

  const tick = () => {
    const d = new Date();
    if (iso(d) !== iso(today)) return location.reload(); // midnight: new date, new landscape, fresh trackers
    const c = $('#clock'); if (c) c.textContent = d.toTimeString().slice(0, 5);
    if (document.documentElement.dataset.time !== time()) { applyTime(); if (tab === 'Today' && !editing) render(); }
  };
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { pull(); tick(); } });
  go(tab);
  // A link ending in #add=[["2027-01-11","Title"]] puts those days in the calendar, after asking. The part after # never leaves the device.
  if (addLink) {
    try {
      const list = JSON.parse(decodeURIComponent(addLink.slice(5)));
      if (confirm(`Add to your calendar?\n\n${list.map(([d, t]) => `${d}  ${t}`).join('\n')}`)) {
        list.forEach(([d, t]) => { const [y, m, day] = d.split('-').map(Number), plans = (S.events[keyOf(new Date(y, m - 1, day))] ||= []); if (!plans.some(x => (x.t || x) === t)) plans.push({ t, c: 'matcha' }); });
        save(); go('Calendar'); toast('Added.');
      }
    } catch { toast('That link could not be read.'); }
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
