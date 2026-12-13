.pragma library

// Safe calculator engine: a recursive-descent parser, no eval().
// Plain numbers, percentages ("200 + 15%", "15% of 80"), functions, constants,
// hex/bin/oct literals, unit conversion ("5 km to mi") and base conversion ("255 to hex").

var CONSTS = { pi: Math.PI, "π": Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };

function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a; }
function fact(n) {
    if (n < 0 || Math.floor(n) !== n) throw new Error("factorial needs a whole number >= 0");
    if (n > 170) return Infinity;
    var r = 1; for (var i = 2; i <= n; i++) r *= i; return r;
}

var FUNCS = {
    sin: [1, function (x) { return Math.sin(this.deg ? x * Math.PI / 180 : x); }],
    cos: [1, function (x) { return Math.cos(this.deg ? x * Math.PI / 180 : x); }],
    tan: [1, function (x) { return Math.tan(this.deg ? x * Math.PI / 180 : x); }],
    sind: [1, function (x) { return Math.sin(x * Math.PI / 180); }],
    cosd: [1, function (x) { return Math.cos(x * Math.PI / 180); }],
    tand: [1, function (x) { return Math.tan(x * Math.PI / 180); }],
    asin: [1, function (x) { var r = Math.asin(x); return this.deg ? r * 180 / Math.PI : r; }],
    acos: [1, function (x) { var r = Math.acos(x); return this.deg ? r * 180 / Math.PI : r; }],
    atan: [1, function (x) { var r = Math.atan(x); return this.deg ? r * 180 / Math.PI : r; }],
    sinh: [1, Math.sinh], cosh: [1, Math.cosh], tanh: [1, Math.tanh],
    sqrt: [1, Math.sqrt], cbrt: [1, Math.cbrt], exp: [1, Math.exp],
    ln: [1, Math.log], log10: [1, Math.log10], log2: [1, Math.log2],
    abs: [1, Math.abs], floor: [1, Math.floor], ceil: [1, Math.ceil], trunc: [1, Math.trunc],
    round: [-1, function (x, d) { var f = Math.pow(10, d || 0); return Math.round(x * f) / f; }],
    sign: [1, Math.sign], fact: [1, fact], rad: [1, function (x) { return x * Math.PI / 180; }],
    deg: [1, function (x) { return x * 180 / Math.PI; }],
    log: [-1, function (x, b) { return b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b); }],
    pow: [2, Math.pow], mod: [2, function (a, b) { return a % b; }], atan2: [2, Math.atan2],
    gcd: [2, gcd], lcm: [2, function (a, b) { return Math.abs(a * b) / gcd(a, b); }],
    min: [-2, Math.min], max: [-2, Math.max], hypot: [-2, Math.hypot]
};

// "1,000" is a thousands separator only outside brackets: in max(1,200) the comma separates arguments.
function stripThousands(s) {
    var out = "", depth = 0;
    for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (ch === "," && depth <= 0 && /\d/.test(s[i - 1] || "") && /^\d{3}(\D|$)/.test(s.slice(i + 1))) continue;
        out += ch;
    }
    return out;
}

function tokenize(src) {
    var s = stripThousands(src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"));
    var out = [], i = 0, m;
    while (i < s.length) {
        var ch = s[i];
        if (/\s/.test(ch)) { i++; continue; }
        var rest = s.slice(i);
        if ((m = /^0[xX][0-9a-fA-F_]+/.exec(rest))) { out.push({ t: "n", v: parseInt(m[0].slice(2).replace(/_/g, ""), 16) }); i += m[0].length; continue; }
        if ((m = /^0[bB][01_]+/.exec(rest))) { out.push({ t: "n", v: parseInt(m[0].slice(2).replace(/_/g, ""), 2) }); i += m[0].length; continue; }
        if ((m = /^0[oO][0-7_]+/.exec(rest))) { out.push({ t: "n", v: parseInt(m[0].slice(2).replace(/_/g, ""), 8) }); i += m[0].length; continue; }
        if ((m = /^(\d[\d_]*\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest))) { out.push({ t: "n", v: parseFloat(m[0].replace(/_/g, "")) }); i += m[0].length; continue; }
        if ((m = /^[A-Za-zπ_][A-Za-z0-9_π]*/.exec(rest))) { out.push({ t: "id", v: m[0].toLowerCase() }); i += m[0].length; continue; }
        if (ch === "*" && s[i + 1] === "*") { out.push({ t: "op", v: "^" }); i += 2; continue; }
        if ("+-*/^%(),!".indexOf(ch) >= 0) { out.push({ t: "op", v: ch }); i++; continue; }
        throw new Error("unexpected '" + ch + "'");
    }
    return out;
}

function P(v) { this.p = v; }   // a percentage literal, 15% => P(15)
function num(x) { return x instanceof P ? x.p / 100 : x; }

function parse(tokens, ctx) {
    var pos = 0;
    function peek() { return tokens[pos]; }
    function isOp(v) { var t = tokens[pos]; return t && t.t === "op" && t.v === v; }
    function isWord(v) { var t = tokens[pos]; return t && t.t === "id" && t.v === v; }
    function startsValue(t) { return t && (t.t === "n" || (t.t === "id" && t.v !== "of" && t.v !== "mod" && t.v !== "to") || (t.t === "op" && (t.v === "(" || t.v === "-" || t.v === "+"))); }

    function expr() {
        var l = term();
        for (;;) {
            if (isOp("+") || isOp("-")) {
                var op = tokens[pos++].v, r = term();
                if (r instanceof P && !(l instanceof P)) r = l * r.p / 100;   // 200 + 15% => 200 + 30
                else { l = num(l); r = num(r); }
                l = op === "+" ? l + r : l - r;
            } else return l;
        }
    }
    function term() {
        var l = unary();
        for (;;) {
            var t = peek();
            if (isOp("*") || isOp("/")) {
                var op = tokens[pos++].v, r = num(unary()); l = num(l);
                if (op === "/" && r === 0) throw new Error("division by zero");
                l = op === "*" ? l * r : l / r;
            } else if (isWord("of") && l instanceof P) {
                pos++; l = l.p / 100 * num(unary());
            } else if (isWord("mod")) {
                pos++; l = num(l) % num(unary());
            } else if (isOp("%") && startsValue(tokens[pos + 1])) {
                pos++; l = num(l) % num(unary());
            } else if (t && ((t.t === "n") || (t.t === "id" && (CONSTS[t.v] !== undefined || FUNCS[t.v])) || (t.t === "op" && t.v === "(")) && !(l instanceof P)) {
                l = num(l) * num(unary());      // implicit multiplication: 2pi, 3(4+1)
            } else return l;
        }
    }
    function unary() {
        if (isOp("-")) { pos++; var v = unary(); return v instanceof P ? new P(-v.p) : -v; }
        if (isOp("+")) { pos++; return unary(); }
        return power();
    }
    function power() {
        var b = postfix();
        if (isOp("^")) { pos++; var e = unary(); return Math.pow(num(b), num(e)); }
        return b;
    }
    function postfix() {
        var v = primary();
        for (;;) {
            if (isOp("!")) { pos++; v = fact(num(v)); }
            else if (isOp("%") && !startsValue(tokens[pos + 1])) { pos++; v = new P(num(v)); }
            else return v;
        }
    }
    function primary() {
        var t = tokens[pos++];
        if (!t) throw new Error("expression ends early");
        if (t.t === "n") return t.v;
        if (t.t === "op" && t.v === "(") {
            var v = expr();
            if (!isOp(")")) throw new Error("missing )");
            pos++; return v;
        }
        if (t.t === "id") {
            if (CONSTS[t.v] !== undefined) return CONSTS[t.v];
            if (t.v === "ans" && ctx.ans !== undefined) return ctx.ans;
            var f = FUNCS[t.v];
            if (!f) throw new Error("unknown '" + t.v + "'");
            if (!isOp("(")) { // sqrt 9
                var a = unary(); return f[1].call(ctx, num(a));
            }
            pos++;
            var args = [];
            if (!isOp(")")) { args.push(num(expr())); while (isOp(",")) { pos++; args.push(num(expr())); } }
            if (!isOp(")")) throw new Error("missing )");
            pos++;
            var need = f[0];
            if (need > 0 && args.length !== need) throw new Error(t.v + " takes " + need + " argument(s)");
            if (need < 0 && args.length < Math.min(-need, 1)) throw new Error(t.v + " needs an argument");
            return f[1].apply(ctx, args);
        }
        throw new Error("unexpected '" + t.v + "'");
    }
    var r = expr();
    if (pos < tokens.length) throw new Error("unexpected '" + tokens[pos].v + "'");
    return num(r);
}

// ── Units ──
var UNITS = {};
function addUnits(cat, base, table) {
    for (var k in table) {
        var def = table[k];
        UNITS[k] = { cat: cat, f: def[0], names: def.slice(1) };
    }
}
addUnits("length", "m", { m: [1], km: [1000], cm: [0.01], mm: [0.001], um: [1e-6], nm: [1e-9], mi: [1609.344], yd: [0.9144], ft: [0.3048], in: [0.0254], nmi: [1852] });
addUnits("mass", "kg", { kg: [1], g: [0.001], mg: [1e-6], t: [1000], lb: [0.45359237], oz: [0.028349523125], st: [6.35029318] });
addUnits("volume", "l", { l: [1], ml: [0.001], gal: [3.785411784], qt: [0.946352946], pt: [0.473176473], cup: [0.2365882365], floz: [0.0295735295625], tbsp: [0.0147867648], tsp: [0.00492892159] });
addUnits("time", "s", { s: [1], ms: [0.001], min: [60], h: [3600], d: [86400], wk: [604800], yr: [31557600] });
addUnits("data", "b", { b: [1], kb: [1000], mb: [1e6], gb: [1e9], tb: [1e12], kib: [1024], mib: [1048576], gib: [1073741824], tib: [1099511627776] });
addUnits("speed", "m/s", { "m/s": [1], "km/h": [1 / 3.6], kph: [1 / 3.6], mph: [0.44704], kn: [0.514444] });
addUnits("area", "m2", { m2: [1], km2: [1e6], cm2: [1e-4], ha: [1e4], ac: [4046.8564224], ft2: [0.09290304] });
addUnits("temp", "c", { c: [1], f: [1], k: [1] });
var ALIAS = { meter: "m", meters: "m", metre: "m", kilometer: "km", kilometers: "km", mile: "mi", miles: "mi", foot: "ft", feet: "ft", inch: "in", inches: "in",
    kilogram: "kg", kilograms: "kg", gram: "g", grams: "g", pound: "lb", pounds: "lb", lbs: "lb", ounce: "oz", ounces: "oz", liter: "l", liters: "l", litre: "l", litres: "l",
    second: "s", seconds: "s", sec: "s", minute: "min", minutes: "min", hour: "h", hours: "h", hr: "h", day: "d", days: "d", week: "wk", weeks: "wk", year: "yr", years: "yr",
    byte: "b", bytes: "b", celsius: "c", fahrenheit: "f", kelvin: "k", "°c": "c", "°f": "f", "km/hr": "km/h", sqm: "m2", "m²": "m2", "km²": "km2", acre: "ac", hectare: "ha" };
function unitKey(u) { u = u.toLowerCase(); return ALIAS[u] || u; }
function toTemp(v, from, to) {
    var c = from === "c" ? v : from === "f" ? (v - 32) * 5 / 9 : v - 273.15;
    return to === "c" ? c : to === "f" ? c * 9 / 5 + 32 : c + 273.15;
}
function convert(v, from, to) {
    var a = UNITS[from], b = UNITS[to];
    if (!a || !b) throw new Error("unknown unit '" + (!a ? from : to) + "'");
    if (a.cat !== b.cat) throw new Error("cannot convert " + a.cat + " to " + b.cat);
    if (a.cat === "temp") return toTemp(v, from, to);
    return v * a.f / b.f;
}

function fmt(x, sig) {
    if (!isFinite(x)) return String(x);
    sig = sig || 12;
    var a = Math.abs(x);
    if (a !== 0 && (a >= 1e15 || a < 1e-9)) return Number(x.toPrecision(Math.min(sig, 10))).toExponential().replace("e+", "e");
    var s = Number(x.toPrecision(sig)).toString();
    if (s.indexOf("e") >= 0) s = Number(x.toPrecision(sig)).toFixed(Math.max(0, sig - 1 - Math.floor(Math.log10(a))));
    return s;
}
function group(s) {   // 1234567.89 -> 1 234 567.89, for display only
    var p = s.split("."); if (p[0].replace("-", "").length < 5 || /e/.test(s)) return s;
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, " "); return p.join(".");
}

// evaluate(text, opts) => { ok, value, text, kind, extra:[{label,text}] } | { ok:false, error }
function evaluate(input, opts) {
    opts = opts || {};
    var ctx = { deg: opts.degrees === true, ans: opts.ans };
    var sig = opts.precision || 12;
    var q = String(input).trim();
    if (!q) return { ok: false, error: "" };
    try {
        var m = /^(.*?)\s+(?:to|in|as|->|→)\s+([A-Za-z°²/]+)$/i.exec(q);
        if (m) {
            var target = m[2].toLowerCase();
            var base = { hex: 16, bin: 2, oct: 8, dec: 10 }[target];
            if (base) {
                var n = parse(tokenize(m[1]), ctx);
                if (Math.floor(n) !== n) throw new Error("base conversion needs a whole number");
                var prefix = { 16: "0x", 2: "0b", 8: "0o", 10: "" }[base];
                var txt = (n < 0 ? "-" : "") + prefix + Math.abs(n).toString(base).toUpperCase().replace(/^(0)(X|B|O)/, "$1$2".toLowerCase());
                return { ok: true, value: n, text: txt.replace(/^(-?)0[XBO]/i, function (s) { return s.toLowerCase(); }), kind: "base", extra: [] };
            }
            var um = /^(.*?[\d)])\s*([A-Za-z°²µ/]+)$/.exec(m[1]);
            if (!um) throw new Error("write it like '5 km to mi'");
            var from = unitKey(um[2]), to = unitKey(target);
            var val = parse(tokenize(um[1]), ctx);
            var out = convert(val, from, to);
            return { ok: true, value: out, text: fmt(out, sig) + " " + target, kind: "unit", extra: [] };
        }
        var v = parse(tokenize(q), ctx);
        if (isNaN(v)) throw new Error("not a real number");
        var txt2 = fmt(v, sig), extra = [];
        if (isFinite(v) && Math.floor(v) === v && Math.abs(v) >= 10 && Math.abs(v) < 9007199254740992) {
            extra.push({ label: "hex", text: (v < 0 ? "-" : "") + "0x" + Math.abs(v).toString(16).toUpperCase() });
            extra.push({ label: "bin", text: (v < 0 ? "-" : "") + "0b" + Math.abs(v).toString(2) });
        }
        return { ok: true, value: v, text: txt2, pretty: group(txt2), kind: "number", extra: extra };
    } catch (e) {
        return { ok: false, error: String(e.message || e) };
    }
}

// Only treat the input as maths when it looks like it, so the launcher stays quiet otherwise.
function looksLikeMath(q) {
    q = String(q).trim();
    if (!q) return false;
    if (/^[A-Za-z_\s]+$/.test(q) && !CONSTS[q.toLowerCase()]) return false;
    return /[\d(]|^(pi|π|e|tau|phi)$/i.test(q);
}
