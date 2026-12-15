// Hall of Legends — hidden page. Locked for everyone except Legends.
import { GAMES, ZONES, gameById, legendZones, chapters, crownTitle, crownEggsText, chapterPrizes, CHAPTER_ZONES } from './games.js';
import { Store } from './storage.js';
import { Legends, hallPeople } from './legends.js';
import { eggSVG, eggName, prizesText, crownSVG, ICE_CROWN } from './eggs.js';
import { ZoneLock } from './zones.js';
import { siteChrome, esc } from './site.js';
import { keeperHTML } from './keeper.js';

siteChrome();
const main = document.getElementById('hall');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const date = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const UNIT = { 'heist-planner': 'job', 'crypt-of-crowns': 'crypt', 'crown-heist': 'floor', 'vault-of-stars': 'vault' };

/** One card per zone's Legends game: where it is, the clue, and how far you've got. */
function legendCards() {
  return legendZones().map((z) => {
    const g = gameById(z.legendGame), won = Legends.hasEgg(z.n);
    const open = true;
    const far = Store.maxLevel(g.id), played = Store.plays(g.id) > 0;
    const status = won ? `❄️ <b>${esc(eggName(z.n))} won!</b>`
      : played ? `Your furthest: <b>${UNIT[g.id] || 'level'} ${far}</b> of 15` : 'Not played yet';
    return `
      <a class="lg-card${won ? ' won' : ''}${open ? '' : ' locked'}" href="../games/${g.id}/" style="--c:${g.color}">
        <div class="lg-art"><img src="../games/${g.id}/thumb.svg" alt="" width="96" height="96" loading="lazy"><span class="lg-egg">${eggSVG(z.n, { size: 34, won })}</span></div>
        <div class="lg-body">
          <span class="lg-zone">Zone ${z.n} · Game #${g.number} · ${esc(g.difficulty)}</span>
          <h3>${esc(g.title)}</h3>
          <p class="lg-lore">“${esc(g.legendLore || '')}”</p>
          <p class="lg-clue"><b>Clue:</b> ${esc(g.legendHow || `Finish ${g.title} without losing a life.`)}</p>
          <p class="lg-status">${status}</p>
        </div>
        <span class="lg-go">${open ? (played ? 'Play again ▶' : 'Play ▶') : 'Take a look →'}</span>
      </a>`;
  }).join('');
}

function locked() {
  const n = legendZones().length;
  main.innerHTML = `
    <section class="vault">
      <div class="vault-door" aria-hidden="true"><i></i><i></i><i></i></div>
      <h1>The Hall of Legends</h1>
      <p>This door opens for anyone who wins a <b>Frost Crystal</b>${legendZones().some((z) => z.n > CHAPTER_ZONES) ? ' or a <b>jewel</b>' : ''}. There are ${prizesText(legendZones().map((z) => z.n))} hidden in the arcade, one in each zone's Legends game. Few players ever find one.</p>
      <div class="vault-eggs" aria-hidden="true">${legendZones().map((z) => eggSVG(z.n, { size: 30, won: Legends.hasEgg(z.n) })).join('')}<span class="crown-ghost">${ICE_CROWN}</span></div>
    </section>
    ${keeperHTML('door')}

    <section class="legend-path">
      <h2>How to become a Legend</h2>
      <ol class="legend-steps">
        <li><b>Play the zones</b><span>Every game is open. Play all six in a zone to complete it — the zones get harder as you go.</span></li>
        <li><b>Find the Legends game</b><span>The 6th game in every zone is marked <span class="pill legend-pill">${ICE_CROWN} LEGENDS</span> on the home page.</span></li>
        <li><b>Win its Frost Crystal</b><span>Each one hides its crystal in a different way. The clues are below, and perfection is usually the key.</span></li>
        <li><b>Win a crown</b><span>Every six zones make a chapter, and a chapter's six crystals win its crown. The first is the <b>Frost Crown</b> — ${crownEggsText(1)} of Zones 1–${CHAPTER_ZONES}: the Crown Room, a frozen arcade and an ${ICE_CROWN} ice crown by your name on every leaderboard. New zones bring new crowns.</span></li>
      </ol>
    </section>

    <section class="legend-games">
      <h2>The ${n} Legends games</h2>
      <div class="lg-grid">${legendCards()}</div>
    </section>

    <section class="vault code-box">
      <h2>Already a Legend?</h2>
      <p class="small">Got a Legend code — from the Hall, or the one Crown Heist gives you? Enter it to bring back your crystals and your game progress on this phone or computer. Just the 6 letters and numbers is fine:</p>
      <form class="restore" autocomplete="off">
        <input name="c" placeholder="LEGEND-XXXXXX" maxlength="20" aria-label="Legend code" spellcheck="false" autocapitalize="characters" autocomplete="off" inputmode="text">
        <button class="btn primary" type="submit">Unlock</button>
      </form>
      <p class="restore-msg" aria-live="polite"></p>
      <a class="btn" href="../">⌂ Back to the arcade</a>
    </section>`;
  const form = main.querySelector('form'), msg = main.querySelector('.restore-msg');
  // Tidy the code as it's typed or pasted, and accept a restore link (…/hall-of-legends/#LEGEND-XXXXXX).
  form.c.addEventListener('input', () => {
    const t = Legends.normalizeCode(form.c.value).slice(7, 13);
    form.c.value = t ? 'LEGEND-' + t : '';
    msg.className = 'restore-msg'; msg.textContent = '';
  });
  const fromLink = decodeURIComponent(location.hash.slice(1));
  if (/[A-Z0-9]{6}/i.test(fromLink)) { form.c.value = Legends.normalizeCode(fromLink); history.replaceState(null, '', location.pathname); }
  if (form.c.value) form.c.scrollIntoView({ block: 'center' });
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelector('button').disabled = true; msg.className = 'restore-msg'; msg.textContent = 'Checking…';
    try {
      const entry = await Legends.restore(form.c.value);
      if (entry.progressOnly) {
        msg.innerHTML = `Welcome back, <b>${esc(entry.name)}</b>! Your game progress (zones, levels, best scores, badges) is back. <a href="../">Back to the arcade →</a>`;
        return;
      }
      msg.textContent = entry.progress > 0 ? `Welcome back, ${entry.name}! Your crystals and your game progress (zones, levels, best scores, badges) are back.` : `Welcome back, ${entry.name}!`;
      setTimeout(() => location.reload(), entry.progress > 0 ? 2200 : 900);
    } catch (err) {
      msg.className = 'restore-msg err'; msg.textContent = err.message;
      form.querySelector('button').disabled = false;
    }
  };
}

/** Under a crown on its stand: "All 6 crystals!", or for a Frost Crown won under an older rule which
 *  crystals are still out there. */
function crownLine(ch) {
  const missing = ch.legendZones.filter((z) => !Legends.hasEgg(z.n));
  return missing.length
    ? `Crowned with ${ch.legendZones.length - missing.length} ${chapterPrizes(ch.n)} — the ${missing.map((z) => eggName(z.n)).join(' & ')} ${missing.length > 1 ? 'are' : 'is'} still out there.`
    : `All ${ch.legendZones.length} ${chapterPrizes(ch.n)}!`;
}

/** A chapter's crystals on their stands, then its crown's stand. */
function chapterShelf(ch, many) {
  if (!ch.legendZones.length) return many ? `<p class="muted small chapter-soon">${ICE_CROWN} ${cap(crownTitle(ch.n))} — Zones ${ch.from}–${ch.to} are still being built.</p>` : '';
  const held = Legends.hasChapterCrown(ch.n);
  const stands = ch.legendZones.map((z) => {
    const won = Legends.hasEgg(z.n), lg = gameById(z.legendGame);
    return `<a class="egg-stand${won ? ' won' : ''}" href="../games/${lg.id}/">${eggSVG(z.n, { size: 70, won })}<b>${esc(eggName(z.n))}</b><small>${won ? 'Won! Golden characters unlocked in Zone ' + z.n + '.' : esc(lg.legendHow || `Finish ${lg.title} without losing a life.`)}</small><span class="stand-link">${esc(lg.title)} →</span></a>`;
  }).join('');
  const crown = held
    ? `<a class="egg-stand crown-stand won" href="../crown-room/">${crownSVG({ size: 110, cls: 'spin', chapter: ch.n, stones: Legends.eggs() })}<b>${esc(cap(crownTitle(ch.n)))}</b><small>${crownLine(ch)} Enter the Crown Room →</small></a>`
    : `<div class="egg-stand crown-stand"><span class="crown-ghost">${ICE_CROWN}</span><b>${esc(cap(crownTitle(ch.n)))}</b><small>${ch.complete ? `Win ${crownEggsText(ch.n)} to win it — and open the Crown Room.` : `Its ${chapterPrizes(ch.n)} are still being hidden: ${ch.legendZones.length} of ${CHAPTER_ZONES} so far.`}</small></div>`;
  return `${many ? `<h2 class="chapter-head">${esc(cap(crownTitle(ch.n)))} <small>Zones ${ch.from}–${ch.to}</small></h2>` : ''}<div class="egg-shelf">${stands}${crown}</div>`;
}

async function open() {
  const me = Legends.info();
  const unlocks = Legends.unlocks();
  main.innerHTML = `
    <section class="hall-head">
      <h1>🏛️ Hall of Legends</h1>
      <p>Only players who have won a Legends game's Frost Crystal or jewel have found their way in here. Every zone's Legends game has one, every six zones make a chapter, and a chapter's six win its crown: the six Frost Crystals of Zones 1–6 the Frost Crown, the six jewels of Zones 7–12 the Jewel Crown. Welcome, ${esc(me.name || Store.name() || 'Legend')}.</p>
      ${keeperHTML('hall', { name: me.name || Store.name() || '' })}
      ${chapters().map((ch, _, all) => chapterShelf(ch, all.length > 1)).join('')}
    </section>
    <div class="hall-grid">
      <section class="hall-card">
        <h2>The Legends</h2>
        <ol class="legend-list" data-list><li class="muted">Loading…</li></ol>
      </section>
      <div style="display:grid;gap:20px;align-content:start">
        <section class="hall-card">
          <h2>✨ Your golden characters</h2>
          ${unlocks.map((u) => `
            <div class="gold-row${u.unlocked ? '' : ' locked'}">
              <img src="../games/${u.id}/thumb.svg" alt="">
              <div><a href="../games/${u.id}/">${esc(u.title)}</a><small>${esc(u.gold)}${u.unlocked ? '' : ` · 🔒 needs ${ZONES.find((z) => z.n === u.zone)?.legendGame ? `the ${esc(eggName(u.zone))}${gameById(u.id)?.goldWithCrown ? ' or the Frost Crown' : ''}` : 'the Frost Crown'}`}</small></div>
              ${u.unlocked ? `<button class="switch" role="switch" aria-checked="${Legends.goldOn(u.id)}" aria-label="${esc(u.gold)}" data-gold="${u.id}"></button>` : ''}
            </div>`).join('')}
        </section>
        <section class="hall-card">
          <h2>🔑 Your Legend code</h2>
          ${me.code ? `<p class="my-code">${esc(me.code)}</p><p><button class="btn small" data-copy="code">📋 Copy code</button> <button class="btn small" data-copy="link">🔗 Copy restore link</button></p><p class="muted small copy-msg">Enter it on this page — tap <b>🏛️ Legends</b> at the top of any page — on any phone or computer to get your golden characters back. Or open your restore link there.</p>`
            : `<p class="muted small">Sign the Hall at the end of your Legend run to get a code for restoring your crystals and golden characters on another device.</p>`}
          <details class="add-code"><summary>Won a crystal on another device? Add its Legend code</summary>
            <form class="restore" autocomplete="off"><input name="c" placeholder="LEGEND-XXXXXX" maxlength="20" aria-label="Another Legend code" spellcheck="false" autocapitalize="characters"><button class="btn small" type="submit">Add</button></form>
            <p class="restore-msg" aria-live="polite"></p>
          </details>
        </section>
      </div>
    </div>`;
  main.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
    const text = b.dataset.copy === 'link' ? `${location.origin}${location.pathname}#${me.code}` : me.code;
    try { await navigator.clipboard.writeText(text); b.textContent = '✅ Copied'; }
    catch { prompt('Copy this:', text); }
    setTimeout(() => { b.textContent = b.dataset.copy === 'link' ? '🔗 Copy restore link' : '📋 Copy code'; }, 1600);
  });
  const add = main.querySelector('.add-code form'), addMsg = main.querySelector('.add-code .restore-msg');
  add.onsubmit = async (e) => {
    e.preventDefault();
    const before = Legends.eggs().length;
    add.querySelector('button').disabled = true; addMsg.className = 'restore-msg'; addMsg.textContent = 'Checking…';
    try {
      await Legends.restore(add.c.value);
      const n = Legends.eggs().length - before;
      addMsg.textContent = n > 0 ? `❄️ ${n} more crystal${n > 1 ? 's' : ''} added!` : 'Done — no new crystals on that code.';
      setTimeout(() => location.reload(), 1100);
    } catch (err) { addMsg.className = 'restore-msg err'; addMsg.textContent = err.message; add.querySelector('button').disabled = false; }
  };
  main.querySelectorAll('[data-gold]').forEach((b) => b.onclick = () => {
    const on = b.getAttribute('aria-checked') !== 'true';
    Legends.setGold(b.dataset.gold, on); b.setAttribute('aria-checked', on);
  });
  const list = main.querySelector('[data-list]');
  try {
    const rows = await Legends.hall();
    const my = (me.name || '').toLowerCase();
    // one line per Legend, with an egg for every zone they've won
    const people = hallPeople(rows);
    list.innerHTML = people.length ? people.map((p) => {
      const eggs = [...p.zones.keys()].sort().map((n) => eggSVG(n, { size: 18 })).join('');
      return `<li class="${my && p.name.toLowerCase() === my ? 'me' : ''}${p.crowns.size ? ' grand' : ''}"><b>${esc(p.name)} <span class="mini-eggs">${eggs}</span>${[...p.crowns.keys()].sort((a, b) => a - b).map((c) => ` <span class="grand-title">${ICE_CROWN} ${esc(crownTitle(c).replace(/^the /, '').toUpperCase())}</span>`).join('')}</b><small>${esc([...new Set(p.games.map((g) => gameById(g)?.title || g))].join(' · '))}<br>${date(p.at)}</small></li>`;
    }).join('')
      : '<li class="muted">No names yet — you could be the first to sign!</li>';
  } catch { list.innerHTML = '<li class="muted">The Hall is closed for cleaning — try again in a minute.</li>'; }
}

if (Legends.isLegend()) open(); else locked();
void GAMES;
