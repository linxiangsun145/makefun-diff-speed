// Exact makefun-diff/1. The primary path computes the prefix LCS with a
// certified band and reconstructs the reference Myers ties by walking
// backward (deletion, then insertion, then match). The band is derived
// from an actual common subsequence and independent edit lower bounds;
// it contains every globally optimal path, not merely the anchor path.
// A full Myers wavefront with the original deletion-first recurrence is
// retained as the exact fallback for unsupported or very costly shapes.

const FORMAT = 'makefun-diff/1';
const BLOCK = 256;

// Preassembled bytes of the auditable builders below. Generated from
// the same functions during development, not external binaries. This
// avoids allocations and assembly overhead on each run.
const BIN = {
  "myers": "AGFzbQEAAAABDAFgCH9/f39/f39/AAIPAQNlbnYGbWVtb3J5AgAAAwIBAAcLAQdhZHZhbmNlAAAK9wIB9AIBCH9BASEIQQAgBGshCSADIARrQQJqIQoCQANAIAggB0oNASAFLwEAIQwgC0EBaiENIAwgDSAMIA1KIAwgCkxxGyENIAwhCyANQQFKBEAgDUECayEOIA4gCWshDwJAA0AgACAOQQF0ai8BACABIA9BAXRqLwEARw0BIA5BAWohDiAPQQFqIQ8MAAsLIAYgDkECajsBAAUgBkEAOwEACyAIQQFqIQggCUECaiEJIApBAmohCiAFQQJqIQUgBkECaiEGDAALCwJAA0AgCCAEQQFqSg0BIAUvAQAhDCALQQFqQQAgCyACQQFqTBshDSAMIA0gDCANShshDSAMIQsgDUEBSgRAIA1BAmshDiAOIAlrIQ8CQANAIAAgDkEBdGovAQAgASAPQQF0ai8BAEcNASAOQQFqIQ4gD0EBaiEPDAALCyAGIA5BAmo7AQAFIAZBADsBAAsgCEEBaiEIIAlBAmohCSAFQQJqIQUgBkECaiEGDAALCws=",
  "dense": "AGFzbQEAAAABCwFgB39/f39/f38AAg8BA2VudgZtZW1vcnkCAAADAgEABwkBBWRlbnNlAAAK9gEB8wECAX8IfiADIQdBASAGa60hDEIAIQ0gAiAAIANBA3RqIAQgA2tBA3T8CgAAIAIgBCADa0EDdGohAgJAA0AgByAETg0BIAAgB0EDdGopAwAhCCAHIAVIBEAgASAHQQN0aikDACEOBSAHIAVGBEAgASAHQQN0aikDAEIBgyEOBUIAIQ4LCyAIIA6EIQkgCEIBhiAMhCEKIAkgCn0hDyAPIA19IQsgCSAKVCAPIA1Ucq0hDSAIQj+IIQwgAiAIQn+FIAkgCiALhEJ/hYSDNwMAIAAgB0EDdGogCSALQn+FgzcDACACQQhqIQIgB0EBaiEHDAALCws=",
  "process": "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",
  "prep": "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",
  "token8": "AGFzbQEAAAABHwNgBH9/f38Bf2ADf39/AX9gC39/f39/f39/f39/AX8CDwEDZW52Bm1lbW9yeQIAAAMFBAABAQIHEQIEc2NhbgAABmludGVybgADCu0JBNMBAQR/IAJBADYCAAJAA0AgBCABTg0BIARBEGogAUwEQCAAIARBAHRq/QAAAP0MCgoKCgoKCgoKCgoKCgoKCv0j/WQhByAHQQBGBEAgBEEQaiEEDAILIAQgB2hBAWpqIQQFIAAgBEEAdGotAABBCkcEQCAEQQFqIQQMAgsgBEEBaiEECyAFQQFqIQUgBSADSgRAQX8PCyACIAVBAnRqIAQ2AgAgBCEGDAALCyAGIAFHBEAgBUEBaiEFIAUgA0oEQEF/DwsgAiAFQQJ0aiABNgIACyAFC60BAAJAA0AgAkEQSA0BIAD9AAAAIAH9AAAA/SP9ZEH//wNHBEBBAA8LIABBEGohACABQRBqIQEgAkFwaiECDAALCwJAA0AgAkEISA0BIAApAAAgASkAAFIEQEEADwsgAEEIaiEAIAFBCGohASACQXhqIQIMAAsLAkADQCACQQFIDQEgAC0AACABLQAARwRAQQAPCyAAQQFqIQAgAUEBaiEBIAJBf2ohAgwACwtBAQt6AQJ/AkADQCACIANrQRBIDQEgACADav0AAAAgASADav0AAAD9I/1kIQQgBEH//wNHBEAgAyAEQf//A3Noag8LIANBEGohAwwACwsCQANAIAMgAk4NASAAIANqLQAAIAEgA2otAABHBEAgAw8LIANBAWohAwwACwsgAwvrBQEPfwJAA0AgCyACTg0BIAEgC0ECdGooAgAhDCABIAtBAnRqQQRqKAIAIAxrIQ0gACAMQQB0aiEOIAhBAEYgFiAKSHEEQCAEIBZBAnRqKAIAIRMgBCAKQQJ0aigCACATayEUIAEgAkECdGooAgAgDGshGCAUIBhIBEAgFCEYCyAOIAMgE0EAdGogGEEAdBACQQB2IRhBACEXAkADQCALIBdqIAJODQEgFiAXaiAKTg0BIAEgCyAXakEBakECdGooAgAgDGshFCAUIBhKDQEgFCAEIBYgF2pBAWpBAnRqKAIAIBNrRw0BIBdBAWohFwwACwsgFwRAIAcgC0EBdGogCSAWQQF0aiAXQQF0/AoAACALIBdqIQsgFiAXaiEWDAILCyANQbHz3fF5bCEPIA1BAHRBCE4EQCAPIA4pAACnIA4pAABCIIinc0HrlK+veGxzIQ8gDyAOIA1BAHRBCGtqKQAApyAOIA1BAHRBCGtqKQAAQiCIp3NBtdzKlXxscyEPIA1BAHRBEE4EQCAPIA4gDUEAdEEBdkEEa2opAACnIA4gDUEAdEEBdkEEa2opAABCIIinc0Gx893xeWxzIQ8LBSAPIA4pAABCASANQQB0QQN0rYZCAX2DpyAOKQAAQgEgDUEAdEEDdK2GQgF9g0IgiKdzQeuUr694bHMhDwsgDyAPQRB2cyEPIA8gBnEhEEEAIRkCQANAIBlBAWohGSAZQYABSgRAQX8PCyAFIBBBAnRqIREgESgCACESIBJBAEYEQCAIBEAgC0EBaiESIBEgEjYCACASQQFqIRUFQf3/AyEVCwwCC0EBBEAgBCASQQFrQQJ0aigCACETIAQgEkECdGooAgAgE2shFCANIBRGBEAgDiADIBNBAHRqIA1BAHQQAQRAIBJBAWohFQwECwsLIBBBAWogBnEhEAwACwsgCEEARiAVQf3/A0dxBEAgEiEWCyAHIAtBAXRqIBU7AQAgC0EBaiELDAALC0EACw==",
  "token16": "AGFzbQEAAAABHwNgBH9/f38Bf2ADf39/AX9gC39/f39/f39/f39/AX8CDwEDZW52Bm1lbW9yeQIAAAMFBAABAQIHEQIEc2NhbgAABmludGVybgADCu4JBNQBAQR/IAJBADYCAAJAA0AgBCABTg0BIARBCGogAUwEQCAAIARBAXRq/QAAAP0MCgAKAAoACgAKAAoACgAKAP0t/YQBIQcgB0EARgRAIARBCGohBAwCCyAEIAdoQQFqaiEEBSAAIARBAXRqLwEAQQpHBEAgBEEBaiEEDAILIARBAWohBAsgBUEBaiEFIAUgA0oEQEF/DwsgAiAFQQJ0aiAENgIAIAQhBgwACwsgBiABRwRAIAVBAWohBSAFIANKBEBBfw8LIAIgBUECdGogATYCAAsgBQutAQACQANAIAJBEEgNASAA/QAAACAB/QAAAP0j/WRB//8DRwRAQQAPCyAAQRBqIQAgAUEQaiEBIAJBcGohAgwACwsCQANAIAJBCEgNASAAKQAAIAEpAABSBEBBAA8LIABBCGohACABQQhqIQEgAkF4aiECDAALCwJAA0AgAkECSA0BIAAvAQAgAS8BAEcEQEEADwsgAEECaiEAIAFBAmohASACQX5qIQIMAAsLQQELegECfwJAA0AgAiADa0EQSA0BIAAgA2r9AAAAIAEgA2r9AAAA/SP9ZCEEIARB//8DRwRAIAMgBEH//wNzaGoPCyADQRBqIQMMAAsLAkADQCADIAJODQEgACADai0AACABIANqLQAARwRAIAMPCyADQQFqIQMMAAsLIAML6wUBD38CQANAIAsgAk4NASABIAtBAnRqKAIAIQwgASALQQJ0akEEaigCACAMayENIAAgDEEBdGohDiAIQQBGIBYgCkhxBEAgBCAWQQJ0aigCACETIAQgCkECdGooAgAgE2shFCABIAJBAnRqKAIAIAxrIRggFCAYSARAIBQhGAsgDiADIBNBAXRqIBhBAXQQAkEBdiEYQQAhFwJAA0AgCyAXaiACTg0BIBYgF2ogCk4NASABIAsgF2pBAWpBAnRqKAIAIAxrIRQgFCAYSg0BIBQgBCAWIBdqQQFqQQJ0aigCACATa0cNASAXQQFqIRcMAAsLIBcEQCAHIAtBAXRqIAkgFkEBdGogF0EBdPwKAAAgCyAXaiELIBYgF2ohFgwCCwsgDUGx893xeWwhDyANQQF0QQhOBEAgDyAOKQAApyAOKQAAQiCIp3NB65Svr3hscyEPIA8gDiANQQF0QQhraikAAKcgDiANQQF0QQhraikAAEIgiKdzQbXcypV8bHMhDyANQQF0QRBOBEAgDyAOIA1BAXRBAXZBBGtqKQAApyAOIA1BAXRBAXZBBGtqKQAAQiCIp3NBsfPd8XlscyEPCwUgDyAOKQAAQgEgDUEBdEEDdK2GQgF9g6cgDikAAEIBIA1BAXRBA3SthkIBfYNCIIinc0HrlK+veGxzIQ8LIA8gD0EQdnMhDyAPIAZxIRBBACEZAkADQCAZQQFqIRkgGUGAAUoEQEF/DwsgBSAQQQJ0aiERIBEoAgAhEiASQQBGBEAgCARAIAtBAWohEiARIBI2AgAgEkEBaiEVBUH9/wMhFQsMAgtBAQRAIAQgEkEBa0ECdGooAgAhEyAEIBJBAnRqKAIAIBNrIRQgDSAURgRAIA4gAyATQQF0aiANQQF0EAEEQCASQQFqIRUMBAsLCyAQQQFqIAZxIRAMAAsLIAhBAEYgFUH9/wNHcQRAIBIhFgsgByALQQF0aiAVOwEAIAtBAWohCwwACwtBAAs=",
  "render8": "AGFzbQEAAAABJQNgAn9/AX9gCH9/f39/f39/AX9gDn9/f39/f39/f39/f39/AX8CDwEDZW52Bm1lbW9yeQIAAAMEAwABAgcKAQZyZW5kZXIAAgr8DgNUAQF/QQEhAgJAA0AgASACQQpsSA0BIAJBCmwhAgwACwsCQANAIAJBAEYNASAAQTAgASACbmo6AAAgAEEBaiEAIAEgAnAhASACQQpuIQIMAAsLIAALngEBA38gAyEIAkADQCADIARODQEgAiADQQJ0aigCACEJIAIgA0ECdGpBBGooAgAgCWtBAHQhCiAHIAA6AAAgB0EBaiEHIAcgASAJQQB0aiAK/AoAACAHIApqIQcgA0EBaiEDDAALCyAGIAggBEhxIAQgBUZxBEAgB0EAakEKOgAAIAdBAWpBJToAACAHQQJqQQo6AAAgB0EDaiEHCyAHC4QNARh/IAYhDyAGIRAgCUEDayEOAkADQCAOQX1IDQEgDkEASARAIAQgB2shESAFIAdrIRJBACEZBSAGIAggDkECdGooAgBqIREgBiAIIA5BAnRqQQRqKAIAaiESIAggDkECdGpBCGooAgAhGQsgESAPayETIBIgEGshFCATIBRyBEAgDCAXQQR0akEAaiAPNgIAIAwgF0EEdGpBBGogEDYCACAMIBdBBHRqQQhqIBM2AgAgDCAXQQR0akEMaiAUNgIAIBdBAWohFyAVIBNqIRUgFiAUaiEWCyARIBlqIQ8gEiAZaiEQIA5BfWohDgwACwsgFwRAQQEhGEEBISMCQANAICMgF04NASAjQQFrISUgDCAjQQR0akEAaigCACAMICVBBHRqQQBqKAIAIAwgJUEEdGpBCGooAgBqa0EGSgRAIBhBAWohGAsgI0EBaiEjDAALCwsgDUEAakHtADoAACANQQFqQeEAOgAAIA1BAmpB6wA6AAAgDUEDakHlADoAACANQQRqQeYAOgAAIA1BBWpB9QA6AAAgDUEGakHuADoAACANQQdqQS06AAAgDUEIakHkADoAACANQQlqQekAOgAAIA1BCmpB5gA6AAAgDUELakHmADoAACANQQxqQS86AAAgDUENakExOgAAIA1BDmpBIDoAACANQQ9qQe8AOgAAIA1BEGpB7AA6AAAgDUERakHkADoAACANQRJqQT06AAAgDUETaiENIA0gBBAAIQ0gDUEAakEgOgAAIA1BAWpB7gA6AAAgDUECakHlADoAACANQQNqQfcAOgAAIA1BBGpBPToAACANQQVqIQ0gDSAFEAAhDSANQQBqQSA6AAAgDUEBakHoADoAACANQQJqQfUAOgAAIA1BA2pB7gA6AAAgDUEEakHrADoAACANQQVqQfMAOgAAIA1BBmpBPToAACANQQdqIQ0gDSAYEAAhDSANQQBqQSA6AAAgDUEBakHkADoAACANQQJqQeUAOgAAIA1BA2pB7AA6AAAgDUEEakHlADoAACANQQVqQfQAOgAAIA1BBmpB5QA6AAAgDUEHakHkADoAACANQQhqQT06AAAgDUEJaiENIA0gFRAAIQ0gDUEAakEgOgAAIA1BAWpB6QA6AAAgDUECakHuADoAACANQQNqQfMAOgAAIA1BBGpB5QA6AAAgDUEFakHyADoAACANQQZqQfQAOgAAIA1BB2pB5QA6AAAgDUEIakHkADoAACANQQlqQT06AAAgDUEKaiENIA0gFhAAIQ0gDUEAakEKOgAAIA1BAWohDQJAA0AgGyAXTg0BIBtBAWohHAJAA0AgHCAXTg0BIBxBAWshJSAMIBxBBHRqQQBqKAIAIAwgJUEEdGpBAGooAgAgDCAlQQR0akEIaigCAGprQQZKDQEgHEEBaiEcDAALCyAcQQFrIR1BACAMIBtBBHRqQQBqKAIAQQNrQQAgDCAbQQR0akEAaigCAEEDa0obIR4gDCAbQQR0akEEaigCACAMIBtBBHRqQQBqKAIAIB5rayEfQQMgBCAMIB1BBHRqQQBqKAIAayAMIB1BBHRqQQhqKAIAa0EDIAQgDCAdQQR0akEAaigCAGsgDCAdQQR0akEIaigCAGtIGyEgIAwgHUEEdGpBAGooAgAgDCAdQQR0akEIaigCAGogIGohIiAMIB1BBHRqQQRqKAIAIAwgHUEEdGpBDGooAgBqICBqISEgDUEAakHAADoAACANQQFqQSA6AAAgDUECaiENIA0gHkEBahAAIQ0gDUEAakEgOgAAIA1BAWohDSANICIgHmsQACENIA1BAGpBIDoAACANQQFqIQ0gDSAfQQFqEAAhDSANQQBqQSA6AAAgDUEBaiENIA0gISAfaxAAIQ0gDUEAakEKOgAAIA1BAWohDSAeIRogGyEjAkADQCAjIBxODQFBPSAAIAIgGiAMICNBBHRqQQBqKAIAIAQgCiANEAEhDUEtIAAgAiAMICNBBHRqQQBqKAIAIAwgI0EEdGpBAGooAgAgDCAjQQR0akEIaigCAGogBCAKIA0QASENQSsgASADIAwgI0EEdGpBBGooAgAgDCAjQQR0akEEaigCACAMICNBBHRqQQxqKAIAaiAFIAsgDRABIQ0gDCAjQQR0akEAaigCACAMICNBBHRqQQhqKAIAaiEaICNBAWohIwwACwtBPSAAIAIgGiAiIAQgCiANEAEhDSAcIRsMAAsLIA0L",
  "render16": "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"
};
function compiled(name){return new WebAssembly.Module(Buffer.from(BIN[name],'base64'));}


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
    wasmAdvance = new WebAssembly.Instance(compiled('myers'), {env:{memory}}).exports.advance;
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

// A shortest Myers path can also be reconstructed from exact prefix LCS
// distances: walk backward, preferring deletion, then insertion, then
// matching. This finds the furthest valid landing point before the last
// greedy snake, and prefers deletion when both land at that point.
//
// A bitset represents horizontal LCS increments. Sparse rows (zero or one
// occurrence in B) change at most two bits per match. Dense rows use the
// simultaneous subtraction recurrence; its borrow bits expose vertical
// increments, so traceback needs no rank queries.
// The dense rows use native 64-bit arithmetic in a tiny Wasm kernel.
// Sparse rows and traceback share its linear memory through Uint32 views.
let bitMemory, denseRow;
function denseBytes(){
  const u=n=>{const b=[];do{b.push((n&127)|(n>127?128:0));n>>>=7;}while(n);return b;};
  const str=s=>[s.length,...Array.from(s,c=>c.charCodeAt(0))];
  const sec=(id,b)=>[id,...u(b.length),...b];
  const g=i=>[0x20,i],set=(i,v)=>[...v,0x21,i];
  const c=n=>[0x41,n],q=n=>[0x42,n===-1?127:n];
  const bin=(op,a,b)=>[...a,...b,op];
  const add=(a,b)=>bin(0x6a,a,b),shl=(a,b)=>bin(0x74,a,b);
  const and=(a,b)=>bin(0x83,a,b),or=(a,b)=>bin(0x84,a,b),xor=(a,b)=>bin(0x85,a,b),not=a=>xor(a,q(-1));
  const sub=(a,b)=>bin(0x7d,a,b),lt=(a,b)=>bin(0x54,a,b);
  const load=p=>[...p,0x29,3,0],store=(p,v)=>[...p,...v,0x37,3,0];
  const iff=(test,yes,no)=>[...test,0x04,0x40,...yes,0x05,...no,0x0b];
  const [sp,mp,tp,lo,hi,prev,c0,w,p,x,y,z,carry,borrow,match,tmp]=Array.from({length:16},(_,i)=>i);
  const ptr=(base,w)=>add(g(base),shl(g(w),c(3)));
  const body=[2,1,0x7f,8,0x7e,
    ...set(w,g(lo)),...set(carry,[...bin(0x6b,c(1),g(c0)),0xad]),...set(borrow,q(0)),
    ...g(tp),...ptr(sp,lo),...shl(bin(0x6b,g(hi),g(lo)),c(3)),0xfc,0x0a,0,0,
    ...set(tp,add(g(tp),shl(bin(0x6b,g(hi),g(lo)),c(3)))),
    0x02,0x40,0x03,0x40,
    ...bin(0x4e,g(w),g(hi)),0x0d,1,
    ...set(p,load(ptr(sp,w))),
    ...iff(bin(0x48,g(w),g(prev)),set(match,load(ptr(mp,w))),iff(bin(0x46,g(w),g(prev)),set(match,and(load(ptr(mp,w)),q(1))),set(match,q(0)))),
    ...set(x,or(g(p),g(match))),...set(y,or(bin(0x86,g(p),q(1)),g(carry))),
    ...set(tmp,sub(g(x),g(y))),...set(z,sub(g(tmp),g(borrow))),
    ...set(borrow,[...bin(0x72,lt(g(x),g(y)),lt(g(tmp),g(borrow))),0xad]),
    ...set(carry,bin(0x88,g(p),q(63))),
    ...store(g(tp),and(not(g(p)),or(g(x),not(or(g(y),g(z)))))),
    ...store(ptr(sp,w),and(g(x),not(g(z)))),
    ...set(tp,add(g(tp),c(8))),...set(w,add(g(w),c(1))),0x0c,0,0x0b,0x0b,0x0b];
  return new Uint8Array([0,97,115,109,1,0,0,0,...sec(1,[1,0x60,7,...Array(7).fill(0x7f),0]),...sec(2,[1,...str('env'),...str('memory'),2,0,0]),...sec(3,[1,0]),...sec(7,[1,...str('dense'),0,0]),...sec(10,[1,...u(body.length),...body])]);
}
// Process the sparse and dense rows and the exact reverse traceback in
// linear memory. This avoids per-row JS calls and trace allocations.
let bitProcess;
function bitProcessBytes(){
  const u=n=>{const b=[];do{b.push((n&127)|(n>127?128:0));n>>>=7;}while(n);return b;};
  const sleb=n=>{const b=[];for(;;){const v=n&127;n>>=7;const done=(n===0&&!(v&64))||(n===-1&&(v&64));b.push(v|(done?0:128));if(done)return b;}};
  const c=n=>[0x41,...sleb(n)],g=i=>[0x20,i],set=(i,v)=>[...v,0x21,i];
  const str=s=>[s.length,...Array.from(s,c=>c.charCodeAt(0))],sec=(id,b)=>[id,...u(b.length),...b];
  const bin=(op,a,b)=>[...a,...b,op],add=(a,b)=>bin(0x6a,a,b),sub=(a,b)=>bin(0x6b,a,b),mul=(a,b)=>bin(0x6c,a,b),shl=(a,b)=>bin(0x74,a,b),shr=(a,b)=>bin(0x76,a,b),and=(a,b)=>bin(0x71,a,b),or=(a,b)=>bin(0x72,a,b),not=a=>bin(0x73,a,c(-1));
  const eq=(a,b)=>bin(0x46,a,b),ne=(a,b)=>bin(0x47,a,b),lt=(a,b)=>bin(0x48,a,b),le=(a,b)=>bin(0x4c,a,b),gt=(a,b)=>bin(0x4a,a,b),ge=(a,b)=>bin(0x4e,a,b),zero=a=>[...a,0x45];
  const load=p=>[...p,0x28,2,0],load16=p=>[...p,0x2f,1,0],load64=p=>[...p,0x29,3,0];
  const store=(p,v)=>[...p,...v,0x36,2,0],store64=(p,v)=>[...p,...v,0x37,3,0];
  const iff=(test,yes,no=[])=>[...test,0x04,0x40,...yes,...(no.length?[0x05,...no]:[]),0x0b];
  const loop=body=>[0x02,0x40,0x03,0x40,...body,0x0b,0x0b],br=i=>[0x0c,i],brif=(i,test)=>[...test,0x0d,i],ret=v=>[...v,0x0f];
  const ptr=(base,i,shift=2)=>add(g(base),shl(g(i),c(shift))),inc=(i,k=1)=>set(i,add(g(i),c(k)));
  const bitAt=(base,pos)=>load(add(g(base),shl(shr(g(pos),c(5)),c(2))));
  const bitMask=pos=>shl(c(1),and(g(pos),c(31)));
  const putBit=(base,pos,on)=>{const p=add(g(base),shl(shr(g(pos),c(5)),c(2)));return store(p,on?or(load(p),bitMask(pos)):and(load(p),not(bitMask(pos))));};
  // Find the first nonzero bit at or beyond the given start, below endWord.
  const next=[1,2,0x7f,...set(3,shr(g(1),c(5))),...iff(ge(g(3),g(2)),ret(c(-1))),
    ...set(4,and(load(ptr(0,3)),shl(c(-1),and(g(1),c(31))))),
    ...loop([...iff(g(4),ret(add(shl(g(3),c(5)),[...g(4),0x68]))),...inc(3),...brif(1,ge(g(3),g(2))),...set(4,load(ptr(0,3))),...br(0)]),...c(-1),0x0b];
  // Parameters are linear-memory addresses, except n and m.
  const [a,b,n,m,fb,pos,lo,hi,offsets,maskOff,sp,masks,trace,meta,out,i,j,id,left,right,prevRight,from,to,mp,c0,f,p,q,w,bit,dense,vert,del,ins,count,at,result,temp]=Array.from({length:38},(_,i)=>i);
  const met=k=>add(g(mp),c(k*4));
  const rowInfo=[...set(id,load16(add(g(a),shl(sub(g(i),c(1)),c(1))))),...set(left,load(ptr(lo,i))),...set(right,load(ptr(hi,i))),...set(prevRight,load(add(g(hi),shl(sub(g(i),c(1)),c(2))))),...set(from,shl(g(left),c(5))),...set(to,shl(g(right),c(5))),...set(mp,add(g(meta),mul(g(i),c(20)))),...set(dense,gt(load(ptr(fb,id)),c(1)))];
  const previousLeft=load(add(g(lo),shl(sub(g(i),c(1)),c(2))));
  const nextCall=start=>[...g(sp),...start,...g(right),0x10,1];
  const endColumn=x=>[...add(g(x),c(1)),...add(g(to),c(1)),...ge(g(x),c(0)),0x1b];
  const traceStart=add(g(trace),shl(load(ptr(offsets,i)),c(3)));
  const pushKeep=[...store(g(out),g(i)),...store(add(g(out),c(4)),g(j)),...store(add(g(out),c(8)),g(count)),...inc(out,12),...inc(result,3),...set(count,c(0))];
  const solve=[1,23,0x7f,
    ...set(i,c(1)),
    ...loop([
      ...brif(1,gt(g(i),g(n))),...rowInfo,
      ...set(c0,c(0)),
      ...iff(gt(g(left),previousLeft),[
        ...set(c0,and(eq(g(id),load16(add(g(b),shl(sub(g(from),c(1)),c(1))))),zero(and(load(add(g(sp),shl(sub(g(left),c(1)),c(2)))),c(-2147483648))))),
      ]),
      ...iff(g(dense),[
        ...iff(g(c0),store(met(1),add(g(from),c(1)))),
        ...g(sp),...add(g(masks),shl(load(ptr(maskOff,id)),c(2))),...traceStart,...shr(g(left),c(1)),...shr(g(right),c(1)),...shr(g(prevRight),c(1)),...g(c0),0x10,0,
      ],[
        ...set(f,c(-1)),
        ...iff(g(c0),[
          ...set(f,nextCall(g(from))),...store(met(0),g(f)),...store(met(1),endColumn(f)),...iff(ge(g(f),c(0)),putBit(sp,f,false)),
        ]),
        ...iff(eq(load(ptr(fb,id)),c(1)),[
          ...set(p,load(ptr(pos,id))),
          ...iff(and(and(and(ge(g(p),g(from)),lt(g(p),g(to))),le(g(p),shl(g(prevRight),c(5)))),or(zero(g(c0)),and(ge(g(f),c(0)),gt(g(p),g(f))))),[
            ...iff(zero(and(bitAt(sp,p),bitMask(p))),[
              ...set(q,nextCall(add(g(p),c(1)))),...putBit(sp,p,true),...iff(ge(g(q),c(0)),putBit(sp,q,false)),...store(met(2),g(p)),...store(met(3),g(q)),...store(met(4),endColumn(q)),
            ]),
          ]),
        ]),
      ]),
      ...inc(i),...br(0),
    ]),
    ...set(i,g(n)),...set(j,g(m)),
    ...loop([
      ...brif(1,or(zero(g(i)),zero(g(j)))),...rowInfo,
      ...iff(or(lt(g(j),g(from)),gt(g(j),g(to))),ret(c(-1))),
      ...set(w,shr(sub(g(j),c(1)),c(5))),...set(bit,shl(c(1),and(sub(g(j),c(1)),c(31)))),
      ...iff(eq(g(j),g(from)),set(vert,gt(load(met(1)),g(j))),[
        ...iff(g(dense),[
          ...set(at,add(traceStart,shl(add(sub(g(right),g(left)),sub(g(w),g(left))),c(2)))),
          ...set(vert,ne(and(load(g(at)),g(bit)),c(0))),
        ],set(vert,or(gt(load(met(1)),g(j)),and(and(ge(load(met(2)),c(0)),gt(g(j),load(met(2)))),lt(g(j),load(met(4))))))),
      ]),
      ...set(del,and(and(ge(g(j),shl(previousLeft,c(5))),le(g(j),shl(g(prevRight),c(5)))),zero(g(vert)))),
      ...set(ins,and(gt(g(j),g(from)),zero(and(load(ptr(sp,w)),g(bit))))),
      ...iff(or(g(del),g(ins)),[
        ...iff(g(count),pushKeep),
        ...iff(zero(g(del)),[...inc(j,-1),...br(2)]),
      ],[
        ...iff(or(or(ne(g(id),load16(add(g(b),shl(sub(g(j),c(1)),c(1))))),lt(sub(g(j),c(1)),shl(previousLeft,c(5)))),gt(sub(g(j),c(1)),shl(g(prevRight),c(5)))),ret(c(-1))),
        ...inc(j,-1),...inc(count),
      ]),
      ...iff(g(dense),[
        ...ptr(sp,left),...traceStart,...shl(sub(g(right),g(left)),c(2)),0xfc,0x0a,0,0,
      ],[
        ...set(p,load(met(2))),...set(q,load(met(3))),...set(f,load(met(0))),
        ...iff(ge(g(p),c(0)),putBit(sp,p,false)),...iff(ge(g(q),c(0)),putBit(sp,q,true)),...iff(ge(g(f),c(0)),putBit(sp,f,true)),
      ]),
      ...inc(i,-1),...br(0),
    ]),
    ...iff(g(count),pushKeep),...g(result),0x0b];
  const type=(params,result)=>[0x60,params,...Array(params).fill(0x7f),result?1:0,...(result?[0x7f]:[])];
  return new Uint8Array([0,97,115,109,1,0,0,0,...sec(1,[3,...type(7,false),...type(3,true),...type(15,true)]),...sec(2,[2,...str('env'),...str('memory'),2,0,0,...str('env'),...str('dense'),0,0]),...sec(3,[2,1,2]),...sec(7,[1,...str('solve'),0,2]),...sec(10,[2,...u(next.length),...next,...u(solve.length),...solve])]);
}

// Build the certified band and frequency tables in native integer loops.
// The anchor chain supplies an upper bound via a real subsequence, not
// a heuristic answer. The independent histogram + anchor-cut bound is
// valid for every shortest path, including all tie-breaking alternatives.
let bitPrep, bitMasks;
function prepBytes(){
  const u=n=>{const b=[];do{b.push((n&127)|(n>127?128:0));n>>>=7;}while(n);return b;};
  const sleb=n=>{const b=[];for(;;){const v=n&127;n>>=7;const done=(n===0&&!(v&64))||(n===-1&&(v&64));b.push(v|(done?0:128));if(done)return b;}};
  const c=n=>[0x41,...sleb(n)],g=i=>[0x20,i],set=(i,v)=>[...v,0x21,i];
  const str=s=>[s.length,...Array.from(s,c=>c.charCodeAt(0))],sec=(id,b)=>[id,...u(b.length),...b];
  const bin=(op,a,b)=>[...a,...b,op],add=(a,b)=>bin(0x6a,a,b),sub=(a,b)=>bin(0x6b,a,b),shl=(a,b)=>bin(0x74,a,b),shr=(a,b)=>bin(0x76,a,b),sar=(a,b)=>bin(0x75,a,b),and=(a,b)=>bin(0x71,a,b),or=(a,b)=>bin(0x72,a,b),not=a=>bin(0x73,a,c(-1));
  const eq=(a,b)=>bin(0x46,a,b),ne=(a,b)=>bin(0x47,a,b),lt=(a,b)=>bin(0x48,a,b),le=(a,b)=>bin(0x4c,a,b),gt=(a,b)=>bin(0x4a,a,b),ge=(a,b)=>bin(0x4e,a,b),zero=a=>[...a,0x45];
  const load=p=>[...p,0x28,2,0],load16=p=>[...p,0x2f,1,0],store=(p,v)=>[...p,...v,0x36,2,0];
  const iff=(test,yes,no=[])=>[...test,0x04,0x40,...yes,...(no.length?[0x05,...no]:[]),0x0b],select=(a,b,test)=>[...a,...b,...test,0x1b];
  const max=(a,b)=>select(a,b,gt(a,b)),min=(a,b)=>select(a,b,lt(a,b));
  const loop=body=>[0x02,0x40,0x03,0x40,...body,0x0b,0x0b],br=i=>[0x0c,i],brif=(i,test)=>[...test,0x0d,i],ret=v=>[...v,0x0f];
  const ptr=(base,i,shift=2)=>add(g(base),shl(g(i),c(shift))),inc=(i,k=1)=>set(i,add(g(i),c(k)));
  // gap(a,b,x,y,xe,ye) counts a valid local subsequence. For short
  // remaining gaps use the exact 32-bit bitset LCS update.
  const aval=(i)=>load16(ptr(0,i,1)),bval=(i)=>load16(ptr(1,i,1));
  const gap=[1,5,0x7f,
    ...loop([...brif(1,or(ge(g(2),g(4)),ge(g(3),g(5)))),...brif(1,ne(aval(2),bval(3))),...inc(2),...inc(3),...inc(6),...br(0)]),
    ...loop([...brif(1,or(ge(g(2),g(4)),ge(g(3),g(5)))),...brif(1,ne(load16(add(g(0),shl(sub(g(4),c(1)),c(1)))),load16(add(g(1),shl(sub(g(5),c(1)),c(1)))))),...inc(4,-1),...inc(5,-1),...inc(6),...br(0)]),
    ...iff(and(and(lt(g(2),g(4)),lt(g(3),g(5))),and(le(sub(g(5),g(3)),c(32)),le(sub(g(4),g(2)),c(64)))),[
      ...set(7,g(2)),...loop([...brif(1,ge(g(7),g(4))),...set(8,g(3)),...set(9,c(0)),...loop([...brif(1,ge(g(8),g(5))),...iff(eq(aval(7),bval(8)),set(9,or(g(9),shl(c(1),sub(g(8),g(3)))))),...inc(8),...br(0)]),...set(9,or(g(9),g(10))),...set(10,and(g(9),not(sub(g(9),or(shl(g(10),c(1)),c(1)))))),...inc(7),...br(0)]),...set(6,add(g(6),[...g(10),0x69])),
    ]),...g(6),0x0b];
  // prepare(a,b,n,m,size,fa,fb,pos,tails,tailA,parents,anchorA,
  // anchorB,lo,hi,offsets,maskOff,stats) -> 0 no match, 1 prepared,
  // -1 use exact wavefront fallback.
  const [a,b,n,m,size,fa,fb,pos,tails,tailA,parents,anchorA,anchorB,lo,hi,offsets,maskOff,stats,i,j,id,lower,shared,alen,v,k,l,r,mid,matches,xe,ye,upper,slack,kmin,kmax,denseWords,rank,low,high,left,right,maskWords,words,diff]=Array.from({length:45},(_,i)=>i);
  const arr=(base,i)=>load(ptr(base,i)),put=(base,i,v)=>store(ptr(base,i),v);
  const A=i=>load16(ptr(a,i,1)),B=i=>load16(ptr(b,i,1));
  const callGap=(x,y,xe,ye)=>[...g(a),...g(b),...x,...y,...xe,...ye,0x10,0];
  const prep=[1,27,0x7f,
    ...loop([...brif(1,ge(g(i),g(n))),...set(id,A(i)),...put(fa,id,add(arr(fa,id),c(1))),...inc(i),...br(0)]),
    ...loop([...brif(1,ge(g(j),g(m))),...set(id,B(j)),...iff(ge(g(id),g(size)),inc(lower),[...put(fb,id,add(arr(fb,id),c(1))),...put(pos,id,g(j))]),...inc(j),...br(0)]),
    ...set(id,c(0)),...loop([...brif(1,ge(g(id),g(size))),...set(diff,sub(arr(fa,id),arr(fb,id))),...set(lower,add(g(lower),max(g(diff),sub(c(0),g(diff))))),...iff(and(ne(arr(fa,id),c(0)),ne(arr(fb,id),c(0))),set(shared,c(1))),...inc(id),...br(0)]),
    ...iff(zero(g(shared)),ret(c(0))),
    ...set(i,c(0)),...loop([
      ...brif(1,ge(g(i),g(n))),...set(id,A(i)),
      ...iff(and(eq(arr(fa,id),c(1)),eq(arr(fb,id),c(1))),[
        ...set(v,arr(pos,id)),...set(k,g(alen)),
        ...iff(gt(g(alen),c(0)),[
          ...iff(le(g(v),load(add(g(tails),shl(sub(g(alen),c(1)),c(2))))),[
            ...set(l,c(0)),...set(r,g(alen)),...loop([...brif(1,ge(g(l),g(r))),...set(mid,shr(add(g(l),g(r)),c(1))),...iff(lt(arr(tails,mid),g(v)),set(l,add(g(mid),c(1))),set(r,g(mid))),...br(0)]),...set(k,g(l)),
          ]),
        ]),
        ...put(tails,k,g(v)),...iff(g(k),put(parents,i,load(add(g(tailA),shl(sub(g(k),c(1)),c(2))))),put(parents,i,c(-1))),...put(tailA,k,g(i)),...iff(eq(g(k),g(alen)),inc(alen)),
      ]),...inc(i),...br(0),
    ]),
    ...set(xe,g(n)),...set(ye,g(m)),...set(k,sub(g(alen),c(1))),
    ...iff(ge(g(k),c(0)),[
      ...set(i,arr(tailA,k)),...loop([...brif(1,lt(g(k),c(0))),...set(id,A(i)),...set(j,arr(pos,id)),...put(anchorA,k,g(i)),...put(anchorB,k,g(j)),
        ...set(matches,add(g(matches),add(c(1),callGap(add(g(i),c(1)),add(g(j),c(1)),g(xe),g(ye))))),...set(xe,g(i)),...set(ye,g(j)),...set(i,arr(parents,i)),...inc(k,-1),...br(0)]),
    ]),
    ...set(matches,add(g(matches),callGap(c(0),c(0),g(xe),g(ye)))),...set(upper,sub(add(g(n),g(m)),shl(g(matches),c(1)))),...set(slack,sar(sub(g(upper),g(lower)),c(1))),
    ...set(kmin,sar(sub(sub(g(n),g(m)),g(upper)),c(1))),...set(kmax,sar(add(sub(g(n),g(m)),g(upper)),c(1))),
    ...set(i,c(0)),...loop([
      ...brif(1,gt(g(i),g(n))),
      ...loop([...brif(1,ge(g(rank),g(alen))),...brif(1,ge(arr(anchorA,rank),g(i))),...inc(rank),...br(0)]),
      ...set(low,sub(g(rank),g(slack))),...set(high,add(g(rank),g(slack))),
      ...set(left,c(0)),...iff(gt(g(low),c(0)),set(left,add(load(add(g(anchorB),shl(sub(g(low),c(1)),c(2)))),c(1)))),...set(left,max(max(g(left),c(0)),sub(g(i),g(kmax)))),
      ...set(right,g(m)),...iff(lt(g(high),g(alen)),set(right,arr(anchorB,high))),...set(right,min(min(g(right),g(m)),sub(g(i),g(kmin)))),
      ...iff(gt(g(left),g(right)),ret(c(-1))),...set(left,shl(shr(g(left),c(6)),c(1))),...set(right,shl(shr(add(g(right),c(63)),c(6)),c(1))),...put(lo,i,g(left)),...put(hi,i,g(right)),
      ...iff(g(i),[
        ...iff(gt(g(left),load(add(g(hi),shl(sub(g(i),c(1)),c(2))))),ret(c(-1))),...set(id,load16(add(g(a),shl(sub(g(i),c(1)),c(1))))),...iff(gt(arr(fb,id),c(1)),[...put(offsets,i,g(denseWords)),...set(denseWords,add(g(denseWords),sub(g(right),g(left))))]),
      ]),...inc(i),...br(0),
    ]),
    ...set(words,shl(shr(add(g(m),c(63)),c(6)),c(1))),...set(id,c(0)),...loop([...brif(1,ge(g(id),g(size))),...iff(and(ne(arr(fa,id),c(0)),gt(arr(fb,id),c(1))),[...put(maskOff,id,g(maskWords)),...set(maskWords,add(g(maskWords),g(words)))],put(maskOff,id,c(-1))),...inc(id),...br(0)]),
    ...store(g(stats),g(denseWords)),...store(add(g(stats),c(4)),g(maskWords)),...c(1),0x0b];
  // masks(b,m,size,maskOff,maskPtr) fills the initially zero match masks.
  const mk=[1,4,0x7f,...loop([...brif(1,ge(g(5),g(1))),...set(6,load16(ptr(0,5,1))),...iff(lt(g(6),g(2)),[...set(7,load(ptr(3,6))),...iff(ge(g(7),c(0)),[...set(8,add(g(4),shl(add(g(7),shr(g(5),c(5))),c(2)))),...store(g(8),or(load(g(8)),shl(c(1),and(g(5),c(31)))))]),]),...inc(5),...br(0)]),0x0b];
  const type=(params,result)=>[0x60,params,...Array(params).fill(0x7f),result?1:0,...(result?[0x7f]:[])];
  return new Uint8Array([0,97,115,109,1,0,0,0,...sec(1,[3,...type(6,true),...type(18,true),...type(5,false)]),...sec(2,[1,...str('env'),...str('memory'),2,0,0]),...sec(3,[3,0,1,2]),...sec(7,[2,...str('prepare'),0,1,...str('masks'),0,2]),...sec(10,[3,...u(gap.length),...gap,...u(prep.length),...prep,...u(mk.length),...mk])]);
}
function ensureBitMemory(bytes){
  if(!bitMemory){
    bitMemory=new WebAssembly.Memory({initial:1,maximum:4096});
    denseRow=new WebAssembly.Instance(compiled('dense'),{env:{memory:bitMemory}}).exports.dense;
    bitProcess=new WebAssembly.Instance(compiled('process'),{env:{memory:bitMemory,dense:denseRow}}).exports.solve;
    const p=new WebAssembly.Instance(compiled('prep'),{env:{memory:bitMemory}}).exports;bitPrep=p.prepare;bitMasks=p.masks;
  }
  const pages=Math.ceil(bytes/65536),old=bitMemory.buffer.byteLength/65536;
  if(pages>old)bitMemory.grow(pages-old);
}
function bitsetKeeps(a,b,n,m,idLimit=n+3){
  if(!(a instanceof Uint16Array)||n+m>180000)return null;
  const size=idLimit,words=2*Math.ceil(m/64);
  let cursor=0;
  const alloc16=len=>{const p=cursor;cursor+=((len+1)&~1)*2;return p;};
  const alloc32=len=>{const p=cursor;cursor+=len*4;return p;};
  const ap=alloc16(n+1),bp=alloc16(m+1),fa=alloc32(size),fb=alloc32(size),pos=alloc32(size);
  const tails=alloc32(n),tailA=alloc32(n),parents=alloc32(n),anchorA=alloc32(n),anchorB=alloc32(n);
  const lo=alloc32(n+1),hi=alloc32(n+1),offsets=alloc32(n+1),maskOff=alloc32(size),stats=alloc32(2);
  ensureBitMemory(cursor);
  let buf=bitMemory.buffer;
  new Uint16Array(buf,ap,n+1).set(a);new Uint16Array(buf,bp,m+1).set(b);
  new Uint32Array(buf,fa,size*2).fill(0);
  const status=bitPrep(ap,bp,n,m,size,fa,fb,pos,tails,tailA,parents,anchorA,anchorB,lo,hi,offsets,maskOff,stats);
  if(status<=0)return status===0?[]:null;
  const [denseWords,maskWords]=new Uint32Array(buf,stats,2);
  if(denseWords>16000000||maskWords>8000000)return null;
  cursor=(cursor+7)&~7;
  const sp=alloc32(words),mp=alloc32(maskWords),trace=alloc32(2*denseWords),meta=alloc32(5*(n+1)),out=alloc32(3*Math.min(n,m));
  ensureBitMemory(cursor);buf=bitMemory.buffer;
  new Uint32Array(buf,sp,words+maskWords).fill(0);
  bitMasks(bp,m,size,maskOff,mp);
  new Int32Array(buf,meta,5*(n+1)).fill(-1);
  const count=bitProcess(ap,bp,n,m,fb,pos,lo,hi,offsets,maskOff,sp,mp,trace,meta,out);
  return count<0?null:new Int32Array(buf,out,count);
}

// Native line scanning and interning over UTF-16 code units. The spelling
// of a line includes its newline, if any. Hashes only locate candidates;
// exact 64-bit/16-bit comparisons establish equality on every collision.
let tokenMemory, tokenAscii, tokenWide;
function tokenBytes(wide){
  const shift=wide?1:0,unit=1<<shift,lanes=16/unit;
  const u=n=>{const b=[];do{b.push((n&127)|(n>127?128:0));n>>>=7;}while(n);return b;};
  const sleb=n=>{n=BigInt(n);const b=[];for(;;){const v=Number(n&127n);n>>=7n;const done=(n===0n&&!(v&64))||(n===-1n&&(v&64));b.push(v|(done?0:128));if(done)return b;}};
  const c=n=>[0x41,...sleb(n)],q=n=>[0x42,...sleb(n)];
  const str=s=>[s.length,...Array.from(s,c=>c.charCodeAt(0))],sec=(id,b)=>[id,...u(b.length),...b];
  const g=i=>[0x20,i],set=(i,v)=>[...v,0x21,i],bin=(op,a,b)=>[...a,...b,op];
  const add=(a,b)=>bin(0x6a,a,b),sub=(a,b)=>bin(0x6b,a,b),mul=(a,b)=>bin(0x6c,a,b),and=(a,b)=>bin(0x71,a,b),xor=(a,b)=>bin(0x73,a,b),shl=(a,b)=>bin(0x74,a,b),shr=(a,b)=>bin(0x76,a,b);
  const eq=(a,b)=>bin(0x46,a,b),ne=(a,b)=>bin(0x47,a,b),lt=(a,b)=>bin(0x48,a,b),gt=(a,b)=>bin(0x4a,a,b),ge=(a,b)=>bin(0x4e,a,b),le=(a,b)=>bin(0x4c,a,b);
  const loadChar=p=>[...p,wide?0x2f:0x2d,shift,0],load32=p=>[...p,0x28,2,0],load64=p=>[...p,0x29,0,0];
  const vload=p=>[...p,0xfd,0,0,0];
  const veq=(a,b,wide)=>[...a,...b,0xfd,...u(wide?0x2d:0x23),0xfd,...u(wide?0x84:0x64)];
  const lf=[0xfd,0x0c,...Array.from({length:16},(_,i)=>wide&&i%2?0:10)];
  const store16=(p,v)=>[...p,...v,0x3b,1,0],store32=(p,v)=>[...p,...v,0x36,2,0];
  const iff=(test,yes,no=[])=>[...test,0x04,0x40,...yes,...(no.length?[0x05,...no]:[]),0x0b];
  const loop=body=>[0x02,0x40,0x03,0x40,...body,0x0b,0x0b];
  const br=i=>[0x0c,i],brif=(i,test)=>[...test,0x0d,i],ret=v=>[...v,0x0f];
  const inc=(i,k=1)=>set(i,add(g(i),c(k)));
  const ptr=(base,i,shift)=>add(g(base),shl(g(i),c(shift)));
  // Scan sixteen bytes at once. The bitmask identifies the exact first
  // newline lane, for either ASCII or UTF-16 code units.
  const scan=[1,4,0x7f,
    ...store32(g(2),c(0)),
    ...loop([
      ...brif(1,ge(g(4),g(1))),
      ...iff(le(add(g(4),c(lanes)),g(1)),[
        ...set(7,veq(vload(ptr(0,4,shift)),lf,wide)),
        ...iff(eq(g(7),c(0)),[...inc(4,lanes),...br(2)]),
        ...set(4,add(g(4),add([...g(7),0x68],c(1)))),
      ],[
        ...iff(ne(loadChar(ptr(0,4,shift)),c(10)),[...inc(4),...br(2)]),...inc(4),
      ]),
      ...inc(5),...iff(gt(g(5),g(3)),ret(c(-1))),...store32(ptr(2,5,2),g(4)),...set(6,g(4)),...br(0),
    ]),
    ...iff(ne(g(6),g(1)),[...inc(5),...iff(gt(g(5),g(3)),ret(c(-1))),...store32(ptr(2,5,2),g(1))]),
    ...g(5),0x0b];
  // equal(ptr A, ptr B, byte count) -> 1/0.
  const equal=[0,
    ...loop([...brif(1,lt(g(2),c(16))),...iff(ne(veq(vload(g(0)),vload(g(1)),false),c(65535)),ret(c(0))),...inc(0,16),...inc(1,16),...inc(2,-16),...br(0)]),
    ...loop([...brif(1,lt(g(2),c(8))),...iff(bin(0x52,load64(g(0)),load64(g(1))),ret(c(0))),...inc(0,8),...inc(1,8),...inc(2,-8),...br(0)]),
    ...loop([...brif(1,lt(g(2),c(unit))),...iff(ne(loadChar(g(0)),loadChar(g(1))),ret(c(0))),...inc(0,unit),...inc(1,unit),...inc(2,-unit),...br(0)]),...c(1),0x0b];
  // Longest common byte prefix; SIMD compares entire unchanged spans.
  // Only complete equal lines are subsequently copied from old IDs.
  const lcp=[1,2,0x7f,
    ...loop([...brif(1,lt(sub(g(2),g(3)),c(16))),...set(4,veq(vload(add(g(0),g(3))),vload(add(g(1),g(3))),false)),...iff(ne(g(4),c(65535)),ret(add(g(3),[...xor(g(4),c(65535)),0x68]))),...inc(3,16),...br(0)]),
    ...loop([...brif(1,ge(g(3),g(2))),...iff(ne([...add(g(0),g(3)),0x2d,0,0],[...add(g(1),g(3)),0x2d,0,0]),ret(g(3))),...inc(3),...br(0)]),...g(3),0x0b];
  // intern(text, offsets, n, oldText, oldOffsets, table, mask, ids, insert, oldIds, oldN)
  const [t,o,n,at,ao,table,mask,ids,insert,oldIds,oldN,i,start,len,p,h,slot,entry,idx,oldStart,oldLen,result,cursor,span,common,probes]=Array.from({length:26},(_,i)=>i);
  // Fold byte chunks into the table index; full comparison still decides identity.
  const fold=v=>xor([...v,0xa7],[...v,...q(32),0x88,0xa7]);
  const bytes=shl(g(len),c(shift));
  const first=load64(g(p));
  const last=load64(add(g(p),sub(bytes,c(8))));
  const middle=load64(add(g(p),sub(shr(bytes,c(1)),c(4))));
  const short=bin(0x83,first,bin(0x7d,bin(0x86,q(1),[...shl(bytes,c(3)),0xad]),q(1)));

  const intern=[1,15,0x7f,
    ...loop([
      ...brif(1,ge(g(i),g(n))),
      ...set(start,load32(ptr(o,i,2))),...set(len,sub(load32(add(ptr(o,i,2),c(4))),g(start))),...set(p,ptr(t,start,shift)),
      // Resynchronize unchanged spans in one native comparison, then
      // bulk-copy IDs only for complete exactly equal lines.
      ...iff(and(eq(g(insert),c(0)),lt(g(cursor),g(oldN))),[
        ...set(oldStart,load32(ptr(ao,cursor,2))),
        ...set(oldLen,sub(load32(ptr(ao,oldN,2)),g(oldStart))),
        ...set(common,sub(load32(ptr(o,n,2)),g(start))),
        ...iff(lt(g(oldLen),g(common)),set(common,g(oldLen))),
        ...set(common,shr([...g(p),...ptr(at,oldStart,shift),...shl(g(common),c(shift)),0x10,2],c(shift))),
        ...set(span,c(0)),
        ...loop([
          ...brif(1,ge(add(g(i),g(span)),g(n))),...brif(1,ge(add(g(cursor),g(span)),g(oldN))),
          ...set(oldLen,sub(load32(add(g(o),shl(add(add(g(i),g(span)),c(1)),c(2)))),g(start))),
          ...brif(1,gt(g(oldLen),g(common))),
          ...brif(1,ne(g(oldLen),sub(load32(add(g(ao),shl(add(add(g(cursor),g(span)),c(1)),c(2)))),g(oldStart)))),
          ...inc(span),...br(0),
        ]),
        ...iff(g(span),[
          ...ptr(ids,i,1),...ptr(oldIds,cursor,1),...shl(g(span),c(1)),0xfc,0x0a,0,0,
          ...set(i,add(g(i),g(span))),...set(cursor,add(g(cursor),g(span))),...br(2),
        ]),
      ]),
      ...set(h,mul(g(len),c(0x9e3779b1|0))),
      ...iff(ge(bytes,c(8)),[
        ...set(h,xor(g(h),mul(fold(first),c(0x85ebca6b|0)))),...set(h,xor(g(h),mul(fold(last),c(0xc2b2ae35|0)))),
        ...iff(ge(bytes,c(16)),set(h,xor(g(h),mul(fold(middle),c(0x9e3779b1|0))))),
      ],set(h,xor(g(h),mul(fold(short),c(0x85ebca6b|0))))),
      ...set(h,xor(g(h),shr(g(h),c(16)))),
      ...set(slot,and(g(h),g(mask))),...set(probes,c(0)),
      ...loop([
        ...inc(probes),...iff(gt(g(probes),c(128)),ret(c(-1))),
        ...set(entry,ptr(table,slot,2)),...set(idx,load32(g(entry))),
        ...iff(eq(g(idx),c(0)),[
          ...iff(g(insert),[...set(idx,add(g(i),c(1))),...store32(g(entry),g(idx)),...set(result,add(g(idx),c(1)))],set(result,c(65533))),...br(2),
        ]),
        ...iff(c(1),[
          ...set(oldStart,load32(add(g(ao),shl(sub(g(idx),c(1)),c(2))))),...set(oldLen,sub(load32(ptr(ao,idx,2)),g(oldStart))),
          ...iff(eq(g(len),g(oldLen)),[
            ...iff([...g(p),...ptr(at,oldStart,shift),...shl(g(len),c(shift)),0x10,1],[...set(result,add(g(idx),c(1))),...br(4)]),
          ]),
        ]),
        ...set(slot,and(add(g(slot),c(1)),g(mask))),...br(0),
      ]),
      ...iff(and(eq(g(insert),c(0)),ne(g(result),c(65533))),set(cursor,g(idx))),
      ...store16(ptr(ids,i,1),g(result)),...inc(i),...br(0),
    ]),...c(0),0x0b];
  const type=(params,result)=>[0x60,params,...Array(params).fill(0x7f),result?1:0,...(result?[0x7f]:[])];
  return new Uint8Array([0,97,115,109,1,0,0,0,...sec(1,[3,...type(4,true),...type(3,true),...type(11,true)]),...sec(2,[1,...str('env'),...str('memory'),2,0,0]),...sec(3,[4,0,1,1,2]),...sec(7,[2,...str('scan'),0,0,...str('intern'),0,3]),...sec(10,[4,...u(scan.length),...scan,...u(equal.length),...equal,...u(lcp.length),...lcp,...u(intern.length),...intern])]);
}
function tokenizeLarge(oldText,newText){
  if(oldText.length+newText.length<16000||oldText.length+newText.length>16000000)return null;
  // UTF-8 length equals JS code-unit length iff every unit is ASCII.
  // Otherwise encode every UTF-16 unit, including isolated surrogates.
  const wide=Buffer.byteLength(oldText,'utf8')!==oldText.length||Buffer.byteLength(newText,'utf8')!==newText.length;
  const unit=wide?2:1,encoding=wide?'utf16le':'latin1';
  const cap=65531,align=x=>(x+7)&~7;
  const b=align(oldText.length*unit),oa=align(b+newText.length*unit),ob=oa+4*(cap+1),table=ob+4*(cap+1);
  const full=table+131072*8+4*(cap+1);
  if(!tokenMemory)tokenMemory=new WebAssembly.Memory({initial:1,maximum:1024});
  let e=wide?tokenWide:tokenAscii;
  if(!e){e=new WebAssembly.Instance(compiled(wide?'token16':'token8'),{env:{memory:tokenMemory}}).exports;if(wide)tokenWide=e;else tokenAscii=e;}
  const pages=Math.ceil(full/65536);if(pages>tokenMemory.buffer.byteLength/65536)tokenMemory.grow(pages-tokenMemory.buffer.byteLength/65536);
  const buf=tokenMemory.buffer;
  Buffer.from(buf,0,oldText.length*unit).write(oldText,0,oldText.length*unit,encoding);
  Buffer.from(buf,b,newText.length*unit).write(newText,0,newText.length*unit,encoding);
  const n=e.scan(0,oldText.length,oa,cap),m=e.scan(b,newText.length,ob,cap);
  if(n<0||m<0)return null;
  const capacity=2**Math.ceil(Math.log2(Math.max(16,n*2))),ia=table+capacity*4,ib=ia+2*(n+1);
  new Uint32Array(buf,table,capacity).fill(0);
  if(e.intern(0,oa,n,0,oa,table,capacity-1,ia,1,ia,n)<0)return null;
  if(e.intern(b,ob,m,0,oa,table,capacity-1,ib,0,ia,n)<0)return null;
  return [new Uint32Array(buf,oa,n+1),new Uint32Array(buf,ob,m+1),new Uint16Array(buf,ia,n+1),new Uint16Array(buf,ib,m+1),{b,oa,ob,full,wide,unit}];
}

// Emit the same patch directly from line offsets using native bulk copies.
// All text is copied exactly from its lossless one- or two-byte encoding.
let renderAscii,renderWide;
function renderBytes(wide){
  const unit=wide?2:1,shift=wide?1:0;
  const u=n=>{const b=[];do{b.push((n&127)|(n>127?128:0));n>>>=7;}while(n);return b;};
  const sleb=n=>{const b=[];for(;;){const v=n&127;n>>=7;const done=(n===0&&!(v&64))||(n===-1&&(v&64));b.push(v|(done?0:128));if(done)return b;}};
  const c=n=>[0x41,...sleb(n)],g=i=>[0x20,i],set=(i,v)=>[...v,0x21,i];
  const str=s=>[s.length,...Array.from(s,c=>c.charCodeAt(0))],sec=(id,b)=>[id,...u(b.length),...b];
  const bin=(op,a,b)=>[...a,...b,op],add=(a,b)=>bin(0x6a,a,b),sub=(a,b)=>bin(0x6b,a,b),mul=(a,b)=>bin(0x6c,a,b),div=(a,b)=>bin(0x6e,a,b),rem=(a,b)=>bin(0x70,a,b),shl=(a,b)=>bin(0x74,a,b),or=(a,b)=>bin(0x72,a,b),and=(a,b)=>bin(0x71,a,b);
  const eq=(a,b)=>bin(0x46,a,b),ne=(a,b)=>bin(0x47,a,b),lt=(a,b)=>bin(0x48,a,b),le=(a,b)=>bin(0x4c,a,b),gt=(a,b)=>bin(0x4a,a,b),ge=(a,b)=>bin(0x4e,a,b);
  const load=p=>[...p,0x28,2,0],store=(p,v)=>[...p,...v,0x36,2,0],char=(p,v)=>[...p,...v,wide?0x3b:0x3a,shift,0];
  const iff=(test,yes,no=[])=>[...test,0x04,0x40,...yes,...(no.length?[0x05,...no]:[]),0x0b],select=(a,b,test)=>[...a,...b,...test,0x1b];
  const max=(a,b)=>select(a,b,gt(a,b)),min=(a,b)=>select(a,b,lt(a,b));
  const loop=body=>[0x02,0x40,0x03,0x40,...body,0x0b,0x0b],br=i=>[0x0c,i],brif=(i,test)=>[...test,0x0d,i];
  const ptr=(base,i,shift=2)=>add(g(base),shl(g(i),c(shift))),inc=(i,k=1)=>set(i,add(g(i),c(k)));
  const literal=(out,s)=>[...Array.from(s,(v,i)=>char(add(g(out),c(i*unit)),c(v.charCodeAt(0)))).flat(),...inc(out,s.length*unit)];
  // number(out,value) -> new output pointer, no locale conversion.
  const num=[1,1,0x7f,...set(2,c(1)),...loop([...brif(1,lt(g(1),mul(g(2),c(10)))),...set(2,mul(g(2),c(10))),...br(0)]),...loop([...brif(1,eq(g(2),c(0))),...char(g(0),add(c(48),div(g(1),g(2)))),...inc(0,unit),...set(1,rem(g(1),g(2))),...set(2,div(g(2),c(10))),...br(0)]),...g(0),0x0b];
  // lines(op,text,offsets,start,end,total,bare,out) -> output pointer.
  const lines=[1,3,0x7f,...set(8,g(3)),...loop([
    ...brif(1,ge(g(3),g(4))),...set(9,load(ptr(2,3))),...set(10,shl(sub(load(add(ptr(2,3),c(4))),g(9)),c(shift))),...char(g(7),g(0)),...inc(7,unit),
    ...g(7),...add(g(1),shl(g(9),c(shift))),...g(10),0xfc,0x0a,0,0,...set(7,add(g(7),g(10))),...inc(3),...br(0),
  ]),...iff(and(and(g(6),lt(g(8),g(4))),eq(g(4),g(5))),literal(7,'\n%\n')),...g(7),0x0b];
  // render constructs the change gaps, computes hunk grouping, and emits
  // deletion-before-insertion. It returns the final byte offset.
  const [a,b,ao,bo,n,m,p,s,keeps,keepLen,aBare,bBare,changes,out,k,o,q,oe,qe,del,ins,deleted,inserted,cc,hunks,count,at,first,end,last,os,ns,after,newe,oldEnd,i,ci,prev]=Array.from({length:38},(_,i)=>i);
  const ch=(i,k)=>load(add(add(g(changes),shl(g(i),c(4))),c(4*k)));
  const put=(i,k,v)=>store(add(add(g(changes),shl(g(i),c(4))),c(4*k)),v);
  const number=v=>set(out,[...g(out),...v,0x10,0]);
  const writeLines=(op,text,offsets,from,to,total,bare)=>set(out,[...c(op.charCodeAt(0)),...g(text),...g(offsets),...from,...to,...g(total),...g(bare),...g(out),0x10,1]);
  const body=[1,24,0x7f,
    ...set(o,g(p)),...set(q,g(p)),...set(k,sub(g(keepLen),c(3))),
    ...loop([
      ...brif(1,lt(g(k),c(-3))),
      ...iff(lt(g(k),c(0)),[...set(oe,sub(g(n),g(s))),...set(qe,sub(g(m),g(s))),...set(count,c(0))],[...set(oe,add(g(p),load(ptr(keeps,k)))),...set(qe,add(g(p),load(add(ptr(keeps,k),c(4))))),...set(count,load(add(ptr(keeps,k),c(8))))]),
      ...set(del,sub(g(oe),g(o))),...set(ins,sub(g(qe),g(q))),
      ...iff(or(g(del),g(ins)),[...put(cc,0,g(o)),...put(cc,1,g(q)),...put(cc,2,g(del)),...put(cc,3,g(ins)),...inc(cc),...set(deleted,add(g(deleted),g(del))),...set(inserted,add(g(inserted),g(ins)))]),
      ...set(o,add(g(oe),g(count))),...set(q,add(g(qe),g(count))),...inc(k,-3),...br(0),
    ]),
    ...iff(g(cc),[...set(hunks,c(1)),...set(i,c(1)),...loop([...brif(1,ge(g(i),g(cc))),...set(prev,sub(g(i),c(1))),...iff(gt(sub(ch(i,0),add(ch(prev,0),ch(prev,2))),c(6)),inc(hunks)),...inc(i),...br(0)])]),
    ...literal(out,'makefun-diff/1 old='),...number(g(n)),...literal(out,' new='),...number(g(m)),...literal(out,' hunks='),...number(g(hunks)),...literal(out,' deleted='),...number(g(deleted)),...literal(out,' inserted='),...number(g(inserted)),...literal(out,'\n'),
    ...loop([
      ...brif(1,ge(g(first),g(cc))),...set(end,add(g(first),c(1))),
      ...loop([...brif(1,ge(g(end),g(cc))),...set(prev,sub(g(end),c(1))),...brif(1,gt(sub(ch(end,0),add(ch(prev,0),ch(prev,2))),c(6))),...inc(end),...br(0)]),
      ...set(last,sub(g(end),c(1))),...set(os,max(c(0),sub(ch(first,0),c(3)))),...set(ns,sub(ch(first,1),sub(ch(first,0),g(os)))),
      ...set(after,min(c(3),sub(sub(g(n),ch(last,0)),ch(last,2)))),...set(oldEnd,add(add(ch(last,0),ch(last,2)),g(after))),...set(newe,add(add(ch(last,1),ch(last,3)),g(after))),
      ...literal(out,'@ '),...number(add(g(os),c(1))),...literal(out,' '),...number(sub(g(oldEnd),g(os))),...literal(out,' '),...number(add(g(ns),c(1))),...literal(out,' '),...number(sub(g(newe),g(ns))),...literal(out,'\n'),
      ...set(at,g(os)),...set(i,g(first)),...loop([
        ...brif(1,ge(g(i),g(end))),...writeLines('=',a,ao,g(at),ch(i,0),n,aBare),...writeLines('-',a,ao,ch(i,0),add(ch(i,0),ch(i,2)),n,aBare),...writeLines('+',b,bo,ch(i,1),add(ch(i,1),ch(i,3)),m,bBare),...set(at,add(ch(i,0),ch(i,2))),...inc(i),...br(0),
      ]),...writeLines('=',a,ao,g(at),g(oldEnd),n,aBare),...set(first,g(end)),...br(0),
    ]),...g(out),0x0b];
  const type=(params,result)=>[0x60,params,...Array(params).fill(0x7f),result?1:0,...(result?[0x7f]:[])];
  return new Uint8Array([0,97,115,109,1,0,0,0,...sec(1,[3,...type(2,true),...type(8,true),...type(14,true)]),...sec(2,[1,...str('env'),...str('memory'),2,0,0]),...sec(3,[3,0,1,2]),...sec(7,[1,...str('render'),0,2]),...sec(10,[3,...u(num.length),...num,...u(lines.length),...lines,...u(body.length),...body])]);
}
function renderLarge(info,oldText,newText,n,m,p,s,keeps,aBare,bBare){
  const {b,oa,ob,full,wide,unit}=info;
  const kp=(full+7)&~7,cp=kp+4*keeps.length,op=cp+16*(keeps.length/3+1);
  // Each source line appears at most once in the patch. Hunk headers
  // and operation/EOF markers fit conservatively in 64 units per line.
  const bytes=op+(oldText.length+newText.length+64*(n+m+1)+128)*unit;
  if(bytes>64*1024*1024)return null;
  let f=wide?renderWide:renderAscii;
  if(!f){f=new WebAssembly.Instance(compiled(wide?'render16':'render8'),{env:{memory:tokenMemory}}).exports.render;if(wide)renderWide=f;else renderAscii=f;}
  const pages=Math.ceil(bytes/65536),old=tokenMemory.buffer.byteLength/65536;if(pages>old)tokenMemory.grow(pages-old);
  const buf=tokenMemory.buffer;
  new Int32Array(buf,kp,keeps.length).set(keeps);
  const end=f(0,b,oa,ob,n,m,p,s,kp,keeps.length,aBare?1:0,bBare?1:0,cp,op);
  return Buffer.from(buf,op,end-op).toString(wide?'utf16le':'latin1');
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
  const aEnd = n - (suffix === 0 && aBare ? 1 : 0);
  const bEnd = m - (suffix === 0 && bBare ? 1 : 0);
  let common = false;
  const ids=new Map();
  for(let i=0;i<aEnd;i++){
    const line=a[prefix+i];let id=ids.get(line);
    if(id===undefined){id=ids.size+2;ids.set(line,id);}
    aa[i]=id;
  }
  for(let i=0;i<bEnd;i++){
    const id=ids.get(b[prefix+i]);
    if(id===undefined)bb[i]=-3;else{bb[i]=id;common=true;}
  }
  // a's bare final line uses 0, b's uses 1 unless exactly equal.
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
  return bitsetKeeps(aa, bb, n, m) ?? wasmKeeps(aa, bb, n, m) ?? reverseKeeps(aa, bb, n, m);
}

function appendLines(out, op, lines, from, to, bare, source) {
  if(source!==undefined){
    for(let i=from;i<to;i++)out.push(op+source.slice(lines[i],lines[i+1]));
    if(bare&&from<to&&to===lines.length-1)out.push('\n%\n');
  }else{
    for(let i=from;i<to;i++)out.push(op+lines[i]+'\n');
    if(bare&&from<to&&to===lines.length)out.push('%\n');
  }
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

  let a,b,n,m,p=0,s=0,aBare,bBare,keeps,sourceA,sourceB;
  const tokens=tokenizeLarge(oldText,newText);
  if(tokens){
    let aa,bb;[a,b,aa,bb]=tokens;n=a.length-1;m=b.length-1;
    aBare=oldText.length>0&&!oldText.endsWith('\n');bBare=newText.length>0&&!newText.endsWith('\n');
    sourceA=oldText;sourceB=newText;
    const min=Math.min(n,m);
    while(p<min&&aa[p]===bb[p])p++;
    while(s<min-p&&aa[n-1-s]===bb[m-1-s])s++;
    const an=n-p-s,bn=m-p-s;
    if(!an||!bn)keeps=[];
    else{
      aa[n-s]=65535;bb[m-s]=65534;
      const ax=aa.subarray(p,n-s+1),bx=bb.subarray(p,m-s+1);
      if(an===1){const j=bx.indexOf(ax[0]);keeps=j<0?[]:[0,j,1];}
      else if(bn===1){const i=ax.indexOf(bx[0]);keeps=i<0?[]:[i,0,1];}
      else keeps=bitsetKeeps(ax,bx,an,bn,n+3)??wasmKeeps(ax,bx,an,bn)??reverseKeeps(ax,bx,an,bn);
    }
    const rendered=renderLarge(tokens[4],oldText,newText,n,m,p,s,keeps,aBare,bBare);
    if(rendered!==null)return rendered;
  }else{
    a=oldText.split('\n');b=newText.split('\n');
    aBare=a[a.length-1]!=='';bBare=b[b.length-1]!=='';
    if(!aBare)a.pop();if(!bBare)b.pop();n=a.length;m=b.length;
    const min=Math.min(n,m);
    while(p<min&&a[p]===b[p]&&(aBare&&p===n-1)===(bBare&&p===m-1))p++;
    while(s<min-p&&a[n-1-s]===b[m-1-s]&&(s!==0||aBare===bBare))s++;
    keeps=matchingRuns(a,b,p,s,aBare,bBare);
  }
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
      appendLines(out, '=', a, at, c.o, aBare,sourceA);
      appendLines(out, '-', a, c.o, c.o + c.del, aBare,sourceA);
      appendLines(out, '+', b, c.q, c.q + c.ins, bBare,sourceB);
      at = c.o + c.del;
    }
    appendLines(out, '=', a, at, oe, aBare,sourceA);
    first = end;
    hunks++;
  }
  out[0] = header(n, m, hunks, deleted, inserted);
  return out.join('');
}
