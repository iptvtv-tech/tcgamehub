import { Tokens, THEMES, AVATARS, EFFECTS, SOUNDPACKS, FLAIR, WARDROBE, GLOWS, SETS, OUTFIT_IMG, CROWN_SET, EARN, DAILY_CAP, FEATURED_FROM, weekEnds, FRAMES, inSeason, TRACKS, CARDS, isNew } from './tokens.js';
import { drawPlayerCard, shareCard } from './player-card.js';
import { CHIP_CREDITS, XMAS_CREDITS, ALBUMS, trackTitle } from './jukebox.js';
import { Legends } from './legends.js';
import { chapters, crownTitle } from './games.js';
import { eggName, ICE_CROWN } from './eggs.js';
import { event as statEvent } from './stats.js';
import { Store } from './storage.js';
import { Sound } from './audio.js';
import { siteChrome, esc } from './site.js';

siteChrome();

const $ = (id) => document.getElementById(id);
const fmtN = (n) => n.toLocaleString('en-GB');
/** An item's price: the week's sale price (with the old one struck through) when it's on the featured shelf. */
const tag = (i) => Tokens.onSale(i.id) ? `<s class="was">${fmtN(i.price)}</s> ${fmtN(Tokens.priceNow(i.id))}` : fmtN(i.price);

function wallet() {
  $('wallet').querySelector('[data-balance]').textContent = Tokens.fmt(Tokens.balance());
  const left = Tokens.leftToday();
  $('wallet').querySelector('[data-today]').textContent = left ? `${fmtN(left)} more can be earned today` : 'Today\'s cap reached — back tomorrow!';
  $('earn').querySelector('[data-cap]').textContent = fmtN(DAILY_CAP);
  // the collector rank: by tokens EARNED, so spending never lowers it
  const earned = Tokens.earned(), { rank, next } = Tokens.rank(earned);
  const pct = next ? Math.min(100, Math.round(100 * (earned - rank.at) / (next.at - rank.at))) : 100;
  $('wallet').querySelector('[data-rank]').innerHTML = `<span>${rank.emoji}</span><b>${esc(rank.name)}</b>`
    + `<span class="muted">${next ? `· ${fmtN(next.at - earned)} more earned to ${esc(next.name)} ${next.emoji}` : '· the top rank'}</span>`;
  const m = $('wallet').querySelector('[data-rank-meter]');
  m.title = `Lifetime tokens earned: ${fmtN(earned)}`; m.firstElementChild.style.width = `${pct}%`;
}

const EARN_ROWS = [
  ['🎯', 'Clear a level', EARN.level], ['⭐', 'Clear a bonus round', EARN.bonus], ['📈', 'Beat your own best score', EARN.best],
  ['📅', 'Play the Daily Challenge', EARN.daily], ['🧊', 'Solve the Daily Ice Path', EARN.icepath], ['🂡', 'Win a game on the Classics shelf', EARN.classic], ['🏅', 'Unlock a badge', EARN.badge], ['🏁', 'Play every game in a zone', EARN.zone], ['❄️', 'Win a Frost Crystal', EARN.egg], ['🗓️', 'Finish a weekly challenge', '20–40'],
];
$('earn-grid').innerHTML = EARN_ROWS.map(([i, t, n]) => `<div class="earn"><span class="ico">${i}</span><span>${t}</span><b>+${n} 🪙</b></div>`).join('');

function themeCard(t) {
  const owned = Tokens.owns(t.id), on = Tokens.theme() === t.id, can = Tokens.canBuy(t.id);
  return `<div class="shop-card${t.prestige ? ' prestige-card' : ''}${owned ? ' owned' : ''}${on ? ' on' : ''}" data-id="${t.id}">
    <div class="swatch" style="--a:${t.swatch[0]};--b:${t.swatch[1]};--c:${t.swatch[2]}"><i></i><i></i><i></i></div>
    <b>${esc(t.name)}</b>
    <span class="muted small">${esc(t.desc)}</span>
    ${on ? '<button class="btn" disabled>✓ Equipped</button>'
      : owned ? '<button class="btn primary" data-act="equip">Use this theme</button>'
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${tag(t)}</button>`}
  </div>`;
}
function avatarCard(a) {
  const owned = Tokens.owns(a.id), on = Tokens.avatar().id === a.id, can = Tokens.canBuy(a.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${a.id}" data-act="${on ? '' : owned ? 'equip' : 'buy'}" title="${esc(a.name)}" ${on ? 'disabled' : ''}>
    <span class="big">${Tokens.avatarFace(a)}</span>
    <span class="small">${on ? '✓ On' : owned ? 'Use' : `🪙 ${tag(a)}`}</span>
  </button>`;
}
/** Effect and sound packs share one card shape. */
function packCard(it, on, kind) {
  const owned = Tokens.owns(it.id), can = Tokens.canBuy(it.id);
  return `<div class="shop-card${it.prestige ? ' prestige-card' : ''}${owned ? ' owned' : ''}${on ? ' on' : ''}" data-id="${it.id}">
    <div class="pack-ico" aria-hidden="true">${it.emoji}</div>
    <b>${esc(it.name)}</b>
    <span class="muted small">${esc(it.desc)}</span>
    ${kind === 'sfx' ? '<button class="btn small" data-act="preview">🔊 Preview</button>' : ''}
    ${on ? '<button class="btn" disabled>✓ Equipped</button>'
      : owned ? `<button class="btn primary" data-act="equip">Use this pack</button>`
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${tag(it)}</button>`}
  </div>`;
}
function flairCard(f) {
  const owned = Tokens.owns(f.id), on = Tokens.flair() === f.id, can = Tokens.canBuy(f.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${f.id}" data-act="${on ? 'unequip' : owned ? 'equip' : 'buy'}" title="${esc(f.name)}">
    <span class="big">${f.emoji}</span>
    <span class="small">${on ? '✓ On — tap to take off' : owned ? 'Wear' : `🪙 ${tag(f)}`}</span>
  </button>`;
}
/** An outfit for the Iceman: a picture of him wearing it. Optional, like flair: tap again to take it off. */
function outfitCard(o) {
  const owned = Tokens.owns(o.id), on = Tokens.outfit()?.id === o.id, can = Tokens.canBuy(o.id);
  return `<div class="shop-card outfit-card${owned ? ' owned' : ''}${on ? ' on' : ''}" data-id="${o.id}">
    <div class="outfit-pic"><img src="${OUTFIT_IMG(o.id)}" alt="The Iceman wearing the ${esc(o.name.toLowerCase())}" width="300" height="${o.h}" loading="lazy"></div>
    <b>${esc(o.name)}</b>
    <span class="muted small">${esc(o.desc)}</span>
    ${on ? '<button class="btn" data-act="unequip">✓ Wearing it — take off</button>'
      : owned ? '<button class="btn primary" data-act="equip">Put it on him</button>'
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${tag(o)}</button>`}
  </div>`;
}
/** An avatar glow: shown on your own avatar. Optional: tap again to take it off. */
function glowCard(g) {
  const owned = Tokens.owns(g.id), on = Tokens.glow()?.id === g.id, can = Tokens.canBuy(g.id), a = Tokens.avatar();
  return `<div class="shop-card prestige-card${owned ? ' owned' : ''}${on ? ' on' : ''}" data-id="${g.id}">
    <div class="glow-demo"><span class="avatar big glow-${g.id.slice(2)}">${Tokens.avatarFace(a)}</span></div>
    <b>${esc(g.name)} glow</b>
    <span class="muted small">${esc(g.desc)}</span>
    ${on ? '<button class="btn" data-act="unequip">✓ Glowing — take off</button>'
      : owned ? '<button class="btn primary" data-act="equip">Light it up</button>'
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${tag(g)}</button>`}
  </div>`;
}
/** This week: the featured shelf (25% off) and the three weekly challenges. */
const whenEnds = (t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
const KIND_FACE = (i) => i.kind === 'theme' ? `<div class="swatch" style="--a:${i.swatch[0]};--b:${i.swatch[1]};--c:${i.swatch[2]}"><i></i><i></i><i></i></div>`
  : i.kind === 'outfit' ? `<div class="outfit-pic"><img src="${OUTFIT_IMG(i.id)}" alt="" width="300" height="${i.h}" loading="lazy"></div>`
  : i.kind === 'card' ? `<div class="swatch" style="--a:${i.swatch[0]};--b:${i.swatch[1]};--c:${i.swatch[2]}"><i></i><i></i><i></i></div>`
  : i.kind === 'frame' ? `<div class="glow-demo"><span class="avatar big frame-${i.id.slice(2)}">${Tokens.avatarFace(Tokens.avatar())}</span></div>`
  : `<div class="pack-ico" aria-hidden="true">${i.kind === 'avatar' ? Tokens.avatarFace(i) : i.emoji}</div>`;
const KIND_LABEL = { card: 'Player card', track: 'Jukebox track', theme: 'Theme', avatar: 'Avatar', fx: 'Effect pack', sfx: 'Sound pack', flair: 'Name flair', outfit: 'Iceman outfit', glow: 'Avatar glow', frame: 'Avatar frame' };
function thisWeek() {
  const now = Date.now();
  const shelf = now < FEATURED_FROM
    ? `<p class="muted small">The first weekly sale opens on ${whenEnds(FEATURED_FROM)}: three items, 25% off, new ones every Monday.</p>`
    : `<div class="shop-grid">${Tokens.featured().map((i) => {
      const owned = Tokens.owns(i.id), can = Tokens.canBuy(i.id);
      return `<div class="shop-card sale-card${owned ? ' owned' : ''}" data-id="${i.id}">${KIND_FACE(i)}<b>${esc(i.name)}</b><span class="muted small">${KIND_LABEL[i.kind]} · 25% off this week</span>
        ${owned ? '<button class="btn" disabled>✓ Yours</button>' : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${tag(i)}</button>`}</div>`;
    }).join('')}</div>`;
  const ch = Tokens.challengeProgress(), room = Tokens.leftToday();
  return `${shelf}
    <h3 class="week-h">🎯 This week's challenges</h3>
    <div class="book">${ch.map((c) => `<div class="book-set${c.done ? ' done' : ''}" data-ch="${c.id}"><div class="top"><b>${esc(c.text)}</b><span>${c.have} / ${c.n}</span></div>
      <div class="meter"><i style="width:${Math.round(100 * c.have / c.n)}%"></i></div>
      ${c.claimed ? `<span class="small">✓ Claimed +${c.reward} 🪙</span>`
        : c.done ? (room >= c.reward ? `<button class="btn primary small" data-claim="${c.id}">Claim +${c.reward} 🪙</button>` : `<span class="small muted">Done! Today's 150 is full: claim +${c.reward} 🪙 tomorrow.</span>`)
        : `<span class="small muted">+${c.reward} 🪙 when done</span>`}</div>`).join('')}</div>
    <p class="muted small">New sale and challenges every Monday (UTC). This week's end on ${whenEnds(weekEnds())}. Challenge tokens count towards the 150 a day.</p>`;
}
/** An avatar frame: your own avatar wearing it. Optional: tap again to take it off. */
function frameCard(f) {
  const owned = Tokens.owns(f.id), on = Tokens.frame()?.id === f.id, can = Tokens.canBuy(f.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${f.id}" data-act="${on ? 'unequip' : owned ? 'equip' : 'buy'}" title="${esc(f.name)}: ${esc(f.desc)}">
    <span class="big"><span class="avatar frame-${f.id.slice(2)}">${Tokens.avatarFace(Tokens.avatar())}</span></span>
    <b class="small" style="color:var(--text)">${esc(f.name)}</b>
    <span class="small">${on ? '✓ On — tap to take off' : owned ? 'Wear' : `🪙 ${tag(f)}`}</span>
  </button>`;
}
/** The Winter Festival: seasonal items, on sale only in December (and shown all year once they're yours). */
function seasonal() {
  const all = CATALOG_SEASON(), now = Date.now(), list = all.filter((i) => inSeason(i, now) || Tokens.owns(i.id));
  $('festival').hidden = !list.length;
  return list.map((i) => i.kind === 'theme' ? themeCard(i) : packCard(i, Tokens.fxPack() === i.id, 'fx')).join('');
}
const CATALOG_SEASON = () => Tokens.CATALOG.filter((i) => i.season);
/** Music for the Jukebox, sold album by album: buy the lot or single tracks. A track you don't own plays a
 *  15-second preview here; owned music plays on the Jukebox page. An album costs what its tracks cost. */
let playing = null, previewTimer = null, MUSIC = null, openAlbum = null, buyAllArmed = null;
async function playTrack(id) {
  MUSIC ||= (await import('./jukebox-music.js')).MUSIC;
  Sound.unlock(); Sound.stopMusic(); clearTimeout(previewTimer);
  if (playing === id) { playing = null; return render(); }
  playing = id;
  if (!Sound.musicOn) Sound.setMusic(true);   // pressing play is asking for music
  const t = TRACKS.find((x) => x.id === id);
  if (t.file) Sound.playFile(new URL(`../../${t.file}`, import.meta.url).href, { gain: t.gain || 1 }).catch(() => { if (playing === id) { playing = null; render(); } });
  else Sound.startMusic(MUSIC[id]);
  previewTimer = setTimeout(() => { Sound.stopMusic(); playing = null; render(); }, 15000);
  render();
}
const albumLeft = (a) => a.tracks.filter((t) => !Tokens.owns(t.id));
const albumCost = (a) => albumLeft(a).reduce((n, t) => n + Tokens.priceNow(t.id), 0);
function albumCard(a) {
  const left = albumLeft(a), have = a.tracks.length - left.length, cost = albumCost(a), can = left.length && Tokens.balance() >= cost;
  const art = a.zone ? `<span class="album-art z${a.zone}" aria-hidden="true"><b>${a.zone}</b></span>` : a.cassette ? '<span class="album-art tape" aria-hidden="true">📼</span>' : '<span class="album-art chip" aria-hidden="true">💾</span>';
  const open = openAlbum === a.id || a.tracks.some((t) => t.id === playing);
  const armed = buyAllArmed === a.id;
  return `<div class="album${left.length ? '' : ' owned'}${a.cassette ? ' cassette' : ''}" id="album-${a.id}" data-album="${a.id}">
    <div class="album-top">${art}<div class="album-name"><b>${esc(a.name)}</b>
      <span class="muted small">${a.zone ? 'TC Arcade' : a.cassette ? `${esc(a.by)} · public domain · December only` : `by ${esc(a.by)} · CC0`} · ${a.tracks.length} tracks · ${have ? `${have} yours` : 'none yours yet'}</span>
      <span class="meter"><i style="width:${Math.round(100 * have / a.tracks.length)}%"></i></span></div>
      <div class="album-act">${!left.length ? '<a class="btn small" href="../jukebox/">▶ Play on the Jukebox</a>'
        : `<button class="btn small${can ? ' primary' : ''}${armed ? ' armed' : ''}" data-buyall="${a.id}" ${can ? '' : 'disabled'}>${armed ? `Tap again: ${left.length} tracks for 🪙 ${fmtN(cost)}` : `${have ? 'Buy the rest' : 'Buy the album'} 🪙 ${fmtN(cost)}`}</button>`}</div></div>
    <details class="album-tracks"${open ? ' open' : ''}><summary>${open ? 'Hide' : 'Show'} the tracks</summary><div class="tracks">${a.tracks.map((t) => {
      const owned = Tokens.owns(t.id), can1 = Tokens.canBuy(t.id), on = playing === t.id;
      return `<div class="track${owned ? ' owned' : ''}${on ? ' on' : ''}" data-id="${t.id}">
        ${owned ? '<a class="btn small play" href="../jukebox/" aria-label="Play on the Jukebox">♪</a>' : `<button class="btn small play" data-play="${t.id}" aria-label="${on ? 'Stop' : 'Preview'} ${esc(trackTitle(t))}">${on ? '■' : '▶'}</button>`}
        <span class="tname">${esc(trackTitle(t))}${on ? ' <span class="muted small">(15 s preview)</span>' : ''}</span>
        ${owned ? '<span class="small muted">✓ Yours</span>' : `<button class="btn small${can1 ? ' primary' : ''}" data-act="buy" ${can1 ? '' : 'disabled'}>🪙 ${tag(t)}</button>`}
      </div>`;
    }).join('')}</div></details>
  </div>`;
}
/** Player card backgrounds: pick one, then save or share the card. */
function cardCard(c) {
  const owned = Tokens.owns(c.id), on = Tokens.card().id === c.id, can = Tokens.canBuy(c.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${c.id}" data-act="${on ? '' : owned ? 'equip' : 'buy'}" title="${esc(c.name)}: ${esc(c.desc)}" ${on ? 'disabled' : ''}>
    <div class="swatch" style="--a:${c.swatch[0]};--b:${c.swatch[1]};--c:${c.swatch[2]};width:100%;height:38px"><i></i><i></i><i></i></div>
    <b class="small" style="color:var(--text)">${esc(c.name)}</b>
    <span class="small">${on ? '✓ On' : owned ? 'Use' : `🪙 ${tag(c)}`}</span>
  </button>`;
}
let cardBusy = null;
function redrawCard() { cardBusy = drawPlayerCard($('player-card')); }
/** The collection book: each set's progress, and the bonus it wins. */
function book() {
  const sets = SETS.map((s) => Tokens.setProgress(s)), have = sets.reduce((n, p) => n + p.have, 0), all = sets.reduce((n, p) => n + p.items.length, 0);
  const pct = all ? Math.round(100 * have / all) : 0;
  const face = (b) => b.kind === 'outfit' ? '🎩' : b.kind === 'theme' ? '🌈' : b.emoji || '🎁';
  return `<div class="book-total"><b>${pct}% collected</b><div class="meter"><i style="width:${pct}%"></i></div><span class="muted small">${fmtN(have)} of ${fmtN(all)}</span></div>
    <div class="book">${sets.map((p) => {
      const b = p.bonus && Tokens.CATALOG.find((i) => i.id === p.bonus.id);
      const prize = !b ? '' : p.won ? `<span class="small">🎁 Won: <b>${esc(b.name)}</b> ${face(b)}</span>` : `<span class="small muted">🎁 Finish it to win the <b>${esc(b.name)}</b> ${face(b)}</span>`;
      return `<div class="book-set${p.done ? ' done' : ''}"><div class="top"><b>${esc(p.set.name)}</b><span>${p.have} / ${p.items.length}${p.done ? ' ✓' : ''}</span></div>
        <div class="meter"><i style="width:${p.items.length ? Math.round(100 * p.have / p.items.length) : 0}%"></i></div>${prize}</div>`;
    }).join('')}</div>`;
}
/** A crown-set item: never sold — yours while you hold its crown, locked (and shown) for everyone else. */
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const KIND_NAME = { avatar: 'Avatar', fx: 'Effect pack', sfx: 'Sound pack', flair: 'Name flair', frame: 'Avatar frame' };
function crownCard(it) {
  const kind = kindOf(it.id), owned = Tokens.owns(it.id);
  const on = { avatar: Tokens.avatar().id === it.id, fx: Tokens.fxPack() === it.id, sfx: Tokens.sfxPack() === it.id, flair: Tokens.flair() === it.id, frame: Tokens.frame()?.id === it.id }[kind];
  const lock = !Legends.hasChapterCrown(it.crown) ? `🔒 Win ${crownTitle(it.crown)}` : `🔒 Also needs the ${eggName(it.egg)}`;
  const face = kind === 'avatar' ? `<span class="crown-face">${Tokens.avatarFace(it)}</span>`
    : kind === 'frame' ? `<div class="glow-demo"><span class="avatar big frame-${it.id.slice(2)}">${Tokens.avatarFace(Tokens.avatar())}</span></div>` : `<div class="pack-ico${kind === 'flair' ? ' ice-flair' : ''}" aria-hidden="true">${it.emoji}</div>`;
  return `<div class="shop-card crown-card${owned ? ' owned' : ' locked'}${on ? ' on' : ''}" data-id="${it.id}">
    ${face}
    <b>${esc(it.name)}</b>
    <span class="muted small">${KIND_NAME[kind]}${it.desc ? ` · ${esc(it.desc)}` : ''}${kind === 'flair' ? ' · Shown only beside the names of crown holders.' : ''}</span>
    ${kind === 'sfx' ? '<button class="btn small" data-act="preview">🔊 Preview</button>' : ''}
    ${on ? (kind === 'flair' || kind === 'frame' ? '<button class="btn" data-act="unequip">✓ On — take off</button>' : '<button class="btn" disabled>✓ Equipped</button>')
      : owned ? `<button class="btn primary" data-act="equip">${kind === 'flair' || kind === 'frame' ? 'Wear' : 'Use'}</button>`
      : `<button class="btn" disabled>${esc(lock)}</button>`}
  </div>`;
}
/** One section per crown that has a set (the Frost Crown's first). */
function crownSets() {
  return chapters().filter((ch) => CROWN_SET.some((i) => i.crown === ch.n)).map((ch) => {
    const held = Legends.hasChapterCrown(ch.n);
    return `<section class="section crown-set" id="crown-set-${ch.n}">
      <div class="section-head"><h2>${ICE_CROWN} ${esc(cap(crownTitle(ch.n)))}'s set</h2><span class="muted small">${held ? 'Yours — you hold the crown' : 'Never sold: win the crown and the whole set is yours'}</span></div>
      <div class="shop-grid">${CROWN_SET.filter((i) => i.crown === ch.n).map(crownCard).join('')}</div>
    </section>`;
  }).join('');
}
/** The usual shelves: everything sold there, plus any set bonus you've won (prestige items have their own shelf). */
const forSale = (list) => list.filter((i) => !i.crown && !i.prestige && !i.season && (!i.bonus || Tokens.owns(i.id)));
let won = Tokens.grantBonuses();   // a set finished elsewhere (a Legend code) shows its bonus straight away
function render() {
  wallet();
  $('theme-grid').innerHTML = forSale(THEMES).map(themeCard).join('');
  $('prestige-grid').innerHTML = [...THEMES.filter((t) => t.prestige).map(themeCard), ...GLOWS.map(glowCard),
    ...EFFECTS.filter((e) => e.prestige).map((e) => packCard(e, Tokens.fxPack() === e.id, 'fx'))].join('');
  $('week').innerHTML = thisWeek();
  $('frame-grid').innerHTML = forSale(FRAMES).map(frameCard).join('');
  // a seasonal album (the Christmas Oldies cassette) is on the shelf in its season, and all year once any of it is yours
  $('albums').innerHTML = ALBUMS.filter((a) => !a.season || inSeason(a) || a.tracks.some((t) => Tokens.owns(t.id))).map(albumCard).join('');
  $('skin-grid').innerHTML = CARDS.map(cardCard).join('');
  $('card-grid').innerHTML = CARDS.map(cardCard).join('');
  if ($('profile').open) redrawCard();
  $('festival-grid').innerHTML = seasonal();
  $('book').innerHTML = (won.length ? `<p class="bonus-won">🎉 Set complete! You've won ${won.map((b) => `the <b>${esc(b.name)}</b>`).join(' and ')}. It's on its shelf below.</p>` : '') + book();
  $('avatar-grid').innerHTML = forSale(AVATARS).map(avatarCard).join('');
  $('fx-grid').innerHTML = forSale(EFFECTS).map((e) => packCard(e, Tokens.fxPack() === e.id, 'fx')).join('');
  $('sfx-grid').innerHTML = forSale(SOUNDPACKS).map((e) => packCard(e, Tokens.sfxPack() === e.id, 'sfx')).join('');
  $('flair-grid').innerHTML = forSale(FLAIR).map(flairCard).join('');
  $('outfit-grid').innerHTML = forSale(WARDROBE).map(outfitCard).join('');
  // the Iceman's reactions on game-over and personal-best screens (reactions.js): on unless switched off
  const react = Store.setting('reactions') !== false;
  let sw = document.getElementById('reactions-row');
  if (!sw) { sw = document.createElement('p'); sw.id = 'reactions-row'; sw.className = 'reactions-row'; $('outfit-grid').after(sw); }
  sw.innerHTML = `<button class="btn small" data-reactions aria-pressed="${react}">🧊 The Iceman on game-over screens: <b>${react ? 'ON' : 'OFF'}</b></button>
    <span class="muted small">He cheers your personal bests and picks you up after a game over.</span>`;
  $('crown-sets').innerHTML = crownSets();
  $('mine').innerHTML = myStuff();
  decorate();
}

/** My stuff: everything you own, shelf by shelf, with its usual equip buttons. */
function myStuff() {
  const own = (l) => l.filter((i) => Tokens.owns(i.id));
  const shelves = [
    ['Themes', 'shop-grid', own(THEMES).map(themeCard)],
    ['Avatars', 'avatar-grid', own(AVATARS).map(avatarCard)],
    ['Avatar frames', 'avatar-grid', own(FRAMES).map(frameCard)],
    ['Avatar glows', 'shop-grid', own(GLOWS).map(glowCard)],
    ['Name flair', 'avatar-grid', own(FLAIR).map(flairCard)],
    ['Effect packs', 'shop-grid', own(EFFECTS).map((e) => packCard(e, Tokens.fxPack() === e.id, 'fx'))],
    ['Sound packs', 'shop-grid', own(SOUNDPACKS).map((e) => packCard(e, Tokens.sfxPack() === e.id, 'sfx'))],
    ['Iceman outfits', 'shop-grid', own(WARDROBE).map(outfitCard)],
    ['Player card backgrounds', 'avatar-grid', own(CARDS).map(cardCard)],
    ['Crown sets', 'shop-grid', own(CROWN_SET).map(crownCard)],
  ].filter(([, , l]) => l.length);
  const tracks = TRACKS.filter((t) => Tokens.owns(t.id)).length;
  return `<p class="muted small">${tracks ? `🎵 ${tracks} track${tracks === 1 ? '' : 's'} of music: <a href="../jukebox/">play them on the Jukebox</a>.` : '🎵 No music yet: find it in the <a href="#sound">Sound aisle</a>.'}</p>`
    + shelves.map(([h, cls, l]) => `<h3 class="week-h">${h}</h3><div class="${cls}">${l.join('')}</div>`).join('');
}
/** After drawing: mark each item card owned / can't afford / new, for the filters and the NEW badge. */
function decorate() {
  const now = Date.now();
  for (const el of document.querySelectorAll('[data-aisle] [data-id]')) {
    const it = Tokens.CATALOG.find((i) => i.id === el.dataset.id) || TRACKS.find((i) => i.id === el.dataset.id);
    if (!it) continue;
    const owned = Tokens.owns(it.id);
    el.classList.toggle('is-owned', owned);
    el.classList.toggle('is-cant', !owned && !Tokens.canBuy(it.id));
    const fresh = !owned && isNew(it, now);
    el.classList.toggle('is-new', fresh);
    if (fresh && !el.classList.contains('track') && !el.querySelector('.new-badge')) el.insertAdjacentHTML('afterbegin', '<span class="new-badge">NEW</span>');
  }
  for (const el of document.querySelectorAll('[data-album]')) {
    const a = ALBUMS.find((x) => x.id === el.dataset.album), left = albumLeft(a);
    el.classList.toggle('is-owned', !left.length);
    el.classList.toggle('is-cant', !!left.length && left.every((t) => !Tokens.canBuy(t.id)));
    if (left.some((t) => isNew(t, now)) && !el.querySelector('.album-name .new-badge')) el.querySelector('.album-name b').insertAdjacentHTML('beforeend', ' <span class="new-badge">NEW</span>');
  }
}

/** The aisles: one shown at a time, picked by the tabs (and the address, so a link can open one). Old links to a
 *  shelf (#themes, #jukebox …) open the aisle it's in. #sound/<album> opens that album. */
const AISLES = ['look', 'you', 'iceman', 'sound', 'collection', 'mine'];
const SHELF_AISLE = { prestige: 'look', themes: 'look', effects: 'look', avatars: 'you', frames: 'you', flair: 'you', 'card-skins': 'you', wardrobe: 'iceman', sounds: 'sound', jukebox: 'sound', music: 'sound', 'my-stuff': 'mine' };
let aisle = 'look';
function route(scroll) {
  const [h, sub] = location.hash.slice(1).split('/');
  if (h === 'card') { openProfile(); return; }
  if (h === 'this-week' || h === 'festival' || h === 'earn') return;
  aisle = AISLES.includes(h) ? h : SHELF_AISLE[h] || aisle;
  if (sub && aisle === 'sound') openAlbum = sub;
  showAisle();
  if (sub || SHELF_AISLE[h]) { render(); requestAnimationFrame(() => $(sub ? `album-${sub}` : h)?.scrollIntoView({ block: 'start' })); }
  else if (scroll) $('aisles').scrollIntoView({ block: 'start' });
}
function showAisle() {
  for (const el of document.querySelectorAll('[data-aisle]')) el.hidden = el.dataset.aisle !== aisle;
  for (const t of document.querySelectorAll('[data-tab]')) { const on = t.dataset.tab === aisle; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); }
}
/** Filters: all, only what you don't own yet, or only what you can buy right now. */
let filter = 'all';
function setFilter(f) {
  filter = f;
  document.querySelector('main.shop').dataset.filter = f;
  for (const b of document.querySelectorAll('[data-filter]')) b.classList.toggle('on', b.dataset.filter === f);
}
/** The player card lives in a panel opened from the wallet. */
function openProfile() { const d = $('profile'); if (!d.open) d.showModal(); redrawCard(); }

$('chip-credits').textContent = `${CHIP_CREDITS} ${XMAS_CREDITS}`;
render();
route(!!location.hash);
addEventListener('hashchange', () => route(true));

function kindOf(id) {
  return THEMES.some((t) => t.id === id) ? 'theme' : AVATARS.some((a) => a.id === id) ? 'avatar'
    : EFFECTS.some((x) => x.id === id) ? 'fx' : SOUNDPACKS.some((x) => x.id === id) ? 'sfx'
    : TRACKS.some((x) => x.id === id) ? 'track' : CARDS.some((x) => x.id === id) ? 'card' : WARDROBE.some((x) => x.id === id) ? 'outfit' : GLOWS.some((x) => x.id === id) ? 'glow' : FRAMES.some((x) => x.id === id) ? 'frame' : 'flair';
}
const equip = { theme: (id) => Tokens.setTheme(id), avatar: (id) => Tokens.setAvatar(id), fx: (id) => Tokens.setFxPack(id), sfx: (id) => Tokens.setSfxPack(id), flair: (id) => Tokens.setFlair(id), outfit: (id) => Tokens.setOutfit(id), glow: (id) => Tokens.setGlow(id), frame: (id) => Tokens.setFrame(id), track: () => true, card: (id) => Tokens.setCard(id) };
function previewPack(id) {
  const prev = Tokens.sfxPack();
  Sound.unlock(); Sound.setPack(id);
  Sound.play('coin'); setTimeout(() => Sound.play('powerup'), 250); setTimeout(() => Sound.play('boom'), 850);
  setTimeout(() => Sound.setPack(prev), 1400);
}
document.addEventListener('click', (e) => {
  const sc = e.target.closest('[data-card]');
  if (e.target.closest('[data-profile]')) { openProfile(); return; }
  if (e.target.closest('[data-close]')) { $('profile').close(); return; }
  const fb = e.target.closest('[data-filter]');
  if (fb) { setFilter(fb.dataset.filter); return; }
  const ba = e.target.closest('[data-buyall]');
  if (ba) { buyAlbum(ba.dataset.buyall); return; }
  const sm = e.target.closest('.album-tracks summary');
  if (sm) { const id = sm.closest('[data-album]').dataset.album; openAlbum = sm.parentElement.open ? null : id; setTimeout(() => { sm.textContent = sm.parentElement.open ? 'Hide the tracks' : 'Show the tracks'; }); return; }
  if (sc) { (async () => { await cardBusy; const r = await shareCard($('player-card'), sc.dataset.card === 'share'); $('card-note').textContent = r === 'saved' ? 'Saved as tc-arcade-card.png.' : r === 'shared' ? 'Shared!' : ''; })(); return; }
  const pl = e.target.closest('[data-play]');
  if (pl) { playTrack(pl.dataset.play); return; }
  const cl = e.target.closest('[data-claim]');
  if (cl) { const n = Tokens.claim(cl.dataset.claim); if (n) { Sound.unlock(); Sound.play('coin'); } render(); refreshPill(); return; }
  if (e.target.closest('[data-reactions]')) { Store.setSetting('reactions', Store.setting('reactions') === false); Sound.unlock(); Sound.play('click'); render(); return; }
  const btn = e.target.closest('[data-act]');
  if (!btn || !btn.dataset.act) return;
  const card = btn.closest('[data-id]'), id = card.dataset.id;
  won = [];
  const kind = kindOf(id);
  if (btn.dataset.act === 'preview') return previewPack(id);
  if (btn.dataset.act === 'unequip') { equip[['outfit', 'glow', 'frame'].includes(kind) ? kind : 'flair'](null); Sound.unlock(); Sound.play('click'); render(); refreshPill(); return; }
  if (btn.dataset.act === 'buy') {
    const before = new Set(SETS.filter((st) => Tokens.setProgress(st).won).map((st) => st.id));
    if (!Tokens.buy(id)) return;
    won = SETS.map((st) => Tokens.setProgress(st)).filter((p) => p.won && !before.has(p.set.id)).map((p) => p.bonus);
    statEvent('buy', id);   // anonymous: just the item id
    Sound.unlock(); Sound.play('powerup');
    card.classList.add('bought');
  }
  equip[kind](id);
  if (btn.dataset.act === 'equip') { Sound.unlock(); Sound.play('click'); }
  render();
  // the header pill
  refreshPill();
  if (won.length) showWon();
});
function showWon() { Sound.play('powerup'); aisle = 'collection'; showAisle(); history.replaceState(null, '', '#collection'); $('collection').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
/** Buy every track of an album you don't own yet. Asks for a second tap first: it can be a big spend. */
let armTimer = 0;
function buyAlbum(id) {
  const a = ALBUMS.find((x) => x.id === id);
  if (buyAllArmed !== id) { buyAllArmed = id; clearTimeout(armTimer); armTimer = setTimeout(() => { buyAllArmed = null; render(); }, 4000); return render(); }
  buyAllArmed = null; clearTimeout(armTimer);
  if (Tokens.balance() < albumCost(a)) return render();
  const before = new Set(SETS.filter((st) => Tokens.setProgress(st).won).map((st) => st.id));
  for (const t of albumLeft(a)) if (Tokens.buy(t.id)) statEvent('buy', t.id);
  won = SETS.map((st) => Tokens.setProgress(st)).filter((p) => p.won && !before.has(p.set.id)).map((p) => p.bonus);
  Sound.unlock(); Sound.play('powerup');
  openAlbum = id; render(); refreshPill();
  $(`album-${id}`)?.classList.add('bought');
  if (won.length) showWon();
}
function refreshPill() { const p = document.querySelector('.token-pill'); if (p) p.innerHTML = `${Tokens.avatarHTML()} ${Tokens.fmt(Tokens.balance())}`; }
