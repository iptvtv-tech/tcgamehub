// node classics/texas-holdem/check.mjs
// The hand reader, proven: every one of the 2,598,960 five-card hands sorted into its kind and counted
// against the published numbers; 200,000 random seven-card hands scored against a second, much simpler
// reader written here (try all 21 five-card hands, compare by kind then ranks); and the ties and
// near-misses that trip readers up (the wheel, a flush's fifth card, the kicker in two pair, two sets).
import { score, category, describe, CATEGORY_NAMES, rankOf, suitOf, handClass } from './holdem.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

// ── 1. every five-card hand ──
const want = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40];
const got = new Array(9).fill(0);
const h = new Array(5);
for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) {
  h[0] = a; h[1] = b; h[2] = c; h[3] = d; h[4] = e;
  got[category(score(h, 5))]++;
}
for (let k = 0; k < 9; k++) check(got[k] === want[k], `${CATEGORY_NAMES[k]}: ${got[k]} five-card hands, should be ${want[k]}`);

// ── 2. a second reader, the slow obvious way ──
function ref5(cards) {
  const rs = cards.map(rankOf).sort((x, y) => y - x), flush = new Set(cards.map(suitOf)).size === 1;
  const counts = {};
  for (const r of rs) counts[r] = (counts[r] || 0) + 1;
  const groups = Object.entries(counts).map(([r, n]) => [n, +r]).sort((x, y) => y[0] - x[0] || y[1] - x[1]);
  const uniq = [...new Set(rs)];
  let straight = 0;
  if (uniq.length === 5 && uniq[0] - uniq[4] === 4) straight = uniq[0];
  if (uniq.join() === '14,5,4,3,2') straight = 5;
  const order = groups.map((g) => g[1]);
  if (straight && flush) return [8, straight];
  if (groups[0][0] === 4) return [7, ...order];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...order];
  if (flush) return [5, ...rs];
  if (straight) return [4, straight];
  if (groups[0][0] === 3) return [3, ...order];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...order];
  if (groups[0][0] === 2) return [1, ...order];
  return [0, ...rs];
}
const cmp = (x, y) => { for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function ref7(cards) {
  let best = null;
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) {
    const five = cards.filter((_, k) => k !== i && k !== j), v = ref5(five);
    if (!best || cmp(v, best) > 0) best = v;
  }
  return best;
}
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const deal = (n) => { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (52 - i)); [d[i], d[j]] = [d[j], d[i]]; } return d.slice(0, n); };
let wrongKind = 0, wrongOrder = 0;
const N = 200000;
let prevA = null, prevB = null;
for (let n = 0; n < N; n++) {
  const c = deal(7), s = score(c), r = ref7(c);
  if (category(s) !== r[0]) { if (wrongKind++ < 3) fails.push(`seven cards ${c.join(',')}: read as ${CATEGORY_NAMES[category(s)]}, really ${CATEGORY_NAMES[r[0]]}`); }
  // pairs of hands must compare the same way under both readers
  if (prevA) {
    const a = Math.sign(s - prevA), b = Math.sign(cmp(r, prevB));
    if (a !== b && wrongOrder++ < 3) fails.push(`seven-card hands compare the wrong way: ${describe(s)} vs ${describe(prevA)} (${a}, should be ${b})`);
  }
  prevA = s; prevB = r;
}

// ── 3. the awkward ones ──
const C = (str) => str.split(' ').map((x) => { const r = '23456789TJQKA'.indexOf(x[0]) + 2, s = 'shdc'.indexOf(x[1]); return s * 13 + (r === 14 ? 0 : r - 1); });
const beats = (a, b, msg) => check(score(C(a)) > score(C(b)), `${msg}: ${a} should beat ${b}`);
const ties = (a, b, msg) => check(score(C(a)) === score(C(b)), `${msg}: ${a} should tie ${b}`);
beats('6s 5h 4d 3c 2s 9h Kd', 'As 2h 3d 4c 5s 9h Kd', 'a six-high straight beats the wheel');
check(describe(score(C('As 2h 3d 4c 5s 9h Kd'))) === 'Straight, 5 high', 'the wheel is a five-high straight');
beats('Ah 9h 7h 5h 3h 2c 2d', 'Ah 9h 7h 5h 2h 3c 3d', "a flush's fifth card counts");
beats('Ks Kh 4d 4c Qs 2h 3d', 'Ks Kh 4d 4c Js 2h 3d', 'the kicker in two pair');
check(describe(score(C('Ks Kh 4d 4c 2s 2h Qd'))) === 'Two pair, Kings and 4s', 'three pairs play the best two');
beats('Ks Kh 4d 4c 2s 2h Qd', 'Ks Kh 4d 4c 2s 2h Jd', 'three pairs: the kicker is the best other card');
check(describe(score(C('9s 9h 9d 5c 5s 5h Ad'))) === 'Full house, 9s full of 5s', 'two sets make the best full house');
beats('9s 9h 9d 5c 5s Ah Ad', '9s 9h 9d 5c 5s 5h Ad', 'a full house of nines: the best pair under it');
ties('Qs Qh Qd Qc 2s 3h Ad', 'Qs Qh Qd Qc Ks Ah 3d', 'four of a kind: one kicker only');
check(describe(score(C('As Ks Qs Js Ts 9s 8s'))) === 'Royal flush', 'a royal flush');
beats('9s 8s 7s 6s 5s Ah Ad', 'Ah Ad Ac As Kh 2c 3d', 'a straight flush beats four Aces');
beats('2h 3h 4h 5h 7h 6c 6d', '2h 3h 4h 5h 9c 9d 9s', 'a flush beats a straight-and-trips mix');
ties('As Kd 7c 6h 3s 2d 2c', 'Ad Ks 7h 6c 3d 2s 2h', 'the same ranks in other suits tie');
check(describe(score(C('Ah Kc 9d 7s 4h 3c 2d'))) === 'High card, Ace', 'high card');
check(handClass(C('As')[0], C('Ks')[0]) === 'AKs' && handClass(C('2d')[0], C('Ah')[0]) === 'A2o' && handClass(C('7c')[0], C('7d')[0]) === '77', 'starting-hand names');

if (fails.length) {
  console.log(`✗ texas-holdem hand reader: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 15)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ texas-holdem — all 2,598,960 five-card hands counted right; ${N.toLocaleString('en-GB')} seven-card hands read and ranked the same as a second reader; the awkward ones`);
