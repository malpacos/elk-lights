const test = require("node:test");
const assert = require("node:assert");
const P = require("./protocol.js");
const { SCENES, STYLES, frame, stepTime } = require("./player.js");

test("every scene has a valid recipe", () => {
  assert.strictEqual(SCENES.length, P.SCENES.length);
  SCENES.forEach((scene, i) => {
    assert.strictEqual(["effect", "color", "style"].filter((key) => key in scene).length, 1, P.SCENES[i]);
    if ("effect" in scene) assert.ok(P.EFFECTS[scene.effect] && P.effect(scene.effect, scene.speed));
    if ("color" in scene) P.color(scene.color);
    if ("style" in scene) scene.colors.forEach((color) => P.color(color));
  });
});

test("every style gives a valid colour at any phase", () => {
  for (const style of Object.keys(STYLES)) {
    for (let phase = 0; phase < 12; phase += 0.037) {
      assert.match(frame(style, ["#ff8000", "#ffffff", "#0000ff"], phase), /^#[0-9a-f]{6}$/);
    }
  }
});

test("fade moves between colours and wraps around, once stops at the last", () => {
  assert.strictEqual(frame("fade", ["#000000", "#ff0000"], 0.5), "#800000");
  assert.strictEqual(frame("fade", ["#000000", "#ff0000"], 1.5), "#800000");
  assert.strictEqual(frame("once", ["#000000", "#ff0000"], 9.5), "#ff0000");
});

test("blinking stays at or below two flashes a second", () => {
  assert.ok(stepTime(100) >= 500);
});
