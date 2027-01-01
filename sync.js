// Keeps the Mac and the phone the same. The data is encrypted with your Bloom password and kept in a private GitHub repo.
(() => {
  const REPO = 'TrickVc/bloom-sync', FILE = `https://api.github.com/repos/${REPO}/contents/state.enc`;
  const STORE = 'bloom-sync';
  const LOCAL = ['look', 'time', 'scene', 'calView', 'wide', 'timer', 'backupAt', 'imported', 'cal', 'fresh', 'ownSubjects']; // stays on this device
  const COUNTERS = ['points', 'saved', 'water']; // both sides' changes add up

  /* ---------- three-way merge: what each side changed since they last agreed ---------- */
  const canon = v => (v && typeof v === 'object' ? (Array.isArray(v) ? `[${v.map(canon)}]` : `{${Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k]))}}`) : JSON.stringify(v) ?? 'u');
  const same = (a, b) => canon(a) === canon(b);
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const name = v => (plain(v) && (v.id ?? (v.t ?? v.n) !== undefined) ? v.id ?? `${v.t ?? v.n}|${v.s ?? ''}|${v.d ?? ''}|${v.sub ?? ''}` : canon(v));
  const keyed = list => { const seen = {}, out = new Map(); for (const v of list || []) { const n = name(v); out.set(`${n}#${(seen[n] = (seen[n] || 0) + 1)}`, v); } return out; };

  function merge(base, mine, theirs, path = []) {
    if (same(mine, theirs)) return mine;
    if (same(mine, base)) return theirs;
    if (same(theirs, base)) return mine;
    const key = path[path.length - 1];
    if (path.length === 1 && key === 'budget') { // names and limits come from whoever edited them; spending from both adds up
      const shape = l => (l || []).map(b => [b[0], b[2]]);
      const lead = same(shape(mine), shape(base)) ? theirs : mine;
      const find = (list, b, i) => list?.find(x => x[0] === b[0]) ?? (list?.length === lead.length ? list[i] : undefined);
      return lead.map((b, i) => { const was = find(base, b, i)?.[1] ?? 0; return [b[0], Math.max(0, merge(was, find(mine, b, i)?.[1] ?? was, find(theirs, b, i)?.[1] ?? was, ['points'])), b[2]]; });
    }
    if (path[0] === 'history') return plain(mine) ? mergeMap(base, mine, theirs, path) : mine;
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const b = keyed(base), m = keyed(mine), t = keyed(theirs), out = [];
      for (const k of new Set([...m.keys(), ...t.keys()])) {
        const v = !m.has(k) ? (b.has(k) && same(b.get(k), t.get(k)) ? undefined : t.get(k)) // I removed it
          : !t.has(k) ? (b.has(k) && same(b.get(k), m.get(k)) ? undefined : m.get(k)) // they removed it
            : merge(b.get(k), m.get(k), t.get(k), [...path, 'item']);
        if (v !== undefined) out.push(v);
      }
      return out;
    }
    if (plain(mine) && plain(theirs)) return mergeMap(base, mine, theirs, path);
    if (typeof mine === 'number' && typeof theirs === 'number' && (COUNTERS.includes(key) || key === 'n')) return Math.max(0, (base || 0) + (mine - (base || 0)) + (theirs - (base || 0)));
    return mine === undefined ? theirs : mine; // both changed the same thing: this device wins
  }
  function mergeMap(base, mine, theirs, path) {
    const out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const b = base?.[k];
      const v = !(k in mine) ? (b !== undefined && same(b, theirs[k]) ? undefined : theirs[k])
        : !(k in theirs) ? (b !== undefined && same(b, mine[k]) ? undefined : mine[k])
          : merge(b, mine[k], theirs[k], [...path, k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  const shared = s => { const out = JSON.parse(JSON.stringify(s)); LOCAL.forEach(k => delete out[k]); return out; };

  const b64 = { to: a => { let s = ''; new Uint8Array(a).forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }, from: s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)) };

  window.BloomSync = ctx => {
    const { S, esc, card, toast } = ctx;
    const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
    const write = v => localStorage.setItem(STORE, JSON.stringify(v));
    const lockKey = () => { try { return JSON.parse(localStorage.getItem('bloom-lock'))?.key; } catch { return null; } };
    let busy = false, again = false, timer = 0, status = '';

    const key = () => crypto.subtle.importKey('raw', b64.from(lockKey()), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const seal = async data => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return b64.to(new TextEncoder().encode(JSON.stringify({ iv: b64.to(iv), data: b64.to(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(JSON.stringify(data)))) })));
    };
    const unseal = async content => {
      const f = JSON.parse(new TextDecoder().decode(b64.from(content)));
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.from(f.iv) }, await key(), b64.from(f.data))));
    };
    const api = (token, options = {}) => fetch(FILE, { cache: 'no-store', ...options, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });

    // Put the merged result into the running app without replacing the object everything points at.
    function apply(next) {
      for (const k of Object.keys(S)) if (!LOCAL.includes(k) && !(k in next)) delete S[k];
      Object.assign(S, next);
      ctx.changed();
    }

    async function sync(tries = 0) {
      const conf = read();
      if (!conf.token || !lockKey() || !navigator.onLine) return;
      if (busy) { again = true; return; }
      if (document.querySelector('dialog[open], .sheet')) return later(); // do not move things under an open form
      busy = true;
      try {
        const res = await api(conf.token);
        if (res.status === 401 || res.status === 403) throw new Error('GitHub did not accept the token.');
        if (!res.ok && res.status !== 404) throw new Error('GitHub did not answer.');
        const file = res.status === 404 ? null : await res.json();
        let remote = null;
        if (file && !file.content && file.git_url) file.content = (await (await fetch(file.git_url, { headers: { Authorization: `Bearer ${conf.token}` } })).json()).content; // over 1 MB
        if (file) try { remote = await unseal(file.content); } catch { throw new Error('The synced copy uses a different password.'); }
        if (remote) ctx.roll(remote); // yesterday's copy gets the same new-day reset before comparing
        const latest = read(); // another tab may have synced while this one waited
        const base = latest.base || shared(ctx.pristine());
        ctx.roll(base);
        if (remote) {
          const before = shared(S), next = merge(base, before, remote);
          write({ ...latest, base: remote }); // from here on, only what this device changed counts as its own
          if (!same(next, before)) apply(next);
        }
        const out = shared(S);
        if (!remote || !same(out, remote)) {
          const put = await api(conf.token, { method: 'PUT', body: JSON.stringify({ message: 'sync', content: await seal(out), ...(file && { sha: file.sha }) }) });
          if ((put.status === 409 || put.status === 422) && tries < 3) { busy = false; return sync(tries + 1); } // the other device saved first
          if (!put.ok) throw new Error(put.status === 404 || put.status === 403 ? 'The token cannot write to bloom-sync.' : 'Could not save to GitHub.');
        }
        write({ ...read(), base: out, at: Date.now() });
        status = '';
      } catch (e) {
        status = e.message === 'Failed to fetch' || e.message === 'Load failed' ? '' : e.message;
      }
      busy = false;
      if (again) { again = false; later(); }
    }
    const later = (ms = 4000) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
    addEventListener('online', () => later(200));
    document.addEventListener('visibilitychange', () => later(document.hidden ? 0 : 200));
    setInterval(() => { if (!document.hidden) sync(); }, 45000);
    later(500);

    const settingsCard = () => {
      const conf = read();
      if (!lockKey()) return card('Sync between devices', 'web version only', '<p class="muted">Open https://trickvc.github.io/bloom/ to sync. The copy opened from a file on this Mac does not.</p>', 'span12');
      if (conf.token) return card('Sync between devices', conf.at ? `last synced ${new Date(conf.at).toTimeString().slice(0, 5)}` : 'not synced yet', `${status ? `<p role="alert">${esc(status)}</p>` : '<p class="muted">On. Changes go to your other devices by themselves.</p>'}
          <div class="pills"><button class="btn dark" data-act="syncnow">Sync now</button><button class="btn" data-act="syncoff">Turn off</button></div>`, 'span12');
      return card('Sync between devices', 'once on each device', `<p class="muted">Paste a GitHub token that can only read and write the <b>bloom-sync</b> repository. <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Make one ↗</a></p>
          <form class="row" data-form="sync"><input name="token" type="password" autocomplete="off" placeholder="github_pat_…" aria-label="GitHub token" required><button class="btn dark">Turn on</button></form>`, 'span12');
    };

    return {
      settingsCard, later,
      acts: {
        syncnow: () => { sync().then(() => { toast(status || 'Synced.'); ctx.changed(); }); return false; },
        syncoff: () => { localStorage.removeItem(STORE); },
      },
      forms: {
        sync: f => {
          write({ token: f.token.trim() });
          sync().then(() => { toast(status || 'Sync is on.'); ctx.changed(); });
        },
      },
    };
  };
  window.BloomSync.merge = merge;
})();
