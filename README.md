# dms-calc

A launcher calculator for [DankMaterialShell](https://github.com/AvengeMedia/DankMaterialShell). Type `=` and an expression; Enter copies the result.

<p align="center"><img src="docs/launcher.png" width="560" alt="Launcher showing 5 km to mi = 3.10685596119 mi"></p>

## Features

- **No processes while you type.** The engine is a small parser written in JavaScript (`calc.js`), with no `eval`. It works without `qalc` or any other package.
- **Percentages the way people write them:** `200 + 15%` is 230, `15% of 80` is 12, `50%` is 0.5.
- **Units:** `5 km to mi`, `100 c to f`, `1 gib to mb`, `2 h to min`. Length, mass, volume, time, data, speed, area and temperature.
- **Bases:** `255 to hex`, `0xff to bin`, and `0x`, `0b`, `0o` literals. Whole results also list their hex and binary form.
- **Functions and constants:** `sqrt`, `log(8, 2)`, `ln`, `sin`/`cos`/`tan` (radians or degrees), `fact` and `5!`, `gcd`, `lcm`, `min`, `max`, `round(x, n)`, `pi`, `e`, `tau`, `phi`.
- **Implicit multiplication:** `2pi`, `3(4+1)`.
- **History:** the last results show when you type the trigger with nothing after it. The size is a setting.
- Errors are short and plain: `division by zero`, `unknown 'foo'`, `cannot convert mass to length`.

Not included: currency conversion, because it needs a network and a rate source.

## Install

```sh
git clone https://github.com/Matnazar-Matnazarov/dms-calc ~/.config/dms/plugins/dmsCalc
dms ipc call plugin-scan scan && dms ipc call plugins enable dmsCalc
```

The trigger `=` and the other options are in **Settings → Plugins → Calc**.

## Develop

```sh
node tests/calc.test.js   # 44 cases for the parser, units and percentages
```

MIT © Matnazar Matnazarov
