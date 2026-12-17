// ─────────────────────────────────────────────────────────────
//  DUEL — the shared page for the two-player Classics (Four in a Row, Flip Discs, Dots and Boxes, Mancala,
//  Five in a Row, Battle Fleet, Nine Men's Morris, Backgammon): the picker (Vs computer at Easy, Medium or
//  Hard and which side; Two players on one screen; Online friend), the computer opponent (off the page's
//  thread in duel-worker.js), Take back / Undo, Hint, the result card, records kept on the device, tokens
//  and badges, the music button and online play (online-ui.js, online.js).
//
//  A game gives:
//    rules   start(opts) → state (a plain object: it is copied to the worker and kept for undo)
//            moves(st) → the legal steps for st.turn (0 or 1)    play(st, step) → info (changes st)
//            result(st) → null | 'win0' | 'win1' | 'draw'        clone(st) → a copy
//            enc(step) → short text ([A-Za-z0-9.,:=+-], no spaces)
//            needsDice(st) / setDice(st, [a, b]) — Backgammon only: dice for the turn about to start
//    engine  the URL of a module whose think(st, { level, rng, timeMs }) → { steps: [...] } plays a whole turn
//    view    mount(boardEl, api) and paint(ctx): the board itself; api.tap(step) tries a step
//
//  A turn is one or more steps: it ends when st.turn changes or the game ends (Mancala's extra turns,
//  the lines of Dots and Boxes, a Morris mill's capture, Backgammon's two or four checkers). Online, a
//  whole turn is ONE move in the room, its steps joined by spaces, so the server's "seat 0, then seat 1"
//  turn order holds for every game. Backgammon's dice come from the server (view.rolls[turn]).
// ─────────────────────────────────────────────────────────────
import { classicPage, lookSwitch, look, records, saveRecords, classicBadge, esc } from './classic.js';
import { Tokens } from './tokens.js';
import { CLASSICS } from './games.js';
import { Sound } from './audio.js';
import { onlineUI, endWords } from './online-ui.js';
import { tableMusic } from './duel-music.js';

export const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const MIN_WAIT = 450;                     // the computer never answers faster than this (ms)
const STEP_GAP = 420;                     // between the steps of the computer's turn (ms)

/** A seeded random number generator (mulberry32): the worker uses it so a seed replays a game. */
export const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A roll of two dice; the game's first roll is never a double (as the server rolls it online). */
const roll = (first = false) => { const a = 1 + Math.floor(Math.random() * 6); let b; do b = 1 + Math.floor(Math.random() * 6); while (first && b === a); return [a, b]; };
/** A roll from the server ("3,5") or from here ([3, 5]). */
const pair = (x) => (typeof x === 'string' ? x.split(',').map(Number) : x);

/**
 * @param {object} cfg
 *   id, title ('four in a row' in sentences), rules, engine (URL), view, sides(look) → ['Frost', 'Ember'],
 *   time: { easy, medium, hard } the computer's time cap (ms), flip (a ↻ Turn board button),
 *   score(st) → [text0, text1] for the bar, detail(st, res) → the line under a result,
 *   why(st, res) → 'Four in a row' (how a win came about, for online), drawWhy → 'The board is full',
 *   options: [{ key, values: [[v, label]…], def, online }] — game settings in the picker,
 *   badges(ctx) → badge ids won by a game vs the computer, onStep(info, ctx) → a sound name,
 *   music: a tune for duel-music.js, rewardMoves: turns each an online game needs to pay (default 10),
 *   noDraws, noHint(st) → true while Hint has nothing to show, secret({ seat, room }) → this device's hidden
 *   pieces for its own steps (games whose rules have parse(state, text, mine): Battle Fleet)
 */
export function duel(cfg) {
  classicPage();
  const $ = (s) => document.querySelector(s);
  const R = cfg.rules;
  const boardEl = $('[data-board]'), statusEl = $('[data-status]'), resultEl = $('[data-result]');
  const BADGES = CLASSICS.find((c) => c.id === cfg.id)?.achievements || [];
  const has = (id) => BADGES.some((a) => a.id === id);
  const names = () => cfg.sides(look());
  const PREF = `arcade:${cfg.id}-vs`;
  let prefs = { mode: 'ai', level: 'easy', side: '0' };
  for (const o of cfg.options || []) prefs[o.key] = o.def;
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { /* fresh */ }

  let st, legal = [], over = null, hist = [], turns = [], turnSteps = [], last = null, flipped = false;
  let game = { mode: 'ai', level: 'easy', me: 0, opts: {} };
  let thinking = false, reqId = 0, usedHelp = false, hint = null, hintTimer = 0, worker = null, autoTimer = 0, note = '';
  const vsAI = () => game.mode === 'ai';
  const online = () => game.mode === 'online';
  const myTurn = () => (online() ? !!ol.room && ol.room.seat !== null && ol.room.view.status === 'playing' && st.turn === game.me : !vsAI() || st.turn === game.me);
  const waitingDice = () => !over && !!R.needsDice?.(st);
  const canAct = () => !over && !thinking && myTurn() && !waitingDice();
  const optsFrom = (p, forOnline = false) => Object.fromEntries((cfg.options || []).map((o) => [o.key, forOnline && o.online !== undefined ? o.online : (o.values.some(([v]) => v === p[o.key]) ? p[o.key] : o.def)]));

  // ── the board's own view ──
  const api = {
    tap(s) { if (!canAct()) return false; clearHint(); step(s); return true; },
    get canAct() { return canAct(); },
    get state() { return st; },
    get legal() { return legal; },
    nope() { Sound.play('bounce', 0); },
    say(t) { statusEl.textContent = t; },
    repaint: () => paint(),
    get room() { try { return ol.room || null; } catch { return null; } },   // (ol is made below)
    get game() { return game; },
  };
  cfg.view.mount(boardEl, api);

  function resetBoard(opts) {
    st = R.start(opts); legal = R.moves(st); over = R.result(st); hist = []; turns = []; turnSteps = []; last = null; note = '';
    clearTimeout(autoTimer);
  }
  function newGame() {
    reqId++; thinking = false; hint = null; usedHelp = false;
    if (prefs.mode === 'online' && ol.active) { paint(); return; }   // an online game carries on; ✖ Leave ends it
    const mode = ['two', 'online'].includes(prefs.mode) ? prefs.mode : 'ai';
    game = { mode, level: LEVEL_NAME[prefs.level] ? prefs.level : 'easy', me: prefs.side === '1' ? 1 : prefs.side === 'r' ? (Math.random() < 0.5 ? 0 : 1) : 0, opts: optsFrom(prefs, mode === 'online') };
    if (online()) { game.me = 0; panel.open = true; }               // no seat until a game link is made
    flipped = cfg.flip && vsAI() && game.me === 1;
    resetBoard(game.opts); resultEl.hidden = true;
    if (!online() && waitingDice()) R.setDice(st, roll(true)), legal = R.moves(st);
    paint(true);
    music.play(true);
    afterTurnStart();
  }

  // ── steps and turns ──
  function step(s, { remote = false, quiet = false } = {}) {
    hist.push({ st: R.clone(st), turns: turns.slice(), turnSteps: turnSteps.slice(), last, note });
    const mover = st.turn, text = R.enc(s);
    const info = R.play(st, s) || {};
    last = { step: s, mover, info };
    turnSteps.push(text);
    over = R.result(st);
    const ended = st.turn !== mover || !!over;
    if (ended) { turns.push(turnSteps.join(' ')); turnSteps = []; }
    note = '';
    if (ended && !over && R.needsDice?.(st)) {
      if (!online()) R.setDice(st, roll());
      else { const d = ol.room?.view?.rolls?.[turns.length]; if (d) R.setDice(st, pair(d)); }
    }
    legal = waitingDice() ? [] : R.moves(st);
    if (!quiet) Sound.play(cfg.onStep?.(info, { st, mover, s }) || 'click');
    if (online()) {
      if (ended && !remote) sendTurn(turns[turns.length - 1], over, mover);
      paint(quiet);
      if (over && !remote) { onlineOver = rulesWords(over); showOnlineEnd(); }
      if (!over && !remote) afterTurnStart();
      return;
    }
    paint();
    if (over) finish();
    else if (ended) afterTurnStart();
    else if (vsAI() && st.turn !== game.me) { /* the computer's turn goes on: computerMove plays its steps */ }
  }
  /** A new turn has begun: the computer plays, or a forced pass plays itself. */
  function afterTurnStart() {
    if (over) return;
    if (vsAI() && st.turn !== game.me) { computerMove(); return; }
    if (myTurn() && legal.length === 1 && legal[0].auto) {          // a step with only one answer (Battle Fleet's report)
      const id = reqId;
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (id === reqId && canAct() && legal.length === 1 && legal[0].auto) step(legal[0]); }, 450);
      return;
    }
    if (myTurn() && legal.length === 1 && legal[0].pass) {
      note = cfg.passWords?.(st) || 'No move: your turn passes.';
      paint();
      const id = reqId;
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (id === reqId && canAct() && legal.length === 1 && legal[0].pass) { const n = note; step(legal[0]); note = n; paint(); } }, 1300);
    }
  }

  // ── the computer ──
  function startWorker() {
    if (worker !== null) return worker;
    try { worker = new Worker(new URL('./duel-worker.js', import.meta.url), { type: 'module' }); worker.onerror = () => { worker = false; }; } catch { worker = false; }
    return worker;
  }
  /** Ask the engine for a whole turn at `level` for the side to move; calls back with its steps. */
  function ask(level, done) {
    const id = ++reqId, seed = (Math.random() * 2 ** 31) | 0, t0 = performance.now(), snap = R.clone(st);
    const timeMs = cfg.time?.[level] ?? 0;
    const answer = (steps) => { if (id !== reqId) return; setTimeout(() => { if (id === reqId) done(steps || []); }, Math.max(0, MIN_WAIT - (performance.now() - t0))); };
    const w = startWorker();
    const local = () => import(cfg.engine).then((m) => answer(m.think(snap, { level, rng: Math.random, timeMs: timeMs || 600 }).steps)).catch(() => answer([]));
    if (w) {
      const onMsg = (e) => {
        if (e.data.id !== id) return;
        w.removeEventListener('message', onMsg);
        if (e.data.error) { console.warn(e.data.error); local(); } else answer(e.data.steps);
      };
      w.addEventListener('message', onMsg);
      w.postMessage({ id, engine: cfg.engine, st: snap, level, seed, timeMs });
    } else setTimeout(() => { if (id === reqId) local(); }, 30);
  }
  /** A step as the rules know it: by its text among the legal ones, or (games with hidden pieces, whose steps
   *  can't all be listed) through the rules' own parse(state, text, mine). */
  const byText = (text, mine) => (R.parse ? R.parse(st, text, mine) : legal.find((x) => R.enc(x) === text) || null);
  const findStep = (s) => (s ? byText(R.enc(s)) : null);
  function computerMove() {
    thinking = true; paint();
    ask(game.level, (steps) => {
      const mover = st.turn, id = reqId;
      const next = (i) => {
        if (id !== reqId || over || st.turn !== mover) { thinking = false; paint(); return; }
        const s = findStep(steps[i]) || (i >= steps.length ? legal[0] : null) || legal[0];
        if (!s) { thinking = false; paint(); return; }
        const lastOne = i >= steps.length - 1;
        if (lastOne) thinking = false;
        step(s);
        if (!over && st.turn === mover) { thinking = true; paint(); setTimeout(() => next(i + 1), STEP_GAP); }
        else { thinking = false; paint(); }
      };
      next(0);
    });
  }
  function showHint() {
    if (!vsAI() || !canAct()) return;
    usedHelp = true; thinking = true; paint(); statusEl.textContent = 'Looking for a good move';
    ask('hint', (steps) => {
      thinking = false;
      hint = findStep(steps[0]) || null;
      clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint = null; paint(); }, 5000);
      paint();
    });
  }
  function clearHint() { if (hint) { hint = null; clearTimeout(hintTimer); } }

  // ── painting ──
  function paint(instant = false) {
    const N = names();
    cfg.view.paint({ st, legal, last, hint, flipped, over, mine: canAct(), instant, names: N, look: look(), game, thinking, online: online(), seat: ol.room?.seat ?? null });
    const sc = cfg.score?.(st);
    if (sc) { $('[data-count0]').textContent = sc[0]; $('[data-count1]').textContent = sc[1]; }
    const extra = !over && cfg.statusExtra ? cfg.statusExtra(st, { mine: canAct(), mid: turnSteps.length > 0 }) : '';
    const tail = extra ? ` — ${extra}` : '';
    let t;
    if (online() && !over) t = onlineStatus(tail);
    else if (online()) t = onlineOver || 'Game over.';
    else if (over) t = over === 'draw' ? 'A draw.' : vsAI() ? (over === `win${game.me}` ? 'You win!' : 'The computer wins.') : `${N[over === 'win0' ? 0 : 1]} wins!`;
    else if (vsAI() && st.turn !== game.me) t = `The computer (${LEVEL_NAME[game.level]}) is ${cfg.thinkWord || 'thinking'}`;
    else if (vsAI()) t = `Your move${tail}`;
    else t = `${N[st.turn]} to move${tail}`;
    if (note && !over) t = `${note} ${t}`;
    statusEl.textContent = t;
    statusEl.dataset.side = over ? '' : st.turn;
    statusEl.classList.toggle('thinking', thinking && !over);
    paintPanel();
  }
  function paintPanel() {
    for (const b of panel.querySelectorAll('[data-pref]')) b.classList.toggle('on', String(prefs[b.dataset.pref]) === b.dataset.v);
    panel.dataset.mode = prefs.mode;
    const optText = (cfg.options || []).filter((o) => prefs.mode !== 'online' || o.online === undefined).map((o) => o.values.find(([v]) => v === prefs[o.key])?.[1]).filter(Boolean).join(' · ');
    summaryEl.textContent = prefs.mode === 'two' ? `👥 Two players${optText ? ` · ${optText}` : ''}` : prefs.mode === 'online' ? `🌐 Online friend${ol.room ? ` · game ${ol.room.code}` : ''}` : `🤖 Vs computer · ${LEVEL_NAME[prefs.level] || 'Easy'} · ${{ 0: 'you go first', 1: 'you go second', r: 'random side' }[prefs.side] || 'you go first'}${optText ? ` · ${optText}` : ''}`;
    undoBtn.textContent = vsAI() ? '↶ Take back' : '↶ Undo';
    undoBtn.title = vsAI() ? 'Take back your last move and the computer\'s reply' : 'Take back a move';
    undoBtn.disabled = !canUndo();
    undoBtn.hidden = online() && !turnSteps.length;
    hintBtn.hidden = !vsAI();
    hintBtn.disabled = !vsAI() || !canAct() || !!cfg.noHint?.(st);
    newBtn.textContent = online() && ol.active ? '✖ Leave game' : '♻️ New game';
    const player = online() && ol.room?.seat != null && ol.room.view.status === 'playing' && !over;
    drawBtn.hidden = resignBtn.hidden = !player;
    drawBtn.disabled = player && ol.room.view.draw_offer !== null;
    if (cfg.noDraws) drawBtn.hidden = true;
    if (flipBtn) flipBtn.hidden = !cfg.flip;
    const rec = (records(cfg.id).vs || {})[prefs.level];
    const changed = !over && hist.length && (prefs.mode !== game.mode || (vsAI() && prefs.level !== game.level));
    recordEl.textContent = changed ? (online() ? 'Your choice starts when you leave this game.' : 'Your choice starts with ♻️ New game.') : prefs.mode !== 'ai' ? '' : rec ? `${rec.w} won${cfg.noDraws ? '' : ` · ${rec.d} drawn`} · ${rec.l} lost` : 'No games at this level yet';
  }

  // ── finishing a game on this device ──
  function finish() {
    const N = names();
    reqId++; thinking = false; hint = null;
    Sound.play(over === 'draw' ? 'pass' : 'levelup');
    music.play(false);
    let head = over === 'draw' ? '🤝 A draw' : `🏆 ${N[over === 'win0' ? 0 : 1]} wins!`, extra = '';
    if (vsAI()) {
      const r = records(cfg.id); r.vs ??= {}; const rec = (r.vs[game.level] ??= { w: 0, d: 0, l: 0 });
      const outcome = over === `win${game.me}` ? 'w' : over === 'draw' ? 'd' : 'l';
      rec[outcome]++; saveRecords(cfg.id, r);
      const tokens = outcome === 'w' ? Tokens.earn('classic') : 0;
      head = outcome === 'w' ? `🏆 You beat the computer on ${LEVEL_NAME[game.level]}!` : outcome === 'd' ? '🤝 A draw' : '🤖 The computer wins';
      extra = ` · ${LEVEL_NAME[game.level]}: ${rec.w} won${cfg.noDraws ? '' : ` · ${rec.d} drawn`} · ${rec.l} lost${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}`;
      const badge = (id) => has(id) && classicBadge(cfg.id, id, BADGES);
      if (outcome === 'w') {
        badge(`beat-${game.level}`);
        if (game.level !== 'easy' && !usedHelp) badge('clean');
      } else if (outcome === 'd' && game.level === 'hard') badge('draw-hard');
      for (const id of cfg.badges?.({ st, outcome, level: game.level, me: game.me, usedHelp, turns }) || []) badge(id);
    }
    resultEl.hidden = false;
    resultEl.innerHTML = `<div class="hall-card classic-win">
        <h2>${head}</h2>
        <p class="muted">${cfg.detail ? cfg.detail(st, over, N) : ''}${extra}</p>
        <p class="ice-share-btns"><button class="btn primary" data-again>♻️ Play again</button></p>
      </div>`;
    resultEl.querySelector('[data-again]').onclick = () => newGame();
    resultEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }

  // ── buttons ──
  const drawBtn = $('[data-act="draw"]'), resignBtn = $('[data-act="resign"]'), newBtn = $('[data-act="new"]'), flipBtn = $('[data-act="flip"]');
  const undoBtn = $('[data-act="undo"]'), hintBtn = $('[data-act="hint"]'), panel = $('[data-vs-panel]'), recordEl = $('[data-record]'), summaryEl = $('[data-vs-summary]');
  panel.open = innerWidth > 700;                          // on a phone the picker folds away (tap to change)
  hintBtn.onclick = showHint;
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pref]');
    if (!b) return;
    prefs[b.dataset.pref] = b.dataset.v;
    try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* private mode */ }
    Sound.play('click');
    if (b.dataset.pref === 'mode' && ol.active && b.dataset.v !== 'online') { prefs.mode = 'online'; paint(); statusEl.textContent = 'Leave this online game first (✖ Leave game).'; return; }
    if (!hist.length || over || online()) newGame(); else paint();
  });
  newBtn.onclick = () => {
    if (online() && ol.active) {
      if (!over && ol.room.seat !== null && ol.room.view.status === 'playing' && !newBtn.dataset.armed) {
        newBtn.dataset.armed = '1'; newBtn.textContent = '✖ Tap again to leave';
        setTimeout(() => { delete newBtn.dataset.armed; paint(); }, 3000);
        return;
      }
      delete newBtn.dataset.armed; ol.leave(); return;
    }
    newGame();
  };
  function twoStep(btn, label, armed, act) {
    let t = 0;
    btn.onclick = () => {
      if (btn.dataset.armed) { clearTimeout(t); delete btn.dataset.armed; btn.textContent = label; act(); return; }
      btn.dataset.armed = '1'; btn.textContent = armed;
      t = setTimeout(() => { delete btn.dataset.armed; btn.textContent = label; }, 3000);
    };
  }
  twoStep(resignBtn, '🏳️ Resign', '🏳️ Tap again to resign', () => ol.resign());
  twoStep(drawBtn, '🤝 Offer a draw', '🤝 Tap again to offer', () => ol.offerDraw());
  function canUndo() {
    if (!hist.length) return false;
    if (online()) return turnSteps.length > 0 && myTurn() && !last?.step?.auto;
    if (vsAI()) return (turnSteps.length > 0 && st.turn === game.me) || hist.some((h) => h.st.turn === game.me && !h.turnSteps.length);
    return true;
  }
  function restore(h) {
    st = h.st; turns = h.turns; turnSteps = h.turnSteps; last = h.last; note = h.note || ''; over = null; resultEl.hidden = true;
    legal = waitingDice() ? [] : R.moves(st);
  }
  undoBtn.onclick = () => {
    if (!canUndo()) return;
    clearTimeout(autoTimer); clearHint();
    if (online() || !vsAI() || (turnSteps.length && st.turn === game.me && !thinking)) restore(hist.pop());
    else {
      reqId++; thinking = false; usedHelp = true;
      let h = null;
      while (hist.length) { h = hist.pop(); if (h.st.turn === game.me && !h.turnSteps.length) break; }
      restore(h);
    }
    if (vsAI()) usedHelp = true;
    music.play(true);
    Sound.play('click'); paint(true);
  };
  if (flipBtn) flipBtn.onclick = () => { flipped = !flipped; paint(); };
  $('[data-look-slot]').appendChild(lookSwitch(() => paint()));
  const music = tableMusic(cfg.music, $('[data-act="music"]'));
  addEventListener('resize', () => paint(true));

  // ── online: against a friend in another browser ──
  let onlineOver = '';
  const ol = onlineUI({
    game: cfg.id, title: cfg.title, get sides() { return names(); },
    setupEl: $('[data-online]'), barEl: $('[data-online-bar]'), rewardMoves: cfg.rewardMoves,
    seatPref: () => (prefs.side === '1' ? 1 : prefs.side === 'r' ? 'r' : 0),
    onView: onlineView,
    onLeave: () => { prefs.mode = 'online'; newGame(); },
    onStatus: (t) => { statusEl.textContent = t; },
  });
  function onlineStatus(tail) {
    const r = ol.room, v = r?.view, N = names();
    if (!v) return 'Make a game link and send it to a friend.';
    if (v.status === 'waiting') return r.seat === null ? 'Join to play.' : 'Waiting for your friend to join…';
    if (r.seat === null) return `${N[st.turn]} (${v.names[st.turn]}) to move.`;
    if (waitingDice()) return 'Rolling the dice…';
    return st.turn === game.me ? `Your move${tail}.` : `${v.names[1 - r.seat]} is ${cfg.thinkWord || 'thinking'}.`;
  }
  /** How a finished position came about (for the online end line). */
  function rulesWords(res) {
    const N = names();
    if (res === 'draw') return `${cfg.drawWhy?.(st) || 'A draw by the rules'}: a draw.`;
    const w = res === 'win0' ? 0 : 1;
    return `${cfg.why?.(st, res) || 'Game over'}: ${N[w]} wins!`;
  }
  const rulesEnd = (res) => (res === 'draw' ? { result: 'draw', reason: 'rules' } : { result: res === 'win0' ? '0' : '1', reason: 'mate' });
  async function sendTurn(text, res) {
    const err = await ol.send(text, res ? rulesEnd(res) : undefined);
    if (err) statusEl.textContent = `${err} The board shows the game as it stands.`;
  }
  function onlineView(v, r) {
    game = { mode: 'online', level: game.level, me: r.seat === 1 ? 1 : 0, opts: optsFrom(prefs, true) };
    prefs.mode = 'online';
    music.play(v?.status === 'playing');
    flipped = !!cfg.flip && (r.seat === 1 || (r.seat === null && v?.status === 'waiting' && !v.names[1]));
    if (!v || v.status === 'waiting') { resetBoard(game.opts); onlineOver = ''; resultEl.hidden = true; paint(true); return; }
    // my own unfinished turn survives a refresh only if the room hasn't moved on
    const pending = turns.length === v.moves.length ? turnSteps.slice() : [];
    if (turns.length > v.moves.length || turns.some((t, i) => t !== v.moves[i]) || (turnSteps.length && !pending.length) || (!turns.length && !turnSteps.length)) {
      resetBoard(game.opts); onlineOver = ''; resultEl.hidden = true;
    }
    if (!turns.length && !turnSteps.length && R.needsDice?.(st) && v.rolls?.[0]) { R.setDice(st, pair(v.rolls[0])); legal = R.moves(st); }
    let bad = false;
    for (let i = turns.length; i < v.moves.length && !bad; i++) {
      const parts = v.moves[i].split(' ');
      if (turnSteps.length) { while (hist.length && turnSteps.length) restore(hist.pop()); }
      for (let k = 0; k < parts.length; k++) {
        const s = byText(parts[k], cfg.secret?.({ seat: st.turn, room: r }));
        if (!s || over) {
          if (!s && r.seat !== null && v.status === 'playing' && i === v.moves.length - 1 && v.ply % 2 === r.seat) ol.claim(String(r.seat), 'illegal');
          if (!s) statusEl.textContent = 'A move in this game breaks the rules.';
          bad = true; break;
        }
        step(s, { remote: true, quiet: i < v.moves.length - 1 || k < parts.length - 1 });
      }
    }
    if (!bad && !over && waitingDice() && v.rolls?.[turns.length]) { R.setDice(st, pair(v.rolls[turns.length])); legal = R.moves(st); }
    if (v.status === 'playing' && over && r.seat !== null && v.ply % 2 === r.seat) ol.claim(...Object.values(rulesEnd(over)));
    if (v.status === 'over') {
      const why = v.reason === 'mate' ? (over ? cfg.why?.(st, over) : '') || 'Game over' : '';
      onlineOver = endWords(v, r.seat, names(), v.reason === 'rules' ? `${cfg.drawWhy?.(st) || 'A draw by the rules'}: a draw.` : why);
      over ||= v.result === '0' ? 'win0' : v.result === '1' ? 'win1' : 'draw';
      showOnlineEnd();
    }
    paint(true);
    if (v.status === 'playing' && !over) afterTurnStart();
  }
  function showOnlineEnd() {
    const r = ol.room, v = r?.view;
    resultEl.hidden = false;
    music.play(false);
    const player = r && r.seat !== null;
    const done = v?.status === 'over';
    const won = over === `win${game.me}`;
    const again = !player ? '' : v.next_code ? '<button class="btn primary" data-follow>▶ Play the rematch</button>' : `<button class="btn primary" data-rematch ${done ? '' : 'disabled'}>🔁 Rematch (swap sides)</button>`;
    const rew = r?.reward && (r.reward.tokens || r.reward.badges.length) ? ` · <b>+${r.reward.tokens} 🪙</b>` : '';
    resultEl.innerHTML = `<div class="hall-card classic-win">
        <h2>${over === 'draw' ? '🤝' : player && won ? '🏆' : '🎲'} ${esc(onlineOver)}</h2>
        <p class="muted">${cfg.detail ? cfg.detail(st, over, names()) : ''}${rew}${v?.next_code ? ' Your friend wants a rematch.' : ''}</p>
        <p class="ice-share-btns">${again} <button class="btn" data-leave>✖ Leave</button></p>
      </div>`;
    resultEl.querySelector('[data-rematch]')?.addEventListener('click', (e) => { e.target.disabled = true; resultEl.hidden = true; ol.rematch(); });
    resultEl.querySelector('[data-follow]')?.addEventListener('click', () => { resultEl.hidden = true; ol.follow(); });
    resultEl.querySelector('[data-leave]').onclick = () => ol.leave();
    paint();
  }

  newGame();
  ol.ready().then((on) => { $('[data-online-chip]').hidden = !on; if (!on && prefs.mode === 'online') { prefs.mode = 'ai'; newGame(); } });
  ol.start().then((opened) => { if (opened) { prefs.mode = 'online'; panel.open = innerWidth > 700; paint(); } });
  // for tests (tools/e2e-duels.mjs): the state, the legal steps, and a way to play a step by its text
  const handle = {
    get state() { return st; }, get shared() { return R.shared ? R.shared(st) : st; },
    get legal() { return legal; }, get over() { return over; }, get game() { return game; },
    get online() { return ol; }, get thinking() { return thinking; }, get hint() { return hint; }, get turns() { return turns.slice(); },
    get steps() { return hist.length; }, get music() { return music; },
    play(text) { const s = legal.find((x) => R.enc(x) === text); return s ? api.tap(s) : false; },
    tapStep: (s) => api.tap(s), enc: (s) => R.enc(s),
    newGame, setPrefs(p) { prefs = { ...prefs, ...p }; newGame(); },
    load(state) { reqId++; thinking = false; newGame(); reqId++; thinking = false; st = state; legal = waitingDice() ? [] : R.moves(st); over = R.result(st); hist = []; turns = []; turnSteps = []; paint(true); afterTurnStart(); },
  };
  window.duel = handle;
  return handle;
}

/** The markup every duel page shares around its board (play.html calls nothing: the build copies it). */
export const DUEL_DOCS = 'see classics/four-in-a-row/play.html';
