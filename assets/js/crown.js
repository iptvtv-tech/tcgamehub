// The Crown Room — hidden page for crown holders. Every six zones make a chapter, and a chapter's six
// crystals win its crown (the first is the Frost Crown, Zones 1–6). A Frost Crown won under the older
// four- or five-crystal rules is kept. One shelf per chapter: its crown and its six pedestals.
import { ZONES, gameById, chapters, crownTitle, crownZones, crownEggsText, chapterPrizes, CHAPTER_ZONES } from './games.js';
import { ZoneLock } from './zones.js';
import { Store } from './storage.js';
import { Legends, crownHolders } from './legends.js';
import { eggSVG, eggName, prizesText, crownSVG, ICE_CROWN } from './eggs.js';
import { siteChrome, esc, whatsappLink, WA_ICON } from './site.js';
import { CONFIG } from './config.js';
import { keeperHTML } from './keeper.js';
import { playJewelCutscene, playCrownCeremony, ceremoniesDue } from './cutscene.js';
import { Tokens } from './tokens.js';

siteChrome();
Legends.syncCrowns();
const main = document.getElementById('crown');
const date = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const myName = () => Legends.info()?.name || Store.name() || 'Legend';
const list = (a) => a.join(', ').replace(/, ([^,]*)$/, ' and $1');

function sealed() {
  const cz = crownZones(1), eggs = cz.filter((z) => Legends.hasEgg(z.n)).length, need = cz.length;
  main.innerHTML = `
    <section class="crown-sealed">
      <div class="sealed-crown" aria-hidden="true">${ICE_CROWN}</div>
      <h1>The Crown Room</h1>
      <p>The door is sealed with ${need} frozen locks. Only a crown holder may enter — and the first crown, the Frost Crown, takes ${crownEggsText(1)} of Zones 1–${CHAPTER_ZONES}.</p>
      <div class="egg-shelf">${cz.map((z) => `<div class="egg-stand${Legends.hasEgg(z.n) ? ' won' : ''}">${eggSVG(z.n, { size: 60, won: Legends.hasEgg(z.n) })}<b>${esc(eggName(z.n))}</b><small>${esc(gameById(z.legendGame).title)}</small></div>`).join('')}</div>
      <p class="muted">${Legends.isLegend() ? `You hold <b>${eggs} of ${need}</b> crystals.` : 'Nobody has ever been told how to win a crystal…'}</p>
      <a class="btn" href="../hall-of-legends/">🏛️ Hall of Legends</a> <a class="btn" href="../">⌂ Arcade</a>
    </section>
    ${keeperHTML(Legends.isLegend() ? 'hall' : 'door')}
    <section class="hall-card ice-wall-card sealed-wall">
      <h2>🧊 The Ice Wall</h2>
      <p class="muted small">Through the frozen door you can just read the names carved inside — everyone who has won a crown.</p>
      <div data-roll><p class="muted">Loading…</p></div>
    </section>`;
  fillWall(main.querySelector('[data-roll]'), false);
}

/** The Ice Wall: every crown holder's name, carved in the ice, per crown, in the order they were crowned
 *  (read from the Hall of Legends). The same names are carved above the altar in the Heart of the Vault. */
let hallRows = null;
const hall = () => (hallRows ||= Legends.hall());
function fillWall(el, dates) {
  hall().then((rows) => {
    const me = myName().toLowerCase();
    const walls = chapters().filter((ch) => ch.complete).map((ch) => ({ ch, people: crownHolders(rows, ch.n) }));
    const many = walls.length > 1;
    el.innerHTML = walls.some((w) => w.people.length) ? walls.map(({ ch, people }) => `${many ? `<h3>${esc(crownTitle(ch.n, true))}</h3>` : ''}
      <ol class="legend-list ice-wall">${people.length ? people.map((p) => `<li class="grand${dates && p.name.toLowerCase() === me ? ' me' : ''}"><b>${esc(p.name)}</b>${dates ? `<small>${date(p.crowns.get(ch.n))}</small>` : ''}</li>`).join('') : '<li class="muted">Nobody yet.</li>'}</ol>`).join('')
      : `<p class="muted">${dates ? 'Your name is carved here once you sign the Hall of Legends at the end of each Legends game — with the same name each time.' : 'The ice is still smooth: nobody has won a crown yet.'}</p>`;
  }).catch(() => { el.innerHTML = '<p class="muted">The wall is being polished — try again in a minute.</p>'; });
}

/** One chapter's shelf: its crown (or where it will stand) and a pedestal for each of its six zones. */
function shelf(ch) {
  const held = Legends.hasChapterCrown(ch.n), have = Legends.chapterEggs(ch.n), at = Legends.crownAt(ch.n);
  const zones = `Zones ${ch.from}–${ch.to}`;
  if (!ch.legendZones.length) {
    return `<section class="crown-shelf soon"><div class="shelf-head"><span class="crown-ghost">${ICE_CROWN}</span>
      <div><h2>${esc(crownTitle(ch.n, true))} <small>${zones}</small></h2><p class="muted small">Still being built. Its six Legends games will each hide a ${ch.n === 1 ? 'crystal' : 'jewel'}, and all six win this crown.</p></div></div></section>`;
  }
  const missing = ch.legendZones.filter((z) => !Legends.hasEgg(z.n)).map((z) => `the ${eggName(z.n)}`);
  const line = held
    ? `Crowned ${at ? date(at) : 'long ago'} · ${have.length} of ${CHAPTER_ZONES} ${chapterPrizes(ch.n)} set${missing.length ? ` — ${list(missing)} ${missing.length > 1 ? 'are' : 'is'} still out there` : ''}`
    : ch.complete ? `${have.length} of ${CHAPTER_ZONES} ${chapterPrizes(ch.n)} — win all six for this crown.`
      : `${ch.legendZones.length} of its ${CHAPTER_ZONES} Legends games are here so far; the crown comes with the rest.`;
  const pedestals = Array.from({ length: CHAPTER_ZONES }, (_, i) => ch.from + i).map((n) => {
    const z = ch.legendZones.find((x) => x.n === n);
    if (!z) return `<div class="pedestal empty soon"><span class="soon-mark" aria-hidden="true">?</span><i></i><b>Zone ${n}</b><small>Its Legends game is still to come</small></div>`;
    const won = Legends.hasEgg(n);
    return `<div class="pedestal${won ? '' : ' empty'}">${eggSVG(n, { size: 88, won })}<i></i><b>${esc(eggName(n))}</b><small>${esc(gameById(z.legendGame).title)} · Zone ${n}${won ? '' : ' · still to win'}</small></div>`;
  }).join('');
  return `<section class="crown-shelf${held ? ' held' : ''}">
    <div class="shelf-head">${held || ch.complete ? crownSVG({ size: 120, cls: held ? '' : 'ghost', chapter: ch.n, stones: Legends.eggs() }) : `<span class="crown-ghost">${ICE_CROWN}</span>`}
      <div><h2>${esc(crownTitle(ch.n, true))} <small>${zones}</small></h2><p class="muted small">${line}</p>${held ? `<button class="chip replay" data-ceremony="${ch.n}">▶ Watch your crowning</button>` : ''}</div></div>
    <div class="pedestals">${pedestals}</div>
  </section>`;
}

function open() {
  const held = Legends.crownsHeld(), top = held[held.length - 1];
  const at = Legends.crownAt(top) || Date.now();
  const titles = held.map((c) => crownTitle(c));
  main.innerHTML = `
    <section class="crown-hero">
      <div class="crown-stage"><div class="rays" aria-hidden="true"></div>${crownSVG({ size: 260, cls: 'spin big', chapter: top, stones: Legends.eggs() })}</div>
      <h1>The Crown Room</h1>
      <p class="crown-sub">Welcome, <b>${esc(myName())}</b> — ${held.length > 1 ? `Holder of ${held.length} crowns` : `Holder of ${esc(titles[0])}`}</p>
      <p class="muted">${held.length > 1 ? esc(list(titles).replace(/^t/, 'T')) : `Crowned ${date(at)}`}</p>
      <p><a class="btn" href="#journal">📖 Your Legend's Journal</a></p>
    </section>
    ${keeperHTML('crown-room', { name: myName(), crowned: true })}
    ${chapters().map(shelf).join('')}
    <section class="hall-card journal" id="journal">
      <h2>📖 The Legend's Journal</h2>
      <div data-journal>${journalHTML(new Map())}</div>
      <p><button class="btn" data-journal-card>🖼️ Make my journal card</button>
      <a class="btn wa" href="${whatsappLink(`📖 My Legend's Journal at ${CONFIG.siteName}: ${journalLine()}. ${location.origin}/?from=wa`)}" target="_blank" rel="noopener">${WA_ICON} Share</a></p>
      <img class="cert-preview" data-journal-preview alt="Legend's Journal card" hidden>
    </section>
    <div class="hall-grid">
      <section class="hall-card">
        <h2>🧊 The Ice Wall</h2>
        <p class="muted small">Every crown holder's name, carved in the ice in the order they were crowned — and above the altar in the Heart of the Vault.</p>
        <div data-roll><p class="muted">Loading…</p></div>
      </section>
      <div style="display:grid;gap:20px;align-content:start">
        <section class="hall-card stolen-crown">
          <h2>♛ The stolen crown</h2>
          <p>You saw the crown in the Crypt. You stole it from the Vault. Now it rests here, on the last pedestal of the Crown Room.</p>
          <p class="muted small">${Store.hasAch('crown-heist:throne') ? '🪑 <b>Kingmaker</b> — you carried it down to the Empty Throne without being caught once.' : 'Below the Deep Vaults, a throne still stands empty… for a thief who is never caught.'}</p>
        </section>
        <section class="hall-card">
          <h2>✨ The frozen arcade</h2>
          <div class="gold-row"><div><b>Frost theme</b><small>Turns the whole arcade to ice, on every page.</small></div>
            <button class="switch" role="switch" aria-checked="${Legends.goldThemeOn()}" aria-label="Frost theme" data-theme-switch></button></div>
          <p class="muted small">An ${ICE_CROWN} ice crown also follows your name on every leaderboard${held.length > 1 ? `, with the number of crowns you hold` : ''}.</p>
        </section>
        <section class="hall-card">
          <h2>🖼️ Your certificate</h2>
          <p class="muted small">A picture of ${esc(crownTitle(top))} with your name on it — save it or share it.</p>
          <img class="cert-preview" alt="Crown certificate" hidden>
          <p><button class="btn gold-btn" data-cert>🖼️ Make my certificate</button>
          <a class="btn wa" href="${whatsappLink(`❄️ I won ${crownTitle(top)} at ${CONFIG.siteName}: ${location.origin}/?from=wa — ${prizesText(Legends.chapterEggs(top))}. Can you?`)}" target="_blank" rel="noopener">${WA_ICON} Share</a></p>
        </section>
      </div>
    </div>`;

  const sw = main.querySelector('[data-theme-switch]');
  sw.onclick = () => { const on = sw.getAttribute('aria-checked') !== 'true'; Legends.setGoldTheme(on); sw.setAttribute('aria-checked', on); };
  main.querySelector('[data-cert]').onclick = (e) => makeCertificate(e.currentTarget, top, at);

  fillWall(main.querySelector('[data-roll]'), true);
  hall().then((rows) => { main.querySelector('[data-journal]').innerHTML = journalHTML(myDates(rows)); }).catch(() => { /* the device's own dates stay */ });
  // the crown ceremony: plays by itself once for a crown whose ceremony this player hasn't seen (Frost Crown
  // holders from before it existed, a crown restored with a Legend code), and replays from each shelf
  const ceremony = (n) => playCrownCeremony({ chapter: n, name: myName(), avatar: Tokens.avatarFace(Tokens.avatar()), stones: Legends.eggs() });
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ceremony]'); if (!b) return;
    ceremony(+b.dataset.ceremony).then(() => b.focus({ preventScroll: true }));
  });
  ceremoniesDue(held, (c) => Legends.ceremonySeen(c)).reduce((p, n) => p.then(() => { Legends.markCeremony(n); return ceremony(n); }), Promise.resolve());
  // the jewel cutscene again, from the Journal: the crown as it stood when this stone went in
  main.querySelector('[data-journal]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-replay]'); if (!b) return;
    const n = +b.dataset.replay;
    playJewelCutscene({ zone: n, before: Legends.eggs().filter((x) => x !== n) }).then(() => b.focus({ preventScroll: true }));
  });
  main.querySelector('[data-journal-card]').onclick = (e) => makeJournalCard(e.currentTarget);
}

/** When each of my crystals was won, from the Hall (my name, any case): game → time. */
function myDates(rows) {
  const me = myName().toLowerCase(), out = new Map();
  for (const r of rows) if (r.name.toLowerCase() === me && !out.has(r.game)) out.set(r.game, r.at);
  return out;
}
const clock = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** The Journal: my crowns, every crystal (when, and the flawless run where this device saw it), my zones. */
function journalHTML(dates) {
  const crowns = Legends.crownsHeld().map((c) => `<li><span class="j-ico">${ICE_CROWN}</span><b>${esc(crownTitle(c, true))}</b><small>${Legends.crownAt(c) ? `crowned ${date(Legends.crownAt(c))}` : 'crowned'}</small></li>`).join('');
  const crystals = chapters().filter((ch) => ch.legendZones.length).flatMap((ch) => ch.legendZones).map((z) => {
    const g = gameById(z.legendGame), won = Legends.hasEgg(z.n), run = Legends.runOf(g.id), at = dates.get(g.id) || run?.at;
    return `<li class="${won ? '' : 'todo'}">${eggSVG(z.n, { size: 30, won })}<b>${esc(eggName(z.n))}</b><small>${esc(g.title)} · Zone ${z.n}${won
      ? `${at ? ` · won ${date(at)}` : ''}${run ? ` · flawless run: ${run.score.toLocaleString('en-GB')} points in ${clock(run.ms)}` : ''}`
      : ' · still to win'}</small>${won ? `<button class="chip replay" data-replay="${z.n}" title="Watch the Iceman set it in the crown again">▶ Replay</button>` : ''}</li>`;
  }).join('');
  const zones = ZONES.filter((z) => z.slots.some(Boolean) && ZoneLock.complete(z.n));
  return `<h3>Crowns</h3><ul class="journal-list">${crowns}</ul>
    <h3>Crystals</h3><ul class="journal-list">${crystals}</ul>
    <h3>Zones completed</h3><p class="small">${zones.length ? zones.map((z) => `<span class="pill">Zone ${z.n} · ${esc(z.name)} ✓</span>`).join(' ') : '<span class="muted">Play all six games of a zone to complete it.</span>'}</p>`;
}
/** One line for sharing: "Frost Crown · won 26 Oct 2026 · 5 crystals". */
function journalLine() {
  const held = Legends.crownsHeld(), top = held[held.length - 1];
  const at = Legends.crownAt(top);
  return `${crownTitle(top, true).replace(/^The /, '')}${at ? ` · won ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} · ${prizesText(Legends.eggs())}`;
}
/** The Journal's share card: 1200×630, the size link previews use. */
async function makeJournalCard(btn) {
  btn.disabled = true; btn.textContent = 'Painting…';
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = (svg) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); });
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b2a40'); bg.addColorStop(1, '#030b12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const frost = g.createLinearGradient(0, 0, W, H); frost.addColorStop(0, '#e0f2fe'); frost.addColorStop(0.5, '#38bdf8'); frost.addColorStop(1, '#e0f2fe');
  g.strokeStyle = frost; g.lineWidth = 10; g.strokeRect(22, 22, W - 44, H - 44);
  const held = Legends.crownsHeld(), top = held[held.length - 1];
  try {
    const crown = await img(crownSVG({ size: 300, chapter: top, stones: Legends.eggs() }));
    g.drawImage(crown, 70, 150, 300, 225);
    const eggs = await Promise.all(Legends.eggs().map((n) => img(eggSVG(n, { size: 64 }))));
    eggs.forEach((e, i) => g.drawImage(e, 450 + i * 105, 400, 64, 77));
  } catch { /* the words are enough */ }
  g.textAlign = 'left'; g.fillStyle = '#a8cfe3';
  g.font = '700 28px Georgia, "Times New Roman", serif'; g.fillText("The Legend's Journal", 450, 130);
  g.font = '900 72px Georgia, "Times New Roman", serif'; g.fillStyle = frost; g.fillText(myName(), 450, 215);
  g.font = '700 34px Georgia, "Times New Roman", serif'; g.fillStyle = '#e0f2fe';
  g.fillText(journalLine().split(' · ').slice(0, 2).join(' · '), 450, 280);
  g.font = '600 26px system-ui, sans-serif'; g.fillStyle = '#a8cfe3';
  const zones = ZONES.filter((z) => z.slots.some(Boolean) && ZoneLock.complete(z.n)).length;
  g.fillText(`${prizesText(Legends.eggs())} · ${zones} zone${zones === 1 ? '' : 's'} completed`, 450, 335);
  g.font = '600 22px system-ui, sans-serif'; g.fillText(`${CONFIG.siteName}  ·  ${location.host}`, 450, 560);
  const url = c.toDataURL('image/png');
  const pv = main.querySelector('[data-journal-preview]'); pv.src = url; pv.hidden = false;
  const a = document.createElement('a'); a.href = url; a.download = 'legends-journal.png'; a.className = 'btn'; a.textContent = '⬇️ Save journal card';
  btn.replaceWith(a); a.click();
}

/** Draw the certificate for a crown onto a canvas and offer it as a PNG. */
async function makeCertificate(btn, chapter, at) {
  btn.disabled = true; btn.textContent = 'Painting…';
  const W = 1200, H = 850, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = (svg) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); });
  // deep ice + a frost frame
  const bg = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 700);
  bg.addColorStop(0, '#0b2a40'); bg.addColorStop(1, '#030b12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const frost = g.createLinearGradient(0, 0, W, H);
  frost.addColorStop(0, '#e0f2fe'); frost.addColorStop(0.5, '#38bdf8'); frost.addColorStop(1, '#e0f2fe');
  g.strokeStyle = frost; g.lineWidth = 14; g.strokeRect(28, 28, W - 56, H - 56);
  g.lineWidth = 3; g.strokeRect(52, 52, W - 104, H - 104);
  for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) { g.fillStyle = frost; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill(); }
  const mine = Legends.chapterEggs(chapter);
  try {
    const crown = await img(crownSVG({ size: 320, chapter, stones: Legends.eggs() }));
    g.drawImage(crown, W / 2 - 160, 90, 320, 240);
    const eggs = await Promise.all(mine.map((n) => img(eggSVG(n, { size: 80 }))));
    const n = eggs.length, gap = 150;
    eggs.forEach((e, i) => g.drawImage(e, W / 2 - ((n - 1) * gap) / 2 + i * gap - 40, 600, 80, 96));
  } catch { /* the words still make a fine certificate */ }
  g.textAlign = 'center'; g.fillStyle = '#e0f2fe';
  g.font = '700 30px Georgia, "Times New Roman", serif'; g.fillText('This certifies that', W / 2, 390);
  g.font = '900 78px Georgia, "Times New Roman", serif'; g.fillStyle = frost; g.fillText(myName(), W / 2, 470);
  g.font = '700 30px Georgia, "Times New Roman", serif'; g.fillStyle = '#e0f2fe';
  g.fillText(`won ${prizesText(mine)}`, W / 2, 525);
  g.fillText(`and is a Holder of ${crownTitle(chapter)}`, W / 2, 565);
  g.font = '600 22px system-ui, sans-serif'; g.fillStyle = '#a8cfe3';
  g.fillText(`${date(at)}  ·  ${CONFIG.siteName}  ·  ${location.host}`, W / 2, 760);
  const url = c.toDataURL('image/png');
  const pv = main.querySelector('.cert-preview'); pv.src = url; pv.hidden = false;
  const a = document.createElement('a'); a.href = url; a.download = `${crownTitle(chapter).replace(/^the /, '').toLowerCase().replace(/\W+/g, '-')}-certificate.png`; a.className = 'btn gold-btn'; a.textContent = '⬇️ Save certificate';
  btn.replaceWith(a); a.click();
}

if (Legends.crownsHeld().length) open(); else sealed();
