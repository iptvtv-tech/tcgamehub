// ─────────────────────────────────────────────────────────────
//  POOL — the page for 8-Ball and 9-Ball (/classics/8-ball/, /classics/9-ball/): against the computer
//  (Easy, Medium, Hard), two players on one screen, or a friend online (online.js + online-ui.js).
//
//  Aim by dragging on the table (or tapping where to aim); ◀ ▶ and the arrow keys fine-tune. Pull the
//  cue down on the power bar and let go to shoot, or hold Space. Tap the cue ball's face for spin. With
//  ball in hand, drag the white ball where you want it. On the 8, tap the pocket you're calling.
//  With a finger (phones), the table holds the cue instead: drag anywhere and the cue swings round the cue
//  ball (slowly = finely), so the thumb stays off the line of the shot; a quick tap still aims at a spot.
//  ⛶ Full screen lays the scoreboard, power bar and spin ball over the edges of a table that fills the screen.
//
//  Every shot is numbers (rules.js encodeShot), played out by the same physics everywhere, so an online
//  friend's browser replays your shots exactly. Online, one move is one visit to the table: all your shots
//  until you miss or foul, sent together, and your friend watches them played back.
//  Wins against the computer earn tokens and count towards the badges; records are kept on the device.
// ─────────────────────────────────────────────────────────────
import { Sim, freeSpot } from './physics.js';
import { SOLIDS, STRIPES, POCKET_NAMES } from './rules.js';
import { rulesFor, tableFor, isSnooker, isBilliards, isHall } from './variants.js';
import { BILLIARD_COLORS, colourOf } from './billiards.js';
import { nameOf, redsLeft, remaining, needsSnookers, concede, COLOURS } from './snooker.js';
import { plan } from './ai.js';
import { TableView, guideFor, BALL_COLORS, SNOOKER_COLORS } from './render.js';
import { PoolSound as SoundOfPool } from './sound.js';
import { HallSound } from './hall-sound.js';
import { classicPage, lookSwitch, look, esc, records, saveRecords, classicBadge } from '../classic.js';
import { Tokens } from '../tokens.js';
import { CLASSICS } from '../games.js';
import { onlineUI, endWords } from '../online-ui.js';

const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const deg = Math.PI / 180;

const IDS = { '8ball': ['8-ball', '8-Ball'], '9ball': ['9-ball', '9-Ball'], snooker: ['snooker', 'Snooker'], snooker6: ['six-red', 'Six-Red Snooker'], billiards: ['billiards', 'English Billiards'] };

export function poolPage(variant) {
  classicPage();
  const [id, title] = IDS[variant] || IDS['8ball'];
  const RU = rulesFor(variant), POOL = tableFor(variant), snk = isSnooker(variant), bil = isBilliards(variant), hall = isHall(variant), PoolSound = hall ? HallSound : SoundOfPool;
  const { newGame, cloneState, prepare, judge, targets, onTheEight, canPlace, validShot, seedOf, encodeShot, decodeShot } = RU;
  const BADGES = CLASSICS.find((c) => c.id === id)?.achievements || [];
  const $ = (s) => document.querySelector(s);
  const canvas = $('[data-canvas]'), stage = $('[data-stage]'), statusEl = $('[data-status]'), scoreEl = $('[data-score]'), resultEl = $('[data-result]');
  const panel = $('[data-vs-panel]'), summaryEl = $('[data-vs-summary]'), recordEl = $('[data-record]'), newBtn = $('[data-act="new"]');
  const powerEl = $('[data-power]'), powerFill = $('[data-power-fill]'), powerCue = $('[data-power-cue]'), spinEl = $('[data-spin]'), spinDot = $('[data-spin-dot]');
  const view = new TableView(canvas, POOL);
  view.setLook(look());

  // ── who plays (remembered on the device) ──
  const PREF = `arcade:${id}-vs`;
  let prefs = { mode: 'ai', level: 'easy', side: 'w', guide: true };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { /* fresh */ }
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* private mode */ } };

  // ── the game ──
  let g = null;                 // rules state (rules.js)
  let game = { mode: 'ai', level: 'easy', me: 0 };   // me: the human's seat against the computer
  let names = ['You', 'Computer'];
  let phase = 'aim';            // 'aim' | 'moving' | 'thinking' | 'over' | 'waiting'
  let aim = { ux: 1, uy: 0 }, spin = { top: 0, side: 0 }, power = 0, call = null;
  let hand = null;              // ball in hand: { x, y, ok }
  let shot = null;              // the shot running: { start, shot, sim, seen }
  let ended = null, visitShots = [], aiTimer = 0, aiAnim = null, lastReport = null, foulFlash = 0;
  let stats = null;             // this game's facts for badges
  const vsAI = () => game.mode === 'ai';
  const online = () => game.mode === 'online';
  const seatOf = (turn) => turn;   // seat 0 breaks first in a fresh game
  const myTurn = () => {
    if (!g || g.over || phase !== 'aim') return false;
    if (vsAI()) return g.turn === game.me;
    if (online()) return !!ol.room && ol.room.seat !== null && ol.room.view?.status === 'playing' && g.turn === ol.room.seat && !replaying;
    return true;
  };

  function start(seed, breaker) {
    g = newGame(variant, seed, breaker);
    view.resetOrient();
    phase = 'aim'; ended = null; shot = null; visitShots = []; lastReport = null; call = null; power = 0;
    spin = { top: 0, side: 0 }; paintSpin();
    stats = { visitPots: [0, 0], ranRack: false, bankWin: false, myShots: 0, oppShotsAfterBreak: 0, colourRun: [0, 0], cannonRun: [0, 0], bestCannons: [0, 0], inoffs: [0, 0] };
    resultEl.hidden = true;
    pointAim();
    setHand();
    paint();
    maybeComputer();
  }
  function newGame_() {
    clearTimeout(aiTimer); aiAnim = null;
    if (prefs.mode === 'online' && ol.active) { paint(); return; }   // an online game carries on; ✖ Leave ends it
    const mode = ['two', 'online'].includes(prefs.mode) ? prefs.mode : 'ai';
    game = { mode, level: LEVEL_NAME[prefs.level] ? prefs.level : 'easy', me: 0 };
    if (mode === 'ai') {
      names = ['You', `Computer (${LEVEL_NAME[game.level]})`];
      const youBreak = prefs.side === 'w' || (prefs.side === 'r' && Math.random() < 0.5);
      game.me = 0;
      start((Math.random() * 4294967296) >>> 0, youBreak ? 0 : 1);
    } else if (mode === 'two') {
      names = ['Player 1', 'Player 2'];
      start((Math.random() * 4294967296) >>> 0, 0);
    } else {
      names = ['…', '…']; g = null; phase = 'waiting'; panel.open = true; paint();
    }
  }

  /** Point the cue at the best-looking legal ball (a starting aim; the player turns it from there). */
  function pointAim() {
    const cue = g.balls.find((b) => b.n === 0);
    const legal = targets(g).map((n) => g.balls.find((b) => b.n === n && b.on)).filter(Boolean);
    const t = legal.sort((a, b) => ((a.x - cue.x) ** 2 + (a.y - cue.y) ** 2) - ((b.x - cue.x) ** 2 + (b.y - cue.y) ** 2))[0];
    if (!t) return;
    const dx = t.x - cue.x, dy = t.y - cue.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    aim = { ux: dx / d, uy: dy / d };
  }
  function setHand() {
    if (!g.inHand) { hand = null; return; }
    const cue = g.balls.find((b) => b.n === 0);
    hand = { x: cue.x, y: cue.y, ok: canPlace(g, cue.x, cue.y), kitchen: g.inHand === 'anywhere' ? false : g.inHand };
    if (!hand.ok) {   // find a free place to start from
      for (let x = POOL.HEAD_X - 120; x > POOL.R; x -= 40) for (let y = POOL.H / 2; y > POOL.R && y < POOL.H - POOL.R; y += (y >= POOL.H / 2 ? 1 : -1) * 0) { if (canPlace(g, x, y)) { hand = { x, y, ok: true, kitchen: hand.kitchen }; break; } break; }
      if (!hand.ok) for (let x = POOL.R + 5; x < POOL.W && !hand.ok; x += 33) for (let y = POOL.R + 5; y < POOL.H; y += 31) if (canPlace(g, x, y)) { hand = { x, y, ok: true, kitchen: hand.kitchen }; break; }
    }
    Object.assign(cue, { x: hand.x, y: hand.y });
  }

  // ── shooting ──
  const aimInts = () => ({ dx: Math.round(aim.ux * 10000), dy: Math.round(aim.uy * 10000) });
  function makeShot(p) {
    const s = { ...aimInts(), power: Math.max(1, Math.min(100, Math.round(p * 100))), top: Math.round(spin.top * 10), side: Math.round(spin.side * 10), place: null, call: null };
    if (g.inHand && hand) s.place = { x: Math.round(hand.x * 10) / 10, y: Math.round(hand.y * 10) / 10 };
    if (onTheEight(g)) s.call = call ?? autoCall();
    return s;
  }
  /** The pocket the guide line points the 8 at. */
  function autoCall() {
    const gd = guideFor(g.balls, aim.ux, aim.uy, [8]);
    if (!gd.obj) return 0;
    let best = 0, bv = -Infinity;
    POOL.POCKET_AIM.forEach((p, i) => { const dx = p.x - gd.obj.x, dy = p.y - gd.obj.y, d = Math.sqrt(dx * dx + dy * dy); const v = (dx * gd.obj.ux + dy * gd.obj.uy) / d; if (v > bv) { bv = v; best = i; } });
    return best;
  }
  function shoot(p) {
    if (!myTurn() || p < 0.02) return;
    if (g.inHand && !hand?.ok) { statusEl.textContent = 'The cue ball can\'t go there — put it somewhere free first.'; return; }
    const s = makeShot(p);
    if (!validShot(g, s)) { statusEl.textContent = 'That shot isn\'t allowed from here.'; return; }
    if (online()) visitShots.push(encodeShot(s));
    run(s);
  }
  function run(s, opts = {}) {
    const startState = prepare(g, s);
    shot = { start: startState, shot: s, sim: new Sim(startState.balls, s, POOL), seen: 0, opts };
    g = startState;         // the cue ball where it was placed
    hand = null; phase = 'moving'; power = 0; paintPower();
    PoolSound.unlock();
    PoolSound.strike(s.power / 100);
    paint();
  }
  function finish() {
    const { start: st, shot: s, sim, opts } = shot;
    const { next, report } = judge(st, s, sim);
    const who = st.turn;
    shot = null; lastReport = report;
    // facts for the badges
    if (!report.foul) { stats.visitPots[who] += report.potted.length; }
    if (report.banked?.length && !report.foul && who === game.me) stats.bank = true;
    if (who !== g.breaker) stats.oppShot = true;
    g = next;
    if (report.foul) { PoolSound.foul(); foulFlash = performance.now(); }
    if (hall) refereeAfter(st, report, who);
    if (g.turn !== who || g.over) stats.visitPots[who] = 0;
    phase = g.over ? 'over' : 'aim';
    if (!g.over) { call = null; if (g.turn !== who || g.inHand) pointAim(); setHand(); }
    statusEl.textContent = '';
    if (online() && !opts.replay) onlineAfterShot(who);
    if (g.over) gameOver(report);
    paint(report);
    maybeComputer();
    if (opts.then) setTimeout(opts.then, 300);
    else if (online() && replayQueue.length) { const [a, b] = replayQueue; replayQueue = []; onlineView(a, b); }
  }

  // ── the snooker hall: the referee, the applause, and patience ──
  function refereeAfter(st, report, who) {
    if (report.foul) { PoolSound.callFoul(report.foulPts); return; }
    if (report.facts?.respot) { PoolSound.call('Re-spotted black.'); return; }
    // the colours in order, one visit: for "Down to the Black"
    if (report.points && typeof st.on === 'number' && st.on === 16 + stats.colourRun[who]) stats.colourRun[who]++;
    if (g.turn !== who) stats.colourRun[who] = 0;
    if (bil) {
      if (report.facts?.cannon) { stats.cannonRun[who]++; stats.bestCannons[who] = Math.max(stats.bestCannons[who], stats.cannonRun[who]); }
      if (report.facts?.inoff) stats.inoffs[who]++;
      if (g.turn !== who) stats.cannonRun[who] = 0;
    }
    if (report.points) {
      if (!g.over) PoolSound.callBreak(g.brk);
      const before = g.brk - report.points;
      if (g.brk >= 100 && before < 100) PoolSound.applause(1);
      else if (g.brk >= 50 && before < 50) PoolSound.applause(0.55);
    } else if (st.brk >= 20 && g.turn !== who) PoolSound.applause(Math.min(0.5, st.brk / 120));
  }
  let aimSince = 0, hushed = false;
  /** Called every frame: a player standing over the shot too long gets the hall restless, then hushed. */
  function patience(now) {
    if (!hall) return;
    const human = myTurn() && !aiAnim && phase === 'aim';
    if (!human) { aimSince = 0; hushed = false; PoolSound.waiting(0); return; }
    if (!aimSince) aimSince = now;
    const secs = (now - aimSince) / 1000;
    if (!hushed) PoolSound.waiting(secs);
    if (secs > HUSH_AFTER && !hushed) { hushed = true; PoolSound.hush(); statusEl.dataset.hush = '1'; statusEl.textContent = 'Shh… quiet, please.'; setTimeout(() => { delete statusEl.dataset.hush; if (myTurn()) statusEl.textContent = statusText(); }, 4000); }
  }
  const HUSH_AFTER = 22;

  // ── the computer ──
  let worker = null;
  try { worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' }); } catch { worker = null; }
  let aiReq = 0;
  function think(state, level) {
    const req = ++aiReq;
    return new Promise((resolve) => {
      const local = () => setTimeout(() => resolve(plan(state, level)), 30);
      if (!worker) { local(); return; }
      const t = setTimeout(() => { worker.onmessage = null; local(); }, 8000);
      worker.onmessage = (e) => { if (e.data.req !== req) return; clearTimeout(t); resolve(e.data.shot); };
      worker.onerror = () => { clearTimeout(t); worker = null; local(); };
      worker.postMessage({ req, state, level });
    });
  }
  function maybeComputer() {
    if (!vsAI() || !g || g.over || g.turn === game.me || phase !== 'aim') return;
    if (snk && redsLeft(g) === 0 && needsSnookers(g, g.turn) && g.score[game.me] - g.score[g.turn] > remaining(g) + 7) { giveUp(g.turn); return; }
    phase = 'thinking'; paint();
    const req = aiReq + 1, startedAt = performance.now(), snapshot = cloneState(g);
    think(snapshot, game.level).then((s) => {
      if (req !== aiReq || phase !== 'thinking') return;
      // walk the cue round to its aim (and put the cue ball down first), then pull back and shoot
      const wait = Math.max(0, 500 - (performance.now() - startedAt));
      aiTimer = setTimeout(() => {
        if (s.place) { hand = { x: s.place.x, y: s.place.y, ok: true }; const cue = g.balls.find((b) => b.n === 0); Object.assign(cue, { x: s.place.x, y: s.place.y }); PoolSound.place(); }
        const len = Math.sqrt(s.dx * s.dx + s.dy * s.dy);
        aiAnim = { from: { ...aim }, to: { ux: s.dx / len, uy: s.dy / len }, t0: performance.now(), shot: s };
        if (s.call != null) call = s.call;
      }, wait);
    });
  }
  function stepAI(now) {
    if (!aiAnim) return;
    const k = Math.min(1, (now - aiAnim.t0) / (fastAll ? 60 : 900)), e = k * k * (3 - 2 * k);
    const a0 = Math.atan2(aiAnim.from.uy, aiAnim.from.ux), a1 = Math.atan2(aiAnim.to.uy, aiAnim.to.ux);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    if (k < 1) { aim = { ux: Math.cos(a0 + da * e), uy: Math.sin(a0 + da * e) }; return; }
    aim = { ...aiAnim.to };
    const pullT = fastAll ? 2 : (now - aiAnim.t0 - 900) / 700;
    if (pullT < 1) { power = Math.max(0, pullT) * aiAnim.shot.power / 100; return; }
    const s = aiAnim.shot, o = aiAnim.opts || {}; aiAnim = null;
    run(s, o);
  }

  /** Concede the frame (snooker). */
  function giveUp(who) {
    if (!g || g.over) return;
    clearTimeout(aiTimer); aiAnim = null; shot = null;
    g = concede(g, who); phase = 'over';
    gameOver(null); paint();
  }

  // ── the end ──
  function gameOver(report) {
    const o = g.over, winner = o.winner;
    ended = { winner, why: o.why };
    if (full) setTimeout(() => { if (ended) { setFull(false); resultEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 1800);
    if (online()) { showOnlineEnd(); return; }
    let extra = '';
    const winName = names[winner];
    if (winner === game.me || !vsAI()) PoolSound.win(); else PoolSound.foul();
    if (vsAI()) {
      const r = records(id); r.vs ??= {}; const rec = (r.vs[game.level] ??= { w: 0, l: 0 });
      const won = winner === game.me;
      rec[won ? 'w' : 'l']++; saveRecords(id, r);
      const tokens = won ? Tokens.earn('classic') : 0;
      extra = ` ${LEVEL_NAME[game.level]}: ${rec.w} won · ${rec.l} lost${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}.`;
      if (won && bil) {
        const badge = (b) => classicBadge(id, b, BADGES);
        badge(`beat-${game.level}`);
        if (g.best[game.me] >= 30) badge('thirty');
        if (stats.bestCannons[game.me] >= 3) badge('cannons');
        if (stats.inoffs[game.me] >= 3) badge('inoffs');
      } else if (won && snk) {
        const badge = (b) => classicBadge(id, b, BADGES);
        badge(`beat-${game.level}`);
        const has = (k) => BADGES.some((x) => x.id === k), maxBreak = variant === 'snooker6' ? 75 : 147;
        if (g.best[game.me] >= 50 && has('fifty')) badge('fifty');
        if (g.best[game.me] >= 100 && has('century')) badge('century');
        if (g.best[game.me] >= maxBreak && has('maximum')) badge('maximum');
        if (stats.colourRun[game.me] >= 6 && has('clearance')) badge('clearance');
      } else if (won) {
        const badge = (b) => classicBadge(id, b, BADGES);
        badge(`beat-${game.level}`);
        if (variant === '8ball' && o.why === 'eight' && stats.visitPots[winner] >= 8) badge('run-out');
        if (variant === '9ball' && o.why === 'snap') badge('snap');
        if (variant === '9ball' && o.why === 'combo') badge('combo');
        if (g.breaker === game.me && !stats.oppShot) badge(variant === '9ball' ? 'run-rack' : 'break-run');
      }
    }
    if (stats.bank && vsAI() && winner === game.me && !hall) classicBadge(id, 'bank', BADGES);
    const subj = (who) => (vsAI() ? (who === game.me ? 'you' : 'it') : names[who]);
    const head = vsAI() ? (winner === game.me ? '🏆 You win' : '🤖 The computer wins') : `🏆 ${winName} wins`;
    const frame = hall ? ` the ${bil ? 'game' : 'frame'} ${g.score[winner]}–${g.score[1 - winner]}` : '';
    const headline = hall ? `${head}${frame}${o.why === 'concede' ? ` — ${vsAI() ? (o.by === game.me ? 'you' : 'the computer') : names[o.by]} conceded` : ''}${winner === game.me || !vsAI() ? '!' : '.'}` : `${head} — ${subj(o.by)} ${o.text}${winner === game.me || !vsAI() ? '!' : '.'}`;
    const breaks = hall ? ` Highest breaks: ${esc(names[0])} ${g.best[0]}, ${esc(names[1])} ${g.best[1]}.` : '';
    resultEl.hidden = false;
    resultEl.innerHTML = `<div class="hall-card classic-win">
        <h2>${esc(headline)}</h2>
        <p class="muted">${g.shots} shots.${breaks}${extra}</p>
        <p class="ice-share-btns"><button class="btn primary" data-again>♻️ Play again</button></p>
      </div>`;
    resultEl.querySelector('[data-again]').onclick = () => newGame_();
    void report;
  }

  // ── what's on screen ──
  function legalNow() { return g && !g.over ? targets(g) : []; }
  function paint(report) {
    panel.dataset.mode = prefs.mode;
    for (const b of panel.querySelectorAll('[data-pref]')) b.classList.toggle('on', prefs[b.dataset.pref] === b.dataset.v);
    const them = panel.querySelector('[data-pref="side"][data-v="b"]');
    const off = snk ? ' off' : '';
    if (them) them.textContent = prefs.mode === 'online' ? `👤 Friend breaks${off}` : prefs.mode === 'two' ? `👤 Player 2 breaks${off}` : `🤖 It breaks${off}`;
    summaryEl.textContent = prefs.mode === 'two' ? '👥 Two players' : prefs.mode === 'online' ? `🌐 Online friend${ol.room ? ` · game ${ol.room.code}` : ''}` : `🤖 Vs computer · ${LEVEL_NAME[prefs.level] || 'Easy'} · ${({ w: 'you break', b: 'it breaks', r: 'toss for the break' }[prefs.side] || 'you break') + (snk && prefs.side !== 'r' ? ' off' : '')}`;
    const rec = (records(id).vs || {})[prefs.level];
    recordEl.textContent = prefs.mode === 'ai' && rec ? `${rec.w} won · ${rec.l} lost` : '';
    newBtn.textContent = online() && ol.active ? '✖ Leave game' : snk ? '♻️ New frame' : '♻️ New game';
    if (bil) for (const b of panel.querySelectorAll('[data-pref="side"]')) b.textContent = b.dataset.v === 'w' ? '⚪ You start' : b.dataset.v === 'b' ? (prefs.mode === 'online' ? '👤 Friend starts' : '🤖 It starts') : '🪙 Toss';
    paintScore();
    statusEl.textContent = statusText(report);
    for (const b of document.querySelectorAll('[data-act="guide"]')) b.setAttribute('aria-pressed', String(!!prefs.guide));
    stage.classList.toggle('your-turn', myTurn());
    if (concedeBtn) concedeBtn.hidden = !canConcede();
  }
  /** Snooker: the player at the table (or you, against the computer) may concede the frame. */
  function canConcede() {
    if (!hall || !g || g.over || g.isBreak || phase === 'moving') return false;
    return !online() || (!!ol.room && ol.room.seat !== null && ol.room.view?.status === 'playing');
  }
  function statusText(report) {
    if (!g) return online() ? onlineStatus() : '';
    if (g.over) return '';
    const who = g.turn, name = names[who];
    let pre = '';
    if (report) {
      if (report.foul) pre = report.text + ' ';
      else if (report.took) pre = `${names[1 - g.turn === 1 - report.took ? g.turn : g.turn]} — `;
      if (report.took) pre = `${(report.keep ? names[g.turn] : names[1 - g.turn])} ${(report.keep ? names[g.turn] : names[1 - g.turn]) === 'You' ? 'take' : 'takes'} the ${report.took}. `;
      else if (!report.foul && report.text) pre = report.text + ' ';
    }
    if (phase === 'thinking' || aiAnim) return pre + 'The computer is lining up its shot…';
    if (phase === 'moving') return '';
    if (online() && !myTurn()) return pre + onlineStatus();
    const yours = vsAI() ? who === game.me : true;
    const prefix = vsAI() ? (yours ? 'Your shot' : 'The computer\'s shot') : online() ? 'Your shot' : `${name}'s shot`;
    let what = '';
    if (bil) {
      const ball = colourOf(who), inD = g.inHand ? ' Ball in hand in the D: drag your ball.' : '';
      return `${pre}${prefix} — ${yoursWord(who)} the ${ball} ball.${inD}`;
    }
    if (snk) {
      what = g.isBreak ? ' — break off: hit a red' : g.on === 'red' ? ' — on a red' : g.on === 'colour' ? ' — on a colour' : ` — on the ${nameOf(g.on)}`;
      if (g.respotted) what = ' — re-spotted black';
      const inD = g.inHand ? ' Ball in hand in the D: drag the white ball.' : '';
      const snooks = needsSnookers(g, who) ? ` ${vsAI() && who === game.me ? 'You need' : `${name} ${name === 'You' ? 'need' : 'needs'}`} snookers.` : '';
      return `${pre}${prefix}${what}.${snooks}${inD}`;
    }
    if (g.isBreak) what = ' — break';
    else if (variant === '9ball') what = ` — hit the ${targets(g)[0]} first`;
    else if (onTheEight(g)) what = ` — on the 8: tap the pocket you're calling${call != null ? ` (${POCKET_NAMES[call]})` : ''}`;
    else if (g.groups[who]) what = ` — ${g.groups[who]}`;
    else what = ' — the table is open';
    const inHand = g.inHand ? (g.inHand === 'kitchen' ? ' Ball in hand behind the line: drag the cue ball.' : ' Ball in hand: drag the cue ball anywhere.') : '';
    return `${pre}${prefix}${what}.${inHand}`;
  }
  function yoursWord(who) { return vsAI() ? (who === game.me ? 'you have' : 'it has') : online() ? (who === ol.room?.seat ? 'you have' : 'they have') : 'with'; }
  function paintScore() {
    if (!g) { scoreEl.innerHTML = ''; return; }
    if (bil) {
      const dot = (c) => `<span class="pool-ball snk" style="--b:${c}"></span>`;
      const side = (who) => `<div class="pool-player snk-player${g.turn === who && !g.over ? ' up' : ''}"><b>${dot(BILLIARD_COLORS[colourOf(who)])} ${esc(names[who])}</b><span class="snk-points">${g.score[who]}</span><span class="snk-break">${g.turn === who && g.brk && !g.over ? `Break ${g.brk}` : g.best[who] ? `Best ${g.best[who]}` : '&nbsp;'}</span></div>`;
      scoreEl.innerHTML = side(0) + `<div class="snk-mid"><b>${g.target} up</b><small>${g.over ? 'Game over' : 'first to ' + g.target}</small></div>` + side(1);
      return;
    }
    if (snk) {
      const side = (who) => `<div class="pool-player snk-player${g.turn === who && !g.over ? ' up' : ''}"><b>${esc(names[who])}</b><span class="snk-points">${g.score[who]}</span><span class="snk-break">${g.turn === who && g.brk && !g.over ? `Break ${g.brk}` : g.best[who] ? `Best ${g.best[who]}` : '&nbsp;'}</span></div>`;
      const reds = redsLeft(g), dot = (c) => `<span class="pool-ball snk" style="--b:${c}"></span>`;
      const left = reds ? `${dot(SNOOKER_COLORS.red)}×${reds}` : COLOURS.filter((n) => g.balls.some((b) => b.n === n && b.on)).map((n) => dot(SNOOKER_COLORS[n])).join('');
      const mid = `<div class="snk-mid"><div class="pool-balls">${left}</div><small>${g.over ? 'Frame over' : `${remaining(g)} left on the table`}</small></div>`;
      scoreEl.innerHTML = side(0) + mid + side(1);
      return;
    }
    const dot = (n, gone) => `<span class="pool-ball${gone ? ' gone' : ''}${n > 8 ? ' stripe' : ''}" style="--b:${BALL_COLORS[n > 8 ? n - 8 : n]}">${n}</span>`;
    const left = (list) => list.map((n) => dot(n, !g.balls.some((b) => b.n === n && b.on))).join('');
    const side = (who) => {
      const grp = variant === '8ball' ? g.groups[who] : null;
      const balls = variant === '8ball' ? (grp ? left(grp === 'solids' ? SOLIDS : STRIPES) + dot(8, false) : '<span class="muted small">open table</span>') : '';
      const fouls = variant === '9ball' && g.fouls[who] ? `<span class="pool-fouls" title="Fouls in a row">${'⚠️'.repeat(g.fouls[who])}</span>` : '';
      return `<div class="pool-player${g.turn === who && !g.over ? ' up' : ''}"><b>${esc(names[who])}</b>${grp ? ` <small>${grp}</small>` : ''} ${fouls}<div class="pool-balls">${balls}</div></div>`;
    };
    const rack9 = variant === '9ball' ? `<div class="pool-rack9">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => dot(n, !g.balls.some((b) => b.n === n && b.on))).join('')}</div>` : '';
    scoreEl.innerHTML = side(0) + rack9 + side(1);
  }

  // ── the loop ──
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - lastT); lastT = now;
    if (shot) {
      const steps = Math.max(1, Math.round(dt * (fastAll ? 12 : 1)));
      shot.sim.step(steps);
      // sounds for what just happened
      const ev = shot.sim.events;
      for (; shot.seen < ev.length; shot.seen++) {
        const e = ev[shot.seen], b = shot.sim.balls.find((x) => x.n === (e.a ?? e.n));
        const pan = b ? (view.portrait ? (b.y / POOL.H) * 1.4 - 0.7 : (b.x / POOL.W) * 1.4 - 0.7) : 0;
        if (e.type === 'hit') PoolSound.click(e.speed, pan);
        else if (e.type === 'rail') PoolSound.cushion(e.speed, pan);
        else if (e.type === 'pot') PoolSound.pocket(pan);
      }
      g = { ...g, balls: shot.sim.balls };
      if (shot.sim.done) finish();
    }
    stepAI(now);
    patience(now);
    draw();
    requestAnimationFrame(frame);
  }
  function draw() {
    if (!g) { view.draw({ balls: [] }); return; }
    const showAim = (phase === 'aim' || phase === 'thinking') && !g.over && (myTurn() || aiAnim || (online() && false));
    const guide = showAim && prefs.guide && (myTurn() || aiAnim) ? guideFor(g.balls, aim.ux, aim.uy, legalNow(), POOL, !(vsAI() && game.level === 'hard')) : null;
    view.draw({
      balls: g.balls,
      aim: { ...aim, pull: power, show: showAim && (myTurn() || !!aiAnim) },
      guide,
      hand: phase === 'aim' && hand && myTurn() ? hand : null,
      callable: phase === 'aim' && myTurn() && onTheEight(g),
      call: call ?? (onTheEight(g) && myTurn() ? autoCall() : null),
      highlight: phase === 'aim' && myTurn() && !g.isBreak ? legalNow() : [],
    });
  }

  // ── input: the table ──
  let drag = null;
  const tablePoint = (e) => { const r = canvas.getBoundingClientRect(); return view.toTable(e.clientX - r.left, e.clientY - r.top); };
  canvas.addEventListener('pointerdown', (e) => {
    PoolSound.unlock(); startSound();
    if (!myTurn()) return;
    const p = tablePoint(e);
    // calling a pocket for the 8
    if (onTheEight(g)) {
      const q = POOL.POCKETS.findIndex((k) => (k.x - p.x) ** 2 + (k.y - p.y) ** 2 < 150 * 150);
      if (q >= 0) { call = q; PoolSound.place(); paint(); return; }
    }
    const cue = g.balls.find((b) => b.n === 0);
    if (hand && (p.x - cue.x) ** 2 + (p.y - cue.y) ** 2 < (POOL.R * 3.2) ** 2) drag = { kind: 'hand', id: e.pointerId };
    else if (fingers(e)) drag = { kind: 'cue', id: e.pointerId, a: angleOf(p), x: e.clientX, y: e.clientY, t: performance.now(), t0: performance.now(), moved: 0, at: p };
    else { drag = { kind: 'aim', id: e.pointerId }; aimAt(p); }
    canvas.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || !myTurn()) return;
    const p = tablePoint(e);
    if (drag.kind === 'hand') placeHand(p); else if (drag.kind === 'cue') swingCue(drag, p, e); else aimAt(p);
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.kind === 'hand') { PoolSound.place(); pointAimIfBlocked(); }
    // a quick tap with a finger still aims straight at that spot (at a ball, say); a drag only swings the cue
    if (drag.kind === 'cue' && e.type === 'pointerup' && drag.moved < 10 && performance.now() - drag.t0 < 350 && myTurn()) aimAt(drag.at);
    drag = null; paint();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  // A finger on the table holds the cue: it swings round the cue ball as the finger goes round it, from
  // wherever the finger starts, so the thumb can sit on the butt, well clear of the line of the shot.
  // Slow movements turn it less (fine aiming); a quick sweep turns it as far as the finger goes.
  const fingers = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
  function angleOf(p) { const cue = g.balls.find((b) => b.n === 0); return Math.atan2(p.y - cue.y, p.x - cue.x); }
  function swingCue(d, p, e) {
    const cue = g.balls.find((b) => b.n === 0), r = Math.hypot(p.x - cue.x, p.y - cue.y);
    const now = performance.now(), px = Math.hypot(e.clientX - d.x, e.clientY - d.y), dt = Math.max(1, now - d.t);
    d.moved += px; d.x = e.clientX; d.y = e.clientY; d.t = now;
    if (r < POOL.R * 2.5) { d.a = angleOf(p); return; }          // too close to the ball to tell which way it went
    const a = angleOf(p); let da = a - d.a; d.a = a;
    if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
    const speed = px / dt;                                       // CSS pixels a millisecond
    turnAim(da * (0.15 + 0.4 * Math.min(1, speed / 1.2)));   // owner, 17 Dec: slower than the finger, finer still when slow
  }
  function aimAt(p) {
    const cue = g.balls.find((b) => b.n === 0), dx = p.x - cue.x, dy = p.y - cue.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < POOL.R * 0.8) return;
    aim = { ux: dx / d, uy: dy / d };
  }
  function placeHand(p) {
    const x = Math.max(POOL.R, Math.min(POOL.W - POOL.R, p.x)), y = Math.max(POOL.R, Math.min(POOL.H - POOL.R, p.y));
    const ok = canPlace(g, x, y);
    if (ok) { hand = { ...hand, x, y, ok: true }; const cue = g.balls.find((b) => b.n === 0); Object.assign(cue, { x, y }); }
    else hand = { ...hand, ok: canPlace(g, hand.x, hand.y) };
  }
  function pointAimIfBlocked() { /* the aim stays where the player left it */ }
  function turnAim(a) { const c = Math.cos(a), s = Math.sin(a); aim = { ux: aim.ux * c - aim.uy * s, uy: aim.ux * s + aim.uy * c }; }

  // ── input: power (pull the cue down, let go to shoot) ──
  let pulling = null;
  const across = () => stage.classList.contains('narrow');   // on a phone the bar lies flat: slide right for more
  const powerAt = (e) => { const r = powerEl.getBoundingClientRect(); return Math.max(0, Math.min(1, across() ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height)); };
  powerEl.addEventListener('pointerdown', (e) => { PoolSound.unlock(); startSound(); if (!myTurn()) return; pulling = { id: e.pointerId, y0: powerAt(e) }; power = 0; powerEl.setPointerCapture?.(e.pointerId); paintPower(); e.preventDefault(); });
  powerEl.addEventListener('pointermove', (e) => { if (!pulling || e.pointerId !== pulling.id) return; power = Math.max(0, Math.min(1, powerAt(e) - pulling.y0 * 0.5)); paintPower(); });
  powerEl.addEventListener('pointerup', (e) => { if (!pulling || e.pointerId !== pulling.id) return; pulling = null; const p = power; if (p < 0.03) { power = 0; paintPower(); return; } shoot(p); });
  powerEl.addEventListener('pointercancel', () => { pulling = null; power = 0; paintPower(); });
  function paintPower() {
    powerEl.style.setProperty('--p', power.toFixed(3));
    powerFill.style.height = across() ? '' : `${power * 100}%`;
    powerCue.style.transform = `translateY(${power * 100}%)`;
    powerEl.setAttribute('aria-valuenow', String(Math.round(power * 100)));
  }
  // ── input: spin (tap the cue ball's face) ──
  function paintSpin() { spinDot.style.left = `${50 + spin.side * 40}%`; spinDot.style.top = `${50 - spin.top * 40}%`; }
  spinEl.addEventListener('pointerdown', (e) => {
    const r = spinEl.getBoundingClientRect();
    let sx = ((e.clientX - r.left) / r.width - 0.5) / 0.4, sy = -((e.clientY - r.top) / r.height - 0.5) / 0.4;
    const l = Math.sqrt(sx * sx + sy * sy); if (l > 1) { sx /= l; sy /= l; }
    if (l < 0.18) { sx = 0; sy = 0; }
    spin = { side: Math.round(sx * 10) / 10, top: Math.round(sy * 10) / 10 }; paintSpin(); PoolSound.place();
  });
  // ── input: buttons and keys ──
  for (const b of document.querySelectorAll('[data-nudge]')) {
    let t = 0, n = 0;
    const go = () => { if (myTurn()) turnAim(Number(b.dataset.nudge) * (n > 8 ? 0.6 : 0.12) * deg); n++; t = setTimeout(go, n === 1 ? 300 : 50); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); n = 0; go(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(t));
  }
  let charging = null;
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (myTurn()) { turnAim((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 2 : 0.15) * deg); } e.preventDefault(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (myTurn()) { spin = { ...spin, top: Math.max(-1, Math.min(1, Math.round((spin.top + (e.key === 'ArrowUp' ? 0.2 : -0.2)) * 10) / 10)) }; paintSpin(); } e.preventDefault(); }
    else if (e.key === ' ' && !e.repeat) { if (myTurn()) { PoolSound.unlock(); startSound(); charging = performance.now(); } e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (e.key === ' ' && charging) { const p = power; charging = null; shoot(p); } });
  setInterval(() => { if (charging) { const t = (performance.now() - charging) / 1400; power = Math.min(1, t * t); paintPower(); } }, 30);

  // ── the bar ──
  newBtn.onclick = () => {
    if (online() && ol.active) {
      if (!ended && ol.room.seat !== null && ol.room.view?.status === 'playing' && !newBtn.dataset.armed) {
        newBtn.dataset.armed = '1'; newBtn.textContent = '✖ Tap again to leave';
        setTimeout(() => { delete newBtn.dataset.armed; paint(); }, 3000);
        return;
      }
      delete newBtn.dataset.armed; ol.leave(); return;
    }
    newGame_();
  };
  panel.open = innerWidth > 700;
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pref]');
    if (!b) return;
    if (b.dataset.pref === 'mode' && ol.active && b.dataset.v !== 'online') { statusEl.textContent = 'Leave this online game first (✖ Leave game).'; return; }
    prefs[b.dataset.pref] = b.dataset.v; savePrefs();
    if (!g || g.shots === 0 || g.over || b.dataset.pref === 'mode' || online()) newGame_(); else paint();
  });
  const musicBtn = $('[data-act="music"]'), roomBtn = $('[data-act="room"]'), guideBtn = $('[data-act="guide"]'), refBtn = $('[data-act="referee"]'), concedeBtn = $('[data-act="concede"]');
  const paintSoundBtns = () => { musicBtn?.setAttribute('aria-pressed', String(PoolSound.musicOn)); roomBtn.setAttribute('aria-pressed', String(PoolSound.roomOn)); refBtn?.setAttribute('aria-pressed', String(PoolSound.refOn)); };
  if (musicBtn) musicBtn.onclick = () => { PoolSound.unlock(); PoolSound.setMusic(!PoolSound.musicOn); paintSoundBtns(); };
  if (refBtn) refBtn.onclick = () => { PoolSound.setRef(!PoolSound.refOn); paintSoundBtns(); if (PoolSound.refOn) PoolSound.call('Thank you.'); };
  if (concedeBtn) concedeBtn.onclick = () => {
    if (!canConcede()) return;
    if (!concedeBtn.dataset.armed) { concedeBtn.dataset.armed = '1'; concedeBtn.textContent = '🏳️ Tap again to concede'; setTimeout(() => { delete concedeBtn.dataset.armed; concedeBtn.textContent = '🏳️ Concede'; }, 3000); return; }
    delete concedeBtn.dataset.armed; concedeBtn.textContent = '🏳️ Concede';
    if (online()) { ol.resign(); return; }
    giveUp(vsAI() ? game.me : g.turn);
  };
  roomBtn.onclick = () => { PoolSound.unlock(); PoolSound.setRoom(!PoolSound.roomOn); paintSoundBtns(); };
  guideBtn.onclick = () => { prefs.guide = !prefs.guide; savePrefs(); paint(); };
  paintSoundBtns();
  let soundStarted = false;
  function startSound() { if (soundStarted) return; soundStarted = true; PoolSound.startMusic(); PoolSound.startRoom(); }
  $('[data-look-slot]')?.appendChild(lookSwitch(() => view.setLook(look())));

  // ── sizing ──
  // ── full screen: the table fills the phone, the score, power bar and spin ball laid over its edges ──
  // (iPhones can't make a page truly full screen, so the stage is fixed over the page; elsewhere the
  // browser's own full screen is asked for too.)
  let full = false;
  const scoreHome = scoreEl.parentNode, scoreNext = scoreEl.nextSibling;
  const mk = (tag, cls, text, label) => { const b = document.createElement(tag); b.className = cls; b.textContent = text; if (label) { b.setAttribute('aria-label', label); b.title = label; } return b; };
  const fullBtn = mk('button', 'btn small', '⛶ Full screen', 'Play with the table filling the screen');
  fullBtn.dataset.act = 'full';
  $('.classic-tools')?.appendChild(fullBtn);
  const fullOpen = mk('button', 'pool-fs pool-fs-open', '⛶', 'Full screen');
  const fullExit = mk('button', 'pool-fs pool-fs-exit', '✕', 'Leave full screen');
  stage.append(fullOpen, fullExit);
  fullBtn.onclick = fullOpen.onclick = () => setFull(true);
  fullExit.onclick = () => setFull(false);
  function setFull(on) {
    if (full === on) return;
    full = on;
    document.documentElement.classList.toggle('pool-full', on);
    stage.classList.toggle('full', on);
    if (on) stage.prepend(scoreEl); else scoreHome.insertBefore(scoreEl, scoreNext);
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (on && !fsEl) (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    if (!on && fsEl) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    if (!on) stage.scrollIntoView({ block: 'center' });
    fit(); paint();
  }
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (full && !(document.fullscreenElement || document.webkitFullscreenElement)) setFull(false); else fit(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && full) setFull(false); });

  function fit() {
    if (full) {
      const land = stage.clientWidth > stage.clientHeight;
      stage.classList.toggle('land', land);
      const cs2 = getComputedStyle(stage);   // the padding changes with .land
      const w = stage.clientWidth - (parseFloat(cs2.paddingLeft) || 0) - (parseFloat(cs2.paddingRight) || 0);
      const h = stage.clientHeight - (parseFloat(cs2.paddingTop) || 0) - (parseFloat(cs2.paddingBottom) || 0);
      view.resize(Math.max(200, w), Math.max(160, h));
      stage.classList.toggle('portrait', view.portrait);
      stage.classList.toggle('narrow', !land);
      return;
    }
    stage.classList.remove('land');
    const box = stage.getBoundingClientRect();
    const narrow = innerWidth < 760;
    const maxH = Math.max(320, innerHeight - (narrow ? 150 : 110));
    const controlsW = narrow ? 24 : 120;   // the stage's padding, and the spin ball and power bar beside the table
    view.resize(Math.max(280, box.width - controlsW), maxH);
    stage.classList.toggle('portrait', view.portrait);
    stage.classList.toggle('narrow', narrow);
  }
  addEventListener('resize', fit);
  window.visualViewport?.addEventListener('resize', () => { if (full) fit(); });
  fit();

  // ── online: against a friend in another browser ──
  let replaying = false, replayQueue = [], fastAll = false;
  const ol = onlineUI({
    game: id, title: title, sides: ['Breaker', 'Second'],
    setupEl: $('[data-online]'), barEl: $('[data-online-bar]'),
    seatPref: () => (prefs.side === 'b' ? 1 : prefs.side === 'r' ? 'r' : 0),
    onView: onlineView,
    onLeave: () => { prefs.mode = 'online'; newGame_(); },
    onStatus: (t) => { statusEl.textContent = t; },
  });
  function onlineStatus() {
    const r = ol.room, v = r?.view;
    if (!v) return 'Make a game link and send it to a friend.';
    if (v.status === 'waiting') return r.seat === null ? 'Join to play.' : 'Waiting for your friend to join…';
    if (replaying) return `${names[g?.turn ?? 0]} at the table…`;
    if (!g) return '';
    if (r.seat === null) return `${names[g.turn]} to shoot.`;
    return g.turn === r.seat ? 'Your shot.' : `${names[g.turn]} is at the table…`;
  }
  /** After each of my shots: when my visit ends (or the game does), send the whole visit as one move. */
  async function onlineAfterShot(who) {
    if (g.turn === who && !g.over) return;          // still at the table
    const text = visitShots.join(' ');
    visitShots = []; applied++;                     // already played here: not to be replayed
    const end = g.over ? { result: String(g.over.winner), reason: 'mate' } : undefined;
    const err = await ol.send(text, end);
    if (err) statusEl.textContent = `${err} The table shows the game as it stands.`;
  }
  let applied = 0, firstView = true;              // visits (moves) the table here has played
  /** A new state of the room: seat the players, replay the visits not seen yet, show the end. */
  function onlineView(v, r) {
    game = { mode: 'online', level: game.level, me: r.seat ?? 0 };
    prefs.mode = 'online';
    if (!v || v.status === 'waiting') { g = null; phase = 'waiting'; names = ['…', '…']; resultEl.hidden = true; paint(); return; }
    names = [v.names[0] || 'Player 1', v.names[1] || 'Player 2'];
    if (r.seat !== null) names[r.seat] = 'You';
    if (replaying || shot) { replayQueue = [v, r]; return; }
    const seed = seedOf(v.code);
    if (!g || g.seed !== seed || applied > v.moves.length) { start(seed, 0); applied = 0; visitShots = []; }
    while (applied < v.moves.length) {
      const visit = v.moves[applied].split(' ').map(decodeShot);
      if (visit.some((x) => !x)) { statusEl.textContent = 'A shot in this game could not be read.'; applied = v.moves.length; break; }
      applied++;
      if (applied === v.moves.length && !firstView) { animateVisit(visit, v, r); return; }
      for (const x of visit) {
        if (!validShot(g, x)) { statusEl.textContent = 'A shot in this game breaks the rules.'; break; }
        const st = prepare(g, x);
        g = judge(st, x, new Sim(st.balls, x, POOL).run()).next;
      }
    }
    firstView = false;
    afterReplay(v, r);
  }
  /** Watch a friend's visit: each shot lined up, then played. */
  function animateVisit(visit, v, r) {
    replaying = true; firstView = false;
    const next = () => {
      const x = visit.shift();
      if (!x || !validShot(g, x)) {
        if (x) statusEl.textContent = 'A shot in this game breaks the rules.';
        replaying = false; afterReplay(v, r);
        if (replayQueue.length) { const [a, b] = replayQueue; replayQueue = []; onlineView(a, b); }
        return;
      }
      const len = Math.sqrt(x.dx * x.dx + x.dy * x.dy);
      if (x.place) { const cue = g.balls.find((b) => b.n === 0); Object.assign(cue, { x: x.place.x, y: x.place.y }); PoolSound.place(); }
      phase = 'thinking';
      aiAnim = { from: { ...aim }, to: { ux: x.dx / len, uy: x.dy / len }, t0: performance.now(), shot: x, opts: { replay: true, then: next } };
      if (x.call != null) call = x.call;
    };
    next();
  }
  function afterReplay(v, r) {
    phase = g.over ? 'over' : 'aim';
    if (!g.over) { setHand(); if (myTurn()) pointAim(); }
    if (v.status === 'over') {
      const winner = v.result === '0' ? 0 : v.result === '1' ? 1 : -1;
      ended = { winner, why: v.reason };
      showOnlineEnd();
    } else if (!shot && replayQueue.length) { const [a, b] = replayQueue; replayQueue = []; onlineView(a, b); }
    paint();
    void r;
  }
  function onlineHeadline(v, r) {
    if (!hall) return endWords(v, r.seat, names, v.reason === 'mate' ? `${names[ended.winner] ?? ''}${g?.over?.text ? ` — ${g.over.text}` : ''}` : '');
    const frame = g ? `${bil ? 'Game' : 'Frame'} ${Math.max(...g.score)}–${Math.min(...g.score)}` : 'Game over';
    return endWords(v, r.seat, names, frame).replace('resigned', 'conceded');
  }
  function showOnlineEnd() {
    const r = ol.room, v = r?.view;
    if (!v || !ended) return;
    const player = r && r.seat !== null, over = v.status === 'over';
    const again = !player ? '' : v.next_code ? '<button class="btn primary" data-follow>▶ Play the rematch</button>' : `<button class="btn primary" data-rematch ${over ? '' : 'disabled'}>🔁 Rematch</button>`;
    resultEl.hidden = false;
    resultEl.innerHTML = `<div class="hall-card classic-win">
        <h2>${esc(onlineHeadline(v, r))}</h2>
        <p class="muted">${g?.shots ?? 0} shots.${v.next_code ? ` ${esc(v.names[1 - r.seat] || 'Your friend')} wants a rematch.` : ''}</p>
        <p class="ice-share-btns">${again} <button class="btn" data-leave>✖ Leave</button></p>
      </div>`;
    resultEl.querySelector('[data-rematch]')?.addEventListener('click', (e) => { e.target.disabled = true; resultEl.hidden = true; ended = null; ol.rematch(); });
    resultEl.querySelector('[data-follow]')?.addEventListener('click', () => { resultEl.hidden = true; ended = null; ol.follow(); });
    resultEl.querySelector('[data-leave]').onclick = () => ol.leave();
  }

  newGame_();
  requestAnimationFrame(frame);
  ol.ready().then((on) => { $('[data-online-chip]').hidden = !on; if (!on && prefs.mode === 'online') { prefs.mode = 'ai'; newGame_(); } });
  ol.start().then((opened) => { if (opened) { prefs.mode = 'online'; panel.open = innerWidth > 700; paint(); } });

  // for tests
  window.pool = {
    get game() { return g; }, get phase() { return phase; }, get mode() { return game; }, get ended() { return ended; }, get aim() { return aim; },
    get busy() { return replaying || !!shot || !!aiAnim || replayQueue.length > 0; }, get applied() { return applied; },
    shoot(s) { if (myTurn()) { if (online()) visitShots.push(encodeShot(s)); run(s); } }, newGame: newGame_, setPrefs(p) { prefs = { ...prefs, ...p }; newGame_(); },
    fast(on) { fastAll = on; }, view, online: ol, plan: (lv = 'hard') => plan(g, lv), concede: (who) => giveUp(who ?? g.turn), hushAfter: HUSH_AFTER,
    get full() { return full; }, setFull: (on) => setFull(on),
    load(state) { g = cloneState(state); phase = 'aim'; ended = null; resultEl.hidden = true; setHand(); paint(); },
  };
  void freeSpot; void seatOf;
}
