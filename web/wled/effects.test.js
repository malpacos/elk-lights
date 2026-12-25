const test = require("node:test");
const assert = require("node:assert");
const P = require("../protocol.js");
const { PALETTES, sample, resolve } = require("./palettes.js");
const { catalogue, pickLight, Pattern, TICK, MIN_FLASH } = require("./effects.js");

const colors = [[255, 160, 0], [0, 0, 255], [0, 255, 0]];
const playable = [...catalogue.values()].filter((effect) => effect.fit !== "none");
const run = (fx, settings, seconds, random) => {
  const pattern = new Pattern(random);
  return Array.from({ length: (seconds * 1000) / TICK }, () => pattern.next({ fx, sx: 128, ix: 128, colors, stops: null, ...settings }, TICK));
};

test("every effect can be played or says why not", () => {
  for (const effect of catalogue.values()) {
    if (effect.fit === "none") assert.ok(effect.reason, effect.name);
    else assert.ok(PALETTES[effect.pal] && effect.play, effect.name);
  }
});

test("every light effect picks an existing effect for any palette", () => {
  for (const effect of playable.filter((e) => e.play === "light")) {
    for (const { id } of PALETTES) {
      const stops = resolve(id, colors, effect.fallback, colors) ?? [colors[0]];
      for (const reverse of [false, true]) {
        for (const ground of [null, [0, 0, 0], [255, 255, 255]]) P.effect(pickLight(effect.family, stops, ground, reverse).id, 50);
      }
    }
  }
});

test("the nearest light effect has the expected colour and direction", () => {
  const name = (...args) => pickLight(...args).name;
  assert.strictEqual(name("tail", [[255, 20, 0]], null, false), "Red Tail");
  assert.strictEqual(name("tail", [[0, 0, 90]], null, true), "Blue Tail Back");
  assert.strictEqual(name("tail", PALETTES[11].stops, null, false), "7-Color Tail");
  assert.strictEqual(name("open", [[255, 0, 0], [0, 255, 0], [0, 0, 255]], null, false), "R-G-B Open");
  assert.strictEqual(name("dot", [[255, 0, 0]], [255, 255, 255], false), "Red-Dot in White Running");
  assert.strictEqual(name("dot", [[255, 0, 0]], [0, 0, 0], false), "Red Running");
  assert.strictEqual(name("in", PALETTES[11].stops, [0, 0, 255], true), "7-Color in Blue Run Back");
  assert.strictEqual(name("marquee", [[0, 0, 0]], null, true), "White Marquee");
});

test("every pattern gives valid colours at any setting", () => {
  for (const effect of playable.filter((e) => e.play !== "light")) {
    for (const sx of [0, 1, 60, 61, 121, 255]) {
      for (const ix of [0, 255]) {
        for (const stops of [null, PALETTES[35].stops]) {
          const needed = stops ?? resolve(0, colors, effect.fallback);
          for (const color of run(effect.id, { sx, ix, stops: needed }, 20)) {
            assert.ok(color.length === 3 && color.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), `${effect.name}: ${color}`);
          }
        }
      }
    }
  }
});

test("patterns never flash more than twice a second", () => {
  const white = [[255, 255, 255], [0, 0, 0], [0, 0, 0]];
  for (const effect of playable.filter((e) => e.play !== "light" && !["solid", "candle", "flicker"].includes(e.play))) {
    for (const sx of [128, 255]) {
      for (const ix of [0, 128, 255]) {
        const levels = run(effect.id, { sx, ix, colors: white, stops: resolve(0, white, effect.fallback) }, 60)
          .map(([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
        // A flash is a rise of more than half the range after a fall of the same size.
        const flashes = [];
        let low = levels[0], high = levels[0], rising = false;
        levels.forEach((level, i) => {
          if (rising) { high = Math.max(high, level); if (high - level > 0.5) { rising = false; low = level; } }
          else { low = Math.min(low, level); if (level - low > 0.5) { rising = true; high = level; flashes.push(i * TICK); } }
        });
        flashes.slice(2).forEach((at, i) => assert.ok(at - flashes[i] >= 2 * MIN_FLASH - TICK, `${effect.name} at ${sx}/${ix}`));
      }
    }
  }
});

test("candle and fire flicker stay gentle", () => {
  for (const effect of playable.filter((e) => ["candle", "flicker"].includes(e.play))) {
    const reds = run(effect.id, { sx: 255, ix: 255, colors: [[255, 255, 255], [0, 0, 0], [0, 0, 0]] }, 60).map(([r]) => r);
    assert.ok(Math.min(...reds) > 100, `${effect.name}: ${Math.min(...reds)}`);
  }
});

test("solid, slow transition and palettes behave as described", () => {
  assert.deepStrictEqual(run(0, {}, 0.1), [colors[0]]);
  const slow = [...catalogue.values()].find((e) => e.name === "Slow Transition").id;
  const pattern = new Pattern();
  const step = (color, ms) => pattern.next({ fx: slow, sx: 0, ix: 0, colors: [color], stops: null }, ms);
  assert.deepStrictEqual(step([0, 0, 0], 100), [0, 0, 0]);
  assert.deepStrictEqual(step([200, 0, 0], 100), [0, 0, 0]);
  assert.deepStrictEqual(step([200, 0, 0], 5000), [100, 0, 0]);
  assert.deepStrictEqual(step([200, 0, 0], 6000), [200, 0, 0]);
  assert.deepStrictEqual(sample([[0, 0, 0], [100, 0, 0]], 0.75), [50, 0, 0]);
  assert.deepStrictEqual(sample([[0, 0, 0], [100, 0, 0]], 1, false), [100, 0, 0]);
});
