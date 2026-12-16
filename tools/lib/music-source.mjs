// Reads a game's music straight from its source file, for the Jukebox (assets/js/jukebox.js) and its check.
// at: 'MUSIC' finds `const MUSIC = {…}`; 'slope' finds `slope: {…}` (a key in a tunes table). Constants the
// config uses (TUNE, BPM, …) are read from the same file. Returns the config as plain data.
import fs from 'node:fs';
import vm from 'node:vm';

function balanced(src, i) {             // src[i] is { or [ : return the text up to its partner
  const open = src[i], close = open === '{' ? '}' : ']';
  let d = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); if (j < 0) break; continue; }
    if (c === "'" || c === '"') { j = src.indexOf(c, j + 1); continue; }
    if (c === open) d++;
    else if (c === close && --d === 0) return src.slice(i, j + 1);
  }
  throw new Error('unbalanced');
}
export function musicFrom(file, at) {
  const src = fs.readFileSync(file, 'utf8');
  const re = at === at.toUpperCase() ? new RegExp(`const ${at} = \\{`) : new RegExp(`(^|[\\s{,])${at}: \\{ *\\n? *bpm`, 'm');
  const m = re.exec(src);
  if (!m) throw new Error(`${file}: no music "${at}"`);
  const text = balanced(src, src.indexOf('{', m.index));
  const ctx = {};
  for (const id of new Set(text.match(/\b([A-Z][A-Z0-9_]+|_)\b/g) || [])) {
    const c = new RegExp(`const ${id} = `).exec(src);
    if (!c) continue;
    const at2 = c.index + c[0].length, ch = src[at2];
    const body = ch === '[' || ch === '{' ? balanced(src, at2) : src.slice(at2, src.indexOf(';', at2));
    ctx[id] = vm.runInNewContext(`(${body})`, { _: /const _ = /.test(src) ? vm.runInNewContext(src.match(/const _ = ([^;,]+)/)[1]) : undefined });
  }
  return JSON.parse(JSON.stringify(vm.runInNewContext(`(${text})`, ctx)));
}
