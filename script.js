(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  const app = $('#app');
  const cfg = {
    welcome: Number(app.dataset.welcomeCoins),
    bets: app.dataset.bets.split(',').map(Number),
    scatterPay: Number(app.dataset.scatterPay),
    freeSpins: app.dataset.freeSpins.split(',').map(Number),
    bigWin: Number(app.dataset.bigWin),
    megaWin: Number(app.dataset.megaWin),
    eventStart: app.dataset.eventStart,
    sundown: app.dataset.eventSundown || '17:00',
    waitDays: Number(app.dataset.eventWait || 4),
    eventDays: Number(app.dataset.eventDays),
    holdTrigger: Number(app.dataset.holdTrigger),
    respins: Number(app.dataset.respins),
    respinChance: Number(app.dataset.respinChance),
    fullMult: Number(app.dataset.fullMult),
  };

  const SYMBOLS = $$('#symbols [data-sym]').map((el) => ({
    key: el.dataset.sym,
    img: el.dataset.img,
    name: el.dataset.name,
    weight: Number(el.dataset.weight),
    pay: el.dataset.pay ? el.dataset.pay.split(',').map(Number) : null,
    wild: el.hasAttribute('data-wild'),
    scatter: el.hasAttribute('data-scatter'),
    coin: el.hasAttribute('data-coin'),
  }));
  const BY_KEY = Object.fromEntries(SYMBOLS.map((s) => [s.key, s]));
  const WILD = SYMBOLS.find((s) => s.wild).key;
  const SCATTER = SYMBOLS.find((s) => s.scatter).key;
  const COIN = SYMBOLS.find((s) => s.coin).key;
  const COIN_VALUES = $$('#coin-values [data-value]').map((el, i) => ({
    id: String(i),
    value: Number(el.dataset.value),
    weight: Number(el.dataset.weight),
    img: el.dataset.img || BY_KEY[COIN].img,
  }));
  const COIN_TOTAL = COIN_VALUES.reduce((a, c) => a + c.weight, 0);
  const BLANK = 'blank';
  const TOKEN = 'jp';
  const JACKPOTS = $$('.jp[data-jackpot]').map((el) => ({
    key: el.dataset.jackpot,
    name: $('small', el).textContent.trim(),
    value: Number(el.dataset.value),
    need: Number(el.dataset.need),
    chance: Number(el.dataset.chance),
    spins: Number(el.dataset.spins),
    mult: Number(el.dataset.mult),
    img: el.dataset.img,
    el,
  }));
  const JP_BY_KEY = Object.fromEntries(JACKPOTS.map((jp) => [jp.key, jp]));
  const LINES = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [1, 0, 0, 0, 1],
    [1, 2, 2, 2, 1],
    [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0],
    [1, 2, 1, 0, 1],
    [1, 0, 1, 2, 1],
    [0, 1, 1, 1, 0],
    [2, 1, 1, 1, 2],
    [0, 1, 0, 1, 0],
    [2, 1, 2, 1, 2],
    [1, 1, 0, 1, 1],
    [1, 1, 2, 1, 1],
    [0, 0, 2, 0, 0],
    [2, 2, 0, 2, 2],
    [0, 2, 2, 2, 0]
  ];
  const TOOLS = ['freeze', 'respin', 'wand', 'bomb'];
  const PRIZE_KEYS = ['coins', 'free', 'freeze', 'respin', 'wand', 'bomb'];
  const PRIZE_IMG = { coins: 'img/coin_gold.png', free: 'img/spins.svg', freeze: 'img/tool_freeze.svg', respin: 'img/tool_respin.svg', wand: 'img/tool_wand.svg', bomb: 'img/tool_bomb.svg' };

  const symKey = (k) => k.split('|')[0];
  const coinOf = (k) => COIN_VALUES[Number(k.split('|')[1])] || COIN_VALUES[0];

  function randomCoin() {
    let r = Math.random() * COIN_TOTAL;
    for (const c of COIN_VALUES) {
      r -= c.weight;
      if (r < 0) return COIN + '|' + c.id;
    }
    return COIN + '|0';
  }

  function randomSymbol(noCoin) {
    const pool = noCoin === true ? SYMBOLS.filter((s) => !s.coin) : SYMBOLS;
    const total = pool.reduce((a, s) => a + s.weight, 0);
    let r = Math.random() * total;
    for (const s of pool) {
      r -= s.weight;
      if (r < 0) return s.coin ? randomCoin() : s.key;
    }
    return pool[0].key;
  }

  function msg(key, vars = {}) {
    const el = $('[data-msg="' + key + '"]');
    if (!el) return '';
    return el.textContent.trim().replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  }

  if (new URLSearchParams(location.search).has('new')) {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('lp_')).forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      console.log('storage blocked');
    }
    const params = new URLSearchParams(location.search);
    params.delete('new');
    const q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
  }

  const memory = {};
  const OWN = ['opened', 'calMode', 'lastOpenDay', 'streak', 'marker', 'start'];
  const own = (key) => (OWN.includes(key) ? 'hk_' + key : key);
  const store = {
    get(key, fallback) {
      key = own(key);
      try {
        const v = localStorage.getItem('lp_' + key);
        return v === null ? fallback : v;
      } catch (e) {
        return key in memory ? memory[key] : fallback;
      }
    },
    set(key, value) {
      key = own(key);
      memory[key] = String(value);
      try { localStorage.setItem('lp_' + key, String(value)); } catch (e) { return; }
    },
  };

  const num = (key) => Number(store.get(key, 0)) || 0;
  const state = {
    coins: num('coins'),
    free: num('free'),
    freeze: num('freeze'),
    respin: store.get('respin', null) === null ? num('hammer') : num('respin'),
    wand: num('wand'),
    bomb: num('bomb'),
    betIndex: Math.min(num('betIndex'), cfg.bets.length - 1),
    welcomed: store.get('welcomed', '') === 'yes',
    opened: store.get('opened', '').split(',').filter(Boolean).map(Number),
    calMode: store.get('calMode', ''),
    lastOpenDay: num('lastOpenDay'),
    streak: num('streak'),
    marker: num('marker'),
    freeMult: Math.max(1, num('freeMult')),
    jp: Object.fromEntries(JACKPOTS.map((jp) => [jp.key, num('jp_' + jp.key)])),
  };

  function save() {
    ['coins', 'free', 'freeze', 'respin', 'wand', 'bomb', 'betIndex', 'calMode', 'lastOpenDay', 'streak', 'marker'].forEach((k) => store.set(k, state[k]));
    store.set('welcomed', state.welcomed ? 'yes' : '');
    store.set('opened', state.opened.join(','));
    store.set('freeMult', state.freeMult);
    JACKPOTS.forEach((jp) => store.set('jp_' + jp.key, state.jp[jp.key]));
  }

  function track(name, data = {}) {
    console.log('[event]', name, data);
  }

  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  function calendarDay() {
    const forced = Number(new URLSearchParams(location.search).get('day'));
    if (forced >= 1 && forced <= cfg.eventDays) return { day: forced, mode: 'preview' };
    const now = new Date();
    const [sy, sm, sd] = cfg.eventStart.split('-').map(Number);
    const [sh, smin] = cfg.sundown.split(':').map(Number);
    const first = new Date(sy, sm - 1, sd, sh, smin);
    const since = now - first;
    const night = Math.floor(since / 86400000) + 1;
    if (since >= 0 && night <= cfg.eventDays) return { day: night, mode: 'season' };
    if (since < 0 && since > -cfg.waitDays * 86400000) return { day: 0, mode: 'season', first };
    let start = store.get('start', '');
    if (!start) {
      start = dayKey(now);
      store.set('start', start);
    }
    const [y, m, d] = start.split('-').map(Number);
    const days = Math.round((midnight(now) - new Date(y, m - 1, d)) / 86400000) + 1;
    return { day: Math.min(cfg.eventDays, Math.max(1, days)), mode: 'personal' };
  }

  const cal = calendarDay();
  if (state.calMode && state.calMode !== cal.mode && cal.mode !== 'preview') {
    state.opened = [];
    state.lastOpenDay = 0;
    state.streak = 0;
    state.marker = 0;
  }
  if (cal.mode !== 'preview') state.calMode = cal.mode;

  function buildLights() {
    const holder = $('#lights');
    const colors = ['#5ab8ff', '#ffc21f', '#ffffff', '#3a7bff', '#fff1a8'];
    const count = Math.max(10, Math.round(document.documentElement.clientWidth / 44));
    holder.replaceChildren();
    for (let i = 0; i < count; i++) {
      const b = document.createElement('span');
      b.className = 'bulb';
      const c = colors[i % colors.length];
      b.style.background = c;
      b.style.boxShadow = '0 0 10px 2px ' + c;
      b.style.marginTop = 5 + Math.sin((i / (count - 1)) * Math.PI) * 9 + 'px';
      b.style.animationDelay = (i % 4) * 0.5 + 's';
      holder.appendChild(b);
    }
  }

  function buildBulbs() {
    const holder = $('#bulbs');
    const w = holder.offsetWidth;
    const h = holder.offsetHeight;
    if (!w || !h) return;
    const gap = 18;
    const spots = [];
    for (let x = 0; x <= w; x += gap) spots.push([x, 0]);
    for (let y = gap; y <= h; y += gap) spots.push([w, y]);
    for (let x = w - gap; x >= 0; x -= gap) spots.push([x, h]);
    for (let y = h - gap; y > 0; y -= gap) spots.push([0, y]);
    holder.replaceChildren(...spots.map(([x, y], i) => {
      const b = document.createElement('span');
      b.style.left = x + 'px';
      b.style.top = y + 'px';
      b.style.animationDelay = (i % 2) * 0.6 + 's';
      return b;
    }));
  }

  const snow = $('#snow');
  const sctx = snow.getContext('2d');
  let flakes = [];

  function newFlake(anywhere) {
    const gold = Math.random() < 0.18;
    return {
      x: Math.random() * snow.width,
      y: anywhere ? Math.random() * snow.height : -10,
      r: gold ? 1 + Math.random() * 1.6 : 0.8 + Math.random() * 2.4,
      s: 0.3 + Math.random() * 0.9,
      w: Math.random() * Math.PI * 2,
      gold,
      t: Math.random() * Math.PI * 2,
    };
  }

  function sizeSnow() {
    snow.width = document.documentElement.clientWidth;
    snow.height = window.innerHeight;
    snow.style.width = snow.width + 'px';
    snow.style.height = snow.height + 'px';
    const count = Math.round(Math.min(220, (snow.width * snow.height) / 16000));
    flakes = Array.from({ length: count }, () => newFlake(true));
    if (reduceMotion) drawSnow();
  }

  function drawSnow() {
    sctx.clearRect(0, 0, snow.width, snow.height);
    flakes.forEach((f) => {
      if (f.gold) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(f.t));
        sctx.fillStyle = 'rgba(255, 214, 90, ' + a + ')';
        sctx.save();
        sctx.translate(f.x, f.y);
        sctx.rotate(f.t);
        const r = f.r * 2.4;
        sctx.beginPath();
        sctx.moveTo(0, -r);
        sctx.lineTo(r * 0.25, -r * 0.25);
        sctx.lineTo(r, 0);
        sctx.lineTo(r * 0.25, r * 0.25);
        sctx.lineTo(0, r);
        sctx.lineTo(-r * 0.25, r * 0.25);
        sctx.lineTo(-r, 0);
        sctx.lineTo(-r * 0.25, -r * 0.25);
        sctx.closePath();
        sctx.fill();
        sctx.restore();
      } else {
        sctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        sctx.beginPath();
        sctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        sctx.fill();
      }
    });
  }

  function stepSnow() {
    flakes.forEach((f, i) => {
      f.w += 0.01;
      f.t += 0.05;
      f.y += f.s;
      f.x += Math.sin(f.w) * 0.4;
      if (f.y > snow.height + 10) flakes[i] = newFlake(false);
    });
    drawSnow();
    requestAnimationFrame(stepSnow);
  }

  const fx = $('#fx');
  const fctx = fx.getContext('2d');
  const palette = ['#3a8bff', '#ffc21f', '#8fd8ff', '#ffffff', '#c9a6ff'];
  let particles = [];
  let fxFrame = 0;

  function sizeFx() {
    fx.width = document.documentElement.clientWidth;
    fx.height = window.innerHeight;
    fx.style.width = fx.width + 'px';
    fx.style.height = fx.height + 'px';
  }

  function addParticle(x, y, vx, vy, kind) {
    particles.push({
      x, y, vx, vy, kind,
      size: kind === 'coin' ? 8 + Math.random() * 5 : 4 + Math.random() * 6,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.3,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 220 + Math.random() * 80,
    });
  }

  function stepFx() {
    fctx.clearRect(0, 0, fx.width, fx.height);
    particles = particles.filter((p) => p.life > 0 && p.y < fx.height + 40);
    particles.forEach((p) => {
      p.vy += 0.2;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 1;
      fctx.save();
      fctx.translate(p.x, p.y);
      fctx.rotate(p.rot);
      if (p.kind === 'coin') {
        fctx.fillStyle = '#ffc21f';
        fctx.beginPath();
        fctx.arc(0, 0, p.size, 0, Math.PI * 2);
        fctx.fill();
        fctx.strokeStyle = '#c98a00';
        fctx.lineWidth = 3;
        fctx.stroke();
      } else if (p.kind === 'ice') {
        fctx.fillStyle = '#dff6ff';
        fctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        fctx.fillStyle = p.color;
        fctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      fctx.restore();
    });
    if (particles.length) fxFrame = requestAnimationFrame(stepFx);
    else {
      fxFrame = 0;
      fctx.clearRect(0, 0, fx.width, fx.height);
    }
  }

  function burst(el, amount, power, kind) {
    if (reduceMotion) return;
    const box = el.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random()) * power;
      addParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - power * 0.4, kind || (i % 4 === 0 ? 'coin' : 'paper'));
    }
    if (!fxFrame) fxFrame = requestAnimationFrame(stepFx);
  }

  function coinRain(amount) {
    if (reduceMotion) return;
    for (let i = 0; i < amount; i++) addParticle(Math.random() * fx.width, -20 - Math.random() * 400, (Math.random() - 0.5) * 2, 2 + Math.random() * 3, 'coin');
    if (!fxFrame) fxFrame = requestAnimationFrame(stepFx);
  }

  const sound = {
    on: store.get('sound', 'on') !== 'off',
    ctx: null,
  };

  function audio() {
    if (!sound.on) return null;
    if (!sound.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      sound.ctx = new Ctx({ latencyHint: 'interactive' });
    }
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return sound.ctx;
  }

  function tone(freq, start, length, type, volume, slideTo) {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume || 0.15, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  function noise(start, length, volume, from, to, q) {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    if (!sound.noise) {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      sound.noise = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = sound.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q || 2;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + length * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + length + 0.05);
  }

  function bell(freq, start, volume) {
    tone(freq, start, 0.6, 'sine', volume || 0.12);
    tone(freq * 2.01, start, 0.35, 'sine', (volume || 0.12) * 0.35);
    tone(freq * 3.02, start, 0.2, 'triangle', (volume || 0.12) * 0.15);
  }

  const SFX = {
    click: () => {
      tone(520, 0, 0.08, 'sine', 0.14, 220);
      noise(0, 0.03, 0.05, 3000, 2000, 1);
    },
    spin: () => {
      tone(55, 0, 2.6, 'triangle', 0.06);
      tone(82, 0, 2.6, 'sine', 0.03);
      let t = 0;
      let gap = 0.032;
      while (t < 2.5) {
        noise(t, 0.018, 0.07, 2400, 1700, 3);
        tone(180, t, 0.02, 'square', 0.012);
        t += gap;
        gap *= 1.012;
      }
    },
    stop: () => { tone(160, 0, 0.09, 'square', 0.05); tone(1200, 0, 0.04, 'triangle', 0.04); },
    win: () => [784, 988, 1175].forEach((f, i) => bell(f, i * 0.08, 0.1)),
    big: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, i * 0.09, 0.12)),
    mega: () => {
      [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(f, i * 0.1, 0.13));
      tone(130, 0, 1.2, 'triangle', 0.08);
    },
    coin: () => { bell(1568, 0, 0.09); bell(2093, 0.06, 0.07); },
    token: () => [1319, 1760, 2349, 2637].forEach((f, i) => bell(f, i * 0.06, 0.08)),
    jackpot: () => {
      [392, 523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(f, i * 0.11, 0.14));
      [1047, 1319, 1568].forEach((f) => bell(f, 1.0, 0.1));
    },
    gift: () => [659, 784, 988, 1319, 1568].forEach((f, i) => bell(f, i * 0.09, 0.11)),
    buy: () => { bell(1319, 0, 0.09); bell(1760, 0.08, 0.09); },
    lose: () => tone(300, 0, 0.18, 'triangle', 0.04, 200),
    holdStart: () => {
      tone(98, 0, 0.9, 'triangle', 0.09);
      [392, 523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.1, 0.12));
      [784, 1047, 1319].forEach((f) => bell(f, 0.6, 0.09));
    },
    roll: () => {
      let t = 0;
      while (t < 0.6) {
        noise(t, 0.02, 0.05, 2600, 1900, 3);
        t += 0.05;
      }
    },
    respinMiss: () => tone(240, 0, 0.16, 'triangle', 0.05, 180),
    collect: (step) => bell(880 * Math.pow(1.06, Math.min(step, 24)), 0, 0.08),
    holdFull: () => {
      tone(110, 0, 1.6, 'triangle', 0.1);
      [523, 659, 784, 1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(f, i * 0.09, 0.13));
      [1047, 1319, 1568, 2093].forEach((f) => bell(f, 0.9, 0.1));
    },
  };

  function audioLag() {
    if (!sound.on || !sound.ctx) return 0;
    const lag = (sound.ctx.baseLatency || 0) + (sound.ctx.outputLatency || 0);
    return Math.min(250, Math.round(lag * 1000));
  }

  function sfx(name, arg) {
    try { if (sound.on && SFX[name]) SFX[name](arg); } catch (e) { return; }
  }

  function paintSound() {
    const btn = $('#sound-btn');
    btn.classList.toggle('off', !sound.on);
    btn.setAttribute('aria-pressed', String(sound.on));
    btn.setAttribute('aria-label', sound.on ? 'Sound on' : 'Sound off');
  }

  const warmUp = () => {
    if (sound.on) audio();
    window.removeEventListener('pointerdown', warmUp);
    window.removeEventListener('keydown', warmUp);
  };
  window.addEventListener('pointerdown', warmUp);
  window.addEventListener('keydown', warmUp);

  $('#sound-btn').addEventListener('click', () => {
    sound.on = !sound.on;
    store.set('sound', sound.on ? 'on' : 'off');
    paintSound();
  });
  paintSound();

  const reelsEl = $('#reels');
  const linesEl = $('#lines');
  const reels = [];
  let grid = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => randomSymbol(true)));

  function coinLabel(k, stake) {
    return fmt(coinOf(k).value * stake);
  }

  function cellEl(key, r, row) {
    const c = document.createElement('span');
    c.className = 'cell';
    const base = symKey(key);
    c.dataset.sym = base;
    const token = base === TOKEN ? JP_BY_KEY[key.split('|')[1]] : null;
    if (base !== BLANK) {
      const img = document.createElement('img');
      img.src = token ? token.img : base === COIN ? coinOf(key).img : BY_KEY[base].img;
      img.alt = token ? token.name : BY_KEY[base].name;
      c.appendChild(img);
    }
    if (token) {
      const b = document.createElement('b');
      b.className = 'coin-value jp-label';
      b.textContent = token.name;
      c.dataset.jackpot = token.key;
      c.appendChild(b);
    }
    if (base === COIN) {
      const b = document.createElement('b');
      b.className = 'coin-value';
      b.textContent = coinLabel(key, busy ? lastBet : bet());
      c.dataset.key = key;
      c.appendChild(b);
    }
    if (r !== undefined) {
      c.dataset.reel = r;
      c.dataset.row = row;
    }
    return c;
  }

  function setStrip(r) {
    reels[r].strip.replaceChildren(...grid[r].map((k, row) => cellEl(k, r, row)));
  }

  function buildReels() {
    for (let r = 0; r < 5; r++) {
      const reel = document.createElement('div');
      reel.className = 'reel';
      reel.dataset.reel = r;
      const strip = document.createElement('div');
      strip.className = 'strip';
      reel.appendChild(strip);
      reelsEl.appendChild(reel);
      reels.push({ reel, strip });
      setStrip(r);
    }
  }

  function spinReel(r, final, duration) {
    const { reel, strip } = reels[r];
    const cell = reel.clientWidth;
    const filler = Array.from({ length: reduceMotion ? 3 : 14 + r * 3 }, () => randomSymbol());
    const keys = [...final, ...filler, ...grid[r]];
    strip.replaceChildren(...keys.map((k) => cellEl(k)));
    strip.style.transition = 'none';
    strip.style.transform = 'translateY(' + -(keys.length - 3) * cell + 'px)';
    void strip.offsetHeight;
    reel.classList.add('blur');
    strip.style.transition = 'transform ' + duration + 'ms cubic-bezier(.12,.8,.3,1.03)';
    strip.style.transform = 'translateY(0px)';
    const lag = audioLag();
    setTimeout(() => sfx('stop'), Math.max(0, duration - lag - 40));
    return wait(duration).then(() => {
      reel.classList.remove('blur');
      strip.style.transition = 'none';
      strip.style.transform = '';
    });
  }

  const minOf = (key) => 6 - BY_KEY[key].pay.length;
  const payOf = (key, count) => (count >= minOf(key) ? BY_KEY[key].pay[count - minOf(key)] : 0);

  function evaluate(g, bet) {
    const wins = [];
    LINES.forEach((line, li) => {
      const seq = line.map((row, r) => symKey(g[r][row]));
      let base = seq.find((k) => k !== WILD) || WILD;
      if (!BY_KEY[base] || !BY_KEY[base].pay) {
        if (seq[0] !== WILD) return;
        base = WILD;
      }
      let count = 0;
      for (const k of seq) {
        if (k === base || k === WILD) count += 1;
        else break;
      }
      let sym = base;
      if (base !== WILD && seq[0] === WILD) {
        let run = 0;
        for (const k of seq) {
          if (k === WILD) run += 1;
          else break;
        }
        if (payOf(WILD, run) > payOf(base, count)) {
          sym = WILD;
          count = run;
        }
      }
      if (count < minOf(sym)) return;
      wins.push({
        line: li + 1,
        sym,
        count,
        amount: Math.round(bet * payOf(sym, count)),
        cells: line.slice(0, count).map((row, r) => [r, row]),
      });
    });
    const scatterCells = [];
    g.forEach((col, r) => col.forEach((k, row) => { if (k === SCATTER) scatterCells.push([r, row]); }));
    const scatters = scatterCells.length;
    const spins = scatters >= 3 ? cfg.freeSpins[Math.min(scatters, 5) - 3] : 0;
    const scatterPay = spins ? bet * cfg.scatterPay : 0;
    const total = wins.reduce((a, w) => a + w.amount, 0) + scatterPay;
    return { wins, scatters, scatterCells, spins, total };
  }

  const coinsEl = $('#coins');
  const spinBtn = $('#spin');
  let busy = false;
  let shown = null;
  let mode = null;
  let frozen = [];
  let lastBet = 0;
  let paid = 0;
  let spinsAwarded = 0;
  let holding = false;
  let holdLeft = 0;
  let toolsLocked = false;
  let lastMult = 1;
  const forceToken = new URLSearchParams(location.search).get('jp');
  let forceHold = new URLSearchParams(location.search).has('hold');
  const bet = () => cfg.bets[state.betIndex];
  const setMessage = (text) => { $('#message').textContent = text; };
  const toolName = (t) => msg('tool' + t[0].toUpperCase() + t.slice(1));

  function setCoins(animate) {
    const to = state.coins;
    const from = shown === null ? to : shown;
    shown = to;
    if (!animate || from === to || reduceMotion) {
      coinsEl.textContent = fmt(to);
      return;
    }
    const start = performance.now();
    const duration = Math.min(1400, 400 + Math.abs(to - from) * 0.8);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      coinsEl.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const box = coinsEl.closest('.balance');
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
  }

  const lastCounts = {};
  function render(animate) {
    setCoins(animate);
    $('#bet').textContent = fmt(bet());
    $('#bet-down').disabled = busy || mode !== null || state.betIndex === 0;
    $('#bet-up').disabled = busy || mode !== null || state.betIndex === cfg.bets.length - 1;
    $('#bet-max').disabled = busy || mode !== null || state.betIndex === cfg.bets.length - 1;
    spinBtn.classList.toggle('busy', busy);

    TOOLS.forEach((t) => {
      const btn = $('[data-tool="' + t + '"]');
      const count = t === 'freeze' ? state.freeze - frozen.length : state[t];
      $('#count-' + t).textContent = count;
      btn.classList.toggle('active', mode === t);
      btn.classList.toggle('empty', count <= 0 && mode !== t);
      btn.disabled = busy;
      if (lastCounts[t] !== undefined && count > lastCounts[t]) {
        btn.classList.remove('bump');
        void btn.offsetWidth;
        btn.classList.add('bump');
      }
      lastCounts[t] = count;
    });

    const free = state.free > 0;
    spinBtn.classList.toggle('free', free);
    $('#spin-word').textContent = holding ? msg('holdWord') : free ? msg('freeWord') : msg('spinWord');
    $('#spin-sub').textContent = holding ? msg('freeSub', { n: holdLeft }) : free ? msg(state.freeMult > 1 ? 'freeSubMult' : 'freeSub', { n: state.free, m: state.freeMult }) : msg('spinSub', { bet: fmt(bet()) });
    spinBtn.classList.toggle('holding', holding);
    if (!busy) {
      $$('.cell[data-sym="' + COIN + '"]', reelsEl).forEach((c) => {
        const b = $('.coin-value', c);
        if (b && c.dataset.key) b.textContent = coinLabel(c.dataset.key, bet());
      });
    }
    spinBtn.disabled = busy || (mode !== null && mode !== 'freeze');

    reelsEl.classList.toggle('pick-cell', ['wand', 'bomb'].includes(mode));
    reelsEl.classList.toggle('pick-reel', mode === 'freeze' || mode === 'respin');
    reels.forEach(({ reel }, r) => reel.classList.toggle('frozen', frozen.includes(r)));

    const ready = state.welcomed && waitingGifts().length > 0;
    $('#door-badge').hidden = !ready;
    $('#open-calendar').classList.toggle('ready', ready);
    $('#open-calendar').disabled = busy;
    $('#open-shop').disabled = busy;
    paintPaytable();
    paintMeters();
  }

  function paintMeters() {
    JACKPOTS.forEach((jp) => {
      const meter = $('.meter', jp.el);
      if (meter.children.length !== jp.need) {
        meter.replaceChildren(...Array.from({ length: jp.need }, () => document.createElement('i')));
      }
      Array.from(meter.children).forEach((pip, i) => pip.classList.toggle('on', i < state.jp[jp.key]));
    });
  }

  function setBusy(value) {
    busy = value;
    render(false);
  }

  function clearHighlights() {
    $$('.cell.win', reelsEl).forEach((c) => c.classList.remove('win'));
    linesEl.replaceChildren();
  }

  function cellAt(r, row) {
    return reels[r].strip.children[row];
  }

  function drawLines(wins) {
    linesEl.replaceChildren();
    const wrap = reelsEl.parentElement;
    const w = wrap.offsetWidth;
    const h = wrap.offsetHeight;
    linesEl.setAttribute('width', w);
    linesEl.setAttribute('height', h);
    linesEl.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    wins.forEach((win) => {
      const pts = LINES[win.line - 1].map((row, r) => {
        const reel = reels[r].reel;
        const c = cellAt(r, row);
        const x = reelsEl.offsetLeft + reel.offsetLeft + reel.offsetWidth / 2;
        const y = reelsEl.offsetTop + reel.offsetTop + c.offsetTop + c.offsetHeight / 2;
        return x.toFixed(1) + ',' + y.toFixed(1);
      });
      const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      pl.setAttribute('points', pts.join(' '));
      linesEl.appendChild(pl);
    });
  }

  function banner(title, value, kind) {
    const el = $('#win-banner');
    $('#win-tier').textContent = title;
    $('#win-amount').textContent = value;
    el.dataset.kind = kind || '';
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  function showBanner(tier, amount) {
    banner(msg(tier === 'mega' ? 'tierMega' : tier === 'big' ? 'tierBig' : 'tierWin'), '+' + fmt(amount), tier);
  }

  function celebrate(amount, stake) {
    const tier = amount >= stake * cfg.megaWin ? 'mega' : amount >= stake * cfg.bigWin ? 'big' : 'win';
    sfx(tier);
    if (amount >= stake * 2) showBanner(tier, amount);
    burst(reelsEl, tier === 'mega' ? 200 : tier === 'big' ? 130 : 50, tier === 'win' ? 7 : 11);
    if (tier !== 'win') {
      coinRain(tier === 'mega' ? 90 : 40);
      track('win_' + tier, { amount });
    }
  }

  function settle(source) {
    const result = evaluate(grid, lastBet * lastMult);
    const extra = Math.max(0, result.total - paid);
    paid = Math.max(paid, result.total);
    const newSpins = Math.max(0, result.spins - spinsAwarded);
    spinsAwarded = Math.max(spinsAwarded, result.spins);
    state.coins += extra;
    state.free += newSpins;
    save();

    result.wins.forEach((w) => w.cells.forEach(([r, row]) => cellAt(r, row).classList.add('win')));
    if (result.spins) result.scatterCells.forEach(([r, row]) => cellAt(r, row).classList.add('win'));
    drawLines(result.wins);
    $('#last-win').textContent = fmt(paid);

    let text = '';
    if (source !== 'spin' && source !== 'free_spin') {
      text = extra > 0 || newSpins ? msg('toolWin', { tool: toolName(source), amount: fmt(extra) }) : msg('toolNoWin', { tool: toolName(source) });
    }
    if (newSpins) text += (text ? ' ' : '') + msg('scatterWin', { count: result.scatters, spins: newSpins });
    setMessage(text);
    track('result', { source, total: result.total, extra, balance: state.coins });
    if (extra > 0 || newSpins) celebrate(extra, lastBet);
    return extra;
  }

  function paintPips(left) {
    $('#respin-pips').replaceChildren(...Array.from({ length: cfg.respins }, (_, i) => {
      const pip = document.createElement('i');
      if (i < left) pip.className = 'on';
      return pip;
    }));
  }

  function setCell(r, row, key) {
    grid[r][row] = key;
    const el = cellEl(key, r, row);
    reels[r].strip.replaceChild(el, reels[r].strip.children[row]);
    return el;
  }

  function coinCells() {
    const list = [];
    grid.forEach((col, r) => col.forEach((k, row) => { if (symKey(k) === COIN) list.push([r, row]); }));
    return list;
  }

  function flashJackpot(name) {
    const el = $('.jp.' + name);
    if (!el) return;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
  }

  async function holdAndWin(stake, wonBefore) {
    let locked = coinCells();
    if (locked.length < cfg.holdTrigger) return 0;
    const total = () => coinCells().reduce((a, [r, row]) => a + coinOf(grid[r][row]).value * stake, 0);
    const bar = $('#respin-bar');
    const totalEl = $('#hold-total');
    holding = true;
    holdLeft = cfg.respins;
    render(false);
    track('hold_start', { coins: locked.length, bet: stake });
    await wait(wonBefore ? 1600 : 500);
    reelsEl.classList.add('hold');
    grid.forEach((col, r) => col.forEach((k, row) => {
      if (symKey(k) === COIN) cellAt(r, row).classList.add('locked');
      else setCell(r, row, BLANK);
    }));
    locked.forEach(([r, row]) => burst(cellAt(r, row), 18, 5));
    sfx('holdStart');
    banner(msg('holdTitle'), msg('holdSub', { n: locked.length }), 'hold');
    setMessage(msg('holdStart', { n: locked.length }));
    bar.hidden = false;
    paintPips(holdLeft);
    totalEl.textContent = fmt(total());
    await wait(reduceMotion ? 400 : 2400);

    while (holdLeft > 0 && locked.length < 15) {
      const empties = [];
      grid.forEach((col, r) => col.forEach((k, row) => { if (k === BLANK) empties.push([r, row]); }));
      empties.forEach(([r, row]) => cellAt(r, row).classList.add('rolling'));
      sfx('roll');
      await wait(reduceMotion ? 120 : 650);
      let landed = 0;
      for (const [r, row] of empties) {
        if (Math.random() < cfg.respinChance) {
          const el = setCell(r, row, randomCoin());
          el.classList.add('locked', 'landed');
          sfx('coin');
          burst(el, 34, 6);
          landed += 1;
        } else {
          cellAt(r, row).classList.remove('rolling');
        }
        await wait(reduceMotion ? 0 : 45);
      }
      locked = coinCells();
      if (!landed) sfx('respinMiss');
      holdLeft = landed ? cfg.respins : holdLeft - 1;
      setMessage(landed ? msg('holdNew', { n: holdLeft }) : msg('holdLeft', { n: holdLeft }));
      paintPips(holdLeft);
      totalEl.textContent = fmt(total());
      render(false);
      await wait(reduceMotion ? 150 : landed ? 900 : 650);
    }

    let amount = 0;
    let step = 0;
    const order = coinCells().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [r, row] of order) {
      const el = cellAt(r, row);
      const c = coinOf(grid[r][row]);
      amount += c.value * stake;
      el.classList.add('collect');
      sfx('collect', step);
      step += 1;
      $('#last-win').textContent = fmt(paid + amount);
      await wait(reduceMotion ? 0 : 140);
    }
    if (order.length >= 15) {
      amount *= cfg.fullMult;
      sfx('holdFull');
      banner(msg('holdFull'), '+' + fmt(amount), 'mega');
      coinRain(120);
      await wait(reduceMotion ? 300 : 2600);
    }
    state.coins += amount;
    save();
    $('#last-win').textContent = fmt(paid + amount);
    track('hold_end', { coins: order.length, amount, full: order.length >= 15 });
    celebrate(amount, stake);
    if (amount < stake * 2) showBanner('win', amount);
    setMessage(msg('holdEnd', { amount: fmt(amount) }));
    holding = false;
    holdLeft = 0;
    render(true);
    await wait(reduceMotion ? 300 : 2600);
    bar.hidden = true;
    reelsEl.classList.remove('hold');
    grid = grid.map((col) => col.map((k) => (k === BLANK || symKey(k) === COIN ? randomSymbol(true) : k)));
    for (let r = 0; r < 5; r++) setStrip(r);
    toolsLocked = true;
    return amount;
  }

  async function afterSettle(won) {
    setBusy(false);
    render(true);
    if (state.free === 0 && state.coins < cfg.bets[0]) {
      await wait(won ? 1800 : 1000);
      if (state.free === 0 && state.coins < cfg.bets[0] && !busy) openEmpty();
    }
  }

  function canSpin() {
    return !busy && (mode === null || mode === 'freeze') && (state.free > 0 || state.coins >= cfg.bets[0]);
  }

  async function spin() {
    if (busy || (mode !== null && mode !== 'freeze')) return;
    const isFree = state.free > 0;
    if (!isFree && state.coins < bet()) {
      const affordable = cfg.bets.filter((b) => b <= state.coins);
      if (!affordable.length) {
        openEmpty();
        return;
      }
      state.betIndex = cfg.bets.indexOf(affordable[affordable.length - 1]);
      save();
      render(false);
    }
    mode = null;
    const stake = bet();
    const holding = frozen.slice();
    lastBet = stake;
    paid = 0;
    spinsAwarded = 0;
    toolsLocked = false;
    lastMult = isFree ? state.freeMult : 1;
    if (isFree) state.free -= 1;
    else state.coins -= stake;
    state.freeze -= holding.length;
    frozen = [];
    save();
    clearHighlights();
    $('#last-win').textContent = '0';
    holding.forEach((r) => reels[r].reel.classList.add('frozen'));
    busy = true;
    render(false);
    holding.forEach((r) => reels[r].reel.classList.add('frozen'));
    setMessage('');
    track('spin', { bet: stake, free: isFree, frozen: holding.length });

    const next = grid.map((col, r) => (holding.includes(r) ? col.map((k) => (symKey(k) === TOKEN ? randomSymbol(true) : k)) : col.map(() => randomSymbol())));
    if (forceHold) {
      forceHold = false;
      const spots = [[0, 0], [1, 1], [2, 0], [2, 2], [3, 1], [4, 0], [4, 2]].filter(([r]) => !holding.includes(r));
      spots.forEach(([r, row]) => { next[r][row] = randomCoin(); });
    }
    const tokenJp = forceToken && JP_BY_KEY[forceToken] ? JP_BY_KEY[forceToken] : JACKPOTS.find((jp) => Math.random() < jp.chance);
    if (tokenJp) {
      const spots = [];
      next.forEach((col, r) => col.forEach((k, row) => {
        if (!holding.includes(r) && ![COIN, SCATTER].includes(symKey(k))) spots.push([r, row]);
      }));
      if (spots.length) {
        const [r, row] = spots[Math.floor(Math.random() * spots.length)];
        next[r][row] = TOKEN + '|' + tokenJp.key;
      }
    }
    const base = reduceMotion ? 250 : 1400;
    const gap = reduceMotion ? 60 : 300;
    const lag = audioLag();
    if (lag) await wait(lag);
    await Promise.all(next.map((col, r) => (holding.includes(r) ? Promise.resolve() : spinReel(r, col, base + r * gap))));
    grid = next;
    for (let r = 0; r < 5; r++) setStrip(r);
    holding.forEach((r) => reels[r].reel.classList.remove('frozen'));
    const won = settle(isFree ? 'free_spin' : 'spin');
    const filled = await collectTokens();
    const bonus = await holdAndWin(stake, won > 0);
    let jackpotWon = 0;
    for (const jp of filled) jackpotWon += await jackpotWin(jp, stake);
    if (state.free === 0 && state.freeMult !== 1) {
      state.freeMult = 1;
      save();
    }
    await afterSettle(won + bonus + jackpotWon > 0);
  }

  async function collectTokens() {
    const filled = [];
    const found = [];
    grid.forEach((col, r) => col.forEach((k, row) => { if (symKey(k) === TOKEN) found.push([r, row, JP_BY_KEY[k.split('|')[1]]]); }));
    for (const [r, row, jp] of found) {
      const cell = cellAt(r, row);
      cell.classList.add('collect');
      sfx('token');
      burst(cell, 40, 7);
      await wait(reduceMotion ? 100 : 700);
      state.jp[jp.key] = Math.min(jp.need, state.jp[jp.key] + 1);
      flashJackpot(jp.key);
      burst(jp.el, 30, 5);
      paintMeters();
      save();
      setMessage(msg('jpStep', { name: jp.name, have: state.jp[jp.key], need: jp.need }));
      track('jackpot_symbol', { jackpot: jp.key, have: state.jp[jp.key], need: jp.need });
      if (state.jp[jp.key] >= jp.need) filled.push(jp);
      await wait(reduceMotion ? 100 : 900);
    }
    return filled;
  }

  async function jackpotWin(jp, stake) {
    const amount = jp.value * stake;
    state.coins += amount;
    state.jp[jp.key] = 0;
    state.free += jp.spins;
    state.freeMult = Math.max(state.freeMult, jp.mult);
    save();
    flashJackpot(jp.key);
    sfx('jackpot');
    banner(msg('jpTitle', { name: jp.name }), '+' + fmt(amount), 'mega');
    coinRain(jp.key === 'grand' ? 160 : 90);
    burst(jp.el, 120, 10);
    setMessage(msg('jpWin', { name: jp.name, amount: fmt(amount), spins: jp.spins, mult: jp.mult > 1 ? ' at ' + jp.mult + 'x' : '' }));
    $('#last-win').textContent = fmt(amount);
    track('jackpot_win', { jackpot: jp.key, amount, spins: jp.spins, mult: jp.mult });
    render(true);
    await wait(reduceMotion ? 400 : 3200);
    return amount;
  }

  $('#pay-toggle').addEventListener('click', () => {
    const open = $('.paytable').classList.toggle('open');
    $('#pay-toggle').setAttribute('aria-expanded', String(open));
  });

  spinBtn.addEventListener('pointerdown', () => {
    if (canSpin()) sfx('spin');
  });
  spinBtn.addEventListener('click', spin);
  $('.theme-switch').addEventListener('click', (e) => {
    e.preventDefault();
    const link = e.currentTarget;
    link.classList.add('go');
    setTimeout(() => { location.href = link.href; }, reduceMotion ? 0 : 300);
  });
  $$('.fake-link:not(.game-link)').forEach((l) => l.addEventListener('click', (e) => e.preventDefault()));
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !document.querySelector('dialog[open]') && e.target === document.body) {
      e.preventDefault();
      if (canSpin()) sfx('spin');
      spin();
    }
  });

  function changeBet(step) {
    if (busy || mode !== null) return;
    const next = state.betIndex + step;
    if (step === 0 || next < 0 || next >= cfg.bets.length) return;
    state.betIndex = next;
    save();
    render(false);
  }

  $('#bet-down').addEventListener('click', () => changeBet(-1));
  $('#bet-up').addEventListener('click', () => changeBet(1));
  $('#bet-max').addEventListener('click', () => changeBet(cfg.bets.length - 1 - state.betIndex));

  $$('.tool[data-tool]').forEach((btn) => btn.addEventListener('click', () => {
    if (busy) return;
    const t = btn.dataset.tool;
    if (mode === t) {
      mode = null;
      if (t === 'freeze' && frozen.length) setMessage(msg(frozen.length === 1 ? 'freezeSetOne' : 'freezeSet', { n: frozen.length }));
      else setMessage(msg('ready'));
      render(false);
      return;
    }
    if (t === 'freeze') {
      if (state.freeze - frozen.length <= 0 && !frozen.length) {
        setMessage(msg('toolEmpty', { tool: toolName(t) }));
        return;
      }
      mode = 'freeze';
      setMessage(msg('freezePick'));
      render(false);
      return;
    }
    if (state[t] <= 0) {
      setMessage(msg('toolEmpty', { tool: toolName(t) }));
      return;
    }
    if (!lastBet || toolsLocked) {
      lastBet = bet();
      lastMult = 1;
      const now = evaluate(grid, lastBet);
      paid = now.total;
      spinsAwarded = now.spins;
      toolsLocked = false;
    }
    mode = t;
    setMessage(msg(t + 'Pick'));
    render(false);
  }));

  reelsEl.addEventListener('click', (e) => {
    if (busy || !mode) return;
    const cell = e.target.closest('.cell');
    const reel = e.target.closest('.reel');
    if (mode === 'freeze' && reel) {
      const r = Number(reel.dataset.reel);
      if (frozen.includes(r)) frozen = frozen.filter((x) => x !== r);
      else if (state.freeze - frozen.length > 0 && frozen.length < 4) frozen.push(r);
      track('freeze_toggle', { reel: r + 1, frozen: frozen.length });
      setMessage(frozen.length ? msg(frozen.length === 1 ? 'freezeSetOne' : 'freezeSet', { n: frozen.length }) : msg('freezePick'));
      render(false);
      return;
    }
    if (mode === 'respin' && reel) {
      useRespin(Number(reel.dataset.reel));
      return;
    }
    if (cell && cell.dataset.reel !== undefined) useCellTool(mode, Number(cell.dataset.reel), Number(cell.dataset.row));
  });

  async function useRespin(r) {
    mode = null;
    state.respin -= 1;
    save();
    clearHighlights();
    setBusy(true);
    track('tool_use', { tool: 'respin', reel: r + 1 });
    sfx('spin');
    const col = [0, 1, 2].map(() => randomSymbol());
    const lag = audioLag();
    if (lag) await wait(lag);
    await spinReel(r, col, reduceMotion ? 250 : 1500);
    grid[r] = col;
    setStrip(r);
    const won = settle('respin');
    const bonus = await holdAndWin(lastBet, won > 0);
    await afterSettle(won + bonus > 0);
  }

  async function useCellTool(t, r, row) {
    mode = null;
    state[t] -= 1;
    save();
    clearHighlights();
    setBusy(true);
    track('tool_use', { tool: t, reel: r + 1, row: row + 1 });
    let targets = [[r, row]];
    if (t === 'bomb') targets = [[r, row], [r - 1, row], [r + 1, row], [r, row - 1], [r, row + 1]].filter(([a, b]) => a >= 0 && a < 5 && b >= 0 && b < 3);
    targets.forEach(([a, b]) => cellAt(a, b).classList.add('smash'));
    burst(cellAt(r, row), t === 'bomb' ? 60 : 24, t === 'bomb' ? 8 : 5, 'ice');
    await wait(reduceMotion ? 50 : 320);
    targets.forEach(([a, b]) => {
      grid[a][b] = t === 'wand' ? WILD : randomSymbol();
    });
    const touched = [...new Set(targets.map(([a]) => a))];
    touched.forEach((a) => setStrip(a));
    targets.forEach(([a, b]) => cellAt(a, b).classList.add('drop'));
    await wait(reduceMotion ? 50 : 450);
    const won = settle(t);
    const bonus = await holdAndWin(lastBet, won > 0);
    await afterSettle(won + bonus > 0);
  }

  function paintPaytable() {
    $$('.pay-card').forEach((card) => {
      const s = BY_KEY[card.dataset.sym];
      $$('dd', card).forEach((dd, i) => { dd.textContent = fmt(bet() * s.pay[s.pay.length - 1 - i]); });
    });
    $$('[data-fill="bet"]').forEach((el) => { el.textContent = fmt(bet()); });
    JACKPOTS.forEach((jp) => { $('.jp-value', jp.el).textContent = fmt(bet() * jp.value); });
  }

  function buildPaytable() {
    const cards = SYMBOLS.filter((s) => s.pay).slice().reverse().map((s) => {
      const card = document.createElement('div');
      card.className = 'pay-card';
      card.dataset.sym = s.key;
      const img = document.createElement('img');
      img.src = s.img;
      img.alt = s.name;
      const dl = document.createElement('dl');
      s.pay.map((_, i) => 5 - i).forEach((n) => {
        const dt = document.createElement('dt');
        dt.textContent = n + '×';
        dl.append(dt, document.createElement('dd'));
      });
      card.append(img, dl);
      return card;
    });
    $('#pay-grid').replaceChildren(...cards);
    const holder = $('#paylines');
    LINES.forEach((line, li) => {
      const wrap = document.createElement('div');
      wrap.className = 'payline';
      const g = document.createElement('div');
      for (let row = 0; row < 3; row++) {
        for (let r = 0; r < 5; r++) {
          const i = document.createElement('i');
          if (line[r] === row) i.className = 'on';
          g.appendChild(i);
        }
      }
      wrap.append(g, msg('lineLabel', { n: li + 1 }));
      holder.appendChild(wrap);
    });
  }

  const dialogs = {
    welcome: $('#welcome-dialog'),
    calendar: $('#calendar-dialog'),
    ready: $('#ready-dialog'),
    shop: $('#shop-dialog'),
    account: $('#account-dialog'),
    empty: $('#empty-dialog'),
  };

  function syncLock() {
    document.documentElement.classList.toggle('lock', !!document.querySelector('dialog[open]'));
  }

  function openDialog(d) {
    if (d.open) return;
    particles = [];
    fctx.clearRect(0, 0, fx.width, fx.height);
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
    syncLock();
  }

  function closeDialog(d) {
    if (typeof d.close === 'function') d.close();
    else d.removeAttribute('open');
    syncLock();
  }

  $$('dialog').forEach((d) => d.addEventListener('close', syncLock));

  dialogs.welcome.addEventListener('cancel', (e) => e.preventDefault());
  [dialogs.account, dialogs.empty, dialogs.ready].forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) closeDialog(d); });
  });
  $$('dialog .close').forEach((b) => b.addEventListener('click', () => closeDialog(b.closest('dialog'))));

  const days = $$('#days li').map((li, i) => {
    const prize = {};
    PRIZE_KEYS.forEach((k) => { prize[k] = Number(li.dataset[k] || 0); });
    return { day: i + 1, prize };
  });

  const TIERS = $$('#grand-tiers li').map((li) => {
    const prize = {};
    PRIZE_KEYS.forEach((k) => { prize[k] = Number(li.dataset[k] || 0); });
    return { need: Number(li.dataset.need), name: li.dataset.name, prize };
  }).sort((a, b) => b.need - a.need);

  const openedBefore = () => state.opened.filter((d) => d < cfg.eventDays).length;
  const grandTier = (n) => TIERS.find((t) => n >= t.need) || TIERS[TIERS.length - 1];


  function prizeLabel(k, n) {
    if (k === 'coins') return msg('prizeCoins', { n: fmt(n) });
    if (k === 'free') return msg('prizeFree', { n });
    const key = 'prize' + k[0].toUpperCase() + k.slice(1) + (n === 1 ? '' : 's');
    return msg(key, { n });
  }

  function mainPrize(p) {
    return PRIZE_KEYS.find((k) => p[k]) || 'coins';
  }

  const pathEl = $('#path');
  const artEl = $('#pipe');
  const GIFTS = ['img/gift_blue.svg', 'img/gift_silver.svg', 'img/gift_purple.svg', 'img/gift_teal.svg', 'img/gift_pink.svg', 'img/gift_navy.svg', 'img/gift_sky.svg'];
  const NS = 'http://www.w3.org/2000/svg';
  const nodes = [];
  let points = [];
  let pending = null;
  let opening = false;

  const slotOf = (day) => (day <= 4 ? 9 - day : 8 - day);

  function buildPath() {
    days.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'node' + (d.day === cfg.eventDays ? ' big' : '');
      const fire = document.createElement('span');
      fire.className = 'fire';
      fire.innerHTML = '<i></i><i></i>';
      const ring = document.createElement('span');
      ring.className = 'ring';
      ring.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      const gift = document.createElement('img');
      gift.className = 'gift-img';
      gift.alt = '';
      const tag = document.createElement('span');
      tag.className = 'day';
      tag.textContent = d.day;
      b.append(ring, fire, gift, tag);
      b.dataset.gift = d.day === cfg.eventDays ? 'img/gift_gold.svg' : GIFTS[i % GIFTS.length];
      b.setAttribute('aria-label', 'Night ' + d.day);
      b.addEventListener('click', () => clickNode(d));
      pathEl.appendChild(b);
      nodes.push(b);
    });
  }

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    (parent || artEl).appendChild(el);
    return el;
  }

  function layoutPath() {
    const w = pathEl.clientWidth || 360;
    const body = $('#cal-scroll').clientHeight || 520;
    const step = Math.min((w - 24) / 8.1, 86);
    const depth = Math.min(84, step * 4 * 0.36);
    const size = Math.max(38, Math.min(96, step * 1.14));
    const giftTop = 22 + size * 0.75;
    const candleTop = giftTop + size * 0.9;
    const candleH = Math.max(60, size * 1.1);
    const cupY = candleTop + candleH;
    const barY = cupY + depth;
    const baseY = barY + 40;
    const h = Math.max(body, baseY + 34);
    const shift = Math.max(0, (h - (baseY + 34)) / 2);
    pathEl.style.height = h + 'px';
    artEl.setAttribute('width', w);
    artEl.setAttribute('height', h);
    artEl.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    artEl.replaceChildren();
    const cx = w / 2;
    const gap = size * 0.42 + 9;
    const off = (k) => (k === 0 ? 0 : Math.sign(k) * (gap + (Math.abs(k) - 1) * step));
    const X = (slot) => cx + off(slot - 4);
    const defs = svgEl('defs', {});
    const gold = svgEl('linearGradient', { id: 'mgold', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    [['0', '#8a5a00'], ['0.3', '#ffe27a'], ['0.5', '#fff6c8'], ['0.7', '#e8b83a'], ['1', '#8a5a00']].forEach(([o, c]) => svgEl('stop', { offset: o, 'stop-color': c }, gold));
    const wax = svgEl('linearGradient', { id: 'mwax', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    [['0', '#9fc4ff'], ['0.45', '#ffffff'], ['1', '#7fa8ef']].forEach(([o, c]) => svgEl('stop', { offset: o, 'stop-color': c }, wax));
    const fl = svgEl('linearGradient', { id: 'mflame', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    [['0', '#fff3a0'], ['0.5', '#ffb21f'], ['1', '#ff6a1f']].forEach(([o, c]) => svgEl('stop', { offset: o, 'stop-color': c }, fl));
    const g = svgEl('g', { transform: 'translate(0 ' + shift + ')' });
    let arms = 'M' + cx + ' ' + cupY + ' V' + baseY + ' ';
    for (let k = 1; k <= 4; k++) {
      const dx = off(k);
      const ry = depth * (0.35 + 0.65 * (k / 4));
      arms += 'M' + (cx - dx) + ' ' + cupY + ' A' + dx + ' ' + ry + ' 0 0 0 ' + (cx + dx) + ' ' + cupY + ' ';
    }
    svgEl('path', { d: arms, fill: 'none', stroke: '#3a2400', 'stroke-width': 11, 'stroke-linecap': 'round' }, g);
    svgEl('path', { d: arms, fill: 'none', stroke: 'url(#mgold)', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
    svgEl('path', { d: 'M' + (cx - 58) + ' ' + (baseY + 20) + ' Q' + cx + ' ' + (baseY - 26) + ' ' + (cx + 58) + ' ' + (baseY + 20) + ' Z', fill: 'url(#mgold)', stroke: '#3a2400', 'stroke-width': 3 }, g);
    svgEl('rect', { x: cx - 66, y: baseY + 18, width: 132, height: 10, rx: 5, fill: 'url(#mgold)', stroke: '#3a2400', 'stroke-width': 3 }, g);
    points = [];
    for (let slot = 0; slot < 9; slot++) {
      const x = X(slot);
      const shamash = slot === 4;
      const top = shamash ? giftTop - size * 0.2 : candleTop;
      const ch = cupY - top;
      svgEl('rect', { x: x - 7, y: top, width: 14, height: ch, rx: 3, fill: 'url(#mwax)', stroke: '#2a4a8a', 'stroke-width': 1.5 }, g);
      for (let yy = top + 12; yy < cupY - 6; yy += 16) svgEl('rect', { x: x - 7, y: yy, width: 14, height: 3, fill: '#3a7bff', opacity: '0.5' }, g);
      svgEl('rect', { x: x - 13, y: cupY - 4, width: 26, height: 9, rx: 3, fill: 'url(#mgold)', stroke: '#3a2400', 'stroke-width': 2.5 }, g);
      if (shamash) {
        svgEl('line', { x1: x, y1: top, x2: x, y2: top - 6, stroke: '#2a1a0a', 'stroke-width': 2 }, g);
        const fy = top - 8;
        const fl2 = (h, wd, yo) => 'M' + x + ' ' + (fy - h) + ' C' + (x + wd * 0.55) + ' ' + (fy - h * 0.55) + ' ' + (x + wd) + ' ' + (fy - h * 0.12 + yo) + ' ' + (x + wd * 0.6) + ' ' + (fy + yo) + ' C' + (x + wd * 0.25) + ' ' + (fy + wd * 0.5 + yo) + ' ' + (x - wd * 0.25) + ' ' + (fy + wd * 0.5 + yo) + ' ' + (x - wd * 0.6) + ' ' + (fy + yo) + ' C' + (x - wd) + ' ' + (fy - h * 0.12 + yo) + ' ' + (x - wd * 0.55) + ' ' + (fy - h * 0.55) + ' ' + x + ' ' + (fy - h) + 'Z';
        const fg = svgEl('g', { class: 'shamash-flame' }, g);
        svgEl('ellipse', { class: 'shamash-halo', cx: x, cy: fy - 14, rx: 30, ry: 38 }, fg);
        svgEl('path', { d: fl2(46, 13, 0), fill: '#ff5a1f', opacity: '0.55', class: 'fl-outer' }, fg);
        svgEl('path', { d: fl2(40, 11, 0), fill: '#ff8a1f', class: 'fl-mid' }, fg);
        svgEl('path', { d: fl2(30, 8, 0), fill: '#ffc93a', class: 'fl-in' }, fg);
        svgEl('path', { d: fl2(18, 5, 0), fill: '#fff6c8', class: 'fl-core' }, fg);
        svgEl('ellipse', { cx: x, cy: fy + 3, rx: 4.5, ry: 3, fill: '#4a7bff', opacity: '0.85' }, fg);
      }
    }
    days.forEach((d, i) => {
      const slot = slotOf(d.day);
      const x = X(slot);
      const sz = size;
      points[i] = { x, y: giftTop + sz / 2 + shift };
      const n = nodes[i];
      n.style.left = x + 'px';
      n.style.top = giftTop + shift + 'px';
      n.style.width = sz + 'px';
      n.style.height = sz + 'px';
      n.style.marginLeft = -sz / 2 + 'px';
      n.style.fontSize = Math.max(sz / 10, 6.6) + 'px';
      n.querySelector('.ring').style.fontSize = sz / 10 / Math.max(sz / 10, 6.6) + 'em';
    });
    paintPath(false);
  }

  function paintPath(animateFrom) {
    days.forEach((d, i) => {
      const n = nodes[i];
      const opened = state.opened.includes(d.day);
      n.className = 'node' + (d.day === cfg.eventDays ? ' big' : '');
      const img = n.querySelector('.gift-img');
      if (opened) {
        n.classList.add('done');
        img.src = 'img/gift_open.svg';
        if (animateFrom === d.day && !reduceMotion) n.classList.add('ignite');
      } else {
        img.src = n.dataset.gift;
        if (d.day <= cal.day) n.classList.add('today');
        else n.classList.add('locked');
      }
    });
    $('#cal-opened').textContent = state.opened.length;
    $('#cal-streak').textContent = state.streak;
    $('#cal-left').textContent = Math.max(0, cfg.eventDays - cal.day);
  }

  function waitWhen() {
    return midnight(cal.first).getTime() === midnight(new Date()).getTime() ? 'tonight' : cal.first.toLocaleDateString('en-US', { weekday: 'long' });
  }

  function paintWait() {
    const waiting = cal.day < 1;
    $('#cal-wait').hidden = !waiting;
    $('#cal-msg').hidden = waiting;
    if (!waiting) return;
    const when = waitWhen();
    $('#wait-title').textContent = msg('waitTitle', { when: when === 'tonight' ? when : 'on ' + when });
    $('#wait-text').textContent = msg('waitText');
  }

  function waitingGifts() {
    if (cal.day < 1) return [];
    return days.map((d) => d.day).filter((n) => n <= cal.day && !state.opened.includes(n));
  }

  function calendarStatus() {
    if (cal.day < 1) {
      const when = waitWhen();
      return msg('calWaiting', { when });
    }
    if (waitingGifts().length) return msg('calToday');
    if (cal.day >= cfg.eventDays) return msg('calFinished');
    return msg('calDone', { next: cal.day + 1 });
  }

  function openCalendar(source) {
    if (busy) return;
    mode = null;
    render(false);
    closeDialog(dialogs.ready);
    $('#reveal').hidden = true;
    $('#cal-msg').textContent = calendarStatus();
    paintWait();
    openDialog(dialogs.calendar);
    layoutPath();
    $('#cal-scroll').scrollTop = 0;
    state.marker = cal.day;
    save();
    track('calendar_open', { day: cal.day, from: source });
  }

  async function clickNode(d) {
    if (pending || opening) return;
    if (state.opened.includes(d.day)) {
      $('#cal-msg').textContent = msg('calOpened', { day: d.day });
      return;
    }
    if (cal.day < 1) {
      $('#cal-msg').textContent = calendarStatus();
      return;
    }
    if (d.day > cal.day) {
      $('#cal-msg').textContent = msg('calLocked', { day: d.day });
      return;
    }
    opening = true;
    const grand = d.day === cfg.eventDays && TIERS.length ? grandTier(openedBefore()) : null;
    const count = openedBefore();
    const prize = grand ? grand.prize : d.prize;
    state.streak = state.lastOpenDay === d.day - 1 ? state.streak + 1 : 1;
    state.lastOpenDay = d.day;
    state.opened.push(d.day);
    pending = prize;
    save();
    const node = nodes[d.day - 1];
    node.classList.remove('today');
    node.classList.add('opening');
    sfx('gift');
    track('calendar_gift_open', { day: d.day, streak: state.streak });
    await wait(reduceMotion ? 50 : 850);
    opening = false;
    paintPath(d.day);
    sfx('token');
    $('#reveal-day').textContent = msg('revealDay', { day: d.day });
    const items = PRIZE_KEYS.filter((k) => prize[k]).map((k, i) => {
      const sp = document.createElement('span');
      sp.style.animationDelay = i * 0.08 + 's';
      const img = document.createElement('img');
      img.src = PRIZE_IMG[k];
      img.alt = '';
      sp.append(img, prizeLabel(k, prize[k]));
      return sp;
    });
    $('#reveal-prizes').replaceChildren(...items);
    $('#reveal-text').textContent = grand ? msg('grandReveal', { n: count, tier: grand.name }) : msg('revealText');
    $('#reveal').hidden = false;
  }

  function collect() {
    if (!pending) return;
    PRIZE_KEYS.forEach((k) => { state[k] = (state[k] || 0) + pending[k]; });
    track('calendar_collect', pending);
    pending = null;
    save();
    render(true);
    setMessage(msg('collected', { next: Math.min(cal.day + 1, cfg.eventDays) }));
  }

  $('#collect').addEventListener('click', () => {
    collect();
    $('#reveal').hidden = true;
    $('#cal-msg').textContent = calendarStatus();
    if (!waitingGifts().length) setTimeout(() => closeDialog(dialogs.calendar), 350);
  });

  dialogs.calendar.addEventListener('close', collect);
  $('#open-calendar').addEventListener('click', () => openCalendar('button'));

  function openReady() {
    if (busy) return;
    const n = waitingGifts().length;
    $('#ready-title').textContent = n > 1 ? msg('readyMany', { n }) : msg('readyTitle', { day: waitingGifts()[0] || cal.day });
    track('gift_ready_shown', { day: cal.day });
    openDialog(dialogs.ready);
  }

  $('#ready-open').addEventListener('click', () => openCalendar('ready_popup'));

  function openShop(source) {
    if (busy) return;
    mode = null;
    render(false);
    $('#shop-msg').textContent = '';
    paintShop();
    track('shop_open', { from: source });
    openDialog(dialogs.shop);
  }

  $('#open-shop').addEventListener('click', () => openShop('button'));
  $('#empty-shop').addEventListener('click', () => {
    closeDialog(dialogs.empty);
    openShop('out_of_coins');
  });

  function paintShop() {
    $('#shop-coins').textContent = fmt(state.coins);
    $$('[data-own]').forEach((el) => { el.textContent = state[el.dataset.own]; });
    $$('[data-buy]').forEach((b) => b.classList.toggle('short', Number(b.dataset.cost) > state.coins));
  }

  $$('.shop-tab').forEach((tab) => tab.addEventListener('click', () => {
    const pane = tab.dataset.shopTab;
    $$('.shop-tab').forEach((t) => t.classList.toggle('on', t === tab));
    $$('#shop-dialog [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== pane; });
    $('#shop-msg').textContent = '';
  }));

  $$('[data-buy]').forEach((btn) => btn.addEventListener('click', () => {
    const t = btn.dataset.buy;
    const qty = Number(btn.dataset.qty);
    const cost = Number(btn.dataset.cost);
    if (state.coins < cost) {
      $('#shop-msg').textContent = msg('boostShort', { cost: fmt(cost) });
      return;
    }
    state.coins -= cost;
    state[t] += qty;
    sfx('buy');
    save();
    render(true);
    paintShop();
    $('#shop-msg').textContent = '';
    if (!btn.dataset.label) btn.dataset.label = btn.innerHTML;
    btn.style.minWidth = btn.offsetWidth + 'px';
    clearTimeout(btn.doneTimer);
    btn.classList.remove('back', 'leaving');
    btn.classList.add('done');
    btn.textContent = msg('purchased');
    btn.doneTimer = setTimeout(() => {
      btn.classList.add('leaving');
      btn.doneTimer = setTimeout(() => {
        btn.classList.remove('done', 'leaving');
        btn.innerHTML = btn.dataset.label;
        btn.classList.add('back');
        paintShop();
        btn.doneTimer = setTimeout(() => btn.classList.remove('back'), 300);
      }, 250);
    }, 1800);
    burst(btn, 30, 5);
    track('boost_buy', { tool: t, qty, cost });
  }));

  $$('.item').forEach((item) => item.addEventListener('click', () => {
    const name = $('.bundle-body b', item).textContent.trim();
    $('#shop-msg').textContent = msg('shopDemo', { item: name, price: item.dataset.price });
    track('purchase_click', { item: name, price: item.dataset.price });
  }));

  let accountTab = 'signup';
  function paintAccount() {
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === accountTab));
    $('#account-title').textContent = msg(accountTab === 'signup' ? 'signupTitle' : 'loginTitle');
    $('#account-submit').textContent = msg(accountTab === 'signup' ? 'signupBtn' : 'loginBtn');
    $('#account-msg').textContent = '';
  }

  $$('[data-account]').forEach((b) => b.addEventListener('click', () => {
    accountTab = b.dataset.account;
    paintAccount();
    $('#account-form').reset();
    openDialog(dialogs.account);
  }));

  $$('.tab').forEach((t) => t.addEventListener('click', () => {
    accountTab = t.dataset.tab;
    paintAccount();
  }));

  $('#account-form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#account-form').reset();
    $('#account-msg').textContent = msg('accountOff');
    track(accountTab + '_attempt');
  });

  function openEmpty() {
    if (busy || state.free > 0 || state.coins >= cfg.bets[0]) return;
    track('out_of_coins', { balance: state.coins });
    openDialog(dialogs.empty);
  }


  $('#claim-welcome').addEventListener('click', () => {
    state.coins += cfg.welcome;
    (app.dataset.welcomeTools || '').split(',').forEach((pair) => {
      const [k, n] = pair.split(':');
      if (k && n) state[k.trim()] += Number(n);
    });
    state.welcomed = true;
    save();
    closeDialog(dialogs.welcome);
    render(true);
    setMessage(msg('welcome', { coins: fmt(cfg.welcome) }));
    burst($('.balance'), 90, 8);
    track('welcome_bonus', { coins: cfg.welcome });
    setTimeout(() => openCalendar('auto'), 900);
  });

  function fillNumbers() {
    const values = {
      welcome: fmt(cfg.welcome),
      free: cfg.freeSpins.join(', ').replace(/, (\d+)$/, ' or $1'),
    };
    $$('[data-fill]').forEach((el) => { if (values[el.dataset.fill] !== undefined) el.textContent = values[el.dataset.fill]; });
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      sizeFx();
      sizeSnow();
      buildLights();
      buildBulbs();
      if (dialogs.calendar.open && !opening) layoutPath();
    }, 150);
  });

  fillNumbers();
  sizeFx();
  buildLights();
  sizeSnow();
  if (!reduceMotion) requestAnimationFrame(stepSnow);
  buildReels();
  buildPaytable();
  buildPath();
  buildBulbs();
  save();
  render(false);
  track('page_view', { calendar_day: cal.day, mode: cal.mode });

  if (!state.welcomed) openDialog(dialogs.welcome);
  else if (waitingGifts().length) setTimeout(openReady, 600);
  else if (state.free === 0 && state.coins < cfg.bets[0]) openEmpty();
})();
