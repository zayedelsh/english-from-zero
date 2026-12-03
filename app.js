'use strict';
/* إنجليزي من الصفر — letters course app */

const KEY = 'efz.v2';
const DAY = 86400000;
const BOXES = [1, 3, 7, 14, 30];
const GOAL = 50;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- state ---------------- */
function fresh() {
  return { v: 2, xp: 0, done: {}, rev: {}, read: {}, streak: { n: 0, last: null, best: 0 }, snd: true, today: { d: null, xp: 0 } };
}
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.v === 2) return Object.assign(fresh(), raw);
  } catch (e) { }
  return fresh();
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

/* ---------------- sound effects ---------------- */
let actx = null;
function fx(kind) {
  if (!S.snd) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime;
    const notes = kind === 'right' ? [[880, 0, .12], [1320, .1, .16]]
      : kind === 'wrong' ? [[180, 0, .18]]
        : kind === 'done' ? [[660, 0, .1], [880, .09, .1], [1180, .18, .2]]
          : [[520, 0, .05]];
    notes.forEach(([f, off, dur]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = kind === 'wrong' ? 'sawtooth' : 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t + off);
      g.gain.exponentialRampToValueAtTime(kind === 'wrong' ? .06 : .09, t + off + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t + off + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t + off); o.stop(t + off + dur + .02);
    });
  } catch (e) { }
}

/* ---------------- audio ---------------- */
const player = new Audio();
player.preload = 'auto';
const mine = new Audio();
let speaking = null;

function playClip(id) {
  try {
    player.pause();
    player.currentTime = 0;
    player.src = 'audio/' + id + '.mp3';
    const p = player.play();
    if (p && p.catch) p.catch(() => { });
    highlight(id);
  } catch (e) { }
}
function highlight(id) {
  $$('.spk.playing').forEach(b => b.classList.remove('playing'));
  const b = $('.spk[data-clip="' + id + '"]');
  if (b) {
    b.classList.add('playing');
    player.onended = () => b.classList.remove('playing');
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('.spk');
  if (!b) return;
  e.preventDefault();
  fx('tap');
  playClip(b.dataset.clip);
});

/* ---------------- xp / streak ---------------- */
const levelOf = xp => Math.floor(Math.sqrt(xp / 50)) + 1;
const levelStart = l => (l - 1) * (l - 1) * 50;
const levelEnd = l => l * l * 50;

function addXp(n, quiet) {
  S.xp += n;
  const d = dayKey();
  if (!S.today || S.today.d !== d) S.today = { d: d, xp: 0 };
  S.today.xp += n;
  touchStreak();
  save();
  paintChips();
  if (!quiet) toast('+' + n + ' نقطة');
}
function touchStreak() {
  const d = dayKey();
  if (S.streak.last === d) return;
  const y = dayKey(new Date(Date.now() - DAY));
  S.streak.n = (S.streak.last === y) ? S.streak.n + 1 : 1;
  S.streak.last = d;
  S.streak.best = Math.max(S.streak.best || 0, S.streak.n);
}
function paintChips() {
  const cs = $('#chipStreak'), cx = $('#chipXp'), sb = $('#sndBtn');
  if (cs) cs.innerHTML = '🔥 <b>' + S.streak.n + '</b>';
  if (cx) cx.innerHTML = '⭐ <b>' + S.xp + '</b>';
  if (sb) { sb.textContent = S.snd ? '🔊' : '🔇'; sb.classList.toggle('off', !S.snd); }
}

/* ---------------- toast ---------------- */
let toastT = null;
function toast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 1900);
}

/* ---------------- helpers ---------------- */
const byId = id => LETTERS.find(l => l.id === id);
const nextLetter = () => LETTERS.find(l => !S.done[l.id]) || LETTERS[0];
const doneCount = () => LETTERS.filter(l => S.done[l.id]).length;
function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[r[i], r[j]] = [r[j], r[i]]; } return r; }
function others(id, n) {
  // once he has learned 3+ letters, distractors come from letters he has already met
  const cur = LETTERS.findIndex(l => l.id === id);
  const src = LETTERS.filter((l, i) => l.id !== id && (S.done[l.id] || i < cur));
  return shuffle(src).slice(0, n);
}
const hasClip = id => (typeof AUDIO_IDS === 'undefined') ? true : AUDIO_IDS.indexOf(id) >= 0;
const spk = (clip, label) => hasClip(clip) ? `<button class="spk" type="button" data-clip="${clip}" aria-label="${label || 'اسمع'}">🔊</button>` : '';

function markDone(id) {
  if (S.done[id]) return;
  S.done[id] = Date.now();
  if (!S.rev[id]) S.rev[id] = { box: 0, due: Date.now() + DAY };
  addXp(20, true);
  fx('done');
}
function schedule(id, ok) {
  const now = Date.now();
  const r = S.rev[id] || { box: 0, due: now };
  if (ok) { r.box = Math.min((r.box || 0) + 1, BOXES.length - 1); r.due = now + BOXES[r.box] * DAY; }
  else { r.box = 0; r.due = now + 10 * 60 * 1000; }
  S.rev[id] = r;
  save();
}
function dueNow() {
  const now = Date.now();
  return Object.keys(S.rev).filter(id => S.rev[id].due <= now && S.done[id]);
}


/* ---------------- reading course ---------------- */
const readDone = () => STAGE1.filter(l => S.read[l.n]).length;
function lessonUnlocked(n) {
  if (n > S1_RELEASED) return false;
  if (n === 1) return true;
  return !!S.read[n - 1];
}
function nextLesson() {
  for (const l of STAGE1) { if (l.n <= S1_RELEASED && !S.read[l.n]) return l.n; }
  return Math.min(S1_RELEASED, STAGE1.length);
}
const s1text = id => (typeof S1_TEXT !== 'undefined' && S1_TEXT[id]) || '';
const wAr = w => (typeof WORD_AR !== 'undefined' && WORD_AR[w]) || '';
const sAr = s => (typeof SENT_AR !== 'undefined' && SENT_AR[s]) || '';
const wordClip = w => 'w_' + w;
/* English rime: measured from the last vowel, with a silent final -e dropped and a doubled
   final consonant collapsed. So leg/egg both give "eg", while the/he stay apart. */
function rime(w) {
  let s = String(w || '').toLowerCase().replace(/[^a-z]/g, '');
  if (s.length > 2 && /[^aeiou]e$/.test(s)) s = s.slice(0, -1);
  const m = s.match(/[aeiouy][^aeiouy]*$/);
  const r = m ? m[0] : s;
  return r.replace(/([^aeiou])\1+$/, '$1');
}
const sentClip = s => 's_' + s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/).join('_').slice(0, 40);

function viewReading(app) {
  const UNITS = [[1,4,'الوحدة 1','صوت أ القصيرة','🐱','c-green'],[5,8,'الوحدة 2','صوت إ القصيرة (e)','🛏️','c-blue'],[9,12,'الوحدة 3','صوت إ المرتخية (i)','🐷','c-gold'],[13,16,'الوحدة 4','صوت آ القصيرة (o)','🦊','c-purple'],[17,20,'الوحدة 5','صوت أ المرتخية (u)','☀️','c-green'],[21,24,'الوحدة 6','كلمات للحفظ وأول جمل','📝','c-blue']];
  app.innerHTML = `
  <a class="backlink" href="#/">→ الرئيسية</a>
  <div class="spread"><h1>القراءة <span class="en">Reading</span></h1>${spk('s1_intro', 'اسمع المقدمة')}</div>
  <p class="muted">${readDone()} من ${STAGE1.length} درس خلصوا.</p>
  ${UNITS.map(u => {
    const ls = STAGE1.filter(l => l.n >= u[0] && l.n <= u[1]);
    const dn = ls.filter(l => S.read[l.n]).length;
    return `<section class="card unit">
      <div class="unithead"><div class="icon c-small ${u[5]}"><span class="em">${u[4]}</span></div><div class="tbody"><div class="lvl en" dir="ltr">UNIT ${UNITS.indexOf(u) + 1}</div><h2>${u[2]}: ${u[3]}</h2></div><div class="meta"><b>${dn}/${ls.length}</b></div></div>
      <div class="lessonlist">
      ${ls.map(l => {
        const open = lessonUnlocked(l.n), done = !!S.read[l.n];
        return `<a class="lrow ${done ? 'done' : ''} ${open ? '' : 'locked'}" ${open ? `href="#/lesson/${l.n}"` : ''}>
          <span class="lnum">${done ? (S.rev1 && S.rev1[l.n] ? '↻' : '✓') : l.n}</span>
          <span class="ltxt"><b>${esc(l.title)}</b><span class="muted">${l.words.length} كلمات · ${l.sents.length} جمل</span></span>
          <span class="lgo">${done ? (S.rev1 && S.rev1[l.n] ? 'محتاج مراجعة' : 'مراجعة') : open ? 'ابدأ' : 'بعد الدرس ' + (l.n - 1)}</span>
        </a>`;
      }).join('')}
      </div></section>`;
  }).join('')}`;
}

function viewGlossary(app) {
  const seen = new Set(); const rows = [];
  for (const l of STAGE1) for (const w of l.words) { if (!seen.has(w)) { seen.add(w); rows.push([w, l.n]); } }
  app.innerHTML = `
  <a class="backlink" href="#/">→ الرئيسية</a>
  <h1>قاموس الكلمات <span class="en">Glossary</span></h1>
  <p class="muted">${rows.length} كلمة. دوس على السماعة تسمعها.</p>
  <section class="card"><div class="glist">
  ${rows.map(r => `<div class="grow"><span class="en gw">${esc(r[0])}</span><span class="gar">${esc(wAr(r[0]))}</span><span class="gn muted">درس ${r[1]}</span>${hasClip(wordClip(r[0])) ? spk(wordClip(r[0]), 'اسمع') : ''}</div>`).join('')}
  </div></section>`;
}

function viewHowTo(app) {
  app.innerHTML = `
  <a class="backlink" href="#/">→ الرئيسية</a>
  <h1>إزاي تستخدم الموقع</h1>
  <section class="card"><ol class="howto">
    <li>ابدأ بالحروف: كل حرف بيتسمع ويتشاف ويتكتب.</li>
    <li>بعد ما تخلص 26 حرف، افتح كورس القراءة. كل درس فيه صوت، كلمات، جمل، إملاء وأسئلة.</li>
    <li>دوس على 🔊 في أي مكان تسمع الصوت. دوس على الكلمة تسمعها وتشوف معناها.</li>
    <li>من الدرس 5 فيه أسئلة صغيرة آخر الدرس. لو جبت 4 من 5 تكمل عادي، ولو أقل بنعيد اللي غلطت فيه بس.</li>
    <li>الدروس مش بتتقفل عليك: لو الدرس محتاج مراجعة هتلاقي علامة ↻ وتكمل وترجعله بعدين.</li>
    <li>المراجعة بترجعلك الحروف اللي بتغلط فيها بعد يوم وبعد أسبوع.</li>
  </ol></section>`;
}

function viewLesson(app, n) {
  const l = STAGE1.find(x => x.n === n);
  if (!l || !lessonUnlocked(n)) { location.hash = '#/reading'; return; }
  const p = 's1_l' + String(n).padStart(2, '0');
  let step = 0, right = 0;
  const totalSteps = 7;

  const shell = (body, sec) => `
    <a class="backlink" href="#/reading">→ كل الدروس</a>
    <div class="spread"><h1>الدرس ${n}: ${esc(l.title)}</h1><span class="pill">${sec} من ${totalSteps}</span></div>
    ${body}`;

  const next = () => { step++; render(); };

  function render() {
    if (step === 0) return goal();
    if (step === 1) return sound();
    if (step === 2) return words();
    if (step === 3) return drillPossible() ? endingDrill() : next();
    if (step === 4) return sentence();
    if (step === 5) return dictation();
    return quiz();
  }

  function goal() {
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>هدف الدرس</b>${spk(p + '_goal', 'اسمع الهدف')}</div>
        <p>${esc(s1text(p + '_goal'))}</p>
        <div class="chips" dir="ltr">${l.words.map(w => `<span class="snd-chip en">${esc(w)}</span>`).join('')}</div>
        <div class="btn-row"><button class="btn" id="go" type="button">يلا نبدأ</button></div>
      </section>`, 1);
    $('#go').onclick = () => { fx('tap'); next(); };
    if (hasClip(p + '_goal')) playClip(p + '_goal');
  }

  function sound() {
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>الصوت</b>${spk(p + '_snd', 'اسمع الشرح')}</div>
        ${s1text(p + '_snd') ? `<p>${esc(s1text(p + '_snd'))}</p>` : ''}
        ${s1text(p + '_mouth') ? `<p class="muted">${esc(s1text(p + '_mouth'))}</p>` : ''}
        <div class="btn-row">
          ${spk(p + '_mouth', 'اسمع تاني')}
          <button class="btn" id="go" type="button">فهمت، كمّل</button>
        </div>
      </section>`, 2);
    $('#go').onclick = () => { fx('tap'); next(); };
  }

  function words() {
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>الكلمات</b>${spk('s1_l01_d1', 'اسمع الشرح')}</div>
        <p class="muted">دوس على أي كلمة تسمعها، وبعدها قولها معايا.</p>
        ${n >= 21 ? '<p class="hint note">الكلمات دي للحفظ: احفظ شكلها ونطقها زي ما هي.</p>' : ''}
        <div class="wordgrid" dir="ltr">
          ${l.words.map(w => hasClip(wordClip(w))
            ? `<button class="wordcard" type="button" data-clip="${wordClip(w)}"><span class="en">${esc(w)}</span><span class="war">${esc(wAr(w))}</span><span class="spk-mini">🔊</span></button>`
            : `<span class="wordcard off"><span class="en">${esc(w)}</span><span class="war">${esc(wAr(w))}</span></span>`).join('')}
        </div>
        <div class="btn-row"><button class="btn" id="go" type="button">كمّل</button></div>
      </section>`, 3);
    $('#go').onclick = () => { fx('tap'); next(); };
  }

  // the ending drill needs a rhyming pair plus two words that end differently; lesson 1 is all one family
  function drillPossible() {
    const ALLW = Array.from(new Set(STAGE1.filter(x => x.n <= n).flatMap(x => x.words)));
    const t = l.words[0];
    return ALLW.filter(w => w !== t && rime(w) !== rime(t)).length >= 2;
  }

  function endingDrill() {
    const ALLW = Array.from(new Set(STAGE1.filter(x => x.n <= n).flatMap(x => x.words)));
    const pairs = [];
    for (const a of l.words) for (const b of l.words) if (a !== b && rime(a) === rime(b)) pairs.push([a, b]);
    let target, pick;
    if (pairs.length) { [target, pick] = pairs[Math.floor(Math.random() * pairs.length)]; }
    else {
      for (const a of ALLW) { const b = ALLW.find(x => x !== a && rime(x) === rime(a)); if (b) { target = a; pick = b; break; } }
    }
    if (!target) { target = 'cat'; pick = 'hat'; }
    const others = shuffle(ALLW.filter(w => rime(w) !== rime(target) && w !== target && w !== pick)).slice(0, 2);
    const opts = shuffle([pick, ...others]);
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>اختار الكلمة اللي بتنتهي بنفس الصوت</b>${spk('s1_l01_d3', 'اسمع السؤال')}</div>
        <div class="row">${spk(wordClip(target), 'اسمع الكلمة')}<b class="en">${esc(target)}</b></div>
        <div class="optlist" dir="ltr">${opts.map(o => `<button class="opt en" type="button" data-w="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="why" id="why"></div>
      </section>`, 4);
    $$('.opt', app).forEach(b => b.onclick = () => {
      const ok = b.dataset.w === pick;
      $$('.opt', app).forEach(x => { x.disabled = true; if (x.dataset.w === pick) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      playClip(wordClip(b.dataset.w));
      const why = $('#why', app);
      why.className = 'why ' + (ok ? 'ok' : 'no');
      why.innerHTML = ok ? esc(s1text('s1_praise1')) : esc(s1text('s1_fix2')) + ` <div class="why-row"><button class="btn small" id="keep" type="button">كمّل</button></div>`;
      if (ok) { right++; fx('right'); setTimeout(next, 900); }
      else { fx('wrong'); $('#keep', why).onclick = () => next(); }
    });
  }

  function sentence() {
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>اقرا الجمل</b>${spk('s1_l01_d5', 'اسمع الشرح')}</div>
        ${l.sents.map(s => `<div class="sentrow"><div class="spread"><p class="en sent">${esc(s)}</p>${spk(sentClip(s), 'اسمع الجملة')}</div><p class="muted sar">${esc(sAr(s))}</p></div>`).join('')}
        <div class="btn-row"><button class="btn" id="go" type="button">قرأتها</button></div>
      </section>`, 5);
    $('#go').onclick = () => { fx('tap'); next(); };
  }

  function dictation() {
    const w = l.words[Math.floor(Math.random() * l.words.length)];
    app.innerHTML = shell(`
      <section class="card">
        <div class="spread"><b>إملاء</b>${spk('s1_dict', 'اسمع الشرح')}</div>
        <div class="row">${spk(wordClip(w), 'اسمع الكلمة')}<span class="muted">اسمع الكلمة واكتبها</span></div>
        <input class="dictinput en" id="ans" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="...">
        <div class="btn-row"><button class="btn" id="check" type="button">صحّح</button></div>
        <div class="why" id="why"></div>
      </section>`, 6);
    if (hasClip(wordClip(w))) { playClip(wordClip(w)); setTimeout(() => playClip(wordClip(w)), 2600); }
    const check = () => {
      const v = ($('#ans').value || '').trim().toLowerCase();
      const ok = v === w.toLowerCase();
      const why = $('#why');
      why.className = 'why ' + (ok ? 'ok' : 'no');
      why.innerHTML = ok
        ? esc(s1text('s1_praise2')) + ' <div class="why-row"><button class="btn small" id="keep" type="button">كمّل</button></div>'
        : `${esc(s1text('s1_fix1'))} <b class="en">${esc(w)}</b> <div class="why-row"><button class="btn small" id="keep" type="button">كمّل</button></div>`;
      if (ok) { right++; fx('right'); }
      else fx('wrong');
      $('#keep', why).onclick = () => next();
    };
    $('#check').onclick = check;
    $('#ans').addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
  }

  function quiz() {
    const qs = [];
    const w = l.words;
    const ALLW = Array.from(new Set(STAGE1.filter(x => x.n <= n).flatMap(x => x.words)));
    const first = x => x[0].toLowerCase();
    const distr = (target, n) => shuffle(ALLW.filter(x => x !== target && first(x) !== first(target))).slice(0, n);
    // 1-3: hear the word and pick it
    for (let i = 0; i < 3 && i < w.length; i++) {
      const target = w[i];
      const opts = shuffle([target, ...distr(target, 2)]);
      qs.push({ ask: 'اسمع الكلمة واختارها', clip: wordClip(target), opts, ans: opts.indexOf(target) });
    }
    // 4: same ending sound
    const pairs = [];
    for (const a of w) for (const b of w) if (a !== b && rime(a) === rime(b)) pairs.push([a, b]);
    if (pairs.length) {
      const [t2, same] = pairs[Math.floor(Math.random() * pairs.length)];
      const pool = ALLW.filter(x => x !== t2 && x !== same && rime(x) !== rime(t2));
      const o4 = shuffle([same, ...shuffle(pool).slice(0, 2)]);
      qs.push({ ask: 'اختار الكلمة اللي بتنتهي بنفس الصوت', clip: wordClip(t2), show: t2, opts: o4, ans: o4.indexOf(same) });
    }
    // 5: gap fill in the lesson sentence
    // the blank is the word that carries the lesson's sound, and no distractor can fill it:
    // every option is another taught word, never in this sentence, with a different rime and first letter
    const s = l.sents[0];
    const sw = s.replace(/[.?!,]/g, '').trim().split(/\s+/);
    const STOP = ['the', 'a', 'an', 'my', 'i', 'is', 'it', 'and', 'on', 'in', 'we', 'he'];
    const cand = sw.map((x, j) => j).filter(j => STOP.indexOf(sw[j].toLowerCase()) < 0);
    const pool = cand.length ? cand : sw.map((x, j) => j);
    const lfams = (l.fams || []).map(f => f.toLowerCase());
    let k = pool.find(j => lfams.some(f => sw[j].toLowerCase().endsWith(f)));
    if (k === undefined) { k = pool[0]; for (const j of pool) if (sw[j].length > sw[k].length) k = j; }
    const miss = sw[k];
    const blank = sw.map((x, j) => j === k ? '____' : x).join(' ') + '.';
    const inSent = new Set(sw.map(x => x.toLowerCase()));
    const d5 = shuffle(ALLW.filter(x => !inSent.has(x.toLowerCase()) && rime(x) !== rime(miss) && first(x) !== first(miss))).slice(0, 2);
    if (d5.length < 2) {
      // a lesson where every taught word shares one rime (lesson 1) still needs two options
      for (const x of shuffle(ALLW.filter(x => !inSent.has(x.toLowerCase()) && first(x) !== first(miss)))) {
        if (d5.length >= 2) break;
        if (d5.indexOf(x) < 0) d5.push(x);
      }
    }
    const o5 = shuffle([miss, ...d5]);
    qs.push({ ask: 'اسمع الجملة، واختار الكلمة الناقصة', clip: sentClip(s), blank, hint: (typeof SENT_AR !== 'undefined' && SENT_AR[s]) || '', opts: o5, ans: o5.indexOf(miss) });

    let i = 0, queue = qs.map((q, k) => k), missed = [], firstScore = null, round = 0;
    const scored = n >= 5;
    const step2 = () => {
      if (i >= queue.length) {
        if (round === 0) firstScore = queue.length - missed.length;
        if (scored && round === 0 && firstScore < Math.min(4, qs.length) && missed.length) {
          round = 1; queue = missed.slice(); missed = []; i = 0;
          return step2();
        }
        return doneScreen(scored, firstScore, missed.length === 0, qs.length);
      }
      const q = qs[queue[i]];
      app.innerHTML = shell(`
        <section class="card">
          <div class="spread"><b>${round ? 'نعيد اللي غلطت فيه: ' : 'سؤال '}${i + 1} من ${queue.length}</b>${spk(q.clip, 'اسمع')}</div>
          <p>${esc(q.ask)}</p>
          ${q.blank ? `<p class="en sent">${esc(q.blank)}</p>` : ''}
          ${q.hint ? `<p class="muted">${esc(q.hint)}</p>` : ''}
          ${q.show ? `<div class="row"><b class="en">${esc(q.show)}</b></div>` : ''}
          <div class="optlist" dir="ltr">${q.opts.map((o, k) => `<button class="opt en" type="button" data-k="${k}">${esc(o)}</button>`).join('')}</div>
          <div class="why" id="why"></div>
        </section>`, 7);
      $$('.opt', app).forEach(b => b.onclick = () => {
        const k = +b.dataset.k, ok = k === q.ans;
        $$('.opt', app).forEach(x => { x.disabled = true; if (+x.dataset.k === q.ans) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
        const why = $('#why', app);
        why.className = 'why ' + (ok ? 'ok' : 'no');
        why.innerHTML = (ok ? esc(s1text('s1_praise3')) : esc(s1text('s1_fix2'))) +
          ` <div class="why-row"><button class="btn small" id="keep" type="button">كمّل</button></div>`;
        if (ok) { right++; fx('right'); } else { fx('wrong'); missed.push(queue[i]); }
        $('#keep', why).onclick = () => { i++; step2(); };
      });
    };
    step2();
  }

  function doneScreen(scored, first, allRight, total) {
    const firstTime = !S.read[n];
    if (!S.rev1) S.rev1 = {};
    S.read[n] = S.read[n] || Date.now();
    if (scored && !(first >= Math.min(4, total) || allRight)) S.rev1[n] = true; else delete S.rev1[n];
    save();
    if (firstTime) addXp(20, false);
    const nextN = n + 1;
    const canNext = nextN <= S1_RELEASED;
    app.innerHTML = `
      <a class="backlink" href="#/reading">→ كل الدروس</a>
      <section class="card finish">
        <div class="finish-emoji">🌟</div>
        <p class="why ok">خلصت الدرس ${n}!${scored ? ' نتيجتك ' + Math.max(first, 0) + ' من ' + total + '.' : ''}</p>${scored && S.rev1 && S.rev1[n] ? '<p class="muted">الدرس ده محتاج مراجعة. تقدر تكمل وترجعله بعدين.</p>' : ''}
        <p class="muted">${esc(s1text(p + '_end'))}</p>
        <div class="btn-row">
          ${canNext ? `<a class="btn" href="#/lesson/${nextN}">الدرس اللي بعده</a>` : ''}
          <a class="btn ghost" href="#/reading">كل الدروس</a>
        </div>
      </section>`;
    playClip('s1_end');
  }

  render();
}

/* ---------------- router ---------------- */
function route() {
  const h = (location.hash || '#/').replace(/^#/, '');
  const parts = h.split('/').filter(Boolean);
  const app = $('#app');
  window.scrollTo(0, 0);
  if (parts[0] === 'letter' && parts[1]) return viewLetter(app, parts[1]);
  if (parts[0] === 'letters') return viewLetters(app);
  if (parts[0] === 'review') return viewReview(app);
  if (parts[0] === 'me') return viewMe(app);
  if (parts[0] === 'reading') return viewReading(app);
  if (parts[0] === 'glossary') return viewGlossary(app);
  if (parts[0] === 'howto') return viewHowTo(app);
  if (parts[0] === 'lesson' && parts[1]) return viewLesson(app, parseInt(parts[1], 10));
  return viewHome(app);
}
window.addEventListener('hashchange', route);

/* ---------------- home ---------------- */
function viewHome(app) {
  const due = dueNow().length;
  const lvl = levelOf(S.xp);
  const total = 26 + STAGE1.length;
  const doneAll = doneCount() + readDone();
  const pctAll = Math.round(doneAll / total * 100);
  const nx = nextLetter();
  const lettersPct = Math.round(doneCount() / 26 * 100);
  const readPct = Math.round(readDone() / STAGE1.length * 100);
  const todayXp = (S.today && S.today.d === dayKey()) ? S.today.xp : 0;
  const gpct = Math.min(100, Math.round((todayXp / GOAL) * 100));
  app.innerHTML = `
  <section class="hero">
    <div class="mascot"><img src="icon.svg" alt="" width="96" height="96"></div>
    <h1>إنجليزي من الصفر</h1>
    <p class="en sub-en" dir="ltr">English from zero</p>
    <p>من أول حرف لحد ما تقرا جمل إنجليزي لوحدك. خطوة بخطوة، بالصوت والصورة.</p>
    <div class="overall"><div class="spread"><b>تقدمك</b><span><bdi>${doneAll}</bdi> من <bdi>${total}</bdi> · <bdi>${pctAll}%</bdi></span></div><div class="bar"><i style="width:${pctAll}%"></i></div></div>
    <div class="goalrow muted">🎯 هدف النهاردة: ${todayXp} من ${GOAL} نقطة (${gpct}%)</div>
  </section>

  <section class="tracks">
    <a class="card track" href="#/letters">
      <div class="icon c-green"><span class="em">🔤</span></div>
      <div class="tbody"><div class="lvl en" dir="ltr">LEVEL 1 · A – Z</div><h2>الحروف <span class="en" dir="ltr">Letters</span></h2><div class="sub">26 حرف: تسمع الصوت وتشوف الشكل وتكتب.</div></div>
      <div class="meta"><b>${lettersPct}%</b><span class="sub">تقدم</span></div>
    </a>
    <a class="card track" href="#/reading">
      <div class="icon c-blue"><span class="em">📖</span></div>
      <div class="tbody"><div class="lvl en" dir="ltr">LEVEL 2 · READING</div><h2>القراءة <span class="en" dir="ltr">Reading</span></h2><div class="sub">الأصوات القصيرة، أول كلمات، وأول جمل. ${STAGE1.length} درس في 6 وحدات.</div></div>
      <div class="meta"><b>${readPct}%</b><span class="sub">تقدم</span></div>
    </a>
    <div class="cta-row">
      <a class="btn" href="#/lesson/${nextLesson()}">${readDone() ? 'كمّل الدرس ' + nextLesson() : 'ابدأ القراءة'}</a>
      <a class="btn ghost" href="#/letter/${nx.id}">حرف <span class="en">${nx.up}</span></a>
    </div>
    <a class="card extra" href="#/review"><span class="icon c-green"><span class="em">🔁</span></span><span><h2>المراجعة</h2><p>${due ? due + ' حرف مستنيينك النهاردة' : 'الحروف اللي بتغلط فيها بترجعلك بعد يوم وبعد أسبوع'}</p></span></a>
    <a class="card extra" href="#/glossary"><span class="icon c-blue"><span class="em">📚</span></span><span><h2>قاموس الكلمات</h2><p>كل الكلمات اللي اتعلمتها بمعناها وصوتها</p></span></a>
    <a class="card extra" href="#/lesson/24"><span class="icon c-gold"><span class="em">📝</span></span><span><h2>اختبار المرحلة</h2><p>الدرس 24: مراجعة على كل اللي فات</p></span></a>
    <a class="card extra" href="#/me"><span class="icon c-purple"><span class="em">⭐</span></span><span><h2>تقدمي</h2><p>المستوى ${lvl} · ${S.xp} نقطة · ${S.streak.n} يوم ورا بعض</p></span></a>
    <a class="card extra" href="#/howto"><span class="icon c-gold"><span class="em">🎬</span></span><span><h2>إزاي تستخدم الموقع</h2><p>شرح سريع خطوة بخطوة</p></span></a>
  </section>
  <p class="footer">دروس جديدة بتتضاف باستمرار 💚</p>`;
}

/* ---------------- letters ---------------- */
function viewLetters(app) {
  app.innerHTML = `
  <a class="backlink" href="#/">→ الرئيسية</a>
  <div class="spread"><h1>الحروف <span class="en">A – Z</span></h1>${spk('ui_letters_intro', 'اسمع الشرح')}</div>
  <p class="muted">دوس على أي حرف تسمعه وتشوفه وتكتبه.</p>
  <div class="grid" dir="ltr">
    ${LETTERS.map(l => `
      <a class="tile ${S.done[l.id] ? 'done' : ''}" href="#/letter/${l.id}">
        <span class="l">${l.up}${l.low}</span>
        <span class="s">${esc(l.name)}</span>
      </a>`).join('')}
  </div>`;
}

/* ---------------- letter page ---------------- */
function viewLetter(app, id) {
  const l = byId(id);
  if (!l) { location.hash = '#/letters'; return; }
  const i = LETTERS.findIndex(x => x.id === id);
  const prev = LETTERS[i - 1], next = LETTERS[i + 1];

  app.innerHTML = `
  <a class="backlink" href="#/letters">→ كل الحروف</a>
  <section class="card lettercard"><div class="spread"><span class="sec">١ من ٥</span><span></span></div>
    <div class="flip" id="flip">
      <div class="flip-inner">
        <div class="face front"><span class="bigletter">${l.up}</span></div>
        <div class="face back"><span class="bigletter low">${l.low}</span></div>
      </div>
    </div>
    <div class="names">
      <div class="nm">اسمه: ${esc(l.name)}</div>
      <div class="sd">صوته: <span class="en">${esc(l.ipa || '')}</span> <b>${esc(l.sound)}</b> ${spk(l.id + '_h', 'اسمع وصف الصوت')}</div>
      ${l.s2 ? `<div class="sd2">وكمان صوت تاني: <b>${esc(l.s2)}</b> زي <span class="en">${esc(l.w2)}</span> (${esc(l.w2ar)}) ${spk(l.id + '_s2', 'اسمع الصوت التاني')}</div>` : ''}
    </div>
    <div class="audio-row">
      <button class="btn" id="playFull" type="button">🎧 اسمع الحرف</button>
      <button class="btn ghost" id="playShort" type="button">🔉 الصوت بس</button>
    </div>
    <p class="hint">دوس على الحرف الكبير يقلب بين الكابيتال والسمول.</p>
    ${l.ns ? `<p class="hint note">الصوت ده بيتسمع أحسن جوه الكلمة: <span class="en">${esc(l.word)}</span> = ${esc(l.wordAr)} ${spk(l.id + '_s', 'اسمع الاسم والكلمة')}</p>` : ''}
  </section>

  <section class="card">
    <div class="spread"><span class="sec">٢ من ٥</span><h2>إزاي تنطقه</h2>${spk(l.id + '_m', 'اسمع الشرح')}</div>
    <p>${esc(l.mouth)}</p>
    <div class="chips">
      <span class="snd-chip">صوته <span class="en">${esc(l.ipa || '')}</span> <b>${esc(l.sound)}</b></span>
      <span class="snd-chip"><span class="en">${esc(l.word)}</span> = ${esc(l.wordAr)}</span>
      ${l.s2 ? `<span class="snd-chip"><b>${esc(l.s2)}</b> · <span class="en">${esc(l.w2)}</span> = ${esc(l.w2ar)}</span>` : ''}
      <span class="snd-chip tip">ما تضيفش أ أو ه بعد الصوت ${spk('ui_no_vowel', 'اسمع')}</span>
    </div>
  </section>

  <section class="card">
    <div class="spread"><span class="sec">٣ من ٥</span><h2>اكتبه بإيدك</h2>${spk('ui_letter_write', 'اسمع الشرح')}</div>
    <div class="write-tabs">
      <button class="tab on" data-case="up" type="button">كابيتال <span class="en">${l.up}</span></button>
      <button class="tab" data-case="low" type="button">سمول <span class="en">${l.low}</span></button>
    </div>
    <svg class="writer" id="writer" viewBox="0 0 100 112" role="img" aria-label="طريقة كتابة الحرف"></svg>
    <div class="btn-row">
      <button class="btn ghost small" id="replayWrite" type="button">▶️ اكتبها تاني</button>
      ${spk('hw_pen', 'اسمع طريقة مسك القلم')}
    </div>
    <div class="hwsteps" id="hwsteps"></div>
  </section>

  <section class="card">
    <div class="spread"><span class="sec">٤ من ٥</span><h2>سجّل صوتك وقارن</h2>${spk('ui_letter_mic', 'اسمع الشرح')}</div>
    <p class="muted">اسمع الحرف الأول، وبعدين سجّل صوتك، وبعدين قارن.</p>
    <div class="mic-row">
      <button class="btn rec" id="recBtn" type="button">🎙️ سجّل</button>
      <button class="btn ghost" id="myBtn" type="button" disabled>▶️ اسمع نفسك</button>
    </div>
    <div class="btn-row">
      <button class="btn ghost small" id="cmpBtn" type="button" disabled>🔁 قارن: الحرف وبعدين صوتي</button>
    </div>
    <p class="muted" id="recHint">لو المتصفح سألك تسمح بالميكروفون، اختار سماح.</p>
  </section>

  <section class="card" id="quizCard">
    <div class="spread"><span class="sec">٥ من ٥</span><h2>أسئلة الحرف</h2>${spk('ui_letter_quiz', 'اسمع الشرح')}</div>
    <div id="quiz"></div>
  </section>

  <div class="btn-row navrow" dir="ltr">
    ${prev ? `<a class="btn ghost small" href="#/letter/${prev.id}">← ${prev.up}</a>` : ''}
    ${next ? `<a class="btn small" href="#/letter/${next.id}">${next.up} →</a>` : `<a class="btn small" href="#/review">المراجعة →</a>`}
  </div>`;

  $('#playFull').onclick = () => { fx('tap'); playClip(l.id); };
  $('#playShort').onclick = () => { fx('tap'); playClip(l.id + '_s'); };

  const flip = $('#flip');
  if (flip) flip.onclick = () => { fx('tap'); flip.classList.toggle('on'); };

  const svg = $('#writer');
  let curCase = 'up';
  const draw = () => mountWriter(svg, curCase === 'up' ? l.pu : l.pl);
  const renderSteps = () => {
    const steps = (curCase === 'up' ? l.hwu : l.hwl) || [];
    const box = $('#hwsteps');
    if (!box) return;
    box.innerHTML = `
      <div class="spread"><b>اكتبها خطوة خطوة</b>${spk('hw_' + l.id + '_' + curCase, 'اسمع الخطوات')}</div>
      <ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="check"><b>اتأكد إنك كتبته صح:</b> ${esc(l.hwc || '')}</div>`;
  };
  renderSteps();
  $$('.tab', app).forEach(t => t.onclick = () => {
    $$('.tab', app).forEach(x => x.classList.remove('on'));
    t.classList.add('on');
    curCase = t.dataset.case;
    renderSteps();
    draw();
    if (!/noanim/.test(location.search)) animateWriter(svg);
  });
  $('#replayWrite').onclick = () => { fx('tap'); animateWriter(svg); };
  draw();
  const playWrite = () => { if (!/noanim/.test(location.search)) animateWriter(svg); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); playWrite(); } }), { threshold: .35 });
    io.observe(svg);
  } else { setTimeout(playWrite, 500); }

  mountMic(l);
  mountQuiz($('#quiz'), l, next);
}

/* ---------------- writing ---------------- */
function mountWriter(svg, strokes) {
  if (!strokes || !strokes.length) return;
  const marks = strokes.map(d => {
    const nums = d.trim().match(/-?\d+(\.\d+)?/g) || [];
    return { x: parseFloat(nums[0]), y: parseFloat(nums[1]) };
  });
  svg.innerHTML = `
    <g stroke="#e6eeec" stroke-width=".8" stroke-dasharray="2 2">
      <line x1="8" y1="10" x2="92" y2="10"/>
      <line x1="8" y1="45" x2="92" y2="45"/>
      <line x1="8" y1="90" x2="92" y2="90"/>
      <line x1="8" y1="100" x2="92" y2="100"/>
    </g>
    ${strokes.map(d => `<path d="${d}" fill="none" stroke="#eaf3f1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${strokes.map(d => `<path class="ink" d="${d}" fill="none" stroke="#0f766e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${marks.map((p, k) => `<g class="mk"><circle cx="${p.x}" cy="${p.y}" r="4.2" fill="#f59e0b"/>
      <text x="${p.x}" y="${p.y - 6.5}" font-size="7.5" text-anchor="middle" fill="#b45309"
        font-family="Arial" font-weight="bold">${k + 1}</text></g>`).join('')}
    <circle class="pen" r="3.6" fill="#0f1c1a" opacity="0"/>`;
  const paths = $$('.ink', svg);
  paths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
}

function animateWriter(svg) {
  const paths = $$('.ink', svg);
  if (!paths.length) return;
  const lens = paths.map(p => p.getTotalLength());
  const total = lens.reduce((a, b) => a + b, 0);
  if (!total) return;
  const pen = svg.querySelector('.pen');
  const dur = Math.min(5200, Math.max(1600, total * 20));
  const t0 = performance.now();
  cancelAnimationFrame(svg._raf || 0);
  const step = t => {
    const k = Math.min(1, (t - t0) / dur) * total;
    let acc = 0, pos = null, idx = 0;
    paths.forEach((p, i) => {
      const l = lens[i];
      const drawn = Math.max(0, Math.min(l, k - acc));
      p.style.strokeDashoffset = l - drawn;
      if (drawn > 0 && drawn <= l) { idx = i; }
      acc += l;
    });
    acc = 0;
    for (let i = 0; i < paths.length; i++) {
      const l = lens[i];
      if (k <= acc + l) { pos = paths[i].getPointAtLength(Math.max(0, Math.min(l, k - acc))); idx = i; break; }
      acc += l;
    }
    if (pos && pen) { pen.setAttribute('cx', pos.x); pen.setAttribute('cy', pos.y); pen.setAttribute('opacity', k < total ? 1 : 0); }
    if (k < total) svg._raf = requestAnimationFrame(step);
    else if (pen) pen.setAttribute('opacity', 0);
  };
  svg._raf = requestAnimationFrame(step);
}

/* ---------------- microphone ---------------- */
let recStream = null, recChunks = [], recUrl = null, recFor = null, recorder = null, recTimer = null;

function mountMic(l) {
  const btn = $('#recBtn'), myBtn = $('#myBtn'), cmp = $('#cmpBtn'), hint = $('#recHint');
  const reset = () => { myBtn.disabled = !recUrl || recFor !== l.id; cmp.disabled = myBtn.disabled; };
  btn.onclick = async () => {
    fx('tap');
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      hint.textContent = 'المتصفح ده مش بيسجل صوت. جرب تفتح الصفحة في كروم.';
      return;
    }
    try { recStream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { hint.textContent = 'محتاج تسمح بالميكروفون من إعدادات المتصفح.'; return; }
    recChunks = [];
    recorder = new MediaRecorder(recStream);
    recorder.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
    recorder.onstop = () => {
      clearInterval(recTimer);
      const blob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
      if (recUrl) URL.revokeObjectURL(recUrl);
      recUrl = URL.createObjectURL(blob);
      recFor = l.id;
      btn.textContent = '🎙️ سجّل تاني';
      btn.classList.remove('on');
      hint.textContent = 'تسجيلك جاهز، اسمعه وقارنه بالحرف.';
      reset();
      try { recStream.getTracks().forEach(t => t.stop()); } catch (e) { }
    };
    recorder.start();
    let s = 0;
    btn.textContent = '⏹️ خلاص 0ث';
    btn.classList.add('on');
    hint.textContent = 'بتسجل… قول الحرف وبعدين دوس خلاص.';
    recTimer = setInterval(() => { s++; btn.textContent = '⏹️ خلاص ' + s + 'ث'; }, 1000);
  };
  myBtn.onclick = () => { if (!recUrl) return; fx('tap'); mine.pause(); mine.currentTime = 0; mine.src = recUrl; mine.play().catch(() => { }); };
  cmp.onclick = () => {
    if (!recUrl) return;
    fx('tap');
    player.pause(); player.currentTime = 0; player.src = 'audio/' + l.id + '_s.mp3';
    player.onended = () => setTimeout(() => { mine.pause(); mine.currentTime = 0; mine.src = recUrl; mine.play().catch(() => { }); }, 450);
    player.play().catch(() => { });
  };
  reset();
}

/* ---------------- quiz ---------------- */
function mountQuiz(box, l, next) {
  const qs = buildQuestions(l);
  let idx = 0, right = 0;

  function render() {
    if (idx >= qs.length) {
      const good = right >= qs.length - 1;
      if (good) markDone(l.id); else schedule(l.id, false);
      const last = LETTERS[LETTERS.length - 1].id === l.id;
      if (!good) {
        // low score: no countdown, no pressure - try again or review the letter
        box.innerHTML = `<div class="finish">
          <div class="finish-emoji">💪</div>
          <p class="why no">${right} من ${qs.length} صح. عادي خالص، ده حرف جديد.</p>
          <p class="muted">جرّب تاني، ولا خد لفة على الحرف الأول.</p>
          <div class="btn-row">
            <button class="btn" type="button" id="againBtn">جرّب تاني</button>
            <a class="btn ghost" href="#/letter/${l.id}" id="revBtn">راجع الحرف</a>
          </div>
        </div>`;
        setTimeout(() => playClip('ui_retry'), 300);
        $('#againBtn', box).onclick = () => { fx('tap'); right = 0; idx = 0; render(); };
        return;
      }
      if (last) {
        box.innerHTML = `<div class="finish">
          <div class="finish-emoji">🏆</div>
          <p class="why ok">خلصت الحروف كلها! ${right} من ${qs.length} صح في آخر حرف.</p>
          <p class="muted">بقيت تعرف تقرا أول كلمات إنجليزي.</p>
          <div class="btn-row">
            <a class="btn" href="#/">الرئيسية</a>
            <a class="btn ghost" href="#/review">المراجعة</a>
          </div>
        </div>`;
        playClip('ui_course_done');
        return;
      }
      const nxt = next || byId('a');
      box.innerHTML = `<div class="finish">
        <div class="finish-emoji">🎉</div>
        <p class="why ok">خلصت الحرف ${l.up}! ${right} من ${qs.length} صح.</p>
        <div class="btn-row">
          <a class="btn" href="#/letter/${nxt.id}">${nxt.up} →</a>
        </div>
      </div>`;
      playClip('ui_next');
      return;
    }
    const q = qs[idx];
    box.innerHTML = `<div class="q">
      <div class="spread"><div class="qt">${q.text}</div>${spk(q.clip, 'اسمع السؤال')}</div>
      <div id="opts"></div>
      <div class="why" id="why"></div>
    </div>`;
    const opts = $('#opts', box);
    q.opts.forEach((o, k) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.type = 'button';
      b.innerHTML = o;
      b.onclick = () => answer(k, q, opts);
      opts.appendChild(b);
    });
    if (q.auto) setTimeout(() => playClip(q.clip), 350);
  }

  function answer(k, q, opts) {
    const good = k === q.ans;
    $$('.opt', opts).forEach((b, i) => {
      b.disabled = true;
      if (i === q.ans) b.classList.add('right');
      else if (i === k) b.classList.add('wrong');
    });
    const why = $('#why', box);
    why.className = 'why ' + (good ? 'ok' : 'no');
    idx++;
    if (good) {
      right++; addXp(10, true); fx('right');
      why.innerHTML = q.why;
      setTimeout(render, 1100);
      return;
    }
    schedule(l.id, false); fx('wrong');
    why.innerHTML = q.why + `
      <div class="why-row">
        ${spk(l.id + '_why', 'اسمع التصحيح')}
        <button class="btn small" type="button" id="keepBtn">كمّل</button>
      </div>`;
    $('#keepBtn', why).onclick = () => { fx('tap'); render(); };
    setTimeout(() => playClip(l.id + '_why'), 400);
  }
  render();
}

function buildQuestions(l) {
  const qs = [];
  // never offer an option that sounds identical to the right answer (C and K share /k/, E and I are both a short kasra)
  const sk = x => String(x.sound || '').replace(/مرتخية/g, '').replace(/\s+/g, ' ').trim();
  const seen = new Set([sk(l)]);
  const wrongSounds = [];
  for (const x of shuffle(others(l.id, 12))) {
    if (seen.has(sk(x))) continue;
    seen.add(sk(x));
    wrongSounds.push(x.sound);
    if (wrongSounds.length === 2) break;
  }
  const soundOpts = shuffle([l.sound, ...wrongSounds]);
  qs.push({
    text: 'إيه صوت الحرف <span class="en">' + l.up + '</span>؟',
    clip: l.id + '_q1',
    opts: soundOpts.map(s => esc(s)),
    ans: soundOpts.indexOf(l.sound),
    why: 'صوت <span class="en">' + l.up + '</span> هو <b>' + esc(l.sound) + '</b>.'
  });

  // fixed wording so the clip always matches the screen; X is the one letter whose example ends in it
  const endsWith = l.id === 'x';
  const pick2 = shuffle([l, ...others(l.id, 2)]);
  qs.push({
    text: 'كلمة <span class="en">' + esc(l.word) + '</span> (' + esc(l.wordAr) + ') ' + (endsWith ? 'بتنتهي' : 'بتبدأ') + ' بحرف إيه؟',
    clip: endsWith ? l.id + '_q2e' : l.id + '_q2',
    opts: pick2.map(x => '<span class="ltr"><span class="en">' + x.up + '</span> ' + x.low + '</span>'),
    ans: pick2.indexOf(l),
    why: 'أيوه، <span class="en">' + esc(l.word) + '</span> = ' + esc(l.wordAr) + '، و' + (endsWith ? 'آخر' : 'أول') + ' حرف فيها <span class="en">' + l.up + '</span> وصوته ' + esc(l.sound) + '.'
  });

  const sameSound = new Set([sk(l)]);
  const taughtIdx = LETTERS.findIndex(x => x.id === l.id);
  const pickPool = shuffle(LETTERS.filter((x, i) => x.id !== l.id && !sameSound.has(sk(x)) && (S.done[x.id] || i < taughtIdx)));
  const pick = shuffle([l, ...pickPool.slice(0, 2)]);
  qs.push({
    text: 'اسمع الكلمة واختار الحرف الصح.',
    clip: l.id + '_p',
    auto: true,
    opts: pick.map(x => '<span class="ltr"><span class="en">' + x.up + '</span> ' + x.low + '</span>'),
    ans: pick.indexOf(l),
    why: (l.id === 'x' ? 'الكلمة دي بتنتهي بحرف ' : 'الكلمة دي بتبدأ بحرف ') + '<span class="en">' + l.up + '</span> — ' + esc(l.sound) + '.'
  });
  return qs;
}

/* ---------------- review ---------------- */
function viewReview(app) {
  const due = dueNow();
  const learned = LETTERS.filter(l => S.done[l.id]);
  if (!learned.length) {
    app.innerHTML = `<a class="backlink" href="#/">→ الرئيسية</a>
      <h1>مراجعة</h1>
      <section class="card"><p>لسه مخلصتش حروف. خلص أول حرف وبعدها المراجعة هتشتغل لوحدها.</p>
      <a class="btn" href="#/letter/${LETTERS[0].id}">نبدأ بالحرف A</a></section>`;
    return;
  }
  const queue = due.length ? due : shuffle(learned.map(l => l.id)).slice(0, Math.min(5, learned.length));

  app.innerHTML = `<a class="backlink" href="#/">→ الرئيسية</a>
    <div class="spread"><h1>مراجعة</h1>${spk('ui_review_intro', 'اسمع الشرح')}</div>
    <p class="muted">${due.length ? 'دول حروف حان وقت مراجعتهم.' : 'مفيش حاجة مستنية، دي مراجعة زيادة عشان تثبّت.'}</p>
    <section class="card"><h2>${due.length ? 'مستنيينك ' + due.length + ' حرف' : 'مراجعة سريعة'}</h2><div id="rev"></div></section>`;

  let i = 0, ok = 0;
  const box = $('#rev');
  const step = () => {
    if (i >= queue.length) {
      box.innerHTML = `<div class="finish"><div class="finish-emoji">${ok ? '🎉' : '💪'}</div>
        <p class="why ok">خلصت المراجعة: ${ok} من ${queue.length} صح.</p>
        <div class="btn-row"><a class="btn" href="#/">تمام</a><a class="btn ghost" href="#/review">مرة كمان</a></div></div>`;
      if (ok) fx('done');
      return;
    }
    const l = byId(queue[i]);
    const pick = shuffle([l, ...others(l.id, 2)]);
    box.innerHTML = `<div class="q">
      <div class="spread"><div class="qt">اسمع واختار الحرف (${i + 1} من ${queue.length})</div>${spk(l.id + '_p', 'اسمع')}</div>
      <div id="opts"></div><div class="why" id="why"></div></div>`;
    playClip(l.id + '_p');
    const opts = $('#opts', box);
    pick.forEach((x, k) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.type = 'button';
      b.innerHTML = '<span class="en">' + x.up + '</span> ' + x.low;
      b.onclick = () => {
        const good = x.id === l.id;
        $$('.opt', opts).forEach((bb, j) => {
          bb.disabled = true;
          if (pick[j].id === l.id) bb.classList.add('right');
          else if (j === k) bb.classList.add('wrong');
        });
        $('#why', box).textContent = good ? 'صح، ده حرف ' + l.up + '.' : 'لأ، ده كان حرف ' + l.up + '.';
        $('#why', box).className = 'why ' + (good ? 'ok' : 'no');
        if (good) { ok++; addXp(5, true); fx('right'); } else fx('wrong');
        schedule(l.id, good);
        i++;
        setTimeout(step, good ? 900 : 1800);
      };
      opts.appendChild(b);
    });
  };
  step();
}

/* ---------------- progress ---------------- */
function viewMe(app) {
  const lvl = levelOf(S.xp);
  const start = levelStart(lvl), end = levelEnd(lvl);
  const pct = Math.min(100, Math.round(((S.xp - start) / Math.max(1, end - start)) * 100));
  const done = doneCount();
  const badges = [
    { ic: '🌱', t: 'أول حرف', on: done >= 1 },
    { ic: '🔥', t: '3 أيام ورا بعض', on: S.streak.best >= 3 },
    { ic: '💪', t: '10 حروف', on: done >= 10 },
    { ic: '🏅', t: 'نص الكورس', on: done >= 13 },
    { ic: '🎯', t: '100 نقطة', on: S.xp >= 100 },
    { ic: '🏆', t: 'كل الحروف', on: done >= 26 }
  ];
  app.innerHTML = `<a class="backlink" href="#/">→ الرئيسية</a>
  <div class="spread"><h1>تقدمي</h1>${spk('ui_me_intro', 'اسمع الشرح')}</div>
  <section class="card">
    <div class="spread"><b>المستوى ${lvl}</b><span class="muted">${S.xp} نقطة</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <p class="muted">فاضل ${Math.max(0, end - S.xp)} نقطة للمستوى ${lvl + 1}.</p>
  </section>
  <section class="card">
    <div class="spread"><b>الحروف</b><span class="muted">${done} من 26</span></div>
    <div class="bar"><i style="width:${Math.round(done / 26 * 100)}%"></i></div>
    <div class="spread" style="margin-top:10px"><b>أطول سلسلة</b><span class="muted">🔥 ${S.streak.best || 0} يوم</span></div>
    <div class="spread" style="margin-top:6px"><b>سلسلة دلوقتي</b><span class="muted">🔥 ${S.streak.n} يوم</span></div>
  </section>
  <section class="card">
    <h2>الأوسمة</h2>
    <div class="badges">${badges.map(b => `<div class="badge ${b.on ? 'on' : ''}"><span class="ic">${b.ic}</span>${b.t}</div>`).join('')}</div>
  </section>
  <section class="card">
    <h2>الصوت</h2>
    <p class="muted">صوت التمارين والأسئلة بيتحكم فيه من زرار الصوت فوق.</p>
    <button class="btn ghost small" id="reset" type="button">ابدأ من الأول (يمسح التقدم)</button>
  </section>`;

  $('#reset').onclick = () => {
    if (!confirm('متأكد؟ هيمسح كل تقدمك.')) return;
    S = fresh();
    save();
    paintChips();
    toast('بدأنا من الأول');
    location.hash = '#/';
    route();
  };
}

/* ---------------- boot ---------------- */
$('#sndBtn').onclick = () => {
  S.snd = !S.snd;
  save();
  paintChips();
  if (S.snd) fx('tap');
};
paintChips();
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { if (r) r.update().catch(() => { }); }).catch(() => { });
  });
}
