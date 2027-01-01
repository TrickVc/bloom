// Web version only: your data is stored encrypted (data.enc) and opened here with your password.
(async () => {
  const STORE = 'bloom-lock';
  const b64 = { to: a => btoa(String.fromCharCode(...new Uint8Array(a))), from: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) };
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
  await load('scene.js');
  const box = document.createElement('div');
  box.className = 'lock';
  const show = html => { box.innerHTML = `<div class="glass lock-card"><p lang="ja" class="jp">ようこそ</p><h1>2027 Bloom</h1>${html}</div>`; if (!box.isConnected) document.body.append(box); };
  document.getElementById('scene').innerHTML = Art.mountain(Math.floor(Date.now() / 864e5), 'blossom');

  let file;
  try { const r = await fetch('data.enc', { cache: 'no-cache' }); if (!r.ok) throw 0; file = await r.json(); }
  catch { return show('<p>Your data is not uploaded yet. On the Mac, double-click <b>อัปขึ้นเว็บ.command</b>, then reload.</p>'); }

  const open = async key => {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.from(file.iv) }, key, b64.from(file.data));
    Object.assign(window, JSON.parse(new TextDecoder().decode(plain)));
    box.remove();
    await load('more.js');
    await load('sync.js');
    await load('app.js');
  };
  const derive = async pass => {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64.from(file.salt), iterations: file.rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
  };
  try { // this device already unlocked once
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved?.salt === file.salt) return await open(await crypto.subtle.importKey('raw', b64.from(saved.key), 'AES-GCM', true, ['decrypt']));
  } catch { localStorage.removeItem(STORE); }

  show('<form><input type="password" name="p" autocomplete="current-password" placeholder="Password" aria-label="Password" required><button class="btn dark">Open</button><p class="lock-msg" role="alert"></p></form>');
  box.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = box.querySelector('.lock-msg');
    msg.textContent = 'Opening…';
    let key;
    try { key = await derive(e.target.p.value); await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.from(file.iv) }, key, b64.from(file.data)); }
    catch { msg.textContent = 'That password did not work.'; return; }
    localStorage.setItem(STORE, JSON.stringify({ salt: file.salt, key: b64.to(await crypto.subtle.exportKey('raw', key)) }));
    await open(key);
  });
})();
