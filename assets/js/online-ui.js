// ─────────────────────────────────────────────────────────────
//  ONLINE PLAY ON A CLASSIC'S PAGE — the parts Chess and Checkers share around online.js:
//    • the setup in the picker: your name, then a link to send ("Copy" / "Share"), waiting for the friend;
//    • a link opened by the friend: "Alice invites you to a game of chess" with a name box and Join;
//      a game already under way opens to watch;
//    • the bar above the board: the opponent's name and whether they're online, preset reactions
//      (and theirs, popping up), a draw offer to answer;
//    • the address keeps ?room=CODE, so a reload (or tomorrow) carries on.
//  The game page keeps the board and the rules: it gets every new view of the room through onView and
//  sends its moves with send(). No scores; tokens and badges once a room ends (onlineReward); nothing
//  here touches the board.
// ─────────────────────────────────────────────────────────────
import { Room, onlineReady, cleanCode, REACTIONS } from './online.js';
import { cleanName, nameProblem } from './scores.js';
import { Store } from './storage.js';
import { esc, classicBadge } from './classic.js';
import { Tokens } from './tokens.js';
import { CLASSICS } from './games.js';

/** Moves each player must have made for a game to pay tokens or badges (a quick resign pays nothing). */
export const REWARD_MOVES = 10;

/**
 * Tokens and badges for a finished online game, once per room on this device. Every game played to the
 * end with at least REWARD_MOVES moves each pays the online tokens, and a win the Classics' win tokens too
 * (inside the daily cap, like everything). Badges: online-first (a game finished), online-win, online-rematch
 * (three games in a row with the same friend). Returns { tokens, badges } or null.
 */
export function onlineReward(game, room, minMoves = REWARD_MOVES) {
  const v = room?.view;
  if (!v || v.status !== 'over' || room.seat === null || room.rewarded) return null;
  room.markRewarded();
  if (v.ply < minMoves * 2) return { tokens: 0, badges: [], short: true };
  const list = CLASSICS.find((c) => c.id === game)?.achievements || [];
  const won = v.result === String(room.seat);
  const tokens = Tokens.earn('online') + (won ? Tokens.earn('classic') : 0);
  const badges = [];
  const give = (id) => { if (classicBadge(game, id, list)) badges.push(id); };   // the badge's own toast shows its tokens
  give('online-first');
  if (won) give('online-win');
  if (room.chain >= 3) give('online-rematch');
  return { tokens, badges };
}

const sideWord = (sides, seat) => sides[seat];

/**
 * @param {object} o
 *   game        'chess' | 'checkers'
 *   title       'chess' (in sentences)
 *   sides       ['White', 'Black'] — seat 0 moves first
 *   setupEl     the element in the picker for the setup
 *   barEl       the element above the board for names, presence, reactions, draw offers
 *   seatPref    () => 0 | 1 | 'r'  — the side chosen in the picker
 *   onView      (view, room, old) => void  — every new state of the room (also the first)
 *   onLeave     () => void  — back to playing on this device
 *   onStatus    (text) => void — a short line for the status
 */
export function onlineUI(o) {
  let room = null, busy = false, reactTimer = 0;
  const url = new URL(location.href);
  const setUrl = (code) => {
    const u = new URL(location.href);
    if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  };

  // ── the setup in the picker ──
  function paintSetup(msg = '') {
    const v = room?.view;
    if (v && room.seat !== null && v.status === 'waiting') {
      const link = room.link();
      o.setupEl.innerHTML = `<div class="ol-setup">
        <p><b>Send this link to your friend.</b> The game starts when they open it. You play ${esc(sideWord(o.sides, room.seat))}.</p>
        <p class="ol-link"><input readonly value="${esc(link)}" aria-label="Game link" data-ol-link> <button class="btn small primary" data-ol-copy>📋 Copy</button>${navigator.share ? ' <button class="btn small" data-ol-share>📤 Share</button>' : ''}</p>
        <p class="muted ol-wait">Waiting for your friend to join… <button class="btn small" data-ol-leave>✖ Cancel</button></p>
      </div>`;
      return;
    }
    if (v) { o.setupEl.innerHTML = `<p class="muted">Game ${esc(v.code)} · <button class="btn small" data-ol-leave>✖ Leave this game</button></p>`; return; }
    o.setupEl.innerHTML = `<form class="ol-setup ol-form" data-ol-create autocomplete="off">
        <label>Your name <input name="n" maxlength="12" value="${esc(Store.name() || '')}" placeholder="Your name" enterkeyhint="go"></label>
        <button class="btn small primary" ${busy ? 'disabled' : ''}>🔗 Make a game link</button>
        <span class="ol-msg" data-ol-msg>${esc(msg)}</span>
      </form>`;
  }

  // ── the bar above the board ──
  function paintBar() {
    const v = room?.view;
    if (v?.status === 'waiting' && room.seat === null) { o.barEl.hidden = false; o.barEl.innerHTML = joinHTML(); return; }   // the invite, above the board
    if (!v || v.status === 'waiting') { o.barEl.hidden = true; return; }
    o.barEl.hidden = false;
    const me = room.seat, them = me === null ? null : 1 - me;
    const who = me === null
      ? `Watching <b>${esc(v.names[0] || '?')}</b> (${esc(o.sides[0])}) vs <b>${esc(v.names[1] || '?')}</b> (${esc(o.sides[1])})`
      : `<span class="ol-dot ${room.online ? 'on' : ''}" title="${room.online ? 'Online now' : 'Away'}"></span> vs <b>${esc(v.names[them] || '?')}</b> <span class="muted">(${esc(o.sides[them])} · ${room.online ? 'online' : 'away'})</span>`;
    const offer = v.status === 'playing' && v.draw_offer !== null && me !== null
      ? (v.draw_offer === me ? '<span class="ol-offer muted">You offered a draw.</span>'
        : `<span class="ol-offer"><b>${esc(v.names[them])} offers a draw.</b> <button class="btn small primary" data-ol-draw="accept">🤝 Accept</button> <button class="btn small" data-ol-draw="decline">No thanks</button></span>`)
      : '';
    const reacts = me !== null ? `<span class="ol-reacts" role="group" aria-label="Send a reaction">${REACTIONS.map((r) => `<button class="chip" data-ol-react="${esc(r)}">${esc(r)}</button>`).join('')}</span>` : '';
    o.barEl.innerHTML = `<span class="ol-who">${who}</span>${offer}${reacts}<span class="ol-bubble" data-ol-bubble hidden></span>`;
  }
  function showReaction(text, mine, note) {
    const b = o.barEl.querySelector('[data-ol-bubble]');
    if (!b) return;
    b.textContent = note || (mine ? `You: ${text}` : `${room.view.names[1 - room.seat] || 'They'}: ${text}`);
    b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    clearTimeout(reactTimer); reactTimer = setTimeout(() => { b.hidden = true; }, 3500);
  }

  // ── a room ──
  function use(r) {
    room?.close();
    room = r;
    setUrl(r.code);
    r.on('change', (v, old) => { r.reward ??= onlineReward(o.game, r, o.rewardMoves); paintSetup(); paintBar(); o.onView(v, r, old); });
    r.on('presence', () => paintBar());
    r.on('reaction', ({ r: text }) => showReaction(text));
    r.on('gone', () => { o.onStatus('This game has ended and was cleared away.'); });
    r.reward ??= onlineReward(o.game, r, o.rewardMoves);
    paintSetup(); paintBar();
    o.onView(r.view, r, null);
  }
  async function create(name) {
    const pref = o.seatPref();
    const seat = pref === 'r' ? (Math.random() < 0.5 ? 0 : 1) : pref;
    busy = true; paintSetup();
    try { use(await Room.create(o.game, name, seat)); Store.setName(name); }
    catch (e) { busy = false; paintSetup(e.message); return; }
    busy = false; paintSetup();
  }
  /** A link was opened: as a player (this device sits there), to join, or to watch. */
  async function open(code) {
    let r;
    try { r = await Room.open(code); }
    catch (e) { o.onStatus(e.message); setUrl(null); return false; }
    if (r.game !== o.game) { r.close(); location.replace(r.link()); return false; }
    use(r);
    return true;
  }
  /** The invite with a name box and Join (in the bar above the board). */
  function joinHTML() {
    const v = room.view;
    const host = v.names[0] ? 0 : 1;
    return `<div class="hall-card ol-join">
      <h2>${esc(v.names[host])} invites you to a game of ${esc(o.title)}</h2>
      <p class="muted">You'll play ${esc(o.sides[1 - host])}. Nothing to install and no sign-up: just a name.</p>
      <form class="ol-form" data-ol-join autocomplete="off">
        <input name="n" maxlength="12" value="${esc(Store.name() || '')}" placeholder="Your name" aria-label="Your name" enterkeyhint="go">
        <button class="btn primary">▶ Join the game</button>
        <span class="ol-msg" data-ol-msg></span>
      </form>
    </div>`;
  }
  async function join(form) {
    const name = cleanName(form.n.value), problem = nameProblem(name);
    const msg = form.querySelector('[data-ol-msg]');
    if (problem) { msg.textContent = problem; return; }
    form.querySelector('button').disabled = true;
    try { await room.join(name); Store.setName(name); }
    catch (e) { msg.textContent = e.message; form.querySelector('button').disabled = false; return; }
    paintSetup(); paintBar(); o.onView(room.view, room, null);
  }
  function leave() {
    room?.close(); room = null; setUrl(null);
    paintSetup(); paintBar();
    o.onLeave();
  }

  // ── clicks and forms (delegated, so repainting is free) ──
  const onClick = async (e) => {
    const t = e.target.closest('[data-ol-copy],[data-ol-share],[data-ol-leave],[data-ol-draw],[data-ol-react]');
    if (!t) return;
    if (t.dataset.olCopy !== undefined) {
      const input = o.setupEl.querySelector('[data-ol-link]');
      try { await navigator.clipboard.writeText(input.value); t.textContent = '✔ Copied'; } catch { input.select(); }
    } else if (t.dataset.olShare !== undefined) {
      navigator.share({ title: `TC Arcade · ${o.title}`, text: `Play ${o.title} with me on TC Arcade`, url: room.link() }).catch(() => {});
    } else if (t.dataset.olLeave !== undefined) leave();
    else if (t.dataset.olDraw) act(t.dataset.olDraw);
    else if (t.dataset.olReact) { if (room.react(t.dataset.olReact)) showReaction(t.dataset.olReact, true); else showReaction('', true, 'Not connected live yet, so reactions can’t be sent. Moves still arrive.'); }
  };
  o.setupEl.addEventListener('click', onClick);
  o.barEl.addEventListener('click', onClick);
  document.addEventListener('submit', (e) => {
    if (e.target.matches('[data-ol-create]')) {
      e.preventDefault();
      const name = cleanName(e.target.n.value), problem = nameProblem(name);
      if (problem) { e.target.querySelector('[data-ol-msg]').textContent = problem; return; }
      create(name);
    } else if (e.target.matches('[data-ol-join]')) { e.preventDefault(); join(e.target); }
  });

  async function act(action, result, reason) {
    if (!room) return null;
    try { return await room.act(action, result, reason); } catch (e) { o.onStatus(e.message); await room.refresh().catch(() => {}); return null; }
  }

  paintSetup();
  return {
    get room() { return room; },
    get active() { return !!room; },
    /** Online play switched on (supabase/online.sql run)? */
    ready: () => onlineReady(),
    /** On page load: a ?room= link. Returns true if a room opened. */
    async start() {
      const code = cleanCode(url.searchParams.get('room'));
      if (!code) return false;
      if (!(await onlineReady())) { o.onStatus('Online games are not switched on yet: try again later.'); return false; }
      return open(code);
    },
    paintSetup, paintBar, leave,
    /** Send this device's move; `end` = { result, reason } when it ends the game. Errors come back as text. */
    async send(move, end) {
      try { await room.move(move, end); return null; }
      catch (e) { await room.refresh().catch(() => {}); o.onView(room.view, room, null); return e.message; }
    },
    resign: () => act('resign'),
    offerDraw: () => act('offer'),
    /** The player to move records how the position ends (their browser's rules). */
    claim: (result, reason) => act('end', result, reason),
    async rematch() { try { use(await room.rematch()); } catch (e) { o.onStatus(e.message); } },
    async follow() { try { const n = await room.follow(); if (n) use(n); } catch (e) { o.onStatus(e.message); } },
  };
}

/** The words for a finished room, from this seat's point of view. */
export function endWords(v, seat, sides, why) {
  const name = (s) => v.names[s] || sides[s];
  const won = v.result === '0' ? 0 : v.result === '1' ? 1 : null;
  const draw = { stalemate: 'Stalemate: a draw.', agreed: 'A draw by agreement.', rules: why || 'A draw by the rules.' };
  if (won === null) return draw[v.reason] || 'A draw.';
  const youWin = seat === won, youLose = seat === 1 - won;
  const winner = youWin ? 'you win' : `${name(won)} wins`;
  switch (v.reason) {
    case 'mate': return `${why || 'Checkmate'}: ${winner}${youWin ? '!' : '.'}`;
    case 'resign': return youLose ? `You resigned: ${winner}.` : `${name(1 - won)} resigned: ${winner}${youWin ? '!' : '.'}`;
    case 'illegal': return `${youLose ? 'Your' : `${name(1 - won)}'s`} last move broke the rules: ${winner}.`;
    default: return `${winner}.`;
  }
}
