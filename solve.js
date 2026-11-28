// Exact makefun-diff/1. The search uses the reference's furthest-reaching
// Myers recurrence, including its deletion-on-equal-endpoint tie break.
// A frontier row packs just its d+1 parity-compatible diagonals, and stores
// consumed old lines + 2 (zero denotes an unreachable point).

// Common-sized inputs use a built-in WebAssembly kernel over the same
// packed frontiers; all other inputs use the exact JavaScript recurrence.

const FORMAT = 'makefun-diff/1';
const BLOCK = 256;

function header(n, m, h, del, ins) {
  return `${FORMAT} old=${n} new=${m} hunks=${h} deleted=${del} inserted=${ins}\n`;
}

// End sentinels in a and b are distinct, and never equal a line id. Hence
// the snake cannot cross a text boundary, even without bounds checks.
function advance(a, b, n, m, d, prev, Row) {
  const cur = new Row(d + 3);
  let left = 0;
  let k = -d;
  let limit = m - d + 2;
  const oldLimit = n + 1;
  // On diagonals k <= n-m a deletion cannot cross the old end:
  // its predecessor has x <= m+k-1 <= n-1. Conversely, on k > n-m
  // an insertion cannot cross the new end. Split at this point to
  // eliminate one boundary check per candidate, not any diagonal.
  const cut = Math.min(d + 1, Math.max(0, Math.floor((d + n - m) / 2) + 1));
  let j = 1;
  for (; j <= cut; j++, k += 2, limit += 2) {
    const right = prev[j];
    let v = left + 1; // 1 from an unreachable predecessor remains invalid
    if (right > v && right <= limit) v = right;
    left = right;
    if (v < 2) continue;
    let x = v - 2;
    let y = x - k;
    while (a[x] === b[y]) { x++; y++; }
    cur[j] = x + 2;
  }
  for (; j <= d + 1; j++, k += 2) {
    const right = prev[j];
    let v = left <= oldLimit ? left + 1 : 0;
    if (right > v) v = right;
    left = right;
    if (v < 2) continue;
    let x = v - 2;
    let y = x - k;
    while (a[x] === b[y]) { x++; y++; }
    cur[j] = x + 2;
  }
  return cur;
}

// Return the kept runs inside the trimmed interval, in reverse order.
// With a large edit distance, retain periodic exact frontiers and replay
// one block at a time in backtracking rather than grow the trace without
// bound. All reachable diagonals participate in the same recurrence.
function reverseKeeps(a, b, n, m) {
  const Row = n < 65534 ? Uint16Array : Uint32Array;
  const hist = [new Row(3)];
  hist[0][1] = 2; // common prefix already removed
  let prev = hist[0];
  const delta = n - m;
  let d = 0;
  let sparse = false;
  const threshold = Row === Uint16Array ? 8192 : 5792;
  for (d = 1; d <= n + m; d++) {
    const cur = advance(a, b, n, m, d, prev, Row);
    if (!sparse && d === threshold) {
      for (let i = 1; i < d; i++) if (i % BLOCK) hist[i] = null;
      sparse = true;
    }
    if (!sparse || d % BLOCK === 0) hist[d] = cur;
    prev = cur;
    // Only diagonal n-m can reach both ends, and only at this parity.
    if (d >= Math.abs(delta) && ((d + delta) & 1) === 0 && cur[(d + delta) / 2 + 1] === n + 2) break;
  }
  if (d > n + m) throw new Error('makefun-diff: unreachable end');

  let x = n;
  let y = m;
  const keeps = [];
  while (d > 0) {
    const base = sparse ? Math.floor((d - 1) / BLOCK) * BLOCK : 0;
    if (sparse) {
      let row = hist[base];
      for (let i = base + 1; i < d; i++) {
        row = advance(a, b, n, m, i, row, Row);
        hist[i] = row;
      }
    }
    for (; d > base; d--) {
      const k = x - y;
      const j = (k + d) / 2 + 1;
      const row = hist[d - 1];
      const l = row[j - 1];
      const r = row[j];
      const del = l !== 0 && l <= n + 1 ? l + 1 : 0;
      const ins = r <= m + k + 2 ? r : 0;
      // Same winner as the forward recurrence, including ties.
      const isDel = del >= ins;
      const start = (isDel ? del : ins) - 2;
      if (x > start) keeps.push(start, y - (x - start), x - start);
      y -= x - start;
      x = start;
      if (isDel) x--;
      else y--;
    }
    if (sparse) hist.length = base + 1;
  }
  return keeps;
}

// WebAssembly fast path for the same integer recurrence. Assemble the
// kernel here so every instruction is auditable, with no binary files,
// external compiler, dependencies or host I/O. The exported function
// advances exactly one depth, using only its own linear memory.
function kernelBytes() {
  const uleb = n => {
    const b = [];
    do { b.push((n & 127) | (n > 127 ? 128 : 0)); n >>>= 7; } while (n);
    return b;
  };
  const sleb = n => {
    const b = [];
    for (;;) {
      const v = n & 127;
      n >>= 7;
      const done = (n === 0 && !(v & 64)) || (n === -1 && (v & 64));
      b.push(v | (done ? 0 : 128));
      if (done) return b;
    }
  };
  const str = s => [s.length, ...Array.from(s, c => c.charCodeAt(0))];
  const sec = (id, bytes) => [id, ...uleb(bytes.length), ...bytes];
  const c = n => [0x41, ...sleb(n)];
  const g = i => [0x20, i];
  const set = (i, a) => [...a, 0x21, i];
  const bin = (op, a, b) => [...a, ...b, op];
  const add = (a,b) => bin(0x6a,a,b), sub = (a,b) => bin(0x6b,a,b);
  const shl = (a,b) => bin(0x74,a,b), and = (a,b) => bin(0x71,a,b);
  const gt = (a,b) => bin(0x4a,a,b), le = (a,b) => bin(0x4c,a,b), ne = (a,b) => bin(0x47,a,b);
  const select = (a,b,cond) => [...a,...b,...cond,0x1b];
  const load = p => [...p,0x2f,1,0]; // i32.load16_u, 2-byte aligned
  const store = (p,val) => [...p,...val,0x3b,1,0];
  const branch = i => [0x0c,i];
  const branchIf = (i,cond) => [...cond,0x0d,i];
  const loop = body => [0x02,0x40,0x03,0x40,...body,0x0b,0x0b];
  const ifElse = (cond,yes,no) => [...cond,0x04,0x40,...yes,0x05,...no,0x0b];
  // Parameters: token pointers a,b, old/new lengths, depth d, prev/cur
  // row pointers (already at the first real slot), count of left-half cells.
  const [a,b,n,m,d,p,q,cut,j,k,limit,l,r,v,x,y] = Array.from({length:16},(_,i)=>i);
  const inc = (i,k=1) => set(i,add(g(i),c(k)));
  const token = (ptr,index) => load(add(g(ptr),shl(g(index),c(1))));
  function cells(leftHalf) {
    const endpoint = leftHalf ? g(cut) : add(g(d),c(1));
    return loop([
      ...branchIf(1,gt(g(j),endpoint)),
      ...set(r,load(g(p))),
      // Exactly the same valid candidate selection as the JS recurrence.
      ...set(v,leftHalf ? add(g(l),c(1)) : select(add(g(l),c(1)),c(0),le(g(l),add(g(n),c(1))))),
      ...set(v,select(g(r),g(v),leftHalf ? and(gt(g(r),g(v)),le(g(r),g(limit))) : gt(g(r),g(v)))),
      ...set(l,g(r)),
      ...ifElse(gt(g(v),c(1)),[
        ...set(x,sub(g(v),c(2))),
        ...set(y,sub(g(x),g(k))),
        ...loop([
          ...branchIf(1,ne(token(a,x),token(b,y))),
          ...inc(x),...inc(y),...branch(0)
        ]),
        ...store(g(q),add(g(x),c(2))),
      ],store(g(q),c(0))),
      ...inc(j),...inc(k,2),...(leftHalf ? inc(limit,2) : []),...inc(p,2),...inc(q,2),...branch(0),
    ]);
  }
  const body = [1,8,0x7f, // eight i32 locals
    ...set(j,c(1)),...set(k,sub(c(0),g(d))),...set(limit,add(sub(g(m),g(d)),c(2))),
    ...cells(true),...cells(false),0x0b];
  return new Uint8Array([
    0,97,115,109,1,0,0,0,
    ...sec(1,[1,0x60,8,...Array(8).fill(0x7f),0]),
    ...sec(2,[1,...str('env'),...str('memory'),2,0,0]),
    ...sec(3,[1,0]),
    ...sec(7,[1,...str('advance'),0,0]),
    ...sec(10,[1,...uleb(body.length),...body])
  ]);
}
let memory, wasmAdvance, view;
function ensure(cells) {
  if (!memory) {
    memory = new WebAssembly.Memory({initial:1,maximum:2048});
    wasmAdvance = new WebAssembly.Instance(new WebAssembly.Module(kernelBytes()), {env:{memory}}).exports.advance;
    view = new Uint16Array(memory.buffer);
  }
  if (cells > view.length) {
    const old = view.length / 32768;
    const pages = Math.max(old*2,Math.ceil(cells/32768));
    memory.grow(pages-old);
    view = new Uint16Array(memory.buffer);
  }
}
// Packed rows in reusable memory. For larger inputs or distances the
// all-JS path above provides the same result with checkpoint replay.
function wasmKeeps(a,b,n,m) {
  if (!(a instanceof Uint16Array) || n+m < 128 || n+m > 200000 || Math.abs(n-m) > 8192) return null;
  const base = n+m+2; // after the two sentinel-terminated token arrays
  // Row d has d+3 cells, including a zero on each end. The offsets
  // are the triangular sum of all preceding row lengths.
  const offset = d => base + d*(d+5)/2;
  ensure(base+3);
  view.set(a,0); view.set(b,n+1);
  view[base]=0; view[base+1]=2; view[base+2]=0;
  const delta = n-m;
  const absdelta = Math.abs(delta);
  const maxEdit = Math.min(8192,n+m);
  let d=1, previous=base;
  for (;d<=maxEdit;d++) {
    const cur=offset(d);
    ensure(cur+d+3);
    view[cur]=0; view[cur+d+2]=0;
    const cut=Math.min(d+1,Math.max(0,Math.floor((d+delta)/2)+1));
    wasmAdvance(0,(n+1)*2,n,m,d,(previous+1)*2,(cur+1)*2,cut);
    if (d>=absdelta && ((d+delta)&1)===0 && view[cur+(d+delta)/2+1]===n+2) break;
    previous=cur;
  }
  if (d>maxEdit) return null; // exact memory-bounded JS fallback
  let x=n,y=m;
  const keeps=[];
  for (;d>0;d--) {
    const k=x-y;
    const p=offset(d-1)+(k+d)/2+1;
    const l=view[p-1],r=view[p];
    const del=l!==0 && l<=n+1 ? l+1 : 0;
    const ins=r<=m+k+2 ? r : 0;
    const isDel=del>=ins;
    const start=(isDel?del:ins)-2;
    if(x>start) keeps.push(start,y-(x-start),x-start);
    y-=x-start;x=start;
    if(isDel)x--;else y--;
  }
  return keeps;
}

// Intern only the old side. A new-side line missing from this dictionary
// can share a nonmatching id with every other absent line: the search only
// compares across the two texts. Bare final lines use separate ids.
function matchingRuns(a, b, prefix, suffix, aBare, bBare) {
  const n = a.length - prefix - suffix;
  const m = b.length - prefix - suffix;
  if (n === 0 || m === 0) return [];
  // Uint16 reserves its three largest values for the two ends and
  // nonmatching new lines; with larger dictionaries use Int32 instead.
  const Tokens = n <= 65531 ? Uint16Array : Int32Array;
  const aa = new Tokens(n + 1);
  const bb = new Tokens(m + 1);
  const ids = new Map();
  const aEnd = n - (suffix === 0 && aBare ? 1 : 0);
  const bEnd = m - (suffix === 0 && bBare ? 1 : 0);
  for (let i = 0; i < aEnd; i++) {
    const s = a[prefix + i];
    let id = ids.get(s);
    if (id === undefined) {
      id = ids.size + 2;
      ids.set(s, id);
    }
    aa[i] = id;
  }
  // a's bare final line uses 0, b's uses 1 unless it is exactly equal.
  // (Equal bare finals would normally have been trimmed as a suffix.)
  let common = false;
  for (let i = 0; i < bEnd; i++) {
    const id = ids.get(b[prefix + i]);
    if (id === undefined) bb[i] = -3;
    else {
      bb[i] = id;
      common = true;
    }
  }
  if (bEnd !== m) {
    const equalBare = aEnd !== n && a[a.length - 1] === b[b.length - 1];
    bb[bEnd] = equalBare ? 0 : 1;
    common ||= equalBare;
  }
  // With no shared line the reference's sole change run removes all old
  // lines and inserts all new ones, irrespective of its individual moves.
  if (!common) return [];
  // With just one line on a side and at least one match, the shortest
  // path makes edits only on the other side. Its first greedy match is
  // therefore the sole kept line, even when that line repeats.
  if (n === 1) return [0, bb.indexOf(aa[0]), 1];
  if (m === 1) return [aa.indexOf(bb[0]), 0, 1];
  aa[n] = -1;
  bb[m] = -2;
  return wasmKeeps(aa, bb, n, m) ?? reverseKeeps(aa, bb, n, m);
}

function appendLines(out, op, lines, from, to, bare) {
  for (let i = from; i < to; i++) out.push(op + lines[i] + '\n');
  if (bare && from < to && to === lines.length) out.push('%\n');
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const oldText = input.old;
  const newText = input.new;
  if (oldText === newText) {
    let n = 0;
    let i = 0;
    while ((i = oldText.indexOf('\n', i)) !== -1) {
      n++;
      i++;
    }
    if (oldText.length && !oldText.endsWith('\n')) n++;
    return header(n, n, 0, 0, 0);
  }

  const a = oldText.split('\n');
  const b = newText.split('\n');
  const aBare = a[a.length - 1] !== '';
  const bBare = b[b.length - 1] !== '';
  if (!aBare) a.pop();
  if (!bBare) b.pop();
  const n = a.length;
  const m = b.length;
  const min = Math.min(n, m);
  let p = 0;
  while (p < min && a[p] === b[p] && (aBare && p === n - 1) === (bBare && p === m - 1)) p++;
  let s = 0;
  while (s < min - p && a[n - 1 - s] === b[m - 1 - s] && (s !== 0 || aBare === bBare)) s++;

  const keeps = matchingRuns(a, b, p, s, aBare, bBare);
  const changes = [];
  let o = p, q = p;
  let deleted = 0, inserted = 0;
  // A change is the gap between consecutive kept runs. This is exactly
  // the grouping that writes deletions before insertions in every gap.
  for (let i = keeps.length - 3; i >= -3; i -= 3) {
    const oe = i < 0 ? n - s : p + keeps[i];
    const qe = i < 0 ? m - s : p + keeps[i + 1];
    const del = oe - o;
    const ins = qe - q;
    if (del || ins) {
      changes.push({ o, q, del, ins });
      deleted += del;
      inserted += ins;
    }
    const count = i < 0 ? 0 : keeps[i + 2];
    o = oe + count;
    q = qe + count;
  }

  const out = [''];
  let hunks = 0;
  for (let first = 0; first < changes.length;) {
    let end = first + 1;
    while (end < changes.length && changes[end].o - (changes[end - 1].o + changes[end - 1].del) <= 6) end++;
    const f = changes[first], l = changes[end - 1];
    const os = Math.max(0, f.o - 3);
    const ns = f.q - (f.o - os);
    const after = Math.min(3, n - l.o - l.del);
    const oe = l.o + l.del + after;
    const ne = l.q + l.ins + after;
    out.push(`@ ${os + 1} ${oe - os} ${ns + 1} ${ne - ns}\n`);
    let at = os;
    for (let i = first; i < end; i++) {
      const c = changes[i];
      appendLines(out, '=', a, at, c.o, aBare);
      appendLines(out, '-', a, c.o, c.o + c.del, aBare);
      appendLines(out, '+', b, c.q, c.q + c.ins, bBare);
      at = c.o + c.del;
    }
    appendLines(out, '=', a, at, oe, aBare);
    first = end;
    hunks++;
  }
  out[0] = header(n, m, hunks, deleted, inserted);
  return out.join('');
}
