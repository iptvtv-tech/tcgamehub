// ─────────────────────────────────────────────────────────────
//  VIDEO POKER (Jacks or Better) — the machine (/classics/video-poker/). Hands, pay table and decks in
//  poker.js (check.mjs reads all 2,598,960 hands); shared Classics bits in assets/js/classic.js.
//
//  FUN CHIPS ONLY. Free play starts with 1,000 chips kept on this device, and an empty stack refills for
//  free; chips buy nothing and are never arcade tokens. Bet 1–5, Deal, tap the cards to hold, Draw.
//  The Daily 10 (?daily=1): ten hands at 5 chips each, the same cards for everyone that day; your total
//  winnings go on the board. It can be played once a day for the board (progress is kept, so a reload
//  doesn't give a second go at a hand).
// ─────────────────────────────────────────────────────────────
import { PAYS, payout, evaluate, draw, shuffled, rankOf, suitOf, dailyDeck, DAILY_HANDS, DAILY_BET } from './poker.js';
import { classicPage, lookSwitch, showScore, ticket, dayIndex, live, records, saveRecords, CLASSICS_FIRST_DAY, classicFacts } from '../../assets/js/classic.js';
import { todayKey } from '../../assets/js/rng.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const handEl = $('[data-hand]'), payEl = $('[data-pays]'), msgEl = $('[data-msg]'), resultEl = $('[data-result]');
const mainBtn = $('[data-act="main"]'), betBtn = $('[data-act="bet"]'), maxBtn = $('[data-act="max"]');
const START_CHIPS = 1000, DAILY_KEY = 'arcade:videopoker-daily';
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['♠', '♥', '♦', '♣'];

let mode = 'normal', phase = 'idle', deck = null, hand = [], held = [false, false, false, false, false], bet = 5, lastWin = null, run = null, session = null;
const rec = () => records('video-poker');
function chips() { const r = rec(); return r.chips ?? START_CHIPS; }
function setChips(n) { const r = rec(); r.chips = n; saveRecords('video-poker', r); }
const dayKey = () => (live() ? todayKey() : CLASSICS_FIRST_DAY);

// ── the Daily 10: progress kept on the device ──
function loadRun() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(DAILY_KEY)); } catch { /* none */ }
  return r && r.key === dayKey() ? r : { key: dayKey(), hand: 0, won: 0, results: [], done: false, practice: false };
}
const saveRun = () => { try { localStorage.setItem(DAILY_KEY, JSON.stringify(run)); } catch { /* private mode */ } };

// ── drawing the machine ──
const cardHTML = (c, i) => {
  if (c === undefined) return `<button class="card down vp-card" data-i="${i}" aria-label="Card ${i + 1}" disabled><span></span></button>`;
  const r = RANKS[rankOf(c)], su = suitOf(c), s = SUITS[su];
  return `<button class="card vp-card ${su === 1 || su === 2 ? 'red' : 'black'}${held[i] ? ' held' : ''}" data-i="${i}" aria-pressed="${held[i]}" aria-label="${r} of ${['spades', 'hearts', 'diamonds', 'clubs'][su]}${held[i] ? ', held' : ''}">
    <span class="ci"><b>${r}</b><i>${s}</i></span><span class="cb">${s}</span><span class="ci ci2"><b>${r}</b><i>${s}</i></span></button>`;
};
function paint(dealing = false) {
  handEl.innerHTML = [0, 1, 2, 3, 4].map((i) => `<div class="vp-slot">${cardHTML(hand[i], i)}<span class="vp-held">${held[i] && phase === 'dealt' ? 'HELD' : ''}</span></div>`).join('');
  if (dealing) handEl.querySelectorAll('.vp-card').forEach((e, i) => { if (!held[i]) { e.classList.add('flip'); e.style.animationDelay = `${i * 60}ms`; } });
  const b = mode === 'daily' ? DAILY_BET : bet;
  payEl.innerHTML = `<tr><th>Hand</th>${[1, 2, 3, 4, 5].map((k) => `<th class="${k === b ? 'on' : ''}">${k}</th>`).join('')}</tr>` +
    PAYS.map((p) => `<tr class="${lastWin === p.id ? 'win' : ''}"><td>${p.name}</td>${[1, 2, 3, 4, 5].map((k) => `<td class="${k === b ? 'on' : ''}">${payout(p.id, k).toLocaleString('en-GB')}</td>`).join('')}</tr>`).join('');
  mainBtn.textContent = phase === 'dealt' ? '🂠 Draw' : '🃏 Deal';
  const free = mode === 'normal';
  betBtn.hidden = maxBtn.hidden = !free;
  betBtn.disabled = maxBtn.disabled = phase === 'dealt';
  betBtn.textContent = `Bet ${bet}`;
  if (free) {
    $('[data-label]').textContent = 'Free play · fun chips';
    $('[data-chips-label]').textContent = 'Chips';
    $('[data-chips]').textContent = chips().toLocaleString('en-GB');
  } else {
    $('[data-label]').textContent = `Daily 10 #${dayIndex() + 1}${run.practice ? ' · practice' : ''}${!live() ? ' · preview' : ''} · hand ${Math.min(phase === 'done' || run.done ? run.hand : run.hand + 1, DAILY_HANDS)} of ${DAILY_HANDS}`;
    $('[data-chips-label]').textContent = 'Won';
    $('[data-chips]').textContent = run.won.toLocaleString('en-GB');
  }
  const r = rec();
  $('[data-best]').textContent = r.bestScore ? r.bestScore.toLocaleString('en-GB') : '–';
  refillBtn.hidden = !(free && phase !== 'dealt' && chips() < 1);
  mainBtn.disabled = free && phase !== 'dealt' && chips() < bet;
}

// ── playing ──
function deal() {
  resultEl.hidden = true;
  if (mode === 'normal') {
    if (chips() < bet) { msgEl.textContent = chips() ? `You have ${chips()} chips — bet less.` : 'Out of chips — refill for free.'; return; }
    setChips(chips() - bet);
    deck = shuffled(Math.random);
  } else {
    if (run.done) return;
    if (!session) session = ticket('video-poker', 'daily');
    deck = dailyDeck(run.key, run.hand);
  }
  hand = deck.slice(0, 5); held = [false, false, false, false, false]; lastWin = null; phase = 'dealt';
  const now = evaluate(hand);
  msgEl.textContent = now ? `You have ${PAYS.find((p) => p.id === now).name}. Pick the cards to hold, then Draw.` : 'Tap the cards to hold, then Draw.';
  Sound.play('flap');
  paint(true);
}
function drawCards() {
  const b = mode === 'daily' ? DAILY_BET : bet;
  hand = draw(deck, held);
  const id = evaluate(hand), won = payout(id, b);
  lastWin = id || null; phase = 'done';
  const name = id ? PAYS.find((p) => p.id === id).name : '';
  msgEl.textContent = won ? `${name}! You win ${won.toLocaleString('en-GB')} chips.` : 'No win this time.';
  Sound.play(id === 'royal' ? 'bonus' : won >= 25 * b ? 'powerup' : won ? 'coin' : 'pass');
  if (mode === 'normal') {
    setChips(chips() + won);
    const r = rec();
    if (won > (r.biggest || 0)) { r.biggest = won; saveRecords('video-poker', r); }
    classicFacts('video-poker', { mode, hand: id || 'none', chips: chips() });
  } else {
    classicFacts('video-poker', { mode, hand: id || 'none' });
    run.results.push({ id, won }); run.won += won; run.hand++;
    if (run.hand >= DAILY_HANDS) run.done = true;
    if (!run.practice) saveRun();
    if (run.done) setTimeout(finishDaily, 500);
  }
  held = held.map(() => false);
  paint(true);
}
function finishDaily() {
  const lines = run.results.map((x) => (x.won ? '🟦' : '⬜')).join('');
  const board = !run.practice && run.won > 0 && !!session, tokens = !run.practice && !run.tokened;
  if (!run.practice) classicFacts('video-poker', { mode: 'daily', won: run.won });
  if (tokens) { run.tokened = true; saveRun(); }
  showScore(resultEl, {
    id: 'video-poker', title: 'Video Poker', mode: run.practice ? 'normal' : 'daily', score: run.won, unit: 'chips won', label: `Daily 10 #${dayIndex() + 1}${run.practice ? ' · practice' : ''}`,
    headline: run.won ? `🎉 ${run.won.toLocaleString('en-GB')} chips won` : 'No wins today', board, session, dayNumber: dayIndex() + 1, tokens,
    noBoard: run.practice ? 'A practice run — only your first Daily 10 of the day goes on the board.' : !run.won ? 'Nothing won today, so nothing for the board — try again tomorrow.' : 'Today\'s ten are played — see how you did on the boards.',
    shareLines: [`🂡 Daily 10: ${run.won.toLocaleString('en-GB')} chips`, lines],
  });
  resultEl.insertAdjacentHTML('beforeend', '<p class="vp-again"><button class="btn" data-practice>↻ Play today\'s ten again (practice)</button></p>');
  resultEl.querySelector('[data-practice]').onclick = () => { run = { key: dayKey(), hand: 0, won: 0, results: [], done: false, practice: true }; phase = 'idle'; hand = []; resultEl.hidden = true; msgEl.textContent = 'Practice: the same ten hands — this run won\'t go on the board.'; paint(); };
}
function setMode(m) {
  mode = m; phase = 'idle'; hand = []; held = [false, false, false, false, false]; lastWin = null; resultEl.hidden = true;
  if (m === 'daily') {
    run = loadRun(); session = null;
    msgEl.textContent = run.done ? 'You\'ve played today\'s Daily 10.' : run.hand ? `Welcome back — hand ${run.hand + 1} of ${DAILY_HANDS}.` : 'Ten hands, five chips each, the same cards for everyone today. Deal when ready.';
    if (run.done) setTimeout(finishDaily, 50);
  } else msgEl.textContent = 'Pick your bet and Deal.';
  $('[data-act="free"]').classList.toggle('primary', m === 'normal');
  $('[data-act="daily"]').classList.toggle('primary', m === 'daily');
  paint();
}

// ── controls ──
mainBtn.onclick = () => { if (phase === 'dealt') drawCards(); else deal(); };
handEl.addEventListener('click', (e) => {
  const c = e.target.closest('.vp-card');
  if (!c || phase !== 'dealt') return;
  const i = Number(c.dataset.i); held[i] = !held[i];
  Sound.play('click'); paint();
});
betBtn.onclick = () => { bet = bet % 5 + 1; Sound.play('pass'); paint(); };
maxBtn.onclick = () => { bet = 5; paint(); if (phase !== 'dealt') deal(); };
const refillBtn = $('[data-act="refill"]');
refillBtn.onclick = () => { setChips(START_CHIPS); msgEl.textContent = 'A fresh 1,000 fun chips. Good luck!'; Sound.play('coin'); paint(); };
$('[data-act="free"]').onclick = () => { setMode('normal'); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => setMode('daily');
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[1-5]$/.test(e.key) && phase === 'dealt') { held[Number(e.key) - 1] = !held[Number(e.key) - 1]; Sound.play('click'); paint(); }
  else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); mainBtn.click(); }
});

setMode(new URLSearchParams(location.search).get('daily') === '1' ? 'daily' : 'normal');
window.videopoker = { deal, drawCards, get hand() { return hand; }, get held() { return held; }, set held(v) { held = v; }, get phase() { return phase; }, get run() { return run; }, setMode, chips };   // for tests
