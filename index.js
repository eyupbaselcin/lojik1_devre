"use strict";
/* ================== 1. GİRİŞ AYRIŞTIRMA ================== */
function compile(src) {
    let s = src.replace(/²/g, '^2').replace(/³/g, '^3').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
    const toks = []; let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/\d/.test(c)) { let j = i; while (j < s.length && /\d/.test(s[j])) j++; toks.push({ t: 'n', v: +s.slice(i, j) }); i = j; continue; }
        const low = s.slice(i, i + 3).toLowerCase();
        if (low === 'mod') { toks.push({ t: 'op', v: '%' }); i += 3; continue; }
        if (low === 'abs') { toks.push({ t: 'abs' }); i += 3; continue; }
        if (c === 'x' || c === 'X') { toks.push({ t: 'x' }); i++; continue; }
        if (c === '(' || c === ')' || c === '|') { toks.push({ t: c }); i++; continue; }
        if ('+-*/%^'.includes(c)) { toks.push({ t: 'op', v: c }); i++; continue; }
        throw Error(`Tanınmayan karakter: "${c}"`);
    }
    let p = 0; const peek = () => toks[p], next = () => toks[p++];
    const expect = c => { const t = next(); if (!t || t.t !== c) throw Error(`"${c}" bekleniyordu`); };
    const isOp = (t, v) => t && t.t === 'op' && v.includes(t.v);
    const starts = t => t && (t.t === 'n' || t.t === 'x' || t.t === '(' || t.t === 'abs');
    function expr() { let n = term(); while (isOp(peek(), '+-')) { const o = next().v, r = term(), l = n; n = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x); } return n; }
    function term() {
        let n = unary(); for (; ;) {
            const t = peek();
            if (isOp(t, '*/%')) {
                next(); const r = unary(), l = n;
                if (t.v === '*') n = x => l(x) * r(x);
                else if (t.v === '/') n = x => { const b = r(x); if (b === 0) throw Error('Sıfıra bölme'); return Math.floor(l(x) / b); };
                else n = x => { const b = r(x); if (b === 0) throw Error('mod 0 tanımsız'); return ((l(x) % b) + b) % b; };
            } else if (starts(t)) { const r = unary(), l = n; n = x => l(x) * r(x); }
            else break;
        } return n;
    }
    function unary() { const t = peek(); if (isOp(t, '-')) { next(); const u = unary(); return x => -u(x); } if (isOp(t, '+')) { next(); return unary(); } return power(); }
    function power() { const b = primary(); if (isOp(peek(), '^')) { next(); const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
    function primary() {
        const t = next(); if (!t) throw Error('İfade eksik');
        if (t.t === 'n') return () => t.v;
        if (t.t === 'x') return x => x;
        if (t.t === '(') { const e = expr(); expect(')'); return e; }
        if (t.t === '|') { const e = expr(); expect('|'); return x => Math.abs(e(x)); }
        if (t.t === 'abs') { expect('('); const e = expr(); expect(')'); return x => Math.abs(e(x)); }
        throw Error('Beklenmeyen ifade: ' + (t.v || t.t));
    }
    const f = expr();
    if (p < toks.length) throw Error('İfadenin sonunda fazlalık var');
    return f;
}
function parseInput(raw) {
    let s = raw.trim().replace(/^\s*f\s*\(\s*x\s*\)\s*=?/i, '').trim();
    if (!s) throw Error('Bir fonksiyon ya da 8 çıkış değeri yazın.');
    if (/->|→/.test(s)) {
        const vals = Array(NROW()).fill(null);
        s.split(/[,;\n]+/).forEach(q => { const m = q.match(/(\d+)\s*(?:->|→)\s*(\d+)/); if (m && +m[1] < NROW()) vals[+m[1]] = +m[2]; });
        if (vals.some(v => v === null)) throw Error(`0–${NROW() - 1} arası her giriş için çıkış yazın (ör. 0→4, 1→3, ...)`);
        return { vals, label: vals.join(' '), kind: 'list' };
    }
    if (/^[\d\s,;]+$/.test(s)) {
        const parts = /[\s,;]/.test(s) ? s.split(/[\s,;]+/).filter(Boolean) : s.split('');
        if (parts.length !== NROW()) throw Error(`${NV} bit için x = 0…${NROW() - 1}: ${NROW()} çıkış değeri gerekli, ${parts.length} tane girildi. (${NV} bit seçili — üstten bit sayısını değiştirebilirsin.)`);
        return { vals: parts.map(Number), label: parts.join(' '), kind: 'list' };
    }
    const f = compile(s); const vals = [];
    for (let x = 0; x < NROW(); x++)vals.push(f(x));
    return { vals, label: s, kind: 'expr' };
}


/* ================== 2. SADELEŞTİRME ================== */
let NV = 2, OUT = 'led';
const NROW = () => 1 << NV;
const ALLV = ['A', 'B', 'C', 'D'];
let VN = ALLV.slice(0, NV);
const BIT = i => 1 << (NV - 1 - i);
const covers = (c, m) => (m & c.mask) === c.val;
const popc = v => { let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };
const SUP = ['⁰', '¹', '²', '³'];
function allCubes() { const r = [], N = NROW(); for (let mask = 0; mask < N; mask++)for (let val = 0; val < N; val++)if ((val & ~mask) === 0) r.push({ mask, val }); return r; }
function lits(c) { const r = []; for (let i = 0; i < NV; i++)if (c.mask & BIT(i)) r.push({ v: i, neg: !(c.val & BIT(i)) }); return r; }
function cubeStr(c) { const l = lits(c); return l.length ? l.map(q => VN[q.v] + (q.neg ? "'" : '')).join('') : '1'; }
function minCovers(on) {
    const N = NROW();
    if (on.size === 0) return [{ kind: 'const', v: 0 }];
    if (on.size === N) return [{ kind: 'const', v: 1 }];
    const valid = allCubes().filter(c => { for (let m = 0; m < N; m++)if (covers(c, m) && !on.has(m)) return false; return true; });
    const pis = valid.filter(c => !valid.some(d => d !== c && (d.mask & ~c.mask) === 0 && (c.val & d.mask) === d.val));
    const gatesOf = set => set.reduce((a, c) => a + Math.max(popc(c.mask) - 1, 0), 0) + set.length - 1;
    const litsOf = set => set.reduce((a, c) => a + popc(c.mask), 0);
    let best = [], bg = 1e9, bl = 1e9; const seen = new Set(); let calls = 0;
    (function rec(chosen, unc) {
        if (++calls > 60000) return;
        const g = gatesOf(chosen);
        if (chosen.length && g > bg) return;
        if (!unc.length) {
            const key = chosen.map(c => c.mask + ':' + c.val).sort().join('|'); if (seen.has(key)) return; seen.add(key);
            const L = litsOf(chosen);
            if (g < bg || (g === bg && L < bl)) { bg = g; bl = L; best = [chosen]; } else if (g === bg && L === bl && best.length < 6) best.push(chosen);
            return;
        }
        let mt = unc[0], cands = null;
        for (const m of unc) { const cs = pis.filter(c => covers(c, m)); if (!cands || cs.length < cands.length) { cands = cs; mt = m; } }
        cands.sort((a, b) => popc(a.mask) - popc(b.mask));
        for (const c of cands) rec([...chosen, c], unc.filter(m => !covers(c, m)));
    })([], [...on]);
    return best.map(cover => ({ kind: 'sop', cover }));
}
function xorOptions(on) {
    const r = [], N = NROW();
    for (let S = 1; S < N; S++) {
        if (popc(S) < 2) continue;
        let eq = true, neq = true;
        for (let m = 0; m < N; m++) { const p = popc(m & S) & 1, f = on.has(m) ? 1 : 0; if (p !== f) eq = false; if (p === f) neq = false; }
        const vars = VN.map((_, i) => i).filter(i => S & BIT(i));
        if (eq) r.push({ kind: 'xor', vars, inv: false });
        if (neq) r.push({ kind: 'xor', vars, inv: true });
    }
    return r;
}

/* ================== 3. KAPI AĞI (paylaşımlı) ================== */
function buildNet(choices) {
    const nodes = [], hash = new Map();
    function mk(type, ins, name) {
        const sorted = (type === 'AND' || type === 'OR' || type === 'XOR') ? [...ins].sort((a, b) => a - b) : ins;
        const key = type + ':' + sorted.join(',');
        if (hash.has(key)) return hash.get(key);
        const id = nodes.length; nodes.push({ id, type, ins: sorted, name }); hash.set(key, id); return id;
    }
    const has = (type, a, b) => hash.has(type + ':' + [a, b].sort((x, y) => x - y).join(','));
    const inp = i => mk('IN', [i], VN[i]);
    const nm = id => nodes[id].name;
    const wrapOr = id => (nodes[id].type === 'OR' || nodes[id].type === 'XOR') ? '(' + nm(id) + ')' : nm(id);
    const lit = (v, neg) => neg ? mk('NOT', [inp(v)], VN[v] + "'") : inp(v);
    const prodName = (a, b) => { const x = wrapOr(a) + wrapOr(b); if (/[+⊕(]/.test(x)) return x; return (x.match(/[A-D]'?/g) || []).sort().join(''); };
    const AND = (a, b) => mk('AND', [a, b], prodName(a, b));
    const OR = (a, b) => mk('OR', [a, b], nm(a) + ' + ' + nm(b));
    const XOR = (a, b) => mk('XOR', [a, b], nm(a) + '⊕' + nm(b));
    const litKey = q => VN[q.v] + (q.neg ? "'" : '');
    const freq = new Map();
    choices.forEach(ch => {
        if (ch.kind !== 'sop') return; ch.cover.forEach(c => {
            const L = lits(c);
            for (let i = 0; i < L.length; i++)for (let j = i + 1; j < L.length; j++) { const k = litKey(L[i]) + '|' + litKey(L[j]); freq.set(k, (freq.get(k) || 0) + (L.length === 2 ? 3 : 1)); }
        });
    });
    const termNode = new Map();
    const buildTerm = c => {
        const key = c.mask + ':' + c.val; if (termNode.has(key)) return termNode.get(key);
        const L = lits(c); let id;
        if (L.length === 1) id = lit(L[0].v, L[0].neg);
        else {
            let bi = 0, bj = 1, bs = -1;
            for (let i = 0; i < L.length; i++)for (let j = i + 1; j < L.length; j++) {
                const a = lit(L[i].v, L[i].neg), b = lit(L[j].v, L[j].neg);
                const sc = (has('AND', a, b) ? 1000 : 0) + (freq.get(litKey(L[i]) + '|' + litKey(L[j])) || 0);
                if (sc > bs) { bs = sc; bi = i; bj = j; }
            }
            id = AND(lit(L[bi].v, L[bi].neg), lit(L[bj].v, L[bj].neg));
            let rest = L.filter((_, k) => k !== bi && k !== bj).map(q => lit(q.v, q.neg));
            while (rest.length) {
                let k = rest.findIndex(r => has('AND', id, r)); if (k < 0) k = 0;
                id = AND(id, rest[k]); rest.splice(k, 1);
            }
        }
        termNode.set(key, id); return id;
    };
    for (let pass = 1; pass <= NV; pass++)choices.forEach(ch => { if (ch.kind === 'sop') ch.cover.forEach(c => { if (popc(c.mask) === pass) buildTerm(c); }); });
    const roots = choices.map(ch => {
        if (ch.kind === 'const') return { const: ch.v };
        if (ch.kind === 'xor') {
            let id = XOR(inp(ch.vars[0]), inp(ch.vars[1]));
            for (let k = 2; k < ch.vars.length; k++)id = XOR(id, inp(ch.vars[k]));
            if (ch.inv) id = mk('NOT', [id], '(' + nm(id) + ")'");
            return { id };
        }
        const ids = ch.cover.map(buildTerm);
        let id = ids[0]; for (let k = 1; k < ids.length; k++)id = OR(id, ids[k]);
        return { id };
    });
    const cnt = { NOT: 0, AND: 0, OR: 0, XOR: 0 }; nodes.forEach(n => { if (n.type in cnt) cnt[n.type]++; });
    const chips = Math.ceil(cnt.NOT / 6) + Math.ceil(cnt.AND / 4) + Math.ceil(cnt.OR / 4) + Math.ceil(cnt.XOR / 4);
    const gates = cnt.NOT + cnt.AND + cnt.OR + cnt.XOR;
    const wires = nodes.reduce((a, n) => a + (n.type === 'IN' ? 0 : n.ins.length), 0);
    return { nodes, roots, cnt, chips, gates, score: chips * 1000 + gates * 10 + wires };
}
function evalNode(nodes, id, m, memo = {}) {
    if (id in memo) return memo[id];
    const n = nodes[id]; let v;
    if (n.type === 'IN') v = (m >> (NV - 1 - n.ins[0])) & 1;
    else {
        const a = n.ins.map(i => evalNode(nodes, i, m, memo));
        v = n.type === 'NOT' ? 1 - a[0] : n.type === 'AND' ? a[0] & a[1] : n.type === 'OR' ? a[0] | a[1] : a[0] ^ a[1];
    }
    return memo[id] = v;
}

/* ================== 4. ENTEGRE / PİN ATAMA ================== */
const NOTP = [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]];
const QP = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
const FN14Q = { 1: '1A', 2: '1B', 3: '1Y', 4: '2A', 5: '2B', 6: '2Y', 7: 'GND', 8: '3Y', 9: '3A', 10: '3B', 11: '4Y', 12: '4A', 13: '4B', 14: 'Vcc' };
const FN04 = { 1: '1A', 2: '1Y', 3: '2A', 4: '2Y', 5: '3A', 6: '3Y', 7: 'GND', 8: '4Y', 9: '4A', 10: '5Y', 11: '5A', 12: '6Y', 13: '6A', 14: 'Vcc' };
const FN47 = { 1: 'B', 2: 'C', 3: 'LT', 4: 'BI/RBO', 5: 'RBI', 6: 'D', 7: 'A', 8: 'GND', 9: 'e', 10: 'd', 11: 'c', 12: 'b', 13: 'a', 14: 'g', 15: 'f', 16: 'Vcc' };
const FNDS = { 1: 'e', 2: 'd', 3: 'ort.+', 4: 'c', 5: 'dp', 6: 'b', 7: 'a', 8: 'ort.+', 9: 'f', 10: 'g' };
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'cdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcfg', 10: 'deg', 11: 'cdg', 12: 'bfg', 13: 'adfg', 14: 'defg', 15: '' };
const SEG47PIN = { a: 13, b: 12, c: 11, d: 10, e: 9, f: 15, g: 14 };
const SEGDPIN = { a: 7, b: 6, c: 4, d: 2, e: 1, f: 9, g: 10 };
const TYPEORDER = ['7404', '7486', '7408', '7432'];
const TYPENAME = { '7404': 'DEĞİL', '7408': 'VE', '7432': 'VEYA', '7486': 'XOR' };
const GT = { NOT: '7404', AND: '7408', OR: '7432', XOR: '7486' };

function outNames(nb) { return nb <= 4 ? ['W', 'X', 'Y', 'Z'].slice(4 - nb) : Array.from({ length: nb }, (_, i) => 'F' + (nb - 1 - i)); }
function makeDesign(spec) {
    const vals = spec.vals, N = NROW();
    for (const v of vals) {
        if (!Number.isFinite(v) || !Number.isInteger(v)) throw Error('Çıkışlar tam sayı olmalı (bulunan: ' + v + '). Bölme yerine mod kullanmayı deneyin.');
        if (v < 0) throw Error('Negatif çıkış (' + v + ') gösterilemez. Mutlak değer |…| kullanmayı deneyin.');
        if (OUT === '7seg' && v > 15) throw Error('Çıkış ' + v + ' > 15: tek 7447 en fazla 4 bit alır. "mod 10" ekleyin ya da çıkışı LED seçin.');
        if (OUT === 'led' && v > 255) throw Error('Çıkış ' + v + ' > 255: en fazla 8 LED destekleniyor.');
    }
    const mx = Math.max(...vals);
    let nb = Math.max(1, Math.ceil(Math.log2(mx + 1)));
    if (OUT === '7seg') nb = mx >= 8 ? 4 : 3;
    const names = outNames(nb);
    const weights = names.map((_, i) => 1 << (nb - 1 - i));
    const ons = weights.map(w => new Set([...Array(N).keys()].filter(m => vals[m] & w)));
    const opts = ons.map(on => { const o = minCovers(on); if (o[0].kind !== 'const') o.push(...xorOptions(on)); return o; });
    let best = null, bestCh = null;
    const total = opts.reduce((a, o) => a * o.length, 1);
    const lim = Math.min(total, 3000);
    for (let k = 0; k < lim; k++) {
        let r = k; const ch = opts.map(o => { const c = o[r % o.length]; r = Math.floor(r / o.length); return c; });
        const net = buildNet(ch);
        if (!best || net.score < best.score) { best = net; bestCh = ch; }
    }
    const { nodes, roots } = best;
    const chips = [];
    const alloc = (type, cap) => {
        let c = chips.find(c => c.type === type && c.used < cap);
        if (!c) { c = { type, used: 0, cap, idx: chips.filter(x => x.type === type).length + 1 }; chips.push(c); } return [c, c.used++];
    };
    for (const t of ['NOT', 'XOR', 'AND', 'OR']) nodes.filter(n => n.type === t).forEach(n => {
        const [c, u] = alloc(GT[t], t === 'NOT' ? 6 : 4); n.chip = c; n.unit = u;
        if (t === 'NOT') { n.inPins = [NOTP[u][0]]; n.outPin = NOTP[u][1]; }
        else { n.inPins = [QP[u][0], QP[u][1]]; n.outPin = QP[u][2]; }
    });
    chips.sort((a, b) => TYPEORDER.indexOf(a.type) - TYPEORDER.indexOf(b.type) || a.idx - b.idx);
    chips.forEach(c => { const n = chips.filter(x => x.type === c.type).length; c.label = c.type + (n > 1 ? ` (${c.idx})` : ''); });
    const els = [];
    const inputs = { id: 'IN', kind: 'INPUT', label: 'Girişler', w: 20 + 80 * (NV - 1) + 60 }; els.push(inputs);
    chips.forEach(c => { c.el = { id: 'U' + els.length, kind: 'CHIP', type: c.type, label: c.label, pinsN: 14, w: 160, fn: c.type === '7404' ? FN04 : FN14Q, chip: c }; els.push(c.el); });
    let dec = null, disp = null, led = null;
    if (OUT === '7seg') {
        dec = { id: 'DEC', kind: '7447', type: '7447', label: '7447', pinsN: 16, w: 180, fn: FN47 }; els.push(dec);
        disp = { id: 'DSP', kind: 'DISP', type: 'DISP', label: 'Display', pinsN: 10, w: 120, fn: FNDS }; els.push(disp);
    } else {
        led = { id: 'LED', kind: 'LED', label: 'LED', w: nb * 60 + 20, n: nb, names }; els.push(led);
    }
    const nets = new Map(), power = [];
    const net = (key, name) => { if (!nets.has(key)) nets.set(key, { key, name, pins: [], driver: null, res: false, node: null, seg: null }); return nets.get(key); };
    const P = (el, num) => ({ el, num });
    nodes.forEach(n => {
        const Nn = net('n' + n.id, n.name); Nn.node = n.id;
        Nn.driver = n.type === 'IN' ? P(inputs, 'o' + n.ins[0]) : P(n.chip.el, n.outPin);
        Nn.pins.push(Nn.driver);
    });
    nodes.forEach(n => { if (n.type !== 'IN') n.ins.forEach((src, k) => nets.get('n' + src).pins.push(P(n.chip.el, n.inPins[k]))); });
    const outInfo = [];
    const attach = (bi, pin) => {
        const r = roots[bi];
        if ('const' in r) { power.push({ pin, rail: r.const ? 'VCC' : 'GND' }); return { name: names[bi], const: r.const }; }
        const Nn = nets.get('n' + r.id); Nn.pins.push(pin);
        Nn.outNames = (Nn.outNames || []).concat(names[bi]);
        return { name: names[bi], node: r.id };
    };
    if (OUT === '7seg') {
        const decIn = [7, 1, 2, 6];
        for (let k = 0; k < 4; k++) {
            const bi = nb - 1 - k, pin = decIn[k];
            if (bi < 0) { power.push({ pin: P(dec, pin), rail: 'GND' }); outInfo.push({ pin, name: null, const: 0 }); continue; }
            outInfo.push({ pin, ...attach(bi, P(dec, pin)) });
        }
        for (const s of 'abcdefg') { const Nn = net('seg' + s, s); Nn.res = true; Nn.seg = s; Nn.driver = P(dec, SEG47PIN[s]); Nn.pins.push(Nn.driver, P(disp, SEGDPIN[s])); }
        power.push({ pin: P(dec, 16), rail: 'VCC' }, { pin: P(dec, 8), rail: 'GND' }, { pin: P(dec, 3), rail: 'VCC' }, { pin: P(dec, 4), rail: 'VCC' }, { pin: P(dec, 5), rail: 'VCC' });
        power.push({ pin: P(disp, 3), rail: 'VCC' }, { pin: P(disp, 8), rail: 'VCC' });
    } else {
        for (let bi = 0; bi < nb; bi++) {
            outInfo.push({ pin: 'i' + bi, ...attach(bi, P(led, 'i' + bi)) });
            power.push({ pin: P(led, 'k' + bi), rail: 'GND', res: true });
        }
    }
    nets.forEach(Nn => { if (Nn.outNames) Nn.name = Nn.outNames.join('=') + ' = ' + Nn.name; });
    chips.forEach(c => { power.push({ pin: P(c.el, 14), rail: 'VCC' }, { pin: P(c.el, 7), rail: 'GND' }); });
    let okAll = true;
    for (let m = 0; m < N; m++) {
        const memo = {}; let v = 0;
        for (let bi = 0; bi < nb; bi++) { const r = roots[bi]; const b = 'const' in r ? r.const : evalNode(nodes, r.id, m, memo); v |= b << (nb - 1 - bi); }
        if (v !== vals[m]) okAll = false;
    }
    return { spec, vals, nb, names, weights, ons, choices: bestCh, nodes, roots, chips, els, nets: [...nets.values()], power, dec, disp, led, inputs, outInfo, ok: okAll, cnt: best.cnt };
}

/* ================== 5. YERLEŞİM / YÖNLENDİRME ================== */
const H = 100;
function pinGeom(el, num) {
    if (el.kind === 'INPUT') { const i = +num.slice(1); return { x: el.x + 40 + i * 80, side: 'bot' }; }
    if (el.kind === 'LED') { const t = num[0], k = +num.slice(1); return { x: el.x + 40 + k * 60, side: t === 'i' ? 'top' : 'bot' }; }
    const N = el.pinsN, half = N / 2; return { x: el.x + 20 + (num <= half ? num - 1 : N - num) * 20, side: num <= half ? 'bot' : 'top' };
}
const pinX = (el, num) => pinGeom(el, num).x, pinSide = (el, num) => pinGeom(el, num).side;
function layout(D) {
    const { els, nets } = D; const idx = new Map(els.map((e, i) => [e.id, i]));
    els.forEach(e => e.lanes = []);
    nets.forEach(n => {
        n.lane = null; if (n.pins.length < 2) return;
        const sides = new Set(n.pins.map(p => pinSide(p.el, p.num)));
        if (sides.has('top') && sides.has('bot')) {
            const d = idx.get(n.driver.el.id), mx = Math.max(...n.pins.map(p => idx.get(p.el.id)));
            let g = d < mx ? d : d - 1; if (g < 0) g = 0; n.lane = { gap: g }; els[g].lanes.push(n);
        }
    });
    let x = 80;
    els.forEach((e, i) => {
        e.x = x; x += e.w; const rz = e.kind === '7447' ? 60 : 0; e.resX = x + 40;
        const base = x + 40 + rz; e.lanes.forEach((n, k) => n.lane.x = base + k * 20);
        x += i < els.length - 1 ? 40 + rz + e.lanes.length * 20 + (e.lanes.length ? 20 : 0) : 40;
    });
    const W = x + 40;
    nets.forEach(n => n.pins.forEach(p => { const g = pinGeom(p.el, p.num); p.x = g.x; p.side = g.side; }));
    D.power.forEach(pw => { const g = pinGeom(pw.pin.el, pw.pin.num); pw.pin.x = g.x; pw.pin.side = g.side; });
    const items = { top: [], bot: [] };
    nets.forEach(n => {
        n.trk = {}; if (n.pins.length < 2) return;
        for (const side of ['top', 'bot']) {
            const xs = n.pins.filter(p => p.side === side).map(p => p.x);
            if (!xs.length) continue; if (n.lane) xs.push(n.lane.x);
            if (xs.length < 2) continue;
            const it = { net: n, side, lo: Math.min(...xs), hi: Math.max(...xs), xs }; items[side].push(it); n.trk[side] = it;
        }
    });
    const assign = list => {
        list.sort((a, b) => a.lo - b.lo || (b.hi - b.lo) - (a.hi - a.lo)); const ends = [];
        list.forEach(it => { let t = ends.findIndex(e => it.lo - e >= 40); if (t < 0) { t = ends.length; ends.push(0); } ends[t] = it.hi; it.t = t; }); return ends.length;
    };
    const nT = assign(items.top), nB = assign(items.bot);
    nets.filter(n => n.trk.top || n.trk.bot).sort((a, b) => Math.min(a.trk.top ? a.trk.top.lo : 1e9, a.trk.bot ? a.trk.bot.lo : 1e9) - Math.min(b.trk.top ? b.trk.top.lo : 1e9, b.trk.bot ? b.trk.bot.lo : 1e9)).forEach((n, i) => n.ci = i);
    const needTopGnd = D.power.some(p => p.pin.side === 'top' && p.rail === 'GND');
    const railTopG = 40, railTop = 60, rowY = railTop + 60 + nT * 20, rowB = rowY + H;
    items.top.forEach(it => it.y = rowY - 40 - it.t * 20);
    items.bot.forEach(it => it.y = rowB + 40 + it.t * 20);
    const railG = rowB + 40 + nB * 20 + (D.led ? 80 : 20), railV = railG + 20;
    Object.assign(D, { W, Hh: railV + 50, rowY, rowB, railTop, railTopG, needTopGnd, railG, railV });
}

/* ================== 6. ÇİZİM ================== */
const INK = '#3a3d42', HI = '#d42a2a';
let STATE = 0, D = null, ZOOM = 1, CMODE = 'net';
const PAL = ['#1f5fbf', '#1e8f3e', '#e67e00', '#8e44ad', '#0097a7', '#a0522d', '#d81b8c', '#6b8e23', '#283593', '#c79100', '#00897b', '#5d4037', '#7b1fa2', '#ef6c00', '#2e7d32', '#3949ab', '#ad1457', '#00838f', '#827717', '#4e342e'];
function netColor(n) { return n.ci == null ? INK : PAL[n.ci % PAL.length]; }
function netLevels(m) {
    const memo = {}, lv = new Map();
    D.nets.forEach(n => {
        if (n.node != null) lv.set(n.key, evalNode(D.nodes, n.node, m, memo));
        else if (n.seg) { const on = SEG[D.vals[m]].includes(n.seg); lv.set(n.key, on ? 0 : 1); }
    });
    return lv;
}
function outBits(m) { return D.weights.map(w => D.vals[m] & w ? 1 : 0); }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function buildSVG(m, zoom) {
    const lv = netLevels(m);
    const { W, Hh, rowY, rowB, railTop, railTopG, railG, railV } = D;
    const Hs = [], Vs = [], dots = [], labels = [], extra = [];
    const byKey = new Map(D.nets.map(n => [n.key, n]));
    const col = k => CMODE === 'net' ? netColor(byKey.get(k)) : (lv.get(k) ? HI : INK);
    const wid = k => CMODE === 'net' ? (lv.get(k) ? 3 : 1.6) : 1.5;
    let glow = '';
    const rails = [{ y: railTop, txt: '+5V', c: HI }, { y: railG, txt: 'GND', c: INK }, { y: railV, txt: '+5V', c: HI }];
    if (D.needTopGnd) rails.push({ y: railTopG, txt: 'GND', c: INK });
    rails.forEach(r => Hs.push({ x1: 60, x2: W - 20, y: r.y, c: r.c, w: 1.8 }));
    D.nets.forEach(n => {
        const c = col(n.key);
        for (const side of ['top', 'bot']) {
            const it = n.trk[side]; if (!it) continue;
            Hs.push({ x1: it.lo, x2: it.hi, y: it.y, c, w: wid(n.key), hi: CMODE === 'net' && lv.get(n.key), res: n.res && side === 'top' && D.dec ? D.dec.resX : null });
            it.xs.forEach(x => { if (x > it.lo + 1 && x < it.hi - 1) dots.push({ x, y: it.y, c }); });
            labels.push({ x: it.lo + 5, y: it.y - 5, t: n.name, c: CMODE === 'net' ? c : (n.seg ? '#777' : (lv.get(n.key) ? HI : '#2b4f9a')), seg: !!n.seg, b: CMODE === 'net' && lv.get(n.key) });
        }
        n.pins.forEach(p => {
            const it = n.trk[p.side]; if (!it) return;
            const w = wid(n.key), hi = CMODE === 'net' && lv.get(n.key); if (p.side === 'top') Vs.push({ x: p.x, y1: it.y, y2: rowY, c, w, hi }); else Vs.push({ x: p.x, y1: rowB, y2: it.y, c, w, hi });
        });
        if (n.lane && n.trk.top && n.trk.bot) Vs.push({ x: n.lane.x, y1: n.trk.top.y, y2: n.trk.bot.y, c, w: wid(n.key), hi: CMODE === 'net' && lv.get(n.key) });
    });
    D.power.forEach(pw => {
        const p = pw.pin, c = pw.rail === 'VCC' ? HI : INK;
        if (p.side === 'top') { const ry = pw.rail === 'VCC' ? railTop : railTopG; Vs.push({ x: p.x, y1: ry, y2: rowY, c }); dots.push({ x: p.x, y: ry, c }); }
        else { const ry = pw.rail === 'GND' ? railG : railV; Vs.push({ x: p.x, y1: rowB, y2: ry, c, res: pw.res }); dots.push({ x: p.x, y: ry, c }); }
    });
    let wires = '';
    const hseg = (x1, x2, y, c, w, hiOn) => {
        const xs = Vs.filter(v => v.x > x1 + 2 && v.x < x2 - 2 && v.y1 < y - 1 && v.y2 > y + 1).map(v => v.x).sort((a, b) => a - b);
        let d = `M${x1} ${y}`; let last = -99;
        xs.forEach(x => { if (x - last < 12) return; d += ` L${x - 5} ${y} A5 5 0 0 1 ${x + 5} ${y}`; last = x; });
        d += ` L${x2} ${y}`;
        wires += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w || 1.5}" stroke-linecap="round"/>`;
        if (hiOn) glow += `<path d="${d}" fill="none" stroke="${c}" stroke-width="8" stroke-opacity=".18" stroke-linecap="round"/>`;
    };
    Hs.forEach(h => {
        if (h.res != null && h.res > h.x1 && h.res < h.x2) {
            hseg(h.x1, h.res - 13, h.y, h.c, h.w, h.hi); hseg(h.res + 13, h.x2, h.y, h.c, h.w, h.hi);
            extra.push(`<rect x="${h.res - 13}" y="${h.y - 5}" width="26" height="10" fill="#fcfcfa" stroke="${INK}" stroke-width="1.3"/>`);
        } else hseg(h.x1, h.x2, h.y, h.c, h.w, h.hi);
    });
    Vs.forEach(v => {
        if (v.res) {
            const ym = v.y1 + 30;
            wires += `<line x1="${v.x}" y1="${v.y1}" x2="${v.x}" y2="${ym - 13}" stroke="${v.c}" stroke-width="1.5"/><line x1="${v.x}" y1="${ym + 13}" x2="${v.x}" y2="${v.y2}" stroke="${v.c}" stroke-width="1.5"/>`;
            extra.push(`<rect x="${v.x - 5}" y="${ym - 13}" width="10" height="26" fill="#fcfcfa" stroke="${INK}" stroke-width="1.3"/><text x="${v.x + 9}" y="${ym + 4}" font-size="11" fill="#777">330Ω</text>`);
        } else {
            wires += `<line x1="${v.x}" y1="${v.y1}" x2="${v.x}" y2="${v.y2}" stroke="${v.c}" stroke-width="${v.w || 1.5}" stroke-linecap="round"/>`;
            if (v.hi) glow += `<line x1="${v.x}" y1="${v.y1}" x2="${v.x}" y2="${v.y2}" stroke="${v.c}" stroke-width="8" stroke-opacity=".18" stroke-linecap="round"/>`;
        }
    });
    dots.forEach(d => wires += `<circle cx="${d.x}" cy="${d.y}" r="3" fill="${d.c}"/>`);
    wires = glow + wires;
    const segTop = D.nets.filter(n => n.seg && n.trk.top).map(n => n.trk.top.y);
    if (D.dec && segTop.length) extra.push(`<text x="${D.dec.resX}" y="${Math.min(...segTop) - 12}" text-anchor="middle" font-size="14" fill="${INK}">7 × 330Ω</text>`);
    let parts = '';
    const bits = outBits(m);
    D.els.forEach(e => {
        if (e.kind === 'INPUT') {
            for (let i = 0; i < NV; i++) {
                const base = e.x + 40 + i * 80, on = (m >> (NV - 1 - i)) & 1;
                const color = on ? HI : '#667085';
                parts += `<text x="${base}" y="${rowY + 27}" text-anchor="middle" font-size="18" fill="${color}">${VN[i]}</text>
          <rect x="${base - 19}" y="${rowY + 37}" width="38" height="30" rx="5" fill="${on ? '#fff1f0' : '#f1f3f5'}" stroke="${color}" stroke-width="1.5"/>
          <text x="${base}" y="${rowY + 57}" text-anchor="middle" font-size="16" font-weight="700" fill="${color}">${on}</text>
          <text x="${base}" y="${rowY + 83}" text-anchor="middle" font-size="10" fill="#777">${on ? '+5V' : 'GND'}</text>
          <line x1="${base}" y1="${rowY + 67}" x2="${base}" y2="${rowB}" stroke="${INK}" stroke-width="1.5"/>
          <circle cx="${base}" cy="${rowB}" r="3.5" fill="#fff" stroke="${color}" stroke-width="1.5"/>`;
            }
            return;
        }
        if (e.kind === 'LED') {
            for (let k = 0; k < e.n; k++) {
                const x = e.x + 40 + k * 60, on = bits[k];
                const ty = rowY + 38, by = rowY + 62;
                parts += `<line x1="${x}" y1="${rowY}" x2="${x}" y2="${ty}" stroke="${INK}" stroke-width="1.5"/>
          <line x1="${x}" y1="${by}" x2="${x}" y2="${rowB}" stroke="${INK}" stroke-width="1.5"/>
          ${on ? `<circle cx="${x}" cy="${(ty + by) / 2}" r="20" fill="${HI}" opacity=".18"/>` : ''}
          <path d="M${x - 11} ${ty} L${x + 11} ${ty} L${x} ${by} Z" fill="${on ? HI : '#fcfcfa'}" stroke="${INK}" stroke-width="1.5"/>
          <line x1="${x - 11}" y1="${by}" x2="${x + 11}" y2="${by}" stroke="${INK}" stroke-width="1.8"/>
          <path d="M${x + 14} ${ty + 8} l8 -6 M${x + 17} ${ty + 15} l8 -6" stroke="${on ? HI : '#999'}" stroke-width="1.2"/>
          <circle cx="${x}" cy="${rowY}" r="3.5" fill="#fff" stroke="${INK}" stroke-width="1.3"/>
          <circle cx="${x}" cy="${rowB}" r="3.5" fill="#fff" stroke="${INK}" stroke-width="1.3"/>
          <text x="${x - 14}" y="${rowY + 24}" text-anchor="end" font-size="18" fill="${on ? HI : '#2b4f9a'}">${esc(e.names[k])}</text>
          <text x="${x + 5}" y="${rowY + 14}" font-size="10" fill="#888">+</text><text x="${x + 5}" y="${rowB - 6}" font-size="10" fill="#888">−</text>`;
            }
            return;
        }
        const x = e.x, w = e.w;
        parts += `<rect x="${x}" y="${rowY}" width="${w}" height="${H}" rx="2" fill="#fcfcfaee" stroke="${INK}" stroke-width="1.7"/>
      <path d="M${x} ${rowY + H / 2 - 8} A8 8 0 0 1 ${x} ${rowY + H / 2 + 8}" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
        const half = e.pinsN / 2;
        for (let num = 1; num <= e.pinsN; num++) {
            const px = pinX(e, num), top = num > half, py = top ? rowY : rowB;
            parts += `<circle cx="${px}" cy="${py}" r="3.5" fill="#fff" stroke="${pinUsed(e, num) ? INK : '#aaa'}" stroke-width="1.3"/>`;
            parts += `<text x="${px}" y="${top ? py + 14 : py - 6}" text-anchor="middle" font-size="10.5" fill="#666">${num}</text>`;
            const fn = (e.kind === '7447' && num === 4) ? 'BI' : e.fn[num];
            parts += `<text x="${px}" y="${top ? py + 25 : py - 17}" text-anchor="middle" font-size="${e.kind === 'CHIP' ? 9 : 10}" fill="${e.kind === 'CHIP' ? '#9aa' : '#2b4f9a'}">${esc(fn)}</text>`;
        }
        if (e.kind === 'DISP') {
            const cx = x + w / 2, y0 = rowY + 32, y2 = rowY + H - 32, ym = (y0 + y2) / 2, x0 = cx - 11, x1 = cx + 11;
            const segs = { a: [x0, y0, x1, y0], b: [x1, y0, x1, ym], c: [x1, ym, x1, y2], d: [x0, y2, x1, y2], e: [x0, ym, x0, y2], f: [x0, y0, x0, ym], g: [x0, ym, x1, ym] };
            const on = SEG[D.vals[m]];
            parts += `<g transform="skewX(-6) translate(${(rowY + H / 2) * Math.tan(6 * Math.PI / 180)} 0)">`;
            for (const s in segs) { const [a, b, c2, d2] = segs[s]; parts += `<line x1="${a}" y1="${b}" x2="${c2}" y2="${d2}" stroke="${on.includes(s) ? HI : '#e3e3e3'}" stroke-width="4.5" stroke-linecap="round"/>`; }
            parts += '</g>';
        } else {
            parts += `<text x="${x + w / 2}" y="${rowY + H / 2 + 7}" text-anchor="middle" font-size="22" fill="${INK}" letter-spacing="2">${esc(e.label)}</text>`;
            const sub = e.kind === '7447' ? 'BCD → 7 segment' : TYPENAME[e.type];
            parts += `<text x="${x + w / 2}" y="${rowY + H / 2 + 20}" text-anchor="middle" font-size="11" fill="#888">${sub}</text>`;
        }
    });
    if (D.dec) D.outInfo.forEach(o => {
        const px = pinX(D.dec, o.pin);
        const t = o.name ? (o.const != null ? `${o.name}=${o.const}` : o.name) : '0';
        parts += `<text x="${px + 4}" y="${rowB + 16}" font-size="12" fill="${HI}">${t}</text>`;
    });
    let lab = '';
    labels.forEach(l => lab += `<text x="${l.x}" y="${l.y}" font-size="${l.seg ? 12 : 14}" font-weight="${l.b ? 700 : 400}" fill="${l.c}" paint-order="stroke" stroke="#fcfcfa" stroke-width="3">${esc(l.t)}</text>`);
    rails.forEach(r => lab += `<text x="8" y="${r.y + 4}" font-size="13" fill="${r.c}">${r.txt}</text>`);
    return `<svg id="sv" xmlns="http://www.w3.org/2000/svg" width="${W * zoom}" height="${Hh * zoom}" viewBox="0 0 ${W} ${Hh}" font-family="Patrick Hand, Kalam, Comic Sans MS, cursive">
    <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0 L0 0 0 20" fill="none" stroke="#dde2e8" stroke-width="1"/></pattern></defs>
    <rect width="${W}" height="${Hh}" fill="#fcfcfa"/><rect width="${W}" height="${Hh}" fill="url(#grid)"/>
    <g>${wires}${extra.join('')}${parts}</g>${lab}
  </svg>`;
}
function renderDiagram() {
    document.getElementById('diag').innerHTML = buildSVG(STATE, ZOOM);
}
function pinUsed(e, num) {
    return D.nets.some(n => n.pins.length > 1 && n.pins.some(p => p.el === e && p.num === num)) || D.power.some(p => p.pin.el === e && p.pin.num === num);
}

/* ================== 7. SAYFA BÖLÜMLERİ ================== */
function eqStr(ch) {
    if (ch.kind === 'const') return ch.v ? '1 (+5V)' : '0 (GND)';
    if (ch.kind === 'xor') { const s = ch.vars.map(v => VN[v]).join(' ⊕ '); return ch.inv ? `(${s})'` : s; }
    return ch.cover.map(cubeStr).join(' + ');
}
const KCOL = ['#1f5fbf', '#c0392b', '#1e8449', '#8e44ad', '#d35400', '#117a8b', '#b7950b', '#5d6d7e'];
const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
function runs(idx, L) {
    const s = [...idx].sort((a, b) => a - b), r = [];
    s.forEach(i => { const l = r[r.length - 1]; if (l && l[1] === i - 1) l[1] = i; else r.push([i, i]); });
    if (r.length === 2 && r[0][0] === 0 && r[1][1] === L - 1) return r.map((q, k) => ({ a: q[0], b: q[1], open: k === 0 ? 'lo' : 'hi' }));
    return r.map(q => ({ a: q[0], b: q[1], open: null }));
}
function kmapSVG(bi) {
    const on = D.ons[bi], ch = D.choices[bi], name = D.names[bi];
    const nr = NV === 4 ? 2 : 1, nc = NV - nr;
    const rv = VN.slice(0, nr).join(''), cv = VN.slice(nr).join('');
    const RO = GRAY[nr], CO = GRAY[nc], cw = 42, chh = 32, x0 = 64, y0 = 48;
    const Wd = x0 + CO.length * cw + 20, Hd = y0 + RO.length * chh + 16;
    const code = (v, n) => v.toString(2).padStart(n, '0');
    let s = `<svg class="kmap" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}">
   <text x="4" y="20" font-size="22" fill="#1f4fa8">${esc(name)}</text>
   <text x="46" y="24" font-size="16" fill="#555">${cv}</text><text x="${x0 - 40}" y="44" font-size="16" fill="#555">${rv}</text>
   <line x1="${x0 - 40}" y1="24" x2="${x0 - 2}" y2="${y0 - 2}" stroke="#666"/>`;
    CO.forEach((c, k) => s += `<text x="${x0 + k * cw + cw / 2}" y="${y0 - 6}" text-anchor="middle" font-size="14" fill="#777">${code(c, nc)}</text>`);
    RO.forEach((r, a) => {
        s += `<text x="${x0 - 14}" y="${y0 + a * chh + 22}" text-anchor="middle" font-size="14" fill="#777">${code(r, nr)}</text>`;
        CO.forEach((c, k) => { const mm = (r << nc) | c; s += `<text x="${x0 + k * cw + cw / 2}" y="${y0 + a * chh + 22}" text-anchor="middle" font-size="18" fill="${on.has(mm) ? '#222' : '#aaa'}">${on.has(mm) ? 1 : 0}</text>`; });
    });
    s += `<rect x="${x0}" y="${y0}" width="${cw * CO.length}" height="${chh * RO.length}" fill="none" stroke="#555" stroke-width="1.4"/>`;
    if (ch.kind === 'sop') ch.cover.forEach((c, gi) => {
        const mr = (c.mask >> nc) & ((1 << nr) - 1), vr = (c.val >> nc) & ((1 << nr) - 1), mc = c.mask & ((1 << nc) - 1), vc = c.val & ((1 << nc) - 1);
        const rows = RO.map((r, i) => (r & mr) === vr ? i : -1).filter(i => i >= 0);
        const cols = CO.map((q, i) => (q & mc) === vc ? i : -1).filter(i => i >= 0);
        const ins = 3 + (gi % 3) * 2, col = KCOL[gi % KCOL.length];
        for (const R of runs(rows, RO.length)) for (const C of runs(cols, CO.length)) {
            let xa = x0 + C.a * cw + ins, xb = x0 + (C.b + 1) * cw - ins, ya = y0 + R.a * chh + ins, yb = y0 + (R.b + 1) * chh - ins;
            if (C.open === 'lo') xa = x0 - 12; if (C.open === 'hi') xb = x0 + CO.length * cw + 12;
            if (R.open === 'lo') ya = y0 - 12; if (R.open === 'hi') yb = y0 + RO.length * chh + 12;
            s += `<rect x="${xa}" y="${ya}" width="${xb - xa}" height="${yb - ya}" rx="11" fill="none" stroke="${col}" stroke-width="1.8"/>`;
        }
    });
    return s + '</svg>';
}
function renderSheet1() {
    const v = D.vals;
    let t = `<table class="tt"><tr>${VN.map(n => `<th>${n}</th>`).join('')}<th class="sep dec">x</th><th>f(x)</th>`;
    D.names.forEach((n, i) => t += `<th class="${i === 0 ? 'sep' : ''}">${n}</th>`);
    t += '</tr>';
    for (let m = 0; m < NROW(); m++) {
        t += `<tr data-m="${m}">${VN.map((_, i) => `<td>${(m >> (NV - 1 - i)) & 1}</td>`).join('')}<td class="sep dec">${m}</td><td>${v[m]}</td>`;
        D.weights.forEach((w, i) => t += `<td class="${i === 0 ? 'sep' : ''}">${v[m] & w ? 1 : 0}</td>`);
        t += '</tr>';
    }
    t += '</table>';
    t += D.dec ? `<div class="hand" style="font-size:19px;margin-top:8px">7447 girişleri: <b>${D.nb === 4 ? 'D C B A ← W X Y Z' : 'D C B A ← 0 X Y Z'}</b><br><span style="color:#888">(A = en düşük değerlikli bit)</span></div>`
        : `<div class="hand" style="font-size:19px;margin-top:8px">LED'ler (soldan sağa): <b>${D.names.join(' ')}</b><br><span style="color:#888">(${D.names[0]} = en yüksek değerlikli bit)</span></div>`;
    document.getElementById('tt').innerHTML = t;
    let k = ''; D.names.forEach((_, bi) => {
        const ch = D.choices[bi]; let side = '';
        if (ch.kind === 'sop') side = ch.cover.map((c, gi) => `<div style="color:${KCOL[gi % KCOL.length]}">→ ${cubeStr(c)}</div>`).join('');
        else if (ch.kind === 'xor') side = `<div style="color:#8e44ad">dama tahtası deseni → ${ch.inv ? 'XNOR' : 'XOR'}</div>`;
        else side = `<div style="color:#888">sabit ${ch.v}</div>`;
        k += `<div style="display:flex;gap:6px;align-items:center">${kmapSVG(bi)}<div class="hand" style="font-size:18px">${side}</div></div>`;
    });
    document.getElementById('kmaps').innerHTML = k;
    let e = ''; D.names.forEach((n, bi) => e += `<div><span class="lbl">${n}</span> = ${esc(eqStr(D.choices[bi]))}</div>`);
    document.getElementById('eqs').innerHTML = e;
}
function taskText() {
    const types = [...new Set(D.chips.map(c => c.type))];
    if (D.dec) types.push('7447');
    const list = types.length ? types.join(', ') + ' entegreleri ile' : '(kapı gerekmeden)';
    const where = D.dec ? "seven segment display'de" : `${D.nb} adet LED ile`;
    return D.spec.kind === 'expr'
        ? `→ x ${NV} bitlik sayı olmak üzere f(x) = ${esc(D.spec.label)} sonucunu ${where} gösteren devreyi ${list} yapınız.`
        : `→ ${NV} bit kullanarak sırasıyla ${esc(D.spec.label)} çıkışlarını veren ve sonucu ${where} gösteren devreyi ${list} yapınız.`;
}
function matsHTML() {
    const cnt = {}; D.chips.forEach(c => cnt[c.type] = (cnt[c.type] || 0) + 1);
    let mats = '<b>Kullanılan Malzemeler</b><ul>';
    for (const t of TYPEORDER) if (cnt[t]) mats += `<li>${cnt[t]} adet ${t} (${TYPENAME[t]} entegresi)</li>`;
    if (D.dec) mats += `<li>1 adet 7447 seven segment sürücü entegresi</li><li>1 adet seven segment display (ortak anot)</li><li>7 adet 330Ω (veya 1K) direnç</li>`;
    else mats += `<li>${D.nb} adet LED</li><li>${D.nb} adet 330Ω (veya 1K) direnç</li>`;
    mats += `<li>${NV} adet giriş bağlantı ucu (A/B)</li><li>1 adet board + 5V adaptör</li><li>yeterli miktarda atlama teli</li></ul>`;
    return mats;
}
function renderSheet2Head() {
    document.getElementById('task').innerHTML = taskText();
    document.getElementById('mats').innerHTML = matsHTML();
    document.getElementById('togs').innerHTML = VN.map((n, i) => `<button class="tog" data-i="${i}">${n} = 0</button>`).join(' ');
    document.querySelectorAll('#togs .tog').forEach(b => b.addEventListener('click', () => toggle(+b.dataset.i)));
}
function elName(el, num) {
    if (el.kind === 'INPUT') return `Giriş ${VN[+num.slice(1)]}`;
    if (el.kind === 'DISP') return `Display p${num}`;
    if (el.kind === 'LED') return `LED ${D.names[+num.slice(1)]} ${num[0] === 'i' ? '+ (uzun bacak)' : '−'}`;
    return `${el.label} p${num}`;
}
function renderSheet3() {
    document.getElementById('verify').innerHTML = D.ok ? `<span class="badge">✓ Kapı ağı ${NROW()} girişin hepsinde tabloyla aynı sonucu veriyor</span>` : `<span class="badge bad">✗ Doğrulama başarısız</span>`;
    let g = '';
    D.nodes.filter(n => n.type !== 'IN').forEach(n => {
        const ins = n.ins.map((s, k) => `${esc(D.nodes[s].name)} → p${n.inPins[k]}`).join(', ');
        g += `<div>${esc(n.chip.label)} ${TYPENAME[n.chip.type]}: ${ins} ⇒ p${n.outPin} = <b>${esc(n.name)}</b></div>`;
    });
    document.getElementById('gates').innerHTML = g || '<div>Kapı gerekmiyor — çıkışlar doğrudan girişlerden/beslemeden geliyor.</div>';
    const conn = new Map(), key = (el, num) => el.id + ':' + num;
    D.nets.forEach(n => {
        if (n.pins.length < 2) return; n.pins.forEach(p => {
            const others = n.pins.filter(q => q !== p).map(q => elName(q.el, q.num));
            conn.set(key(p.el, p.num), `<span class="sw8" style="background:${netColor(n)}"></span><b style="color:${netColor(n)}">${esc(n.name)}</b>${n.res ? ' (330Ω üzerinden)' : ''} → ${others.join(', ')}`);
        });
    });
    D.power.forEach(pw => conn.set(key(pw.pin.el, pw.pin.num), (pw.res ? '330Ω üzerinden ' : '') + (pw.rail === 'VCC' ? '<span class="pw">+5V</span>' : '<span class="gnd">GND</span>')));
    let h = `<div class="pl"><h3>Girişler</h3><table>${VN.map((n, i) => `<tr><td>${n}</td><td>Giriş ucu</td><td>${conn.get(key(D.inputs, 'o' + i)) || '<span class="nc">boş</span>'}</td></tr>`).join('')}</table></div>`;
    D.els.forEach(e => {
        if (e.kind === 'INPUT') return;
        if (e.kind === 'LED') {
            const rows = D.names.map((n, k) => `<tr><td>${n}</td><td>+ anot</td><td>${conn.get(key(e, 'i' + k)) || '<span class="nc">boş</span>'}</td></tr><tr><td></td><td>− katot</td><td>${conn.get(key(e, 'k' + k))}</td></tr>`).join('');
            h += `<div class="pl"><h3>LED'ler</h3><table>${rows}</table></div>`; return;
        }
        let rows = ''; for (let n = 1; n <= e.pinsN; n++)rows += `<tr><td>${n}</td><td>${esc(e.fn[n])}</td><td>${conn.get(key(e, n)) || '<span class="nc">boş</span>'}</td></tr>`;
        h += `<div class="pl"><h3>${esc(e.kind === 'DISP' ? 'Seven Segment (ortak anot)' : e.label)}</h3><table>${rows}</table></div>`;
    });
    document.getElementById('pins').innerHTML = h;
    const notes = ['Bütün mantık entegrelerinde: 14 numaralı pin → +5V, 7 numaralı pin → GND.',
        `Anahtarsız devre: ${VN.join(', ')} girişlerini jumper kabloyla +5V (1) veya GND (0) seviyesine bağla. Simülasyonda üstteki giriş düğmelerini kullan.`];
    if (D.dec) {
        const nm = k => D.nb - 1 - k >= 0 ? D.names[D.nb - 1 - k] : 'GND (0)';
        notes.push(`7447: 16 → +5V, 8 → GND. Girişler: A(p7) ← ${nm(0)}, B(p1) ← ${nm(1)}, C(p2) ← ${nm(2)}, D(p6) ← ${nm(3)}.`,
            '7447 a–g çıkışlarını display\'in aynı harfli bacaklarına 330Ω direnç üzerinden bağla. Display ortak anot: 3 ve 8 numaralı bacaklar +5V.',
            '7447 LT (p3), BI/RBO (p4), RBI (p5) +5V\'a bağlandı (boş bırakılsa da TTL\'de 1 sayılır).',
            '7447 kendine özgü şekiller gösterir: 6 üst çizgisiz, 9 alt çizgisiz görünür. 10–15 değerleri rakam değil, garip semboller çıkar.');
    } else {
        notes.push('LED\'in uzun bacağı (+, anot) çıkışa; kısa bacağı (−, katot) 330Ω direnç üzerinden GND\'ye (board\'daki mavi hat).',
            'LED yanıyorsa o bit 1, sönükse 0. Soldaki LED en yüksek değerlikli bit.');
        if (D.roots.some(r => 'const' in r)) notes.push('Sabit 1 olan çıkışın LED\'i doğrudan +5V\'a, sabit 0 olanınki GND\'ye bağlanır (hep yanık / hep sönük).');
    }
    notes.push('Kullanılmayan kapı girişleri boş kalabilir; istersen GND\'ye bağla.');
    if (D.chips.some(c => c.type === '7486')) notes.push('XNOR = XOR çıkışı + 7404 DEĞİL kapısı.');
    notes.push('Not: 7402 bir NOR (VEYA-DEĞİL) entegresidir; DEĞİL entegresi 7404\'tür. Föylerde 7402 olmadığı için kullanılmadı.');
    document.getElementById('notes').innerHTML = notes.map(n => `<li>${n}</li>`).join('');
}
function renderSim() {
    const m = STATE;
    document.querySelectorAll('#togs .tog').forEach(b => { const i = +b.dataset.i, on = (m >> (NV - 1 - i)) & 1; b.textContent = `${VN[i]} = ${on}`; b.classList.toggle('on', !!on); });
    document.getElementById('simout').innerHTML = `x = ${m} → f(x) = <b style="color:${HI}">${D.vals[m]}</b> &nbsp;(${D.names.join('')} = ${outBits(m).join('')})`;
    document.querySelectorAll('#tt tr[data-m]').forEach(r => r.classList.toggle('cur', +r.dataset.m === m));
    renderDiagram();
}
function toggle(i) { STATE ^= 1 << (NV - 1 - i); renderSim(); }

/* ================== 8. ANA AKIŞ ================== */
function msg(html) { document.getElementById('msg').innerHTML = html; }
function setSeg(sel, attr, val) {
    const select = document.querySelector(sel + ' select');
    if (select) { select.value = String(val); return; }
    document.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset[attr] === String(val)));
}
function design() {
    const raw = document.getElementById('expr').value;
    VN = ALLV.slice(0, NV);
    try {
        const spec = parseInput(raw);
        D = makeDesign(spec);
        if (STATE >= NROW()) STATE = 0;
        layout(D);
        renderSheet1(); renderSheet2Head(); renderSheet3(); renderSim();
        const c = D.cnt, warns = [];
        if (D.dec && D.vals.some(v => v > 9)) warns.push('Bazı çıkışlar 9\'dan büyük: 7447 bunları rakam olarak göstermez.');
        msg(`<span class="ok">✓ ${NV} bit → ${OUT === '7seg' ? '7447 + seven segment' : D.nb + ' LED'} · ${D.vals.join(' ')} · ${D.chips.length} mantık entegresi (${c.NOT} DEĞİL, ${c.AND} VE, ${c.OR} VEYA${c.XOR ? `, ${c.XOR} XOR` : ''})</span>` + (warns.length ? ` <span class="warn">⚠ ${warns.join(' ')}</span>` : ''));
    } catch (e) { msg(`<span class="err">✗ ${esc(e.message)}</span>`); }
}
document.getElementById('f').addEventListener('submit', e => { e.preventDefault(); design(); });
document.getElementById('bits').addEventListener('change', e => { NV = +e.target.value; STATE = 0; design(); });
document.getElementById('out').addEventListener('change', e => { OUT = e.target.value; design(); });
document.querySelectorAll('#bitsSel button').forEach(b => b.addEventListener('click', () => { NV = +b.dataset.bits; setSeg('#bitsSel', 'bits', NV); STATE = 0; design(); }));
document.querySelectorAll('#outSel button').forEach(b => b.addEventListener('click', () => { OUT = b.dataset.out; setSeg('#outSel', 'out', OUT); design(); }));
document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('expr').value = b.dataset.ex;
    NV = +b.dataset.b; setSeg('#bitsSel', 'bits', NV);
    OUT = b.dataset.o || '7seg'; setSeg('#outSel', 'out', OUT);
    STATE = 0; design();
}));
document.querySelectorAll('#colSel button').forEach(b => b.addEventListener('click', () => {
    CMODE = b.dataset.c; setSeg('#colSel', 'c', CMODE);
    document.getElementById('legend').textContent = CMODE === 'net' ? 'her tel kendi renginde · kalın + parlak tel = lojik 1 (5V)' : 'kırmızı tel = lojik 1 (5V), gri = 0'; if (D) renderDiagram();
}));
document.getElementById('zoom').addEventListener('input', e => { ZOOM = +e.target.value; if (D) renderDiagram(); });
let timer = null;
document.getElementById('auto').addEventListener('click', e => {
    if (timer) { clearInterval(timer); timer = null; e.target.textContent = '▶ sırayla say'; return; }
    e.target.textContent = '■ durdur'; STATE = 0; if (D) renderSim();
    timer = setInterval(() => { if (!D) return; STATE = (STATE + 1) % NROW(); renderSim(); }, 1100);
});
design();