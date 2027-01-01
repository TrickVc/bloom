// Hand-drawn SVG art: the main landscape and the small "photos" used on the vision board.
(() => {
  let seed = 7;
  const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
  const poly = (pts, fill, extra = '') => `<polygon points="${pts}" style="fill:${fill}" ${extra}/>`;
  const circ = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill}" ${extra}/>`;

  const pine = (x, y, h, tone = 'var(--pine)') => {
    const w = h * .46;
    let s = `<rect x="${x - h * .025}" y="${y - h * .12}" width="${h * .05}" height="${h * .14}" style="fill:var(--trunk)"/>`;
    for (let i = 0; i < 3; i++) {
      const top = y - h + i * h * .22, base = y - h * .52 + i * h * .21, hw = w * (.3 + i * .11);
      s += poly(`${x},${top} ${x - hw},${base} ${x + hw},${base}`, tone);
      s += poly(`${x},${top} ${x + hw},${base} ${x},${base}`, 'rgba(0,0,30,.16)');
    }
    return s;
  };

  // Flat, rounded bands of cloud as painted in Japanese prints.
  const cloud = (x, y, k) => `<g class="cloud" style="--d:${rnd(40, 70)}s"><g transform="translate(${x} ${y}) scale(${k})" style="fill:var(--cloud)">
    <rect x="-62" y="-8" width="124" height="16" rx="8"/><rect x="-34" y="-20" width="84" height="16" rx="8"/><rect x="-88" y="4" width="92" height="14" rx="7"/><rect x="20" y="4" width="70" height="12" rx="6" opacity=".7"/></g></g>`;

  // A rocky edge between two points.
  const edge = (a, b, n, amp) => Array.from({ length: n - 1 }, (_, i) => {
    const t = (i + 1) / n;
    return [a[0] + (b[0] - a[0]) * t + rnd(-amp, amp), a[1] + (b[1] - a[1]) * t + rnd(-amp, amp)];
  });
  const P = pts => pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');

  // Faceted mountain: lit left face, shaded right face, ribs and a streaked snow cap.
  const massif = (x, y, l, r, base, fill, { snow = .3, light = .16 } = {}) => {
    const top = [x, y], left = [x - l, base], right = [x + r, base], foot = [x + rnd(-.1, .2) * r, base];
    const L = [top, ...edge(top, left, 7, l * .02), left], R = [top, ...edge(top, right, 7, r * .02), right];
    const spine = [top, ...edge(top, foot, 6, (l + r) * .018), foot];
    const all = P([...L, ...[...R].reverse()]);
    let s = poly(all, fill);
    s += poly(P([...L, ...[...spine].reverse()]), `rgba(255,236,240,${light})`);
    s += poly(P([...spine, ...[...R].reverse()]), 'var(--shade)');
    s += `<polygon points="${all}" fill="url(#alpen)"/>`;
    for (let i = 2; i < 6; i++) {
      const lit = i % 2, side = lit ? L : R, a = side[i], b = spine[Math.min(i + 1, spine.length - 1)];
      s += poly(P([a, [a[0] + (b[0] - a[0]) * .8, a[1] + (b[1] - a[1]) * 1.5], [side[i + 1][0], side[i + 1][1]]]), lit ? 'rgba(255,232,232,.13)' : 'var(--shade)');
    }
    if (snow) {
      const n = Math.max(2, Math.round(snow * 7)), a = L[n], b = R[n], m = spine[Math.max(1, Math.round(n * .7))];
      const teeth = (from, to) => Array.from({ length: 6 }, (_, i) => {
        const t = (i + 1) / 7;
        return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + (i % 2 ? -rnd(3, 8) : rnd(8, 18)) * (base - y) / 260];
      });
      const low = teeth(a, m), high = teeth(m, b);
      s += poly(P([...L.slice(0, n + 1), ...low, m, ...high, ...R.slice(0, n + 1).reverse()]), 'var(--snow)');
      s += poly(P([top, ...spine.slice(1, 3), m, ...high, ...R.slice(1, n + 1).reverse()]), 'var(--snowshade)');
    }
    s += `<polygon points="${all}" fill="url(#foot)"/>`;
    return s;
  };
  // One flat silhouette per depth layer: rolling crest plus jagged firs, all a single tone.
  const fir = (x, y, h) => {
    const L = [], R = [];
    for (let i = 1; i <= 5; i++) {
      const w = h * .2 * (i / 5) * rnd(.8, 1.2), ty = y - h + h * i / 5.4;
      L.push([x - w, ty], [x - w * .38, ty - h * .045]);
      R.push([x + w, ty + rnd(-2, 2)], [x + w * .38, ty - h * .045]);
    }
    return 'M' + [[x, y - h], ...L, [x - h * .03, y + 3], [x + h * .03, y + 3], ...R.reverse()].map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
  };
  const ridge = (crest, count, size, tone, depth, tall = () => 1) => {
    const at = x => {
      const i = Math.min(crest.length - 2, Math.floor(x / 200)), k = (x - i * 200) / 200, e = (1 - Math.cos(k * Math.PI)) / 2;
      return crest[i] + (crest[i + 1] - crest[i]) * e;
    };
    let d = 'M-20 877L-20 ' + crest[0];
    for (let x = 0; x <= 1420; x += 20) d += `L${x} ${at(Math.min(1399, x)).toFixed(1)}`;
    d += 'L1420 877Z';
    for (let i = 0; i < count; i++) {
      const x = (i + rnd(0, 1)) * 1400 / count, h = rnd(size[0], size[1]) * tall(x);
      d += fir(x, at(x) + 4, h);
    }
    return `<path class="depth" style="--z:${depth};fill:${tone}" d="${d}"/>`;
  };
  const haze = (y, h, o) => `<rect y="${y}" width="1400" height="${h}" fill="url(#mist)" opacity="${o}"/>`;

  // Seven settings around Mount Fuji, one per day.
  const SCENES = ['forest', 'lake', 'blossom', 'koinobori', 'autumn', 'bamboo', 'winter'];

  const tree = (x, y, k, tones) => {
    let s = `<ellipse cy="2" rx="22" ry="4" fill="#123" opacity=".14"/><path d="M0 2V-30M0 -18l-11 -13M0 -22l12 -14" fill="none" stroke="#6d4f55" stroke-width="4.5" stroke-linecap="round"/>`;
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), d = Math.sqrt(rnd()); s += circ((Math.cos(a) * d * 25).toFixed(1), (-46 + Math.sin(a) * d * 19).toFixed(1), rnd(5, 10).toFixed(1), tones[i % tones.length]); }
    return `<g class="flora" transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
  };
  const grove = (spots, tones) => spots.map(([x, y, k]) => tree(x, y, k, tones)).join('');
  const falling = tones => '<g class="petals">' + Array.from({ length: 34 }, (_, i) => `<ellipse cx="${rnd(0, 1400).toFixed(0)}" cy="${rnd(330, 500).toFixed(0)}" rx="3.6" ry="2.1" fill="${tones[i % tones.length]}" style="animation-delay:-${rnd(0, 7).toFixed(1)}s"/>`).join('') + '</g>';
  const BLOSSOM = ['#f7b8cb', '#ffd3de', '#f29ab8', '#ffe6ec'], AUTUMN = ['#ee9a45', '#d9633f', '#f4bd55', '#b84a3c'];

  const balloon = (x, y, k, a, b, delay) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="balloon" style="animation-delay:-${delay}s">
    <path d="M0 -34C24 -34 30 -8 18 8L7 22H-7L-18 8C-30 -8 -24 -34 0 -34Z" fill="${a}"/><path d="M0 -34C10 -30 13 -6 4 22H-4C-13 -6 -10 -30 0 -34Z" fill="${b}"/>
    <path d="M-7 22l2 9M7 22l-2 9" stroke="#8a6a58" stroke-width="1.2"/><rect x="-6" y="31" width="12" height="9" rx="2.5" fill="#a9735a"/></g></g>`;

  const lake = (sx) => {
    const shore = 'M170 486C330 462 520 476 700 468S1080 462 1240 488S1300 560 1080 580S520 600 300 570S60 504 170 486Z';
    return `<clipPath id="lakeclip"><path d="${shore}"/></clipPath>
      <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky3)"/><stop offset=".5" style="stop-color:var(--sky2)"/><stop offset="1" style="stop-color:var(--sky1)"/></linearGradient>
      <path d="${shore}" fill="url(#water)"/><g clip-path="url(#lakeclip)"><use href="#range" transform="translate(0 624) scale(1 -.36)" opacity=".6"/>
      <ellipse cx="${sx}" cy="512" rx="44" ry="10" style="fill:var(--sun)" opacity=".75"/>
      <path d="M0 470H1400V610H0Z" fill="url(#seigaiha)" opacity=".38"/><g class="shimmer" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8">${Array.from({ length: 22 }, () => `<path d="M${rnd(240, 1160).toFixed(0)} ${rnd(482, 556).toFixed(0)}h${rnd(14, 70).toFixed(0)}"/>`).join('')}</g>
      ${koi(462, 528, .8, '#ff8a4c', '#fff', 0)}${koi(610, 548, .65, '#fff', '#e8503a', 3)}${koi(800, 538, .9, '#f4f0ea', '#e8503a', 5)}${koi(700, 560, .55, '#ffb13d', '#fff', 7)}</g>`;
  };

  // One flower per ticked habit; the first ones sit mid-screen so a phone sees them.
  const SPOTS = [[700, 488], [612, 476], [792, 482], [655, 506], [748, 510], [548, 498], [862, 500], [470, 478], [942, 502], [390, 504], [1040, 500], [318, 482]];
  const bloom = ([x, y], i) => {
    const c = ['#ffb3cb', '#ff93b4', '#ffd0de'][i % 3];
    return `<g transform="translate(${x} ${y})"><g class="bloomer"><ellipse class="glowdot" cy="-26" rx="22" ry="22" fill="${c}"/>
      <path d="M0 4Q-3 -10 0 -24" fill="none" stroke="#6d4f55" stroke-width="3" stroke-linecap="round"/><path d="M-1 -8q-10 -1 -12 -9q10 -1 12 9" fill="#6aa876"/>
      ${[0, 72, 144, 216, 288].map(a => `<path d="M0 -26C-11 -31 -10 -44 -4 -43L0 -39L4 -43C10 -44 11 -31 0 -26Z" fill="${c}" stroke="#fff" stroke-width=".8" transform="rotate(${a} 0 -26)"/>`).join('')}<circle cy="-26" r="3.6" fill="#e4587e"/></g></g>`;
  };

  const lanterns = () => '<g class="lanterns">' + [[330, 300, 1], [455, 372, .7], [600, 250, .55], [830, 338, .8], [1010, 262, .65], [1095, 378, 1.05], [1230, 306, .75], [250, 405, .85], [780, 402, .55], [1330, 396, .9]]
    .map(([x, y, k], i) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="balloon" style="animation-delay:-${i * 1.7}s"><circle r="30" fill="#ffb14e" opacity=".2"/><path d="M-11 -15h22q4 14 -3 28h-16q-7 -14 -3 -28z" fill="#ffc565"/><ellipse cy="9" rx="6" ry="4" fill="#fff3c4"/><path d="M-11 -15h22M-8 13h16" stroke="#c9703a" stroke-width="2"/></g></g>`).join('') + '</g>';

  const torii = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cy="2" rx="46" ry="5" fill="#123" opacity=".16"/>
    <path d="M-27 2L-23 -66M27 2L23 -66" stroke="#d8483a" stroke-width="7.5"/><path d="M-36 -48H36" stroke="#d8483a" stroke-width="6"/><path d="M0 -66V-48" stroke="#d8483a" stroke-width="6"/>
    <path d="M-42 -68Q0 -62 42 -68" fill="none" stroke="#d8483a" stroke-width="7"/><path d="M-48 -78Q0 -69 48 -78" fill="none" stroke="#2f2a44" stroke-width="6" stroke-linecap="round"/><path d="M-27 2l.4 -7M27 2l-.4 -7" stroke="#2f2a44" stroke-width="9"/></g>`;

  const pagoda = (x, y, k) => {
    let s = '<ellipse cy="1" rx="52" ry="5" fill="#000" opacity=".14"/><rect x="-30" y="-8" width="60" height="9" rx="2" fill="#a9a3b5"/>';
    for (let i = 0; i < 5; i++) {
      const w = 40 - i * 5, top = -8 - i * 22;
      s += `<rect x="${-w * .55}" y="${top - 14}" width="${w * 1.1}" height="15" fill="#d8483a"/><rect x="-3.500" y="${top - 12}" width="7" height="11" style="fill:var(--window)"/>
        <path d="M${-w - 8} ${top - 13}Q${-w * .5} ${top - 15} ${-w * .45} ${top - 22}H${w * .45}Q${w * .5} ${top - 15} ${w + 8} ${top - 13}Q0 ${top - 9} ${-w - 8} ${top - 13}Z" fill="#3a3556"/>`;
    }
    return `<g transform="translate(${x} ${y}) scale(${k})">${s}<path d="M0 -118v-30M-6 -128h12M-5 -135h10M-4 -142h8" stroke="#e0a83e" stroke-width="2.6" stroke-linecap="round"/><circle cy="-150" r="3.5" fill="#e0a83e"/></g>`;
  };

  const fuji = () => {
    const body = 'M300 470C470 420 600 300 676 170Q692 158 706 166Q718 156 730 165Q742 160 750 172C826 300 950 420 1125 470Z';
    return `<path d="${body}" style="fill:var(--near)"/><path d="M712 164Q742 160 750 172C826 300 950 420 1125 470H770C752 360 730 260 712 164Z" style="fill:var(--shade)"/>
      <path d="${body}" fill="url(#alpen)"/><clipPath id="fujiclip"><path d="${body}"/></clipPath>
      <g clip-path="url(#fujiclip)"><path d="M560 140H870V300L826 262L806 292L782 246L760 310L736 256L714 282L692 240L668 318L650 262L620 294L604 268L560 320Z" style="fill:var(--snow)"/><path d="M722 140H870V300L826 262L806 292L782 246L760 310L736 256Z" style="fill:var(--snowshade)"/></g>
      <path d="${body}" fill="url(#foot)"/>`;
  };

  const koinobori = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 190V-8" stroke="#7a5a4a" stroke-width="4" stroke-linecap="round"/><circle cy="-12" r="6" fill="#e0a83e"/>
    ${[['#2f3a66', 0, 1], ['#d8483a', 34, .85], ['#4f93c4', 64, .7]].map(([c, dy, k], i) => `<g transform="translate(2 ${dy + 6}) scale(${k})"><g class="koi" style="animation-delay:-${i * .6}s"><path d="M0 -11C30 -20 56 -6 78 -8L96 -18L90 0L98 16L76 7C54 9 30 18 0 11Z" fill="${c}"/><ellipse rx="3" ry="11" fill="#fff"/><circle cx="14" cy="-3" r="5.5" fill="#fff"/><circle cx="14" cy="-3" r="2.6" fill="#222"/><path d="M30 -9q7 9 0 18M44 -8q7 8 0 16M58 -7q6 7 0 14" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/></g></g>`).join('')}</g>`;

  const bamboo = () => '<g class="flora">' + [20, 62, 118, 168, 232, 1168, 1226, 1290, 1340, 1384].map((x, i) => {
    const top = 210 + (i * 67) % 150, tone = ['#5f9a6c', '#7bb37c', '#4d8560'][i % 3];
    let s = `<path d="M${x} 640L${x + (i % 2 ? 9 : -9)} ${top}" stroke="${tone}" stroke-width="${11 + i % 3 * 3}"/>`;
    for (let y = top + 46; y < 620; y += 62) s += `<path d="M${x - 11} ${y}h22" stroke="#e3f0c8" stroke-width="2.4" opacity=".7"/>`;
    for (let n = 0; n < 7; n++) s += `<path d="M0 0q16 -9 38 0q-22 9 -38 0" fill="${tone}" transform="translate(${x} ${top + n * 24}) rotate(${n % 2 ? 22 + n * 5 : 158 - n * 5})"/>`;
    return s;
  }).join('') + '</g>';

  const flowerShape = '<path id="sk" d="' + [0, 72, 144, 216, 288].map(deg => {
    const r = deg * Math.PI / 180, q = ([x, y]) => `${(x * Math.cos(r) - y * Math.sin(r)).toFixed(1)} ${(x * Math.sin(r) + y * Math.cos(r)).toFixed(1)}`;
    return `M0 0C${q([-7, -3])} ${q([-7, -12])} ${q([-2.5, -11])}L${q([0, -8.500])}L${q([2.500, -11])}C${q([7, -12])} ${q([7, -3])} 0 0Z`;
  }).join('') + '"/>';

  // A blossoming branch reaching in from the top right.
  const branch = scene => {
    const tones = scene === 'autumn' ? ['#e4572e', '#f0893c', '#c2362f'] : scene === 'winter' ? ['#e5557a', '#f07f9c', '#fff'] : ['#ffc1d5', '#ff9dbb', '#ffe3ec'];
    const limbs = [[[1440, 20], [1330, 60], [1240, 70], [1130, 128]], [[1330, 52], [1310, 120], [1255, 150], [1228, 232]], [[1252, 72], [1190, 44], [1120, 58], [1068, 40]], [[1440, 150], [1390, 190], [1370, 250], [1300, 292]]];
    let wood = '', bloom = '';
    limbs.forEach(([p, c1, c2, q], n) => {
      wood += `<path d="M${p}C${c1} ${c2} ${q}" stroke-width="${n ? 7 : 12}"/>`;
      for (let t = .18; t <= 1.01; t += .09) {
        const at = j => (1 - t) ** 3 * p[j] + 3 * (1 - t) ** 2 * t * c1[j] + 3 * (1 - t) * t * t * c2[j] + t ** 3 * q[j];
        for (let i = 0; i < 4; i++) bloom += `<use href="#sk" transform="translate(${(at(0) + rnd(-19, 19)).toFixed(0)} ${(at(1) + rnd(-16, 16)).toFixed(0)}) rotate(${rnd(0, 72).toFixed(0)}) scale(${rnd(.7, 1.35).toFixed(2)})" fill="${tones[(i + n) % 3]}"/>`;
        bloom += circ(at(0).toFixed(0), at(1).toFixed(0), 2.2, '#c94f73');
      }
    });
    return `<g class="branch"><g fill="none" stroke="#4a3340" stroke-linecap="round">${wood}</g>${bloom}</g>`;
  };

  const crane = (x, y, k, d) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="crane" style="animation-delay:-${d}s">
    <path class="wing" d="M-2 0Q8 -30 34 -38Q20 -18 14 2Z" fill="#fff"/><path d="M34 -38l-9 5 3 7z" fill="#33304a"/>
    <path d="M-40 -8Q-28 -10 -18 0Q0 -6 18 2L40 0L22 8Q2 14 -14 7Q-26 6 -30 -4Z" fill="#fff"/><path d="M-40 -8l-9 2 9 3z" fill="#e0a83e"/><circle cx="-36" cy="-9" r="3" fill="#d8483a"/><path d="M18 8l30 10M14 10l26 13" stroke="#33304a" stroke-width="1.6" fill="none"/></g></g>`;

  // The bullet train passing under Fuji.
  const train = () => `<path d="M0 468H1400" stroke="#6b6f92" stroke-width="3" opacity=".7"/>${Array.from({ length: 36 }, (_, i) => `<path d="M${i * 40} 469v12" stroke="#6b6f92" stroke-width="3" opacity=".45"/>`).join('')}
    <g class="shinkansen"><g transform="translate(0 452)"><path d="M0 0H150Q186 2 204 15H0Z" fill="#f8fbff"/>${[-156, -312].map(x => `<rect x="${x}" width="152" height="15" rx="3" fill="#f8fbff"/>`).join('')}
    <path d="M-312 10H196" stroke="#2f62b8" stroke-width="2.600"/>${Array.from({ length: 34 }, (_, i) => `<rect x="${-304 + i * 13.500}" y="3" width="8" height="4.500" rx="1.500" style="fill:var(--window)"/>`).join('')}<path d="M160 2q16 2 27 9h-24z" fill="#33415e"/></g></g>`;

  const bridge = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-82 20Q0 -40 82 20" fill="none" stroke="#b8352c" stroke-width="11"/><path d="M-82 2Q0 -60 82 2" fill="none" stroke="#d8483a" stroke-width="4.500"/>
    ${[-74, -50, -25, 0, 25, 50, 74].map(i => { const h = 18 - 30 * (1 - (i / 82) ** 2); return `<path d="M${i} ${h}v-19" stroke="#d8483a" stroke-width="4"/><circle cx="${i}" cy="${h - 21}" r="3.200" fill="#e0a83e"/>`; }).join('')}<path d="M-46 2v30M46 2v30" stroke="#8f2a26" stroke-width="7"/></g>`;

  // Stone lantern.
  const toro = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><circle class="toroglow" cy="-40" r="34" fill="#ffb14e"/><g fill="#9b98ad"><path d="M-14 0h28l-4-8h-20z"/><rect x="-5" y="-30" width="10" height="23"/><path d="M-15 -30h30v-5h-30z"/><rect x="-10" y="-48" width="20" height="14"/><path d="M-22 -47Q-6 -52 0 -64Q6 -52 22 -47Z"/><circle cy="-66" r="4"/></g><rect x="-5" y="-45" width="10" height="9" style="fill:var(--window)"/></g>`;

  const koi = (x, y, k, c, spot, d) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="swim" style="animation-delay:-${d}s"><path d="M-20 0Q-8 -10 10 -7Q22 -4 22 0Q22 4 10 7Q-8 10 -20 0L-32 -9Q-28 0 -32 9Z" fill="${c}"/><ellipse cx="3" cy="-1" rx="7" ry="5" fill="${spot}"/><path d="M4 -7l-6 -7M4 7l-6 7" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="-2.500" r="1.400" fill="#222"/></g></g>`;

  // Little pictures for the scene picker.
  const thumb = name => {
    const sky = { forest: ['#b9b7ee', '#ffd3a0'], lake: ['#9dc8f2', '#f7c2c6'], blossom: ['#c4e1fa', '#ffe6ec'], koinobori: ['#9fd0f2', '#eaf6ff'], autumn: ['#f2b98a', '#ffe3c0'], bamboo: ['#b7dcc4', '#f4f6d8'], winter: ['#9db6dc', '#eef4ff'] }[name] || ['#c0c2ec', '#ffd6a1'];
    const ground = { forest: '#664f88', lake: '#6b93a5', blossom: '#8fae9f', koinobori: '#86b189', autumn: '#b9745c', bamboo: '#6f9f72', winter: '#c3d2ea' }[name] || '#9fc0a0';
    const gate = '<path d="M22 66l1-17M36 66l-1-17M19 53h20" stroke="#d8483a" stroke-width="3" fill="none"/><path d="M16 47q13 4 26 0" stroke="#2f2a44" stroke-width="3.5" fill="none"/>';
    const extra = {
      forest: [84, 98, 110].map(x => poly(`${x},34 ${x - 9},60 ${x + 9},60`, '#443366')).join('') + gate,
      lake: '<ellipse cx="60" cy="62" rx="56" ry="10" fill="#e6f3ff"/>' + gate,
      blossom: gate + [[94, 46], [106, 54], [80, 56]].map(([x, y]) => `<path d="M${x} ${y + 12}v-12" stroke="#6d4f55" stroke-width="2.5"/>` + circ(x, y - 2, 9, '#f7b8cb')).join(''),
      koinobori: '<path d="M88 66V10" stroke="#7a5a4a" stroke-width="2"/>' + [['#2f3a66', 14], ['#d8483a', 24], ['#4f93c4', 34]].map(([c, y]) => `<path d="M89 ${y}q12 -6 22 0l6 -4v10l-6 -4q-10 6 -22 2z" fill="${c}"/>`).join(''),
      autumn: gate + [[92, 48, '#b84a3c'], [106, 56, '#ee9a45'], [78, 58, '#f4bd55']].map(([x, y, c]) => `<path d="M${x} ${y + 10}v-10" stroke="#6d4f55" stroke-width="2.5"/>` + circ(x, y - 2, 9, c)).join(''),
      bamboo: [8, 18, 100, 112].map((x, i) => `<path d="M${x} 72V${10 + i % 2 * 8}" stroke="#4d8560" stroke-width="5" stroke-dasharray="14 2"/>`).join(''),
      winter: gate + Array.from({ length: 16 }, (_, i) => circ((i * 47) % 120, (i * 29) % 46 + 4, 1.4, '#fff')).join(''),
    }[name] || gate;
    return `<svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="t-${name}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".8" stop-color="${sky[1]}"/></linearGradient></defs><rect width="120" height="72" fill="url(#t-${name})"/><circle cx="94" cy="18" r="8" fill="#f4907a" opacity=".85"/><path d="M10 56C34 50 48 32 55 16L60 18L65 16C72 32 88 50 112 56Z" fill="#8b88bb"/><path d="M55 16L60 18L65 16L71 29l-5-3-3 6-4-6-4 5-2-4-4 2z" fill="#fff"/><path d="M0 52Q40 46 64 52T120 50V72H0Z" fill="${ground}"/>${extra}</svg>`;
  };

  function mountain(day = 0, scene = SCENES[day % SCENES.length]) {
    const open = true; // there is always water in front of Fuji
    seed = 11;
    const sx = 800 + (day * 47) % 190, sy = 225 + (day * 23) % 60; // the sun moves a little every day
    let s = `<defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset=".22" style="stop-color:var(--sky2)"/><stop offset=".48" style="stop-color:var(--sky3)"/></linearGradient>
      <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--mist);stop-opacity:0"/><stop offset="1" style="stop-color:var(--mist);stop-opacity:1"/></linearGradient>
      <linearGradient id="alpen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--alpen);stop-opacity:.5"/><stop offset=".65" style="stop-color:var(--alpen);stop-opacity:0"/></linearGradient>
      <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" style="stop-color:var(--mist);stop-opacity:0"/><stop offset="1" style="stop-color:var(--mist);stop-opacity:.55"/></linearGradient>
      <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" style="stop-color:var(--sun);stop-opacity:1"/><stop offset=".3" style="stop-color:var(--sun);stop-opacity:.55"/><stop offset="1" style="stop-color:var(--sun);stop-opacity:0"/></radialGradient>
    <pattern id="seigaiha" width="40" height="20" patternUnits="userSpaceOnUse">${[[0, 20], [40, 20], [20, 10], [0, 0], [40, 0], [20, -10]].sort((a, b) => a[1] - b[1]).map(([x, y]) => [19, 13, 7].map(r => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="1.500"/>`).join('')).join('')}</pattern>
      ${flowerShape}</defs><rect width="1400" height="877" fill="url(#sky)"/>`;
    s += '<g class="stars">' + Array.from({ length: 130 }, () => circ(rnd(0, 1400), rnd(0, 330), rnd(.5, 1.9), '#fff', `class="twinkle" opacity="${rnd(.3, 1)}" style="animation-delay:-${rnd(0, 4)}s"`)).join('') + '</g>';
    s += `<circle class="sun" cx="${sx}" cy="${sy}" r="300" fill="url(#glow)"/>` + circ(sx, sy, 74, 'var(--sun)', 'class="sun"');
    s += '<g class="aurora">' + [['#7ff0c8', 0], ['#8fc4ff', 46], ['#d7a6ff', 88]].map(([c, o], i) => `<path d="M-60 ${190 + o}C200 ${60 + o} 420 ${240 + o} 700 ${130 + o}S1160 ${40 + o} 1460 ${170 + o}" fill="none" stroke="${c}" stroke-width="${46 - i * 8}" stroke-linecap="round" opacity=".5" style="animation-delay:-${i * 3}s"/>`).join('') + '</g>';
    s += '<path class="shoot" d="M1180 70l-80 34" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
    s += '<g class="banks">' + [[180, 250, 260, 34], [520, 275, 210, 26], [1040, 232, 280, 32], [1320, 292, 200, 28], [760, 96, 190, 18]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" style="fill:var(--cloud)" opacity=".55"/>`).join('') + '</g>';
    s += [96, 140].map((r, i) => `<circle class="sun" cx="${sx}" cy="${sy}" r="${r}" fill="none" stroke="#fff" stroke-width="1.5" opacity="${.3 - i * .14}"/>`).join('');
    s += [[500, 62, .9], [570, 200, .62], [935, 108, .85], [1215, 160, .75], [1345, 62, 1.1], [150, 130, .9]].map(([x, y, k]) => cloud((x + day * 131) % 1400, y + (day * 17) % 30 - 15, k)).join('');
    s += crane(770, 112, .9, 0) + crane(842, 84, .62, 1.4) + crane(712, 70, .46, 2.6);
    // back range, pale with distance
    s += '<g id="range"><g class="back-range" opacity=".78">';
    [[40, 318, 150], [215, 350, 140], [395, 330, 165], [1015, 320, 170], [1175, 336, 140], [1315, 296, 170]].forEach(([x, y, w]) => s += massif(x, y, w, w * 1.1, 440, 'var(--far)', { snow: .34, light: .2 }));
    s += '</g>' + haze(315, 125, .5);
    // middle ridges
    [[120, 374, 150], [300, 388, 165], [1105, 380, 160], [1255, 386, 130], [1390, 360, 150]].forEach(([x, y, w]) => s += massif(x, y, w, w, 448, 'var(--mid)', { snow: .22 }));
    s += fuji();
    s += '</g>' + haze(372, 76, .7);
    // receding forest ridges, lighter with distance, regrown each day
    seed = 101 + (day * 7919) % 100003;
    const near = x => Math.max(.45, Math.abs(x - 700) / 520);
    s += ridge([428, 408, 432, 420, 438, 416, 430, 412], 130, [12, 30], 'var(--r1)', .03);
    s += haze(392, 70, .55);
    s += ridge([462, 446, 455, 468, 458, 452, 444, 456], 80, [22, 48], 'var(--r2)', .06);
    s += pagoda(862, 474, .95);
    s += haze(440, 80, .34);
    s += train() + lake(sx);
    s += ridge(open ? [480, 540, 610, 628, 620, 600, 520, 468] : [486, 512, 530, 540, 522, 500, 478, 470], 54, [34, 76], 'var(--r3)', .1, open ? x => near(x) * (x > 300 && x < 1150 ? .25 : 1) : near);
    s += haze(505, 70, .22);
    s += ridge(open ? [516, 576, 630, 650, 644, 620, 552, 504] : [520, 552, 580, 596, 590, 566, 530, 508], 34, [56, 120], 'var(--r4)', .15, x => near(x) * (open && x > 300 && x < 1150 ? .3 : 1.15));
    s += torii(566, 482, 1.05) + bridge(962, 526) + toro(452, 528, .8) + toro(1092, 522, .95);
    if (scene === 'lake') s += [[300, 520], [345, 540], [1160, 535], [660, 552]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="24" ry="7" fill="#6aa876"/><use href="#sk" transform="translate(${x + 5} ${y - 6}) scale(.9)" fill="#ffc1d5"/>`).join('');
    if (scene === 'koinobori') s += koinobori(330, 320) + koinobori(1050, 350);
    if (scene === 'bamboo') s += bamboo();
    if (scene === 'forest' || scene === 'koinobori') s += grove([[300, 500, 1.1], [1090, 496, 1.35], [1250, 520, 1.6], [120, 522, 1.5]], BLOSSOM) + falling(BLOSSOM);
    if (scene === 'blossom' || scene === 'autumn') {
      const tones = scene === 'blossom' ? BLOSSOM : AUTUMN;
      s += grove([[300, 490, 1], [372, 506, 1.25], [1085, 492, 1.55], [1180, 474, .95], [1262, 512, 1.8], [190, 516, 1.9], [62, 500, 1.3]], tones) + falling(tones);
    }
    if (scene === 'lake') s += grove([[238, 520, 1.1], [1196, 524, 1.25]], BLOSSOM) + falling(BLOSSOM);
    s += `<rect y="580" width="1400" height="190" fill="url(#mist)"/><rect y="769" width="1400" height="108" style="fill:var(--mist)"/>`;
    s += '<g id="garden">' + SPOTS.map(bloom).join('') + '</g>' + lanterns();
    s += branch(scene);
    s += '<g class="beams">' + [150, 420, 700, 930, 1180].map((x, i) => `<polygon class="beam" points="${x + 270},-20 ${x + 345 + i * 9},-20 ${x - 20 + i * 9},570 ${x - 130},570" fill="url(#ray)" style="animation-delay:-${i * 2.3}s"/>`).join('') + '</g>';
    s += '<g class="motes">' + Array.from({ length: 26 }, () => circ(rnd(0, 1400), rnd(20, 560), rnd(1.2, 3), '#fff', `class="twinkle" opacity="${rnd(.4, .9)}" style="animation-delay:-${rnd(0, 4)}s"`)).join('') + '</g>';
    s += '<g class="snowfall">' + Array.from({ length: 70 }, () => circ(rnd(0, 1400), rnd(-20, 520), rnd(1, 2.6), '#fff', `opacity="${rnd(.3, .8)}"`)).join('') + '</g>';
    return `<svg viewBox="0 0 1400 877" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${s}</svg>`;
  }

  // Small square illustrations for polaroids.
  const svg = body => `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
  const bg = (id, a, b) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#${id})"/>`;
  const photos = {
    sea: () => svg(bg('p1', '#7cc8ee', '#d8f0fb') + `<path d="M64 14q3 -4 6 0q3 -4 6 0M76 24q2 -3 5 0q3 -3 5 0" fill="none" stroke="#35617a" stroke-width=".8"/><path d="M0 56q12 -3 24 0t24 0t24 0t28 0M10 66q12 -3 24 0t24 0" fill="none" stroke="#fff" stroke-width=".7" opacity=".6"/><g fill="#fff"><ellipse cx="26" cy="20" rx="13" ry="4.500"/><circle cx="24" cy="17" r="6"/></g>
      <rect y="46" width="100" height="34" fill="#35b0c4"/><path d="M0 72q30 -8 60 2t40 0v26H0z" fill="#f3d9a8"/>
      ${[[42, 56], [66, 50], [87, 58]].map(([x, y]) => `<path d="M${x} ${y}v-18l11 16z" fill="#f4b942"/><path d="M${x} ${y}v-15l-8 13z" fill="#e8715f"/><path d="M${x - 9} ${y}h22l-5 5h-12z" fill="#7a4a3a"/>`).join('')}
      <path d="M8 76a15 13 0 0 1 30 -3z" fill="#e8715f"/><path d="M18 62l7 27" stroke="#fff" stroke-width="1.600"/>`),
    hike: () => svg(bg('p2', '#d9c3e4', '#ffe3cf') + `<polygon points="-10,75 25,30 60,75" fill="#b9a4cd"/><polygon points="20,78 63,13 105,78" fill="#9c93bd"/><polygon points="63,13 50,33 57,31 62,38 69,30 77,34" fill="#fff"/>
      <rect y="72" width="100" height="28" fill="#b9cfa4"/><path d="M38 72q12 -10 6 -18t14 -20" fill="none" stroke="#fff" stroke-width="1.200" stroke-dasharray="1 3"/>
      <circle cx="49" cy="46" r="4" fill="#f6cfae"/><rect x="45" y="49" width="8" height="11" rx="3" fill="#24304f"/>
      ${[[14, 88, 18], [26, 85, 14], [44, 92, 22], [56, 86, 15], [82, 90, 20]].map(([x, y, h]) => pine(x, y, h, '#4d7c68')).join('')}`),
    provence: () => svg(bg('p3', '#8f6fb5', '#ffc58f') + `<circle cx="72" cy="47" r="12" fill="#ffe9a8"/>
      ${[[24, 26, 9], [50, 14, 6], [76, 30, 8]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * .8}" ry="${r}" fill="#e98a7b"/><ellipse cx="${x}" cy="${y}" rx="${r * .3}" ry="${r}" fill="#8fc3e0"/><rect x="${x - 2}" y="${y + r + 3}" width="4" height="3" fill="#6b4438"/>`).join('')}
      <path d="M0 60q30 -12 55 0t45 -4v44H0z" fill="#b274a8"/><path d="M0 72q40 -8 100 0v28H0z" fill="#7b4f98"/>
      <g stroke="#b98fd0" stroke-width="2.400" stroke-dasharray="1 3" stroke-linecap="round">${[-60, -30, 0, 30, 60, 90, 120, 150].map(x => `<path d="M50 70L${x} 104"/>`).join('')}</g>
      <rect x="80" y="56" width="10" height="13" fill="#e9c9a0"/><path d="M78 57l7 -7 7 7z" fill="#a9503f"/>`),
    lanterns: () => svg(bg('p4', '#1f2259', '#59438c') + [[24, 30, 1], [56, 18, .8], [76, 42, 1.100], [38, 56, .7], [88, 14, .6], [12, 62, .8]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="11" fill="#ffb14e" opacity=".22"/><path d="M-5 -7h10l-2 13h-6z" fill="#ffc565"/></g>`).join('') +
      `<path d="M0 82h8v-9h9v12h8V70h11v14h10v-7h12v9h9V74h10v10h9v-8h14v24H0z" fill="#181a3d"/>`),
    sunset: () => svg(bg('p5', '#c2557a', '#ffbe78') + `<circle cx="50" cy="52" r="17" fill="#ffe08a"/><path d="M0 58l18 -16 14 3 10 17z M58 62l14 -20 16 4 12 -6v22z" fill="#a1463f"/>
      <path d="M0 62h100v38H0z" fill="#7d3550"/><path d="M28 70h44M36 78h30M42 86h16" stroke="#ffbe78" stroke-width="2.500" stroke-linecap="round"/>`),
  };

  window.Art = { mountain, photos, SCENES, thumb };
})();
