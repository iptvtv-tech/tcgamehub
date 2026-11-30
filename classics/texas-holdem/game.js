// ─────────────────────────────────────────────────────────────
//  TEXAS HOLD'EM — a tournament against five computer players (/classics/texas-holdem/). The rules in
//  holdem.js (check.mjs proves the hand reader on every five-card hand), the computer players in
//  bots.js (test.mjs plays hundreds of tournaments). FUN CHIPS ONLY: never real money, never tokens.
//
//  You sit at the bottom (seat 0); the others go round clockwise. Easy, Medium or Hard sets how well
//  they all play, and each has a style (tap a player to read it). The page plays the computer players
//  one action at a time with short pauses, shows each street, and the cards at a showdown. The
//  tournament is saved on the device after every action, so a reload carries on where it stopped.
//  No public scores: finishes and wins at each level are kept on the device.
// ─────────────────────────────────────────────────────────────
import { newTable, startHand, legal, act, drain, potTotal, rankOf, suitOf, RANK_CH, SUIT_CH, HANDS_PER_LEVEL, blindsAt } from './holdem.js';
import { potBadges, bountyBadge, endBadges, isLow } from './badges.js';
import { decide, pickTable, hint as handHint, CHARACTERS } from './bots.js';
import { classicPage, lookSwitch, esc, records, saveRecords, classicBadge } from '../../assets/js/classic.js';
import { CLASSICS } from '../../assets/js/games.js';
import { whatsappLink, WA_ICON } from '../../assets/js/site.js';
import { CONFIG } from '../../assets/js/config.js';
import { Tokens } from '../../assets/js/tokens.js';
import { Sound } from '../../assets/js/audio.js';
import { event as statEvent } from '../../assets/js/stats.js';

classicPage();
const $ = (s) => document.querySelector(s);
const tableEl = $('[data-table]'), boardEl = $('[data-board]'), potEl = $('[data-pot]'), statusEl = $('[data-status]'), hintEl = $('[data-hint]');
const waitEl = $('[data-wait]'), narrow = matchMedia('(max-width: 600px)');
const controls = $('[data-controls]'), slider = $('[data-slider]'), nextEl = $('[data-next]'), resultEl = $('[data-result]');
const foldBtn = $('[data-act="fold"]'), callBtn = $('[data-act="call"]'), raiseBtn = $('[data-act="raise"]'), hintBtn = $('[data-act="hint"]');
const panel = $('[data-vs-panel]'), summaryEl = $('[data-vs-summary]'), recordEl = $('[data-record]');
const ME = 0, ID = 'texas-holdem', SAVE = 'arcade:holdem-game', PREF = 'arcade:holdem-vs';
const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
const BADGES = CLASSICS.find((c) => c.id === ID)?.achievements || [];
const badge = (id) => classicBadge(ID, id, BADGES);
const ordinal = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const fmt = (n) => n.toLocaleString('en-GB');
/** Pauses (ms), normal and fast. */
const PACE = {
  normal: { think: 750, act: 250, deal: 500, street: 750, reveal: 900, win: 1900, blinds: 1000, between: 2600 },
  fast: { think: 280, act: 100, deal: 200, street: 320, reveal: 450, win: 900, blinds: 450, between: 1100 },
  instant: { think: 0, act: 0, deal: 0, street: 0, reveal: 0, win: 0, blinds: 0, between: 0 },     // tests only
};

// ── settings, remembered on the device ──
let prefs = { level: 'easy', speed: 'normal', hint: false };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { /* fresh */ }
const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* private mode */ } };
const pace = () => PACE[prefs.speed] || PACE.normal;

// ── the tournament: { t (the table), level, prof (per seat), hintUsed, over } ──
let game = null, gen = 0, running = false, view = freshView(), raiseTo = 0, nextResolve = null, hintCache = null;
function freshView() { return { board: 0, labels: {}, reveal: new Set(), win: null, winShown: false }; }
const save = () => { if (!game) return; try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, level: game.level, prof: game.prof, hintUsed: game.hintUsed, knockouts: game.knockouts, low: game.low, t: { ...game.t, events: [] } })); } catch { /* private mode */ } };
const clearSave = () => { try { localStorage.removeItem(SAVE); } catch { /* private mode */ } };
function load() {
  try {
    const g = JSON.parse(localStorage.getItem(SAVE));
    if (g?.v === 1 && g.t?.seats?.length === 6 && g.t.phase !== 'over' && !g.t.seats[ME].out) return { knockouts: 0, low: false, ...g, over: false };
  } catch { /* none */ }
  return null;
}

function newTournament() {
  gen++; running = false; view = freshView(); hintCache = null;
  if (nextResolve) { nextResolve(); nextResolve = null; }
  const seed = (Math.random() * 2 ** 32) >>> 0;       // the tournament's seed: everything after it is seeded
  const bots = pickTable(seed);
  const level = LEVEL_NAME[prefs.level] ? prefs.level : 'easy';
  game = {
    level, hintUsed: false, over: false, knockouts: 0, low: false,
    prof: [{ name: 'You', style: null, level: null }, ...bots.map((b) => ({ name: b.name, style: b.style, level }))],
  };
  game.t = newTable({ names: game.prof.map((p) => p.name), seed });
  resultEl.hidden = true;
  buildSeats();
  startHand(game.t);
  save();
  statEvent('start', ID);
  run();
}
function resume(g) {
  game = g; view = freshView(); view.board = g.t.board.length; hintCache = null;
  buildSeats();
  if (g.t.phase === 'done') { view.winShown = true; if (g.t.results) for (const s of g.t.results.shown) view.reveal.add(s.seat); }
  statusFlash('Welcome back — your tournament carries on.');
  run();
}

// ── the seats ──
let seatEls = [];
function buildSeats() {
  for (const e of seatEls) e.remove();
  seatEls = game.prof.map((p, i) => {
    const e = document.createElement('div');
    e.className = `he-seat p${i}${i === ME ? ' me' : ''}`;
    e.dataset.seat = i;
    e.innerHTML = `<div class="he-cards"></div>
      <button class="he-plate" type="button" ${i === ME ? 'disabled' : ''}><b class="he-name">${esc(p.name)}</b><span class="he-stack"></span>${p.style ? `<span class="he-style">${esc(p.style)}</span>` : ''}</button>
      <span class="he-say"></span><span class="he-bet"></span><span class="he-dealer" aria-label="Dealer button">D</span>`;
    if (i !== ME) e.querySelector('.he-plate').onclick = () => {
      const c = CHARACTERS.find((x) => x.name === p.name);
      statusFlash(`${p.name} — ${p.style}: ${c?.blurb || ''}`);
    };
    tableEl.appendChild(e);
    return e;
  });
}
const cardHTML = (c, cls = '') => {
  if (c === undefined || c === null) return `<span class="card down ${cls}"><span></span></span>`;
  const r = RANK_CH[rankOf(c)], su = suitOf(c), s = SUIT_CH[su];
  return `<span class="card ${su === 1 || su === 2 ? 'red' : 'black'} ${cls}" role="img" aria-label="${r === '10' ? '10' : { J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' }[r] || r} of ${SUIT_NAME[su]}"><span class="ci"><b>${r}</b><i>${s}</i></span><span class="cb">${s}</span></span>`;
};

/** A seat's label after an action: "Call 40", "Raise to 120", "All in 860" … */
function sayFor(e, t) {
  switch (e.act) {
    case 'fold': return 'Fold';
    case 'check': return 'Check';
    case 'call': return `Call ${fmt(e.amount)}`;
    case 'call-allin': return `All in ${fmt(e.amount)}`;
    case 'bet': return e.allIn ? `All in ${fmt(e.to)}` : `Bet ${fmt(e.to)}`;
    case 'raise': return e.allIn ? `All in ${fmt(e.to)}` : `Raise to ${fmt(e.to)}`;
    default: return '';
  }
}

// ── drawing ──
function pendingWin() { const t = game.t; return t.phase !== 'betting' && !view.winShown && !!t.results; }
function awardedTo(i) { return game.t.results ? game.t.results.awards.filter((a) => a.seat === i).reduce((x, a) => x + a.amount, 0) : 0; }
function paint() {
  if (!game) return;
  const t = game.t, pend = pendingWin(), yours = yourTurn();
  // the status line: blinds, hand, players left
  const left = t.seats.filter((s) => !s.out).length, inLevel = HANDS_PER_LEVEL - ((t.handNo - 1) % HANDS_PER_LEVEL) - 1;
  const [nsb, nbb] = blindsAt(t.level + 1);
  if (!statusEl.dataset.flash) {
    statusEl.textContent = game.over ? '' : narrow.matches
      ? `Hand ${t.handNo} · blinds ${fmt(t.sb)}/${fmt(t.bb)} · up ${inLevel ? `in ${inLevel}` : 'next hand'} · ${left} left`
      : `Hand ${t.handNo} · blinds ${fmt(t.sb)}/${fmt(t.bb)} · ${inLevel ? `${inLevel} more hand${inLevel > 1 ? 's' : ''}, then ${fmt(nsb)}/${fmt(nbb)}` : `next hand ${fmt(nsb)}/${fmt(nbb)}`} · ${left} players left`;
  }
  // the seats
  for (const s of t.seats) {
    const e = seatEls[s.i];
    const showing = s.i === ME || view.reveal.has(s.i);
    const stack = pend ? s.stack - awardedTo(s.i) : s.stack;
    const won = view.winShown && view.win && view.win.awards.some((a) => a.seat === s.i && !a.uncalled);
    e.classList.toggle('out', s.out && !pend);
    e.classList.toggle('shown', showing && s.cards.length > 0 && (view.reveal.has(s.i) || s.i === ME));
    e.classList.toggle('folded', !s.out && s.folded);
    e.classList.toggle('toact', t.phase === 'betting' && t.toAct === s.i && !game.over);
    e.classList.toggle('allin', s.allIn && !s.folded && t.phase === 'betting');
    e.classList.toggle('win', !!won);
    e.querySelector('.he-stack').textContent = s.out && !pend ? 'out' : fmt(stack);
    const gone = s.out && !pend && !view.reveal.has(s.i) && s.i !== ME;      // knocked out: your own last cards stay to see
    const cards = s.cards.length && !gone ? (s.folded && s.i !== ME ? '' : s.cards.map((c) => cardHTML(showing ? c : null, s.folded ? 'dim' : '')).join('')) : '';
    const ce = e.querySelector('.he-cards');
    if (ce.dataset.h !== cards) { ce.innerHTML = cards; ce.dataset.h = cards; }
    const shown = view.winShown && view.win?.shown.find((x) => x.seat === s.i);
    const say = view.labels[s.i] || (shown ? shown.name : '');
    const se = e.querySelector('.he-say');
    se.textContent = say; se.hidden = !say;
    const be = e.querySelector('.he-bet');
    be.textContent = t.phase === 'betting' && s.bet ? fmt(s.bet) : '';
    be.hidden = !be.textContent;
    e.querySelector('.he-dealer').hidden = t.button !== s.i;
  }
  // the board and the pot
  const board = t.board.slice(0, view.board);
  boardEl.innerHTML = [0, 1, 2, 3, 4].map((k) => (board[k] !== undefined ? cardHTML(board[k], k >= (boardEl.dataset.n | 0) ? 'flip' : '') : '<span class="he-spot"></span>')).join('');
  boardEl.dataset.n = board.length;
  const bets = t.seats.reduce((x, s) => x + (t.phase === 'betting' ? s.bet : 0), 0);
  const pot = pend ? t.results.awards.reduce((x, a) => x + a.amount, 0) : t.phase === 'betting' ? potTotal(t) - bets : 0;
  potEl.textContent = pot ? `Pot ${fmt(pot)}` : '';
  potEl.hidden = !pot;
  // controls, hint, next hand, or who we are waiting for
  controls.hidden = !yours;
  if (yours) paintControls(); else delete controls.dataset.open;
  paintHint(yours);
  nextEl.hidden = !nextResolve;
  const actor = t.phase === 'betting' && !yours ? t.seats[t.toAct] : null;
  waitEl.textContent = yours || game.over ? '' : actor ? `${actor.name} is thinking…` : nextResolve ? '' : ' ';
  waitEl.hidden = yours || game.over || !!nextResolve;
  paintPanel();
}
const yourTurn = () => !!game && !game.over && game.t.phase === 'betting' && game.t.toAct === ME && !running;

function paintControls() {
  const L = legal(game.t);
  foldBtn.hidden = L.canCheck;
  callBtn.textContent = L.canCheck ? 'Check' : L.toCall >= L.stack ? `Call ${fmt(L.toCall)} · all in` : `Call ${fmt(L.toCall)}`;
  const sizer = $('[data-sizer]');
  raiseBtn.hidden = sizer.hidden = !L.canRaise;
  if (!L.canRaise) return;
  raiseTo = Math.max(L.minTo, Math.min(L.maxTo, raiseTo || L.minTo));
  slider.min = L.minTo; slider.max = L.maxTo; slider.step = 1; slider.value = raiseTo;
  slider.disabled = L.minTo === L.maxTo;
  const word = L.currentBet === 0 ? 'Bet' : 'Raise';
  if (narrow.matches && !controls.dataset.open) raiseBtn.textContent = `${word}…`;      // on a phone the first tap opens the sizes
  else raiseBtn.textContent = raiseTo === L.maxTo ? `All in ${fmt(raiseTo)}` : `${L.currentBet === 0 ? 'Bet' : 'Raise to'} ${fmt(raiseTo)}`;
}
/** Raise or bet size from a button: Min, a share of the pot, or everything; rounded to the small blind. */
function sizeTo(kind) {
  const L = legal(game.t), t = game.t;
  let to;
  if (kind === 'min') to = L.minTo;
  else if (kind === 'all') to = L.maxTo;
  else { const f = kind === 'half' ? 0.5 : 1; to = L.currentBet + (L.pot + L.toCall) * f; to = Math.round(to / t.sb) * t.sb; }
  raiseTo = Math.max(L.minTo, Math.min(L.maxTo, to));
  paint();
}
function paintHint(yours) {
  const show = prefs.hint && yours;
  hintBtn.setAttribute('aria-pressed', String(!!prefs.hint));
  hintBtn.classList.toggle('on', !!prefs.hint);
  hintEl.hidden = !show;
  if (!show) return;
  const t = game.t, key = `${t.handNo}:${t.street}:${t.actions}`;
  if (!hintCache || hintCache.key !== key) hintCache = { key, h: handHint(t, ME) };
  const h = hintCache.h, pct = h.eq >= 1 ? '100%' : h.eq >= 0.995 ? 'over 99%' : h.eq < 0.005 ? 'under 1%' : `${Math.round(h.eq * 100)}%`;
  game.hintUsed = true;
  hintEl.innerHTML = `💡 <b>${esc(h.made)}</b> · about <b>${pct}</b> to win against ${h.opponents} player${h.opponents > 1 ? 's' : ''}`;
  hintEl.title = 'How often your hand wins from here if the others could be holding any two cards';
}
function paintPanel() {
  for (const b of panel.querySelectorAll('[data-pref]')) b.classList.toggle('on', prefs[b.dataset.pref] === b.dataset.v);
  summaryEl.textContent = `🤖 ${LEVEL_NAME[prefs.level] || 'Easy'} table${prefs.speed === 'fast' ? ' · ⏩ fast' : ''}`;
  const changed = game && !game.over && prefs.level !== game.level;
  const r = (records(ID).vs || {})[prefs.level];
  recordEl.textContent = changed ? 'The new level starts with ♻️ New tournament.' : r ? `${r.played} played · ${r.won} won · best ${ordinal(r.best)}` : 'No tournaments at this level yet';
}
function statusFlash(text, ms = 3500) {
  statusEl.textContent = text; statusEl.dataset.flash = '1';
  clearTimeout(statusFlash.timer);
  statusFlash.timer = setTimeout(() => { delete statusEl.dataset.flash; paint(); }, ms);
}

// ── playing it out ──
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function playEvents(evs, my) {
  for (const e of evs) {
    if (my !== gen) return;
    const p = pace();
    switch (e.type) {
      case 'blinds':
        if (e.hand > 1) { statusFlash(`Blinds up: ${fmt(e.sb)}/${fmt(e.bb)}`, 2500); Sound.play('levelup'); await wait(p.blinds); }
        break;
      case 'hand': {
        view = freshView(); boardEl.dataset.n = 0; hintCache = null; raiseTo = 0;
        const me = game.t.seats[ME];
        if (!me.out && isLow(me.start, game.t.bb)) game.low = true;
        paint(); Sound.play('bounce'); await wait(p.deal);
        break;
      }
      case 'act':
        view.labels[e.seat] = sayFor(e, game.t);
        if (e.seat === ME && (e.act === 'bet' || e.act === 'raise')) view.lastAggrStreet = e.street;
        Sound.play(e.act === 'fold' ? 'pass' : e.act === 'check' ? 'click' : 'coin');
        paint(); await wait(p.act);
        break;
      case 'street':
        view.board = e.board.length;
        for (const k of Object.keys(view.labels)) if (!/^(Fold|All in)/.test(view.labels[k])) delete view.labels[k];
        paint(); Sound.play('bounce', 4); await wait(p.street);
        break;
      case 'reveal':
        for (const i of e.seats) view.reveal.add(i);
        paint(); await wait(p.reveal);
        break;
      case 'win': {
        if (e.showdown) for (const s of e.shown) view.reveal.add(s.seat);
        view.board = e.board.length; view.win = e; view.winShown = true;
        view.labels = {};
        const real = e.awards.filter((a) => !a.uncalled);
        const byS = {};
        for (const a of real) byS[a.seat] = (byS[a.seat] || 0) + a.amount;
        for (const [seat, amt] of Object.entries(byS)) {
          const sh = e.shown.find((x) => x.seat === +seat);
          view.labels[seat] = `Wins ${fmt(amt)}${sh ? ` · ${sh.name}` : ''}`;
        }
        view.meWon = !!byS[ME];
        paint();
        Sound.play(byS[ME] ? 'bonus' : 'coin');
        if (byS[ME]) for (const id of potBadges(e, ME, game.t.seats[ME].cards, view.lastAggrStreet || '')) badge(id);
        await wait(p.win);
        break;
      }
      case 'out':
        view.labels[e.seat] = `Out · ${ordinal(e.place)}`;
        if (e.seat === ME) Sound.play('lose');
        else if (view.meWon) for (const id of bountyBadge(++game.knockouts)) badge(id);
        paint();
        break;
      default: break;
    }
  }
}
async function run() {
  if (running || !game || game.over) return;
  running = true;
  const my = gen;
  try {
    for (;;) {
      const t = game.t;
      await playEvents(drain(t), my);
      if (my !== gen) return;
      if (t.phase === 'betting') {
        if (t.toAct === ME) break;
        paint();
        await wait(pace().think * (0.8 + Math.random() * 0.5));
        if (my !== gen) return;
        act(t, decide(t, game.prof[t.toAct]));
        save();
        continue;
      }
      if (t.phase === 'over' || t.seats[ME].out) { finishTournament(); break; }
      running = false;
      await new Promise((r) => { nextResolve = r; paint(); setTimeout(r, pace().between); });
      nextResolve = null;
      running = true;
      if (my !== gen) return;
      startHand(t);
      save();
    }
  } finally {
    if (my === gen) { running = false; paint(); if (yourTurn()) Sound.play('click'); }
  }
}
function you(type, to) {
  if (!yourTurn()) return;
  try { act(game.t, { type, to }); } catch { return; }
  raiseTo = 0; delete controls.dataset.open;
  save();
  run();
}

// ── the end of a tournament ──
function finishTournament() {
  if (game.over) return;
  game.over = true;
  const t = game.t, me = t.seats[ME], place = me.place || 1, level = game.level;
  const r = records(ID);
  r.vs ??= {};
  const v = (r.vs[level] ??= { played: 0, won: 0, best: 0, places: [0, 0, 0, 0, 0, 0] });
  v.played++; if (place === 1) v.won++; v.places[place - 1]++;
  v.best = v.best ? Math.min(v.best, place) : place;
  if (place === 1) r.wins++;
  saveRecords(ID, r);
  clearSave();
  const tokens = place === 1 ? Tokens.earn('classic') : 0;
  for (const id of endBadges({ place, level, hintUsed: game.hintUsed, low: game.low })) badge(id);
  statEvent(place === 1 ? 'won' : 'over', ID);
  if (place === 1) Sound.play('highscore');
  const head = place === 1 ? '🏆 You won the tournament!' : `You finished ${ordinal(place)} of 6`;
  const line = place === 1 ? `Last one standing after ${t.handNo} hands on the ${LEVEL_NAME[level]} table.` : `Out in hand ${t.handNo} on the ${LEVEL_NAME[level]} table${place === 2 ? ' — so close!' : '.'}`;
  const shareText = [`${CONFIG.siteName} · Texas Hold'em`, place === 1 ? `🏆 Won a ${LEVEL_NAME[level]} tournament in ${t.handNo} hands` : `♠ ${ordinal(place)} of 6 on ${LEVEL_NAME[level]}`, `${location.host}${location.pathname}`].join('\n');
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${head}</h2>
      <p class="muted">${esc(line)} ${LEVEL_NAME[level]}: ${v.played} played · ${v.won} won · best ${ordinal(v.best)}${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}</p>
      <p><button class="btn primary" data-again>♻️ New tournament</button></p>
      <pre class="ice-share">${esc(shareText)}</pre>
      <p class="ice-share-btns"><button class="btn" data-share>📤 Share</button> <a class="btn wa" href="${whatsappLink(shareText)}" target="_blank" rel="noopener">${WA_ICON} WhatsApp</a></p>
    </div>`;
  resultEl.querySelector('[data-again]').onclick = newTournament;
  resultEl.querySelector('[data-share]').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ text: shareText }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(shareText); } catch { prompt('Copy this:', shareText); }
  };
  paint();
  resultEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}

// ── wiring ──
$('[data-look-slot]').replaceWith(lookSwitch());
$('[data-act="new"]').onclick = () => {
  if (game && !game.over && game.t.handNo > 1 && !confirmNew()) return;
  newTournament();
};
function confirmNew() {
  const b = $('[data-act="new"]');
  if (b.dataset.sure) return true;
  b.dataset.sure = '1'; b.textContent = '♻️ Tap again to start over';
  setTimeout(() => { delete b.dataset.sure; b.textContent = '♻️ New tournament'; }, 3000);
  return false;
}
foldBtn.onclick = () => you('fold');
callBtn.onclick = () => { const L = legal(game.t); you(L.canCheck ? 'check' : 'call'); };
raiseBtn.onclick = () => {
  if (narrow.matches && !controls.dataset.open) { controls.dataset.open = '1'; paint(); controls.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  you('raise', raiseTo);
};
slider.oninput = () => { raiseTo = +slider.value; paintControls(); };
for (const b of document.querySelectorAll('[data-size]')) b.onclick = () => sizeTo(b.dataset.size);
hintBtn.onclick = () => { prefs.hint = !prefs.hint; savePrefs(); paint(); };
$('[data-act="next"]').onclick = () => { if (nextResolve) nextResolve(); };
for (const b of panel.querySelectorAll('[data-pref]')) b.onclick = () => { prefs[b.dataset.pref] = b.dataset.v; savePrefs(); paint(); };
addEventListener('keydown', (e) => {
  if (e.target.closest('input:not([type=range]), textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' && nextResolve) { e.preventDefault(); nextResolve(); return; }
  if (!yourTurn()) return;
  const L = legal(game.t);
  if (k === 'f' && !L.canCheck) you('fold');
  else if (k === 'c') you(L.canCheck ? 'check' : 'call');
  else if (k === 'r' && L.canRaise) you('raise', raiseTo || L.minTo);
});

// test hooks (tools/e2e-holdem.mjs): the live game and a way to deal a known spot
window.holdem = {
  get game() { return game; }, get running() { return running; }, get yourTurn() { return yourTurn(); },
  setPrefs(p) { Object.assign(prefs, p); savePrefs(); paint(); },
  newTournament,
};

const saved = load();
if (saved) resume(saved); else newTournament();
