// Patterns that the page plays itself by sending one colour after another. Most models, MELK-OA10
// included, have no working command for scenes or for patterns of your own.
(function (root) {
  "use strict";

  const TICK = 100; // ms between colours; about as fast as the light takes them

  // Each style turns a phase (1 = one colour of the list) into a colour, as [r, g, b].
  const at = (colors, i) => colors[Math.min(i, colors.length - 1)];
  const blend = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const scale = (color, level) => color.map((value) => value * level);
  const STYLES = {
    fade: (colors, phase) => {
      const i = Math.floor(phase) % colors.length;
      return blend(colors[i], colors[(i + 1) % colors.length], phase % 1);
    },
    once: (colors, phase) => {
      const i = Math.floor(phase);
      return blend(at(colors, i), at(colors, i + 1), phase % 1);
    },
    jump: (colors, phase) => colors[Math.floor(phase) % colors.length],
    breathe: (colors, phase) => scale(colors[Math.floor(phase) % colors.length], (1 - Math.cos(phase * 2 * Math.PI)) / 2),
    blink: (colors, phase) => scale(colors[Math.floor(phase) % colors.length], phase % 1 < 0.5 ? 1 : 0),
    // Uneven, but the same for a given phase.
    flicker: (colors, phase) => {
      const wave = Math.sin(phase * 9) + Math.sin(phase * 23.7) + Math.sin(phase * 41.3);
      return scale(colors[0], 0.7 + wave * 0.1);
    },
    lightning: (colors, phase) => (phase % 1 < 0.08 || (phase % 3 > 1.2 && phase % 3 < 1.27) ? colors[1] : colors[0]),
  };

  const CUSTOM_STYLES = { fade: "Fade", jump: "Jump", breathe: "Breathe", blink: "Blink" };

  // From 8 s per colour down to 0.5 s, which keeps blinking to two flashes a second.
  const stepTime = (speed) => 8000 * Math.pow(1 / 16, speed / 100);

  const parse = (hex) => hex.match(/[0-9a-f]{2}/gi).map((part) => parseInt(part, 16));
  const format = (color) => "#" + color.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const frame = (style, colors, phase) => format(STYLES[style](colors.map(parse), phase));

  // What each scene name does, in the order of Protocol.SCENES. "effect" is one of the light's own
  // effects, "color" stays still, and "style" is played by the page.
  const SCENES = [
    { style: "once", colors: ["#1a0000", "#ff2000", "#ff6a00", "#ffb060", "#ffe0b0"], speed: 10 }, // Sunrise
    { style: "once", colors: ["#ffe0b0", "#ff8a20", "#ff2a00", "#8a0040", "#1a0010"], speed: 10 }, // Sunset
    { effect: 103, speed: 60 }, // Birthday: 7-Color Running
    { style: "flicker", colors: ["#ff7a1a"], speed: 45 }, // Candlelight
    { effect: 188, speed: 80 }, // Fireworks: 7-Color Flush Open
    { effect: 77, speed: 70 }, // Party: 7-Color Race
    { style: "breathe", colors: ["#ff2f6d", "#c23bff"], speed: 30 }, // Dating
    { effect: 55, speed: 25 }, // Starry sky: White Water
    { style: "fade", colors: ["#ff0030", "#ff4f8b", "#8a00ff"], speed: 25 }, // Romantic
    { effect: 193, speed: 80 }, // Disco: 7-Color Jump
    { effect: 3, speed: 50 }, // Rainbow: 7-Color Trans
    { color: "#141440" }, // Movie
    { effect: 45, speed: 40 }, // Christmas: R-G Water
    { effect: 83, speed: 50 }, // Flowing: 7-Color Wave
    { color: "#301000" }, // Sleeping
    { style: "fade", colors: ["#0000ff", "#00a0ff", "#00ffc0"], speed: 30 }, // Ocean
    { style: "fade", colors: ["#00ff00", "#50ff00", "#008a30"], speed: 25 }, // Forest
    { color: "#ffd6a1" }, // Reading
    { color: "#ffffff" }, // Working
    { effect: 212, speed: 70 }, // Dazzle: 7-Color Energy
    { style: "fade", colors: ["#ffb0a0", "#ffd6a1", "#d0b0ff"], speed: 20 }, // Gentle
    { style: "breathe", colors: ["#ffd6a1", "#ff9fb8"], speed: 25 }, // Wedding
    { effect: 37, speed: 35 }, // Snow: White Tail
    { style: "flicker", colors: ["#ff3a00"], speed: 75 }, // Fire
    { style: "lightning", colors: ["#050520", "#ffffff"], speed: 40 }, // Lightning
    { style: "breathe", colors: ["#ff0000", "#ff2f6d"], speed: 45 }, // Valentine's Day
    { style: "fade", colors: ["#ff5a00", "#7a00ff", "#20ff00"], speed: 45 }, // Halloween
    { style: "blink", colors: ["#ff0000", "#ff8000"], speed: 80 }, // Warning
  ];

  class Player {
    #worker = null;

    // getSpeed is read on every tick, so that the slider works while a pattern plays.
    constructor(getSpeed, onColor) {
      this.getSpeed = getSpeed;
      this.onColor = onColor;
    }

    get playing() {
      return this.#worker !== null;
    }

    play(style, colors) {
      this.stop();
      let phase = 0;
      let last = performance.now();
      // Timers in a worker keep their pace when the tab is in the background.
      const source = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK})`], { type: "text/javascript" }));
      const worker = this.#worker = new Worker(source);
      URL.revokeObjectURL(source);
      const tick = () => {
        if (worker !== this.#worker) return;
        const now = performance.now();
        phase += (now - last) / stepTime(this.getSpeed());
        last = now;
        this.onColor(frame(style, colors, phase));
        if (style === "once" && phase >= colors.length - 1) this.stop();
      };
      worker.onmessage = tick;
      tick();
    }

    stop() {
      this.#worker?.terminate();
      this.#worker = null;
    }
  }

  const api = { Player, SCENES, CUSTOM_STYLES, STYLES, frame, stepTime };
  if (typeof module === "object") module.exports = api;
  else root.Patterns = api;
})(this);
