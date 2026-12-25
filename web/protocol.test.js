// Checks that the web app sends the same bytes as elk_lights.py. Run: node --test
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const P = require("./protocol.js");

const script = path.join(__dirname, "..", "elk_lights.py");
const python = (...args) =>
  execFileSync("python3", [script, "ADDRESS", ...args, "--dry-run"], { encoding: "utf8" }).trim().split("\n");
const same = (packets, ...args) => assert.deepStrictEqual(packets.map(P.toHex), python(...args));

test("single commands match the Python script", () => {
  same(P.power(true), "on");
  same(P.power(false), "off");
  same(P.color("#12abEF"), "color", "12abEF");
  same(P.brightness(0), "brightness", "0");
  same(P.brightness(100), "brightness", "100");
  same(P.effect(212, 80), "effect", "212", "80");
  same(P.scene(28), "scene", "28");
});

test("custom sequences match the Python script", () => {
  const colors = Array.from({ length: 15 }, (_, i) => (i * 1118481).toString(16).padStart(6, "0"));
  for (const count of [1, 2, 3, 15]) {
    same(P.custom(3, 50, colors.slice(0, count)), "custom", "flow", "50", ...colors.slice(0, count));
  }
});

test("effect, scene and mode numbers match the Python script", () => {
  const list = execFileSync("python3", [script, "list"], { encoding: "utf8" });
  const [effects, scenes] = list.split("Scenes\n").map((part) => part.match(/^ +\d+ .*$/gm).length);
  assert.strictEqual(P.EFFECTS.length, effects);
  assert.strictEqual(P.SCENES.length, scenes);
  assert.ok(list.includes("  212  " + P.EFFECTS[212]));
  assert.ok(list.includes("   13  " + P.SCENES[12]));
  assert.ok(list.includes("Custom modes: " + P.CUSTOM_MODES.join(", ")));
});

test("LED count is sent low byte first", () => {
  assert.deepStrictEqual(P.ledCount(100).map(P.toHex), ["7e 07 21 64 00 00 ff 00 ef"]);
  assert.deepStrictEqual(P.ledCount(300).map(P.toHex), ["7e 07 21 2c 01 00 ff 00 ef"]);
  for (const bad of [9, 1001, 50.5, NaN]) assert.throws(() => P.ledCount(bad), RangeError);
});

test("bad values are rejected", () => {
  assert.throws(() => P.brightness(101), RangeError);
  assert.throws(() => P.color("xx"), RangeError);
  assert.throws(() => P.custom(0, 50, []), RangeError);
  assert.throws(() => P.fromHex("7e 0"), RangeError);
  assert.deepStrictEqual(P.fromHex("7E:04, 0x04"), [0x7e, 4, 4]);
});
