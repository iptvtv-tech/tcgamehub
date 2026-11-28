// ─────────────────────────────────────────────────────────────
//  A card table for the Classics' card games (FreeCell, Spider…): card elements (one per card id, drawn
//  with the shared .card styles in classic.css), empty places, and the pointer: a tap or a drag. The
//  game says what a card means (pick), what a tap does (tap) and where a drop lands (drop); the table
//  moves the elements and shakes a card that can't go.
// ─────────────────────────────────────────────────────────────
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['♠', '♥', '♦', '♣'];
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];

export class CardTable {
  /** el: the table element. opts: { pick(id) → { group: [ids], where } | null, tap(where, group) → bool,
   *  drop(where, group, x, y) → bool (x, y in table pixels), slotTap(kind, i) } */
  constructor(el, opts) {
    this.el = el; this.opts = opts; this.cards = new Map(); this.drag = null;
    el.classList.add('cardtable');   // the corner index on one line ("10♠"), so a fanned card always shows its suit
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e, false));
    el.addEventListener('pointercancel', (e) => this.up(e, true));
  }
  /** Size of a card in pixels (sets --cw/--ch for the styles). */
  size(cw, ch) { this.cw = cw; this.ch = ch; this.el.style.setProperty('--cw', `${cw}px`); this.el.style.setProperty('--ch', `${ch}px`); }
  /** The element for card id (face: 0–51, suit × 13 + rank − 1). */
  card(id, face) {
    let e = this.cards.get(id);
    if (e) return e;
    const su = Math.floor(face / 13), r = RANKS[face % 13 + 1], s = SUITS[su];
    e = document.createElement('div');
    e.className = `card ${su === 1 || su === 2 ? 'red' : 'black'}`;
    e.dataset.id = id;
    e.innerHTML = `<span class="ci"><b>${r}</b><i>${s}</i></span><span class="cb">${face % 13 >= 10 ? `<b>${r}</b>` : ''}${s}</span><span class="ci ci2"><b>${r}</b><i>${s}</i></span>`;
    e.setAttribute('aria-label', `${r} of ${SUIT_NAMES[su]}`);
    this.el.appendChild(e); this.cards.set(id, e);
    return e;
  }
  /** Remove every card element (a new deal with different cards). */
  clear() { for (const e of this.cards.values()) e.remove(); this.cards.clear(); }
  /** Put a card at (x, y), face up or down, at stacking order z. instant: no slide. */
  place(id, face, x, y, up, z, instant = false) {
    const e = this.card(id, face);
    if (instant) e.style.transition = 'none';
    e.style.transform = `translate(${x}px, ${y}px)`; e.style.zIndex = z;
    e.classList.toggle('down', !up); e.hidden = false;
    if (instant) { void e.offsetWidth; e.style.transition = ''; }
  }
  hide(id) { const e = this.cards.get(id); if (e) e.hidden = true; }
  /** An empty place (a dashed outline) of a kind, numbered i, with an optional label. */
  slot(kind, i, label = '') {
    const s = document.createElement('div');
    s.className = `slot ${kind}-slot`; s.dataset.kind = kind; s.dataset.i = i; s.textContent = label;
    this.el.prepend(s);
    return s;
  }
  shake(id) { const e = this.cards.get(id); if (!e) return; e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); }

  down(ev) {
    const ce = ev.target.closest('.card'), sl = ev.target.closest('.slot');
    if (!ce) { if (sl) this.opts.slotTap?.(sl.dataset.kind, Number(sl.dataset.i)); return; }
    const picked = this.opts.pick(Number(ce.dataset.id));
    if (!picked) return;
    const els = picked.group.map((id) => this.cards.get(id));
    this.drag = { ...picked, els, x0: ev.clientX, y0: ev.clientY, rect: this.el.getBoundingClientRect(), moved: false, starts: els.map((e) => e.style.transform) };
    this.el.setPointerCapture?.(ev.pointerId);
  }
  move(ev) {
    const d = this.drag;
    if (!d) return;
    const dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    d.moved = true;
    d.els.forEach((e, k) => { e.style.transition = 'none'; e.style.zIndex = 1000 + k; e.style.transform = `${d.starts[k]} translate(${dx}px, ${dy}px)`; });
  }
  up(ev, cancel) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.els.forEach((e) => { e.style.transition = ''; });
    if (cancel) { this.opts.relayout(); return; }
    const ok = d.moved
      ? this.opts.drop(d.where, d.group, ev.clientX - d.rect.left, ev.clientY - d.rect.top)
      : this.opts.tap(d.where, d.group);
    if (!ok) { this.opts.relayout(); this.shake(d.group[0]); this.opts.nope?.(); }
  }
}
