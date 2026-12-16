import { Tokens, THEMES, AVATARS, EFFECTS, SOUNDPACKS, FLAIR, WARDROBE, GLOWS, SETS, OUTFIT_IMG, CROWN_SET, EARN, DAILY_CAP } from './tokens.js';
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
  ['📅', 'Play the Daily Challenge', EARN.daily], ['🧊', 'Solve the Daily Ice Path', EARN.icepath], ['🂡', 'Win a game on the Classics shelf', EARN.classic], ['🏅', 'Unlock a badge', EARN.badge], ['🏁', 'Play every game in a zone', EARN.zone], ['❄️', 'Win a Frost Crystal', EARN.egg],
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
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${fmtN(t.price)}</button>`}
  </div>`;
}
function avatarCard(a) {
  const owned = Tokens.owns(a.id), on = Tokens.avatar().id === a.id, can = Tokens.canBuy(a.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${a.id}" data-act="${on ? '' : owned ? 'equip' : 'buy'}" title="${esc(a.name)}" ${on ? 'disabled' : ''}>
    <span class="big">${Tokens.avatarFace(a)}</span>
    <span class="small">${on ? '✓ On' : owned ? 'Use' : `🪙 ${fmtN(a.price)}`}</span>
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
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${fmtN(it.price)}</button>`}
  </div>`;
}
function flairCard(f) {
  const owned = Tokens.owns(f.id), on = Tokens.flair() === f.id, can = Tokens.canBuy(f.id);
  return `<button class="avatar-card${owned ? ' owned' : ''}${on ? ' on' : ''}${!owned && !can ? ' cant' : ''}" data-id="${f.id}" data-act="${on ? 'unequip' : owned ? 'equip' : 'buy'}" title="${esc(f.name)}">
    <span class="big">${f.emoji}</span>
    <span class="small">${on ? '✓ On — tap to take off' : owned ? 'Wear' : `🪙 ${fmtN(f.price)}`}</span>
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
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${fmtN(o.price)}</button>`}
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
      : `<button class="btn${can ? ' primary' : ''}" data-act="buy" ${can ? '' : 'disabled'}>${can ? 'Buy' : 'Need'} 🪙 ${fmtN(g.price)}</button>`}
  </div>`;
}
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
const KIND_NAME = { avatar: 'Avatar', fx: 'Effect pack', sfx: 'Sound pack', flair: 'Name flair' };
function crownCard(it) {
  const kind = kindOf(it.id), owned = Tokens.owns(it.id);
  const on = { avatar: Tokens.avatar().id === it.id, fx: Tokens.fxPack() === it.id, sfx: Tokens.sfxPack() === it.id, flair: Tokens.flair() === it.id }[kind];
  const lock = !Legends.hasChapterCrown(it.crown) ? `🔒 Win ${crownTitle(it.crown)}` : `🔒 Also needs the ${eggName(it.egg)}`;
  const face = kind === 'avatar' ? `<span class="crown-face">${Tokens.avatarFace(it)}</span>` : `<div class="pack-ico${kind === 'flair' ? ' ice-flair' : ''}" aria-hidden="true">${it.emoji}</div>`;
  return `<div class="shop-card crown-card${owned ? ' owned' : ' locked'}${on ? ' on' : ''}" data-id="${it.id}">
    ${face}
    <b>${esc(it.name)}</b>
    <span class="muted small">${KIND_NAME[kind]}${it.desc ? ` · ${esc(it.desc)}` : ''}${kind === 'flair' ? ' · Shown only beside the names of crown holders.' : ''}</span>
    ${kind === 'sfx' ? '<button class="btn small" data-act="preview">🔊 Preview</button>' : ''}
    ${on ? (kind === 'flair' ? '<button class="btn" data-act="unequip">✓ On — take off</button>' : '<button class="btn" disabled>✓ Equipped</button>')
      : owned ? `<button class="btn primary" data-act="equip">${kind === 'flair' ? 'Wear' : 'Use'}</button>`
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
const forSale = (list) => list.filter((i) => !i.crown && !i.prestige && (!i.bonus || Tokens.owns(i.id)));
let won = Tokens.grantBonuses();   // a set finished elsewhere (a Legend code) shows its bonus straight away
function render() {
  wallet();
  $('theme-grid').innerHTML = forSale(THEMES).map(themeCard).join('');
  $('prestige-grid').innerHTML = [...THEMES.filter((t) => t.prestige).map(themeCard), ...GLOWS.map(glowCard),
    ...EFFECTS.filter((e) => e.prestige).map((e) => packCard(e, Tokens.fxPack() === e.id, 'fx'))].join('');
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
}
render();

function kindOf(id) {
  return THEMES.some((t) => t.id === id) ? 'theme' : AVATARS.some((a) => a.id === id) ? 'avatar'
    : EFFECTS.some((x) => x.id === id) ? 'fx' : SOUNDPACKS.some((x) => x.id === id) ? 'sfx'
    : WARDROBE.some((x) => x.id === id) ? 'outfit' : GLOWS.some((x) => x.id === id) ? 'glow' : 'flair';
}
const equip = { theme: (id) => Tokens.setTheme(id), avatar: (id) => Tokens.setAvatar(id), fx: (id) => Tokens.setFxPack(id), sfx: (id) => Tokens.setSfxPack(id), flair: (id) => Tokens.setFlair(id), outfit: (id) => Tokens.setOutfit(id), glow: (id) => Tokens.setGlow(id) };
function previewPack(id) {
  const prev = Tokens.sfxPack();
  Sound.unlock(); Sound.setPack(id);
  Sound.play('coin'); setTimeout(() => Sound.play('powerup'), 250); setTimeout(() => Sound.play('boom'), 850);
  setTimeout(() => Sound.setPack(prev), 1400);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-reactions]')) { Store.setSetting('reactions', Store.setting('reactions') === false); Sound.unlock(); Sound.play('click'); render(); return; }
  const btn = e.target.closest('[data-act]');
  if (!btn || !btn.dataset.act) return;
  const card = btn.closest('[data-id]'), id = card.dataset.id;
  won = [];
  const kind = kindOf(id);
  if (btn.dataset.act === 'preview') return previewPack(id);
  if (btn.dataset.act === 'unequip') { equip[kind === 'outfit' || kind === 'glow' ? kind : 'flair'](null); Sound.unlock(); Sound.play('click'); render(); refreshPill(); return; }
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
  if (won.length) { Sound.play('powerup'); $('collection').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
function refreshPill() { const p = document.querySelector('.token-pill'); if (p) p.innerHTML = `${Tokens.avatarHTML()} ${Tokens.fmt(Tokens.balance())}`; }
