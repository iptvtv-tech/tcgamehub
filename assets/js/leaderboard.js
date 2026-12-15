// ─────────────────────────────────────────────────────────────
//  LEADERBOARD (/leaderboard/): pick a zone, then a game (with its picture); the board shows the top
//  three on a podium and the rest with a bar each (how close they are to the best). Your own row is
//  always on screen, with what it takes to pass the player above you. The Classics that post best
//  times show times (2:14), not points. ?game=<id>&period=today|week|all|daily, or #<id> (the link
//  on every game's page).
// ─────────────────────────────────────────────────────────────
import { CONFIG } from './config.js';
import { GAMES, ZONES, zoneOf, gameById, dailyGame, builtClassics } from './games.js';
import { Store } from './storage.js';
import { Scores } from './scores.js';
import { siteChrome, esc, fmt, ago } from './site.js';
import { Legends } from './legends.js';
import { Tokens } from './tokens.js';
import { BOARD as ICE } from './icepath.js';

siteChrome();

const params = new URLSearchParams(location.search);
// the Classics that post best times have boards too (not the two-player ones, nor Hold'em's tournaments)
const BOARD_CLASSICS = builtClassics().filter((c) => c.players !== 2 && !c.noBoard);
const classicOf = (id) => BOARD_CLASSICS.find((c) => c.id === id) || null;
// Ice Path, the daily puzzle (/daily/): one board, today's puzzle (mode daily), timed like the Classics
const isIce = (id) => id === ICE.id;
const anyGame = (id) => gameById(id) || classicOf(id) || (isIce(id) ? ICE : null);
/** A Classic scored by time (and Ice Path): its score is 30,000 less 10 a second (classic.js timeScore), never under 1,000. */
const timed = (id) => { if (isIce(id)) return true; const c = classicOf(id); return !!c && !c.points; };
const secondsOf = (score) => (30000 - score) / 10;
const clock = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };
const timeOf = (score) => (score <= 1000 ? `${clock(2900)}+` : clock(secondsOf(score)));

// the picker: every zone that has games, then the Classics
const GROUPS = [
  ...ZONES.map((z) => ({ key: `z${z.n}`, label: `Zone ${z.n}`, title: z.name, games: GAMES.filter((g) => zoneOf(g.id)?.n === z.n) })),
  { key: 'classics', label: 'Classics', title: 'Classic games', games: BOARD_CLASSICS },
  { key: 'daily', label: '🧊 Ice Path', title: 'Ice Path, the daily puzzle', games: [ICE] },
].filter((gr) => gr.games.length);
const groupOf = (id) => GROUPS.find((gr) => gr.games.some((g) => g.id === id)) || GROUPS[0];
const pic = (id) => (isIce(id) ? '../daily/thumb.svg' : `../${classicOf(id) ? 'classics' : 'games'}/${id}/thumb.svg`);
const playHref = (id, isDaily) => (isIce(id) ? '../daily/' : `../${classicOf(id) ? 'classics' : 'games'}/${id}/${isDaily ? '?daily=1' : ''}`);

const asked = params.get('game') || decodeURIComponent(location.hash.slice(1));
let game = anyGame(asked)?.id || (params.get('period') === 'daily' ? dailyGame().id : GAMES[0].id);
let group = groupOf(game).key;
let period = ['today', 'week', 'all', 'daily'].includes(params.get('period')) ? params.get('period') : 'today';

const zoneTabs = document.getElementById('zone-tabs');
const gameGrid = document.getElementById('game-grid');
const board = document.getElementById('board');

function renderPicker() {
  zoneTabs.innerHTML = GROUPS.map((gr) => `<button class="tab" type="button" role="tab" data-group="${gr.key}" title="${esc(gr.title)}" aria-selected="${gr.key === group}">${esc(gr.label)}</button>`).join('');
  gameGrid.innerHTML = GROUPS.find((gr) => gr.key === group).games.map((g) => `
    <button class="lb-game" type="button" role="tab" data-game="${g.id}" aria-selected="${g.id === game}" style="--c:${g.color}">
      <img src="${pic(g.id)}" alt="" width="56" height="56" loading="lazy"><span>${esc(g.title)}</span>
    </button>`).join('');
  gameGrid.setAttribute('aria-label', `${GROUPS.find((gr) => gr.key === group).title}: games`);
}
zoneTabs.onclick = (e) => {
  const b = e.target.closest('[data-group]');
  if (!b || b.dataset.group === group) return;
  group = b.dataset.group; game = GROUPS.find((gr) => gr.key === group).games[0].id; showAll = false;
  renderPicker(); render();
};
gameGrid.onclick = (e) => {
  const b = e.target.closest('[data-game]');
  if (!b || b.dataset.game === game) return;
  game = b.dataset.game; showAll = false;
  gameGrid.querySelectorAll('[data-game]').forEach((x) => x.setAttribute('aria-selected', x.dataset.game === game));
  render();
};
document.getElementById('period-tabs').onclick = (e) => { const b = e.target.closest('[data-period]'); if (b) { period = b.dataset.period; showAll = false; render(); } };

let loadId = 0;
const MAX_ROWS = 100;
let showAll = false;
const periodLabel = (p) => ({ today: 'today', week: 'this week', all: 'all time', daily: "today's daily challenge" }[p] || p);

async function render() {
  // Ice Path has only today's board: the other periods are hidden while it's picked
  if (isIce(game)) period = 'daily';
  document.querySelectorAll('[data-period]').forEach((b) => { b.setAttribute('aria-selected', b.dataset.period === period); b.hidden = isIce(game) && b.dataset.period !== 'daily'; });
  history.replaceState(null, '', `?game=${game}&period=${period}`);
  const g = anyGame(game), isDaily = period === 'daily', byTime = timed(game), z = zoneOf(game);

  // the banner: the game's picture, name and Play
  const head = document.getElementById('game-head');
  head.style.setProperty('--c', g.color);
  document.getElementById('head-img').src = pic(game);
  document.getElementById('head-title').textContent = g.title;
  document.getElementById('head-sub').textContent = isIce(game) ? "TC Arcade Daily · fastest times on today's puzzle (+10 s a move over par)" : `${z ? z.name : 'Classic game'} · ${byTime ? 'fastest times' : 'best scores'}, ${periodLabel(isDaily ? 'daily' : period)}`;
  const play = document.getElementById('play-btn');
  play.href = playHref(game, isDaily);
  play.textContent = isIce(game) ? "▶ Play today's puzzle" : isDaily ? '▶ Play the daily' : '▶ Play';
  play.setAttribute('aria-label', `Play ${g.title}${isDaily ? ', daily challenge' : ''}`);

  const id = ++loadId;
  board.innerHTML = `<div class="board-empty">Loading…</div>`;
  let rows;
  // up to 100 names per board (the server caps it at 100 too); the first 20 show, the rest behind "Show all"
  try { [rows] = await Promise.all([Scores.top(game, isDaily ? 'today' : period, isDaily ? 'daily' : 'normal', MAX_ROWS), Legends.crownNames().catch(() => null)]); }
  catch { if (id === loadId) board.innerHTML = `<div class="board-empty">The leaderboard is offline right now. Try again in a minute.</div>`; return; }
  if (id !== loadId) return;

  if (!rows.length) {
    board.innerHTML = `<div class="board-empty">No scores here yet.<br><br><a class="btn primary" href="${play.href}">Be the first →</a></div>`;
  } else {
    const me = Store.name().toLowerCase();
    const myIdx = me ? rows.findIndex((r) => r.name.toLowerCase() === me) : -1;
    const shown = Math.min(rows.length, showAll ? MAX_ROWS : CONFIG.boardSize);
    const value = (r) => (byTime ? timeOf(r.score) : fmt(r.score));
    const who = (r) => `${esc(r.name)}${Tokens.flairHTML(r.flair, r.name)}${Legends.crownMark(r.name)}`;
    // the bar: how close to the best — by score, or for times by speed (the best time over this time)
    const best = rows[0];
    const share = (r) => (byTime ? (secondsOf(best.score) || 1) / (secondsOf(r.score) || 1) : r.score / (best.score || 1));
    const bar = (r) => `<span class="bar-track"><span class="bar" style="width:${Math.max(3, Math.min(100, Math.round(share(r) * 100)))}%"></span></span>`;

    const pod = (r, i) => (r ? `
        <div class="pod pod${i + 1}${i === myIdx ? ' me' : ''}">
          <div class="pod-medal" aria-hidden="true">${['🥇', '🥈', '🥉'][i]}</div>
          <div class="pod-name"><span class="visually-hidden">${['1st', '2nd', '3rd'][i]}: </span>${who(r)}</div>
          <div class="pod-score">${value(r)}</div>
          <div class="pod-sub">${isIce(game) ? `${r.level ?? '–'} moves · ` : byTime ? '' : `Level ${r.level ?? '–'} · `}${ago(r.at)}</div>
        </div>` : '');
    const row = (r, i, extra = '') => `
          <tr class="${i === myIdx ? 'me' : ''}${extra}">
            <th scope="row">#${i + 1}</th><td class="who">${who(r)}</td>
            <td class="bar-cell" aria-hidden="true">${bar(r)}</td>
            <td class="num score">${value(r)}</td>
            ${byTime && !isIce(game) ? '' : `<td class="num hide-sm">${r.level ?? ''}</td>`}
            <td class="num hide-sm muted">${ago(r.at)}</td>
          </tr>`;
    // "my rank": your row is always on screen, pinned under the list when it's further down
    const pinned = myIdx >= shown ? `<tr class="gap" aria-hidden="true"><td colspan="6">⋯</td></tr>${row(rows[myIdx], myIdx, ' pinned')}` : '';
    let myNote = '';
    if (me && myIdx < 0) myNote = `${esc(Store.name())} isn't in the top ${rows.length < MAX_ROWS ? rows.length : MAX_ROWS} on this board yet.`;
    else if (myIdx === 0) myNote = `You're top of this board, ${esc(rows[0].name)}.`;
    else if (myIdx > 0) {
      const up = rows[myIdx - 1];
      myNote = byTime
        ? `Beat ${timeOf(up.score)} to pass ${esc(up.name)} (#${myIdx}).`
        : `${fmt(up.score - rows[myIdx].score + 1)} more points to pass ${esc(up.name)} (#${myIdx}).`;
    }
    const rest = rows.slice(3, shown);
    board.innerHTML = `
      <div class="podium" role="list" aria-label="Top three">${[0, 1, 2].map((i) => (rows[i] ? `<div role="listitem" class="pod-wrap pod-wrap${i + 1}">${pod(rows[i], i)}</div>` : '')).join('')}</div>
      ${rest.length || pinned ? `
      <table class="board">
        <caption class="visually-hidden">${esc(g.title)} leaderboard, ${esc(periodLabel(isDaily ? 'daily' : period))}, from 4th place</caption>
        <thead><tr><th scope="col">Rank</th><th scope="col">Name</th><th scope="col" class="bar-cell"><span class="visually-hidden">Compared with the best</span></th><th scope="col" class="num">${byTime ? 'Time' : 'Score'}</th>${isIce(game) ? '<th scope="col" class="num hide-sm">Moves</th>' : byTime ? '' : '<th scope="col" class="num hide-sm">Level</th>'}<th scope="col" class="num hide-sm">When</th></tr></thead>
        <tbody>${rest.map((r, k) => row(r, k + 3)).join('')}${pinned}
        </tbody>
      </table>` : ''}
      ${rows.length > shown ? `<p class="board-more"><button class="btn" type="button" data-more>Show all ${rows.length}</button></p>` : ''}
      ${myNote ? `<p class="board-me muted small">${myNote}</p>` : ''}`;
    board.style.setProperty('--c', g.color);
    board.querySelector('[data-more]')?.addEventListener('click', () => { showAll = true; render(); });
  }
  const dg = dailyGame();
  document.getElementById('note').innerHTML = [
    isDaily && !classicOf(game) && game !== dg.id ? `Today's daily challenge game is <a href="?game=${dg.id}&period=daily">${esc(dg.title)}</a>.` : '',
    period === 'today' || isDaily ? 'Daily boards reset at midnight UTC.' : '',
    `Each name appears once, with its ${byTime ? 'fastest time' : 'best score'}.`,
    Scores.online ? '' : '<br>⚠️ Online leaderboard not connected yet — these scores are saved in this browser only.',
  ].filter(Boolean).join(' ');
}

renderPicker();
render();
setInterval(() => { if (!document.hidden) render(); }, 45000);
