// Study and life extras: quick capture + search, backup, focus by subject, mistake log, exams, portfolio, weekly review.
(() => {
  const DAY = 864e5;
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const iso = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const at = s => new Date(s + 'T00:00:00');
  const GAPS = [1, 3, 7, 21]; // days until a mistake comes back

  /* ---------- quick capture: one line in, Thai or English ---------- */
  function parse(text, base = new Date()) {
    let t = ` ${text.trim()} `, date = '', time = '';
    const cut = (re, fn) => { const m = t.match(re); if (!m || fn(m) === false) return false; t = t.replace(m[0], ' '); return true; };
    const on = d => { date = ymd(d); };
    const week = (w, next) => on(add(base, ((w - base.getDay() + 7) % 7 || 7) + (next && (w - base.getDay() + 7) % 7 && w > base.getDay() ? 7 : 0)));
    cut(/\s(day after tomorrow)(?=\s)|(วัน)?มะรืน(นี้)?/i, () => on(add(base, 2)))
      || cut(/\s(tomorrow|tmr|tmrw)(?=\s)|(วัน)?พรุ่งนี้/i, () => on(add(base, 1)))
      || cut(/\s(today|tonight)(?=\s)|วันนี้/i, () => on(base))
      || cut(/\s(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|(?:sun|mon|tues?|wed|thur?s?|fri|sat)(?=\s+$|\s+(?:at\s)?\d))(?=\s)/i, m => week(['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'].indexOf(m[2].slice(0, 2).toLowerCase()), !!m[1]))
      || cut(/(วัน)?(จันทร์|อังคาร|พุธ|พฤหัส(บดี)?|ศุกร์|เสาร์)(นี้|หน้า)?|วันอาทิตย์(นี้|หน้า)?/, m => {
        const w = m[0].includes('อาทิตย์') ? 0 : ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'].findIndex(x => m[0].includes(x)) + 1;
        if (w === base.getDay() && m[0].includes('นี้')) on(base); else week(w, m[0].includes('หน้า'));
      })
      || cut(/\s(\d{1,2})\/(\d{1,2})(\/(\d{4}))?(?=\s)/, m => {
        const d = new Date(+(m[4] || base.getFullYear()), m[2] - 1, +m[1]);
        if (d.getMonth() !== m[2] - 1) return false;
        if (!m[4] && d < add(base, -30)) d.setFullYear(d.getFullYear() + 1);
        on(d);
      });
    const clock = (h, m) => { if (h > 23 || m > 59) return false; time = `${pad(h)}:${pad(m)}`; };
    cut(/\s(at\s+)?(\d{1,2})([:.](\d{2}))?\s?(am|pm)(?=\s)/i, m => clock((+m[2] % 12) + (m[5].toLowerCase() === 'pm' ? 12 : 0), +(m[4] || 0)))
      || cut(/(\s(at\s+)?|เวลา\s?)(\d{1,2})[:.](\d{2})(\s?น\.)?(?=\s)/i, m => clock(+m[3], +m[4]));
    let kind = '', amount = 0;
    const money = t.match(/฿\s?(\d+)|(\d+)\s?(บาท|baht|thb|฿)/i), verb = /^\s*(จ่าย|ซื้อ|spent|spend|paid)/i;
    if (money || (verb.test(t) && /\d+/.test(t))) {
      amount = +(money ? money[1] || money[2] : t.match(/\d+/)[0]);
      kind = 'spend';
      t = t.replace(money ? money[0] : String(amount), ' ').replace(verb, ' ');
    } else if (cut(/\s(hw|homework)(?=\s)|การบ้าน/i, () => {})) kind = 'hw';
    else if (cut(/^\s*(todo|task)(?=\s)/i, () => {})) kind = 'todo';
    else kind = date || time ? 'event' : 'todo';
    const title = t.replace(/\s+/g, ' ').trim() || text.trim();
    return { kind, title: title.slice(0, 80), date, time, amount };
  }

  window.Extra = ctx => {
    const { S, esc, card, money, toast, commit, I } = ctx;
    const today = new Date(), now0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const left = d => Math.round((at(d) - now0) / DAY);
    const short = d => at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const until = d => { const n = left(d); return n < 0 ? 'passed' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `${n} days`; };
    const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    ['focusLog', 'mistakes', 'exams', 'portfolio', 'map'].forEach(k => { S[k] ||= []; });
    S.weekly ||= {};
    const subjects = () => [...new Set([...S.focusLog.map(x => x.sub), ...S.mistakes.map(x => x.sub), 'Math', 'English', 'Physics', 'Chemistry', 'Biology'])].filter(Boolean);
    const datalist = () => `<datalist id="subjects">${subjects().map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
    const x = (act, v, label) => `<button class="x" data-act="${act}" data-v="${esc(v)}" aria-label="Delete ${esc(label)}">×</button>`;

    /* ---------- focus by subject ---------- */
    const monday = () => add(now0, -((now0.getDay() + 6) % 7));
    const thisWeek = d => d >= ymd(monday()) && d <= ymd(add(monday(), 6));
    const bySubject = () => Object.entries(S.focusLog.filter(f => thisWeek(f.d)).reduce((a, f) => { a[f.sub || 'Other'] = (a[f.sub || 'Other'] || 0) + f.m; return a; }, {})).sort((a, b) => b[1] - a[1]);
    const dur = n => { const m = Math.round(n); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`; };
    /* ---------- study tab: one stopwatch per subject ---------- */
    S.subjects ||= [];
    if (!S.ownSubjects) { if (S.subjects.map(x => x.n).join() === 'Physics,Biology,Chemistry,Math,English,UCAT') S.subjects = []; S.ownSubjects = true; ctx.save(); }
    const SPARE = ['#d97a78', '#5fae55', '#f2b85c', '#4a90e8', '#7a63d8', '#2fa39a', '#e4587e', '#9d8a80'];
    let editSubs = false;
    const running = () => (S.study ? Math.min(6 * 3600, Math.round((Date.now() - S.study.start) / 1000)) : 0);
    const secs = (day, name) => Math.round(S.focusLog.filter(f => f.d === day && (name === undefined || f.sub === name)).reduce((a, f) => a + f.m * 60, 0))
      + (S.study && ymd(new Date(S.study.start)) === day && (name === undefined || S.study.sub === name) ? running() : 0);
    const clock = s => `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    function endStudy() {
      if (!S.study) return;
      const { sub: name, start } = S.study, s = running(), a = new Date(start), b = new Date(start + s * 1000);
      S.study = null;
      if (s < 10) return;
      S.focusLog.push({ d: ymd(a), m: s / 60, sub: name });
      S.points += Math.floor(s / 1500) * 10;
      const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      if (s >= 300) (S.events[iso(a)] ||= []).push({ t: `Study: ${name}`, s: hm(a), e: iso(a) === iso(b) ? hm(b) : '23:59', c: 'wisteria' });
    }
    let showMiss = false, showHistory = false;
    S.studyGoal ||= 4; // hours a day
    const goalBar = s => `<div class="goal" title="Daily goal ${S.studyGoal}h"><i><b id="sgoal" style="width:${Math.min(100, (s / (S.studyGoal * 3600)) * 100)}%"></b></i><span>${s >= S.studyGoal * 3600 ? 'goal reached 🌸' : `goal ${S.studyGoal}h`}</span></div>`;
    // five weeks, Monday first; darker means more of the daily goal
    const history = () => {
      const from = add(monday(), -28), cells = Array.from({ length: 35 }, (_, i) => add(from, i));
      return card('History', 'last 5 weeks', `<div class="heat">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span>${d}</span>`).join('')}${cells.map(d => {
        const s = secs(ymd(d)), level = !s ? 0 : Math.min(4, Math.ceil((s / (S.studyGoal * 3600)) * 4));
        return `<i class="h${level} ${d > now0 ? 'later' : ''}" title="${short(ymd(d))}: ${dur(s / 60)}">${d.getDate()}</i>`; }).join('')}</div>`, 'span12');
    };
    // the screen stays on while the stopwatch runs, where the browser allows it
    let lock = null;
    const awake = async () => { try { if (S.study && !document.hidden) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not allowed here */ } };
    document.addEventListener('visibilitychange', awake);
    const studyView = () => {
      const day = ymd(new Date()), exam = upcoming()[0], on = S.study?.sub;
      const week = Array.from({ length: 7 }, (_, i) => secs(ymd(add(monday(), i)))).reduce((a, s) => a + s, 0);
      const due = dueMistakes().length;
      return `<div class="study-top">${exam ? `<span class="glass dday">D-${left(exam.d)} · ${esc(exam.t)}</span>` : ''}
          <strong id="stotal">${clock(secs(day))}</strong><p class="muted">${on ? `Studying ${esc(on)}${S.block.study === false ? '' : ' · distractions blocked'}` : 'Studied today'}${week >= 60 ? ` · ${dur(week / 60)} this week` : ''}</p>${goalBar(secs(day))}</div>
        <div class="grid">
        ${card('Subjects', S.subjects.length ? 'press play' : 'add the ones you study', `<ul class="list">${S.subjects.map((x, i) => `<li class="subj ${on === x.n ? 'on' : ''}">
              <button class="play" style="--c:${esc(x.c)}" data-act="${on === x.n ? 'studystop' : 'study'}" data-v="${esc(x.n)}" aria-label="${on === x.n ? 'Stop' : 'Start'} ${esc(x.n)}">${on === x.n ? I('<path d="M9 6v12M15 6v12"/>') : I('<path d="M8 5l11 7-11 7z"/>')}</button>
              <span>${esc(x.n)}</span><b data-sub="${esc(x.n)}">${clock(secs(day, x.n))}</b>
              ${editSubs ? `<button class="x" data-act="delsub" data-i="${i}" aria-label="Delete ${esc(x.n)}">×</button>` : ''}</li>`).join('')}</ul>
          ${editSubs || !S.subjects.length ? `<form class="row" data-form="subject"><input name="n" placeholder="New subject" aria-label="New subject" required maxlength="24"><button class="btn dark">Add</button></form>
            <label class="check-row">Daily goal (hours) <input type="number" data-studygoal min="1" max="16" value="${S.studyGoal}"></label><label class="check-row"><input type="checkbox" data-studyblock ${S.block.study === false ? '' : 'checked'}> Block distractions while studying</label>${ctx.blockList()}` : ''}
          ${S.subjects.length ? '' : '<p class="muted">Add a subject, then press play to time it.</p>'}
          <button class="link" data-act="editsubs">${editSubs ? 'Done' : 'Edit'}</button>`, 'span5')}
        ${ctx.homework()}</div>
        <div class="under"><button class="link" data-act="showhist">${showHistory ? 'Hide history' : 'History'}</button><button class="link" data-act="showmiss">${showMiss ? 'Hide mistake log' : `Mistake log${due ? ` · ${due} to review` : ''}`}</button></div>
        ${showHistory ? `<div class="grid">${history()}</div>` : ''}
        ${showMiss ? `<div class="grid">${mistakeCard()}</div>` : ''}`;
    };
    setInterval(() => {
      const el = document.querySelector('#stotal');
      if (!S.study) return;
      const day = ymd(new Date());
      document.title = `${clock(secs(day))} · ${S.study.sub}`;
      if (!el) return;
      const bar = document.querySelector('#sgoal'); if (bar) bar.style.width = `${Math.min(100, (secs(day) / (S.studyGoal * 3600)) * 100)}%`;
      el.textContent = clock(secs(day));
      document.querySelectorAll('.subj.on b').forEach(b => { b.textContent = clock(secs(day, b.dataset.sub)); });
    }, 1000);

    /* ---------- mistake log ---------- */
    const dueMistakes = () => S.mistakes.filter(m => m.step < GAPS.length && m.next <= ymd(now0));
    let showAll = false;
    const mistakeCard = () => {
      const due = dueMistakes(), rest = S.mistakes.filter(m => !due.includes(m));
      const row = (m, isDue) => `<li class="miss"><div><h3>${esc(m.q)}</h3><p class="muted">${esc(m.sub || 'Study')} · ${m.step >= GAPS.length ? 'mastered' : isDue ? 'try it again without looking' : `back ${short(m.next)}`}</p>
          ${m.fix ? `<details><summary>Show the fix</summary><p>${esc(m.fix)}</p></details>` : ''}</div>
          ${isDue ? `<button class="btn dark" data-act="gotit" data-v="${esc(m.id)}">Got it</button><button class="btn" data-act="again" data-v="${esc(m.id)}">Again</button>` : ''}${x('delmiss', m.id, m.q)}</li>`;
      return card('Mistake log', due.length ? `${due.length} to review today` : 'comes back after 1, 3, 7 and 21 days', `
        <ul class="list">${due.map(m => row(m, true)).join('')}${showAll ? rest.map(m => row(m, false)).join('') : ''}</ul>
        ${rest.length ? `<button class="link" data-act="allmiss">${showAll ? 'Hide' : `Show the other ${rest.length}`}</button>` : ''}
        <form class="row" data-form="miss"><input name="sub" list="subjects" placeholder="Subject" aria-label="Subject" maxlength="24" class="narrow">${datalist()}<input name="q" placeholder="What did you get wrong?" aria-label="The mistake" required maxlength="140"><input name="fix" placeholder="The right way" aria-label="The fix" maxlength="200"><button class="btn dark">Add</button></form>`, 'span12');
    };

    /* ---------- exams and applications ---------- */
    const LAMP = ['Weak', 'Okay', 'Solid'];
    const upcoming = () => S.exams.filter(e => left(e.d) >= 0).sort((a, b) => a.d.localeCompare(b.d));
    const nextTopic = e => e.topics.find(t => t.l === 0) || e.topics.find(t => t.l === 1);
    const chart = e => {
      if (!e.scores.length) return '';
      const vals = e.scores.map(s => s.v), top = Math.max(...vals, e.target || 0) || 1;
      const pt = (v, i) => `${vals.length === 1 ? 100 : (i / (vals.length - 1)) * 200},${50 - (v / top) * 46}`;
      const last = vals[vals.length - 1];
      return `<div class="scores"><svg viewBox="-4 0 208 54" preserveAspectRatio="none" aria-hidden="true">${e.target ? `<line x1="0" x2="200" y1="${50 - (e.target / top) * 46}" y2="${50 - (e.target / top) * 46}"/>` : ''}<polyline points="${vals.map(pt).join(' ')}${vals.length === 1 ? ` 104,${50 - (vals[0] / top) * 46}` : ''}"/></svg>
        <p class="muted">Last ${last}${e.target ? ` · target ${e.target}${last >= e.target ? ', reached' : ''}` : ''}</p></div>`;
    };
    /* ---------- goal board: one picture card per goal or exam; tap to open ---------- */
    let adding = '', renaming = '', open = '';
    const kids = id => S.map.filter(g => g.p === id);
    const roots = () => S.map.filter(g => !g.p || !S.map.some(o => o.id === g.p));
    const leaves = g => { const k = kids(g.id); return k.length ? k.flatMap(leaves) : [g]; };
    const focusNext = () => setTimeout(() => (document.querySelector('.sheet [data-form="rename"] input') || document.querySelector('.sheet li form input') || document.querySelector('.sheet form input'))?.focus());
    (S.goals || []).splice(0).forEach(g => S.map.push({ id: `old-${g.t}`, p: '', t: `${g.t} (${g.v}/${g.of})`, done: g.v >= g.of })); // old step counters
    const itemOf = id => S.map.find(g => g.id === id) || S.exams.find(e => e.id === id);
    const art = o => {
      if (o.img) return `<img src="${esc(o.img)}" alt="">`;
      const p = Art.photos, list = [p.hike, p.sea, p.lanterns, p.sunset, p.provence, () => Art.thumb('blossom'), () => Art.thumb('autumn'), () => Art.thumb('lake'), () => Art.thumb('winter')];
      // Start from a hash of the id, then step past drawings an earlier card already uses.
      const taken = new Set();
      for (const other of [...roots(), ...S.exams]) {
        let n = [...other.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % list.length;
        while (taken.has(n)) n = (n + 1) % list.length;
        if (other.id === o.id) return list[n]();
        taken.add(n);
        if (taken.size === list.length) taken.clear();
      }
      return list[0]();
    };
    const btn = (act, id, label, glyph) => `<button class="x" data-act="${act}" data-v="${esc(id)}" aria-label="${esc(label)}">${glyph}</button>`;
    const addForm = (p, hint) => `<form class="node-form" data-form="node" data-p="${esc(p)}"><input name="t" placeholder="${esc(hint)}" aria-label="${esc(hint)}" required maxlength="70"><button class="btn dark">Add</button></form>`;
    const name = g => renaming === g.id ? `<form data-form="rename" data-id="${esc(g.id)}"><input name="t" aria-label="Goal name" required maxlength="70" value="${esc(g.t)}"></form>`
      : `<button class="node-t" data-act="rename" data-v="${esc(g.id)}" title="Rename">${esc(g.t)}</button>`;
    const percent = g => { const all = leaves(g); return Math.round((all.filter(l => l.done).length / all.length) * 100); };
    const line = g => `<div class="node ${percent(g) === 100 ? 'done' : ''}">
        ${kids(g.id).length ? `<span class="pct">${percent(g)}%</span>` : `<button class="check" data-act="nodedone" data-v="${esc(g.id)}" aria-pressed="${!!g.done}" aria-label="Done: ${esc(g.t)}">${I('<path d="M5 12.500l4.500 4.500L19 7.500"/>')}</button>`}
        ${name(g)}${btn('nodeadd', g.id, `Add a step under ${g.t}`, '+')}${btn('nodedel', g.id, `Delete ${g.t}`, '×')}</div>`;
    const steps = (g, depth) => {
      const k = kids(g.id), more = depth && adding === g.id;
      return k.length || more ? `<ul>${k.map(c => `<li>${line(c)}${steps(c, depth + 1)}</li>`).join('')}${more ? `<li>${addForm(g.id, 'A smaller step')}</li>` : ''}</ul>` : '';
    };
    const goalBody = g => `<div class="node">${kids(g.id).length ? `<span class="pct">${percent(g)}%</span>` : `<button class="check" data-act="nodedone" data-v="${esc(g.id)}" aria-pressed="${!!g.done}" aria-label="Done: ${esc(g.t)}">${I('<path d="M5 12.500l4.500 4.500L19 7.500"/>')}</button>`}${name(g)}</div>
      ${steps(g, 0)}${addForm(g.id, 'Add a step')}`;
    const examBody = e => `<div class="node"><b class="node-t">${esc(e.t)}</b></div><p class="muted">${short(e.d)} · ${until(e.d)}</p>
      <div class="pills">${e.topics.map((c, j) => `<button class="btn unit l${c.l}" data-act="lamp" data-v="${esc(e.id)}" data-i="${j}" title="Tap to change">${esc(c.n)} · ${LAMP[c.l]}</button>`).join('')}</div>${chart(e)}
      <form class="node-form" data-form="topic" data-id="${esc(e.id)}"><input name="n" placeholder="Add a topic or document" aria-label="Topic or document" required maxlength="40"><button class="btn">Add</button></form>
      <form class="node-form" data-form="score" data-id="${esc(e.id)}"><input name="v" type="number" step="any" min="0" placeholder="Practice score" aria-label="Practice score" required><button class="btn">Log</button></form>`;
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
    const linkBox = o => `${o.links?.length ? `<ul class="links">${o.links.map((u, j) => `<li><a class="link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host(u))}</a><button class="x" data-act="dellink" data-v="${esc(o.id)}" data-i="${j}" aria-label="Remove link to ${esc(host(u))}">×</button></li>`).join('')}</ul>` : ''}
      <form class="node-form" data-form="link" data-id="${esc(o.id)}"><input name="u" inputmode="url" placeholder="Paste a link" aria-label="Link" required maxlength="500"><button class="btn">Link</button></form>`;
    const sheet = () => {
      const o = itemOf(open);
      if (!o) return '';
      const exam = !!o.topics;
      return `<div class="shade" data-act="pinclose"></div><div class="sheet" role="dialog" aria-label="${esc(o.t)}">
        <div class="pic">${art(o)}</div>
        <div class="row between"><div class="row"><button class="link" data-act="pinphoto" data-v="${esc(o.id)}">Change photo</button>${o.img ? `<button class="link" data-act="pinplain" data-v="${esc(o.id)}">Use drawing</button>` : ''}</div><div class="row"><button class="btn ${o.pin ? 'dark' : ''}" data-act="pintop" data-v="${esc(o.id)}" aria-pressed="${!!o.pin}">${o.pin ? 'Pinned' : 'Pin'}</button>${btn('pinclose', '', 'Close', '×')}</div></div>
        ${exam ? examBody(o) : goalBody(o)}
        ${linkBox(o)}
        <button class="link" data-act="${exam ? 'delexam' : 'nodedel'}" data-v="${esc(o.id)}">Remove from board</button></div>`;
    };
    const card2 = (o, main) => {
      const exam = !!o.topics, over = exam && left(o.d) < 0, pct = exam ? 0 : percent(o);
      const next = exam ? nextTopic(o)?.n : leaves(o).find(l => !l.done && l.id !== o.id)?.t;
      const info = exam ? short(o.d) : kids(o.id).length ? `${pct}%` : o.done ? 'done ✓' : '';
      const links = o.links?.length ? `${o.links.length} link${o.links.length > 1 ? 's' : ''}` : '';
      return `<button class="gcard ${main ? 'main' : ''} ${over || pct === 100 ? 'done' : ''}" data-act="pinopen" data-v="${esc(o.id)}">
        <span class="pic">${art(o)}${exam && !over ? `<em>${until(o.d)}</em>` : ''}</span>
        <span class="info"><b>${esc(o.t)}</b>${!exam && kids(o.id).length ? `<i class="bar"><i style="width:${pct}%"></i></i>` : ''}
        <small>${o.pin ? '📌 ' : ''}${[info, next && `Next: ${esc(next)}`, links].filter(Boolean).join(' · ')}</small></span></button>`;
    };
    const board = () => {
      const all = [...roots(), ...upcoming(), ...S.exams.filter(e => left(e.d) < 0)];
      const list = [...all.filter(o => o.pin), ...all.filter(o => !o.pin)];
      const main = list[0]?.pin ? list[0] : roots().find(g => kids(g.id).length); // a pinned card leads, else the goal with steps
      if (main) list.unshift(...list.splice(list.indexOf(main), 1));
      return `<form class="pinbar span12" data-form="pin"><input name="t" placeholder="New goal, e.g. ติดคณะแพทย์ รามาฯ" aria-label="Goal" required maxlength="70"><input name="d" type="date" class="date-in" aria-label="Date, if it has one" title="Date, if it has one"><button class="btn dark">Add</button></form>
        <div class="gboard span12">${list.map(o => card2(o, o === main)).join('') || '<p class="muted">Add your first goal.</p>'}</div>${sheet()}`;
    };

    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && document.querySelector('.sheet')) { open = adding = renaming = ''; commit(); } });
    // Own photo, shrunk so that backups and sync stay small.
    const choosePhoto = id => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
      input.onchange = async () => {
        try {
          const bmp = await createImageBitmap(input.files[0]), k = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
          const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
          c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
          const o = itemOf(id);
          if (o) { o.img = c.toDataURL('image/jpeg', .72); commit(); }
        } catch { toast('Could not read that picture.'); }
      };
      input.click();
    };

    /* ---------- portfolio evidence ---------- */
    let prefill = '';
    const portfolioCard = () => card('Portfolio log', S.portfolio.length ? `${S.portfolio.length} saved` : 'write it down while you still remember', `
      <ul class="list">${S.portfolio.map(p => `<li class="miss"><div><h3>${esc(p.t)}</h3><p class="muted">${esc([p.role, p.result, short(p.d)].filter(Boolean).join(' · '))}</p>${/^https:\/\//.test(p.link) ? `<a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">Proof ↗</a>` : ''}</div>${x('delport', p.id, p.t)}</li>`).join('')}</ul>
      <form class="row" data-form="port"><input name="t" placeholder="Activity or award" aria-label="Activity" required maxlength="80" value="${esc(prefill)}"><input name="role" placeholder="Your role" aria-label="Your role" maxlength="40"><input name="result" placeholder="Result or number" aria-label="Result" maxlength="80"><input name="link" type="url" placeholder="Proof link" aria-label="Proof link"><button class="btn dark">Save</button></form>
      ${S.portfolio.length ? '<button class="btn" data-act="copyport">Copy all</button>' : ''}`, 'span12');

    /* ---------- weekly review ---------- */
    const weekCard = () => {
      const k = ymd(monday()), w = S.weekly[k] || {};
      const focus = S.focusLog.filter(f => thisWeek(f.d)).reduce((a, f) => a + f.m, 0);
      let habits = S.habits.filter(h => h.on).length;
      for (let d = monday(); d < now0; d = add(d, 1)) habits += S.history?.[iso(d)]?.[2] || 0;
      const spent = S.tx.filter(t => thisWeek(t.d)).reduce((a, t) => a + t.a, 0);
      const slipped = ctx.allHomework().filter(h => h.d && left(h.d) < 0 && !S.hwDone[h.id] && h.group !== 'check');
      const ahead = ctx.allHomework().filter(h => h.d && left(h.d) >= 0 && left(h.d) <= 7 && !S.hwDone[h.id]);
      return card('This week · 振り返り', `from ${short(k)}`, `<p class="daylog"><span>⏱ ${dur(focus)} focus</span><span>🌸 ${habits} habit ticks</span><span>💴 ${money(spent)} spent</span><span>📚 ${ahead.length} due in 7 days</span>${slipped.length ? `<span>⚠ ${slipped.length} overdue</span>` : ''}</p>
        <div class="week-q"><label>One win<textarea data-week="win" data-k="${k}" rows="2">${esc(w.win || '')}</textarea></label>
        <label>Top three for next week<textarea data-week="next" data-k="${k}" rows="3">${esc(w.next || '')}</textarea></label></div>`, 'span12');
    };

    /* ---------- backup ---------- */
    const backupCard = () => {
      const ago = S.backupAt ? Math.round((now0 - at(S.backupAt)) / DAY) : null;
      return card('Backup and move', ago === null ? 'no backup yet' : ago ? `last backup ${ago} day${ago > 1 ? 's' : ''} ago` : 'backed up today', `<p class="muted">Save a file here, then load it on your other device. Loading adds what is missing and keeps what you have, so something you deleted can come back.</p>
        <div class="pills"><button class="btn dark" data-act="export">Save a backup file</button><label class="btn">Load a backup<input type="file" id="restore" accept=".json,application/json" hidden></label></div>`, 'span12');
    };
    function merge(mine, theirs, key = '') {
      if (Array.isArray(mine) && Array.isArray(theirs)) {
        if (key === 'budget') return mine.map((b, i) => [b[0], Math.max(b[1], theirs[i]?.[1] || 0), b[2]]);
        if (key === 'week') return mine;
        const id = v => (v && typeof v === 'object' && !Array.isArray(v) ? v.id || v.t && `${v.t}|${v.s || ''}|${v.d || ''}` : '') || JSON.stringify(v);
        const seen = new Set(mine.map(id));
        return [...mine, ...theirs.filter(v => !seen.has(id(v)))];
      }
      if (mine && theirs && typeof mine === 'object' && typeof theirs === 'object') {
        const out = { ...mine };
        for (const k of Object.keys(theirs)) out[k] = k in out ? merge(out[k], theirs[k], k) : theirs[k];
        return out;
      }
      return mine === '' || mine === undefined || mine === null ? theirs : mine;
    }
    function restore(text) {
      let file;
      try { file = JSON.parse(text); } catch { return toast('That file is not a Bloom backup.'); }
      if (file?.app !== 'bloom' || !file.data?.habits) return toast('That file is not a Bloom backup.');
      const keep = { day: S.day, weekOf: S.weekOf, timer: S.timer };
      const data = { ...file.data };
      if (data.day !== S.day) Object.assign(data, { water: 0, sleep: 0, steps: 0, habits: data.habits.map(h => ({ ...h, on: false })) });
      for (const k of ['water', 'sleep', 'steps', 'points', 'saved']) data[k] = S[k] = Math.max(+S[k] || 0, +data[k] || 0);
      const on = new Set(data.habits.filter(h => h.on).map(h => h.t));
      Object.assign(S, merge({ ...S }, data), keep);
      S.habits.forEach(h => { if (on.has(h.t)) h.on = true; });
      commit();
      toast('Backup loaded.');
    }

    /* ---------- quick capture + search ---------- */
    const KINDS = { todo: 'To-do', hw: 'Homework', event: 'Event', spend: 'Spending' };
    const say = p => `${KINDS[p.kind]}: ${p.title}${p.kind === 'spend' ? ` · ${money(p.amount)}` : p.date ? ` · ${short(p.date)}` : ''}${p.kind === 'event' && p.time ? ` ${p.time}` : ''}`;
    const index = () => [
      ...ctx.allHomework().map(h => ['Homework', `${h.title} ${h.cls || ''}`, h.d, 'Study']),
      ...S.todos.map(t => ['To-do', t.t, '', 'Today']),
      ...Object.entries(S.events).flatMap(([k, list]) => { const [y, m, d] = k.split('-'); return list.map(p => ['Calendar', p.t || p, `${y}-${pad(m)}-${pad(d)}`, 'Calendar']); }),
      ...(window.GCAL || []).map(g => ['Google', g.t, g.d, 'Calendar']),
      ...ctx.competitions().map(e => ['Event', e.title, e.d, 'Events']),
      ...S.mistakes.map(m => ['Mistake', `${m.sub} ${m.q} ${m.fix}`, '', 'Study']),
      ...S.exams.map(e => ['Exam', e.t, e.d, 'Goals']),
      ...S.map.map(g => ['Goal', g.t, '', 'Goals']),
      ...S.portfolio.map(p => ['Portfolio', `${p.t} ${p.role} ${p.result}`, p.d, 'Events']),
      ...S.tx.map(t => ['Spending', `${t.t} ${t.a}`, t.d, 'Finances']),
      ...Object.entries(S.notes).filter(([, v]) => v).map(([, v]) => ['Note', v, '', 'Today']),
    ];
    const results = q => {
      const s = q.trim().toLowerCase();
      if (s.length < 2) return '';
      return index().filter(r => r[1].toLowerCase().includes(s)).slice(0, 8).map(([type, text, d, page]) => `<li><button type="button" class="link" data-page="${page}" data-d="${d || ''}"><small>${type}</small> ${esc(text.slice(0, 70))}${d ? ` <small>${short(d)}</small>` : ''}</button></li>`).join('');
    };
    function capture() {
      if (document.querySelector('dialog[open]')) return;
      const el = document.createElement('dialog');
      el.className = 'evsheet glass capture';
      el.innerHTML = `<form data-form="capture"><h2>Quick add or search</h2>
        <input name="t" autocomplete="off" aria-label="Quick add or search" placeholder="math hw fri · ข้าว 60 บาท · นัดหมอฟัน พรุ่งนี้ 15:00" maxlength="120" autofocus>
        <p class="preview muted" aria-live="polite"></p>
        <div class="pills">${[['', 'Auto'], ...Object.entries(KINDS)].map(([k, n], i) => `<label class="pick"><input type="radio" name="kind" value="${k}" ${i ? '' : 'checked'}><span>${n}</span></label>`).join('')}</div>
        <ul class="list found"></ul>
        <div class="row"><button type="button" class="btn" data-x="close">Close</button><button class="btn dark">Save</button></div></form>`;
      const form = el.firstElementChild;
      el.addEventListener('input', () => {
        const q = form.elements.t.value, p = q.trim() && parse(q);
        if (p && form.elements.kind.value) p.kind = form.elements.kind.value;
        el.querySelector('.preview').textContent = p ? say(p) : '';
        el.querySelector('.found').innerHTML = results(q);
      });
      el.addEventListener('click', e => {
        const hit = e.target.closest('[data-page]');
        if (hit) { el.close(); ctx.open(hit.dataset.page, hit.dataset.d); }
        else if (e.target.dataset.x || e.target === el) el.close();
      });
      el.addEventListener('close', () => el.remove());
      document.body.append(el);
      el.showModal();
    }
    function save(f, form) {
      const p = parse(f.t || '');
      if (!f.t?.trim()) return;
      if (f.kind) p.kind = f.kind;
      if (p.kind === 'spend') {
        if (!p.amount) p.amount = +(p.title.match(/\d+/)?.[0] || 0);
        if (!p.amount) return toast('Add an amount, e.g. ข้าว 60 บาท');
        const name = /ข้าว|อาหาร|น้ำ|ชา|กาแฟ|ขนม|food|lunch|dinner|coffee|tea|snack/i.test(p.title) ? 'Food' : /รถ|bts|mrt|แท็กซี่|grab|bus|taxi|train/i.test(p.title) ? 'Transport' : 'Other';
        const c = Math.max(0, S.budget.findIndex(b => b[0] === name));
        S.budget[c][1] += p.amount;
        S.tx.unshift({ d: p.date || ymd(new Date()), c, a: p.amount, t: p.title });
      } else if (p.kind === 'hw') S.homework.push({ id: 'mine-' + Date.now(), title: p.title, cls: '', d: p.date, mine: true });
      else if (p.kind === 'event') {
        const d = p.date ? at(p.date) : new Date();
        const end = p.time && (+p.time.slice(0, 2) < 23 ? pad(+p.time.slice(0, 2) + 1) + p.time.slice(2) : '23:59');
        (S.events[iso(d)] ||= []).push(p.time ? { t: p.title, s: p.time, e: end, c: 'fuji' } : { t: p.title, c: 'fuji' });
      } else S.todos.push({ t: p.date ? `${p.title} · ${short(p.date)}` : p.title, done: false });
      toast('Saved · ' + say(p));
      form.closest('dialog')?.close();
    }
    const fab = Object.assign(document.createElement('button'), { className: 'fab', innerHTML: I('<path d="M12 5v14M5 12h14"/>'), ariaLabel: 'Quick add or search', title: 'Quick add or search (⌘K)' });
    fab.dataset.act = 'capture';
    document.body.append(fab);

    /* ---------- events ---------- */
    const examOf = id => S.exams.find(e => e.id === id);
    const mistake = id => S.mistakes.find(m => m.id === id);
    const drop = (k, id) => { S[k] = S[k].filter(v => v.id !== id); };
    document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); capture(); } });
    document.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.studygoal !== undefined && +t.value) { S.studyGoal = Math.max(1, Math.min(16, +t.value)); ctx.save(); }
      if (t.dataset.studyblock !== undefined) { S.block.study = t.checked; ctx.save(); }
      if (t.dataset.week) { (S.weekly[t.dataset.k] ||= {})[t.dataset.week] = t.value; ctx.save(); }
    });
    document.addEventListener('change', async e => { if (e.target.id === 'restore' && e.target.files[0]) restore(await e.target.files[0].text()); });

    const acts = {
      capture: () => { capture(); return false; },
      study: d => { endStudy(); delete S.timer; S.study = { sub: d.v, start: Date.now() }; if (S.block.study !== false) ctx.block(true); awake(); },
      studystop: () => { endStudy(); ctx.block(false); awake(); document.title = '2027 Bloom'; },
      showhist: () => { showHistory = !showHistory; },
      showmiss: () => { showMiss = !showMiss; },
      editsubs: () => { editSubs = !editSubs; },
      delsub: d => { if (S.study?.sub === S.subjects[d.i].n) { endStudy(); ctx.block(false); } S.subjects.splice(d.i, 1); },
      gotit: d => { const m = mistake(d.v); m.step++; m.next = ymd(add(now0, GAPS[m.step] || 0)); S.points += 5; },
      again: d => { const m = mistake(d.v); m.step = 0; m.next = ymd(add(now0, GAPS[0])); },
      delmiss: d => drop('mistakes', d.v), allmiss: () => { showAll = !showAll; },
      pinopen: d => { open = d.v; adding = renaming = ''; },
      pinclose: () => { open = adding = renaming = ''; },
      pinphoto: d => { choosePhoto(d.v); return false; },
      pinplain: d => { delete itemOf(d.v).img; },
      pintop: d => { const o = itemOf(d.v); o.pin = !o.pin; },
      dellink: d => { itemOf(d.v).links.splice(d.i, 1); },
      lamp: d => { const t = examOf(d.v).topics[d.i]; t.l = (t.l + 1) % 3; },
      delexam: d => {
        if (!confirm('Remove this exam, its topics and scores?')) return false;
        drop('exams', d.v);
        for (const k of Object.keys(S.events)) { S.events[k] = S.events[k].filter(p => p.x !== d.v); if (!S.events[k].length) delete S.events[k]; }
      },
      delport: d => drop('portfolio', d.v),
      nodeadd: d => { adding = adding === d.v ? '' : d.v; renaming = ''; focusNext(); },
      rename: d => { renaming = d.v; adding = ''; focusNext(); },
      nodedone: d => { const g = S.map.find(x => x.id === d.v); g.done = !g.done; if (g.done) S.points += 10; },
      nodedel: d => {
        const gone = new Set([d.v]);
        for (let n = 0; n !== gone.size;) { n = gone.size; S.map.forEach(g => { if (gone.has(g.p)) gone.add(g.id); }); }
        if (gone.size > 1 && !confirm(`Delete this goal and the ${gone.size - 1} under it?`)) return false;
        S.map = S.map.filter(g => !gone.has(g.id));
      },
      toport: d => { prefill = ctx.competitions().find(e => e.id === d.v)?.title || ''; ctx.open('Events'); setTimeout(() => document.querySelector('[data-form="port"] input[name="role"]')?.focus()); return false; },
      copyport: () => {
        const text = S.portfolio.map(p => [p.t, p.role && `Role: ${p.role}`, p.result && `Result: ${p.result}`, `Date: ${p.d}`, p.link].filter(Boolean).join('\n')).join('\n\n');
        navigator.clipboard.writeText(text).then(() => toast('Copied.'), () => toast('Could not copy here.'));
        return false;
      },
      export: () => {
        S.backupAt = ymd(now0);
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'bloom', at: new Date().toISOString(), data: S })], { type: 'application/json' })), download: `bloom-backup-${S.backupAt}.json` });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    };
    const forms = {
      capture: save,
      node: (f, form) => { if (!f.t.trim()) return; S.map.push({ id: uid(), p: form.dataset.p, t: f.t.trim(), done: false }); if (form.dataset.p) focusNext(); },
      rename: (f, form) => { const g = S.map.find(x => x.id === form.dataset.id); if (g && f.t.trim()) g.t = f.t.trim(); renaming = ''; },
      subject: f => { const n = f.n.trim(); if (n && !S.subjects.some(x => x.n === n)) S.subjects.push({ n, c: SPARE[S.subjects.length % SPARE.length] }); },
      miss: f => S.mistakes.unshift({ id: uid(), sub: f.sub.trim(), q: f.q, fix: f.fix, step: 0, next: ymd(add(now0, GAPS[0])) }),
      link: (f, form) => {
        const raw = f.u.trim(), o = itemOf(form.dataset.id);
        let u; try { u = new URL(/^[a-z]+:/i.test(raw) ? raw : `https://${raw}`); } catch { u = null; }
        if (!o || !/^https?:$/.test(u?.protocol) || !u.hostname.includes('.')) { toast('That does not look like a link.'); return; }
        (o.links ||= []).push(u.href);
      },
      pin: f => {
        const t = f.t.trim(), id = uid();
        if (!t) return;
        if (!f.d) { S.map.push({ id, p: '', t, done: false }); return; }
        S.exams.push({ id, t, d: f.d, target: 0, topics: [], scores: [] });
        (S.events[iso(at(f.d))] ||= []).push({ t, c: 'sunset', x: id });
      },
      topic: (f, form) => examOf(form.dataset.id).topics.push({ n: f.n, l: 0 }),
      score: (f, form) => examOf(form.dataset.id).scores.push({ d: ymd(now0), v: +f.v }),
      port: f => { S.portfolio.unshift({ id: uid(), t: f.t, role: f.role, result: f.result, link: f.link, d: ymd(now0) }); prefill = ''; },
    };

    return {
      acts, forms, studyView, board, mistakeCard, portfolioCard, weekCard, backupCard,
      studied: () => clock(secs(ymd(new Date()))),
      dayItems: () => {
        const e = upcoming()[0], due = dueMistakes().length, t = e && nextTopic(e);
        return `${e ? `<li><button class="link" data-act="home" data-go="Goals">🎯 ${esc(e.t)}${t ? ` · next: ${esc(t.n)}` : ''}</button><span class="due ${left(e.d) <= 7 ? 'soon' : ''}">${until(e.d)}</span></li>` : ''}
          ${due ? `<li><button class="link" data-act="home" data-go="Study">✏️ ${due} mistake${due > 1 ? 's' : ''} to review</button></li>` : ''}`;
      },
    };
  };
  window.Extra.parse = parse;
})();
