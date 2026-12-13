// Run with: node tests/calc.test.js   (loads calc.js as plain script)
const fs = require("fs"), vm = require("vm");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + "/../calc.js", "utf8").replace(".pragma library", ""), ctx);
const ev = (q, o) => vm.runInContext("evaluate", ctx)(q, o);
let bad = 0;
function t(q, want, o) {
    const r = ev(q, o), got = r.ok ? r.text : "ERR " + r.error;
    if (got !== want) { bad++; console.log("FAIL", JSON.stringify(q), "->", got, "want", want); }
}
t("2+2", "4"); t("2 + 3 * 4", "14"); t("(2+3)*4", "20"); t("2^10", "1024"); t("2**3**2", "512");
t("-2^2", "-4"); t("10/4", "2.5"); t("1/0", "ERR division by zero"); t("17 % 5", "2"); t("17 mod 5", "2");
t("200 + 15%", "230"); t("200 - 10%", "180"); t("15% of 80", "12"); t("50%", "0.5"); t("50% * 80", "40");
t("sqrt(144)", "12"); t("sqrt 9", "3"); t("log(100)", "2"); t("log(8, 2)", "3"); t("ln(e)", "1");
t("sin(pi/2)", "1"); t("sind(90)", "1"); t("sin(90)", "1", { degrees: true }); t("5!", "120");
t("2pi", "6.28318530718"); t("3(4+1)", "15"); t("0xff + 1", "256"); t("0b101", "5"); t("1_000 * 2", "2000");
t("max(3, 9, 4)", "9"); t("round(3.14159, 2)", "3.14"); t("gcd(12, 18)", "6");
t("5 km to mi", "3.10685596119 mi"); t("100 c to f", "212 f"); t("1 gib to mb", "1073.741824 mb"); t("2 h to min", "120 min");
t("255 to hex", "0xFF"); t("0xff to bin", "0b11111111"); t("5 kg to km", "ERR cannot convert mass to km".replace("to km", "to length"));
t("foo(2)", "ERR unknown 'foo'"); t("2 +", "ERR expression ends early"); t("(2", "ERR missing )");
t("max(1,200)", "200"); t("min(1,000, 5)", "0"); t("1,000 + 1", "1001"); t("12,345,678 / 1", "12345678");
t("sqrt(-1)", "ERR not a real number"); t("ln(-5)", "ERR not a real number");
t("ans * 2", "510", { ans: 255 });
t("0.1 + 0.2", "0.3"); t("1e3 * 2", "2000");
const lm = vm.runInContext("looksLikeMath", ctx);
if (lm("hello") || !lm("2+2") || !lm("pi")) { bad++; console.log("FAIL looksLikeMath"); }
console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
