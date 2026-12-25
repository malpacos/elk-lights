// WLED 16.1's effects and how each one can be shown on an ELK/MELK light, which takes only one colour for
// the whole string or one of its own built-in effects. Names, numbers, slider labels, default settings and
// timings follow WLED (https://github.com/wled/WLED). No WLED code is used here: WLED is EUPL, this is MIT.
(function (root) {
  "use strict";

  const P = typeof module === "object" ? require("../protocol.js") : root.Protocol;
  const { sample } = typeof module === "object" ? require("./palettes.js") : root.Palettes;

  // ---------- Catalogue ----------

  // fit "close": WLED lights the whole string alike too, so the page can play it as it is.
  // fit "similar": the light's own nearest effect ("light"), or the colours without the movement.
  // "colors" names the colour slots that the effect uses. "sx", "ix" and "pal" are WLED's defaults.
  const catalogue = new Map();
  const add = (fit, id, name, play, options = {}) => {
    catalogue.set(id, { id, name, fit, play, speed: "Effect speed", colors: ["Fx", "Bg"], sx: 128, ix: 128, pal: 0, ...options });
  };
  const close = (...args) => add("close", ...args);
  const similar = (...args) => add("similar", ...args);
  const light = (id, name, family, options) => add("similar", id, name, "light", { family, ...options });
  const drift = (id, name, options) => similar(id, name, "drift", { colors: [], fallback: "Party", ...options });

  const FLASH = "WLED can flash faster than this. Here it stops at two flashes a second.";
  const three = ["1", "2", "3"];

  close(0, "Solid", "solid", { speed: null, colors: ["Fx"], noPalette: true });
  close(1, "Blink", "blink", { intensity: "Duty cycle", note: FLASH });
  close(26, "Blink Rainbow", "blink", { speed: "Frequency", intensity: "Blink duration", colors: [null, "Bg"], rainbow: true, noPalette: true, note: FLASH });
  close(23, "Strobe", "strobe", { note: FLASH });
  close(24, "Strobe Rainbow", "strobe", { colors: [null, "Bg"], rainbow: true, noPalette: true, note: FLASH });
  close(5, "Random Colors", "random", { intensity: "Fade time", colors: [], noPalette: true });
  close(2, "Breathe", "breathe");
  close(12, "Fade", "fade");
  close(8, "Colorloop", "loop", { intensity: "Saturation", colors: [], fallback: "Rainbow", noPalette: true });
  close(25, "Strobe Mega", "mega", { intensity: "Effect intensity", note: FLASH });
  close(56, "Tri Fade", "trifade", { colors: three });
  close(88, "Candle", "candle", { intensity: "Effect intensity", sx: 96, ix: 224 });
  close(100, "Heartbeat", "heartbeat", { intensity: "Effect intensity" });
  close(116, "TV Simulator", "tv", { intensity: "Effect intensity", colors: [], noPalette: true });
  close(219, "Slow Transition", "slow", { speed: "Time (min)", colors: ["Fx"], pal: 2, sx: 0,
    note: "Fades to a new Colour 1 or palette after you change it. Time 0 takes 10 seconds." });

  similar(35, "Traffic Light", "traffic", { colors: [], noPalette: true, note: "WLED repeats traffic lights along the string. Here the whole string is one traffic light." });
  similar(45, "Fire Flicker", "flicker", { intensity: "Effect intensity", note: "On WLED each LED flickers by itself. Here the string flickers as one." });
  similar(57, "Lightning", "lightning", { intensity: "Effect intensity", note: "WLED flashes a random part of the string. Here the whole string flashes." });
  similar(66, "Fire 2012", "fire", { speed: "Cooling", intensity: "Spark rate", colors: [], fallback: "Fire", pal: 35, sx: 64, ix: 160, note: "WLED draws flames that climb the string. Here the whole string glows and flickers in the palette’s colours." });
  similar(68, "Bpm", "bpm", { colors: ["Fx"], fallback: "Party", sx: 64, note: "WLED moves the palette along the string on each beat. Here the whole string pulses." });
  similar(102, "Candle Multi", "candle", { intensity: "Effect intensity", sx: 96, ix: 224, note: "On WLED each LED is its own candle. Here the string is one candle." });
  similar(104, "Sunrise", "sunrise", { speed: "Time (min)", colors: [], fallback: "Fire", pal: 35, sx: 60, note: "WLED grows a sun from the middle. Here the whole string brightens. 1 to 60 is a sunrise in minutes, 61 to 120 a sunset, and higher values repeat both quickly." });
  similar(213, "PS Fire 1D", "fire", { intensity: "Effect intensity", colors: [], fallback: "Fire", pal: 35, sx: 100, ix: 50, note: "WLED draws flames that climb the string. Here the whole string glows and flickers in the palette’s colours." });

  drift(117, "Dynamic Smooth", { fallback: "Rainbow" });
  drift(46, "Gradient", { colors: ["Fx", "Bg"], fallback: null });
  drift(65, "Palette", { speed: "Shift", fallback: "Rainbow" });
  drift(69, "Fill Noise");
  drift(70, "Noise 1", { pal: 20 });
  drift(71, "Noise 2", { pal: 43 });
  drift(72, "Noise 3", { pal: 35 });
  drift(73, "Noise 4", { pal: 26 });
  drift(75, "Lake", { colors: ["Fx"], fallback: "Ocean" });
  drift(97, "Plasma", { speed: "Phase" });
  drift(101, "Pacifica", { pal: 51, fallback: "Ocean" });
  drift(109, "Phased Noise", { colors: ["Fx", "Bg"] });
  drift(107, "Noise Pal");
  drift(113, "Washing Machine");
  drift(115, "Blends", { speed: "Shift speed" });
  drift(38, "Aurora", { colors: three, pal: 50, sx: 24 });
  drift(218, "Color Clouds", { sx: 24, fallback: "Rainbow" });

  light(3, "Wipe", "open");
  light(6, "Sweep", "open");
  light(4, "Wipe Random", "open", { colors: [], fallback: "Rainbow" });
  light(36, "Sweep Random", "open", { colors: [], fallback: "Rainbow" });
  light(10, "Scan", "tail");
  light(11, "Scan Dual", "tail");
  light(9, "Rainbow", "trans", { colors: [], fallback: "Rainbow" });
  light(13, "Theater", "marquee");
  light(14, "Theater Rainbow", "run", { colors: [null, "Bg"], fallback: "Rainbow", noPalette: true });
  light(52, "Running Dual", "run", { colors: ["L", "R"] });
  light(15, "Running", "run");
  light(16, "Saw", "run");
  light(28, "Chase", "dot", { colors: ["1", "2"] });
  light(29, "Chase Random", "in", { colors: [null, "Bg"], fallback: "Rainbow" });
  light(30, "Chase Rainbow", "in", { colors: [null, "Bg"], fallback: "Rainbow" });
  light(33, "Rainbow Runner", "in", { colors: [null, "Bg"], fallback: "Rainbow" });
  light(34, "Colorful", "run", { colors: three });
  light(31, "Chase Flash", "dot", { colors: ["Bg", "Fx"] });
  light(32, "Chase Flash Rnd", "in", { colors: [null, "Bg"], fallback: "Rainbow" });
  light(37, "Chase 2", "flow");
  light(39, "Stream", "race", { colors: [], fallback: "Rainbow" });
  light(40, "Scanner", "tail");
  light(60, "Scanner Dual", "tail");
  light(41, "Lighthouse", "tail");
  light(47, "Loading", "open");
  light(54, "Chase 3", "run", { colors: three });
  light(55, "Tri Wipe", "open", { colors: three });
  light(59, "Multi Comet", "tail");
  light(61, "Stream 2", "race", { colors: [], fallback: "Rainbow", noPalette: true });
  light(62, "Oscillate", "wave", { colors: three });
  light(63, "Pride 2015", "wave", { colors: [], fallback: "Rainbow", noPalette: true });
  light(67, "Colorwaves", "wave", { pal: 26 });
  light(64, "Juggle", "tail", { colors: [], fallback: "Rainbow", sx: 64 });
  light(76, "Meteor", "tail", { colors: ["Fx"] });
  light(78, "Railway", "flow", { colors: ["1", "2"], pal: 3 });
  light(92, "Sinelon", "tail");
  light(93, "Sinelon Dual", "tail");
  light(94, "Sinelon Rainbow", "tail", { colors: [], fallback: "Rainbow" });
  light(105, "Phased", "wave");
  light(108, "Sine", "wave", { colors: ["Fx", "Bg"] });
  light(110, "Flow", "flush", { colors: [], fallback: "Rainbow" });
  light(111, "Chunchun", "tail");
  light(184, "Wavesins", "wave", { colors: ["Fx"] });
  light(179, "Flow Stripe", "race", { colors: [], pal: 11 });
  light(210, "PS Chase", "run", { colors: ["Fx"], pal: 11, sx: 50 });

  const REASONS = {
    leds: "It needs LEDs that can be set one by one. Your light can’t do that.",
    matrix: "It’s made for a 2D matrix of LEDs that can be set one by one.",
    sound: "It reacts to music through a WLED microphone and needs LEDs that can be set one by one.",
  };
  const missing = {
    leds: { 77: "Copy Segment", 7: "Dynamic", 17: "Twinkle", 18: "Dissolve", 19: "Dissolve Rnd", 20: "Sparkle", 21: "Sparkle Dark",
      22: "Sparkle+", 27: "Android", 42: "Fireworks", 43: "Rain", 50: "Two Dots", 49: "Fairy", 51: "Fairytwinkle", 58: "ICU",
      74: "Colortwinkles", 79: "Ripple", 99: "Ripple Rainbow", 80: "Twinklefox", 81: "Twinklecat", 82: "Halloween Eyes",
      83: "Solid Pattern", 84: "Solid Pattern Tri", 85: "Spots", 86: "Spots Fade", 91: "Bouncing Balls", 48: "Rolling Balls",
      151: "PacMan", 87: "Glitter", 103: "Solid Glitter", 95: "Popcorn", 89: "Fireworks Starburst", 90: "Fireworks 1D", 96: "Drip",
      44: "Tetrix", 98: "Percent", 106: "Twinkleup", 112: "Dancing Shadows", 53: "Image", 147: "Perlin Move", 221: "Morse Code",
      161: "Shimmer", 202: "PS DripDrop", 203: "PS Pinball", 204: "PS Dancing Shadows", 205: "PS Fireworks 1D", 206: "PS Sparkler",
      207: "PS Hourglass", 208: "PS Spray 1D", 209: "PS 1D Balance", 211: "PS Starburst", 222: "Xmas Twinkle" },
    matrix: { 220: "Analog Clock 2D", 183: "Black Hole", 167: "Colored Bursts", 152: "DNA", 182: "DNA Spiral", 164: "Drift",
      149: "Firenoise", 177: "Frizzles", 172: "Game Of Life", 180: "Hiphotic", 168: "Julia", 176: "Lissajous", 153: "Matrix",
      154: "Metaballs", 146: "Noise2D", 178: "Plasma Ball", 174: "Polar Lights", 162: "Pulser", 181: "Sindots", 150: "Squared Swirl",
      166: "Sun Radiation", 173: "Tartan", 118: "Spaceships", 119: "Crazy Bees", 120: "Ghost Rider", 121: "Blobs",
      122: "Scrolling Text", 123: "Drift Rose", 114: "Rotozoomer", 124: "Distortion Waves", 125: "Soap", 126: "Octopus",
      127: "Waving Cell", 190: "PS Vortex", 189: "PS Fireworks", 187: "PS Volcano", 188: "PS Fire", 192: "PS Ballpit",
      196: "PS Waterfall", 193: "PS Box", 191: "PS Fuzzy Noise", 195: "PS Impact", 194: "PS Attractor", 200: "PS Ghost Rider",
      217: "PS Galaxy" },
    sound: { 148: "Ripple Peak", 175: "Swirl", 165: "Waverly", 156: "Gravcenter", 157: "Gravcentric", 132: "Gravimeter",
      158: "Gravfreq", 130: "Juggles", 131: "Matripix", 135: "Midnoise", 143: "Noisefire", 136: "Noisemeter", 129: "Pixelwave",
      133: "Plasmoid", 144: "Puddlepeak", 134: "Puddles", 128: "Pixels", 163: "Blurz", 159: "DJ Light", 155: "Freqmap",
      138: "Freqmatrix", 141: "Freqpixels", 137: "Freqwave", 145: "Noisemove", 185: "Rocktaves", 140: "Waterfall", 139: "GEQ",
      160: "Funky Plank", 186: "Akemi", 197: "PS Spray", 198: "PS GEQ 2D", 199: "PS GEQ Nova", 201: "PS Blobs", 212: "PS GEQ 1D",
      214: "PS Sonic Stream", 215: "PS Sonic Boom", 216: "PS Springy" },
  };
  for (const [reason, names] of Object.entries(missing)) {
    for (const [id, name] of Object.entries(names)) catalogue.set(Number(id), { id: Number(id), name, fit: "none", reason: REASONS[reason] });
  }

  // ---------- The light's own effects ----------

  const RGB = { r: [255, 0, 0], g: [0, 255, 0], b: [0, 0, 255], y: [255, 255, 0], c: [0, 255, 255], p: [190, 0, 255], w: [255, 255, 255] };
  const LETTER = { red: "r", green: "g", blue: "b", yellow: "y", yelllow: "y", cyan: "c", purple: "p", white: "w" };
  const tones = (text) => text === "7-Color" ? "rygcbpw" : LETTER[text.toLowerCase()] ?? text.toLowerCase().replace(/-/g, "");

  const FAMILIES = {
    open: /^(\S+) (?:Open|Close)$/, tail: /^(\S+) Tail(?: Back)?$/, trans: /^(\S+) Trans(?: Back)?$/, marquee: /^(\S+) Marquee$/,
    run: /^(\S+) Run(?:ning| Back)$/, race: /^(\S+) Race(?: Back)?$/, wave: /^(\S+) Wave(?: Back)?$/, flush: /^(\S+) Flush(?: Back)?$/,
    flow: /^(\w-\w-\w) Flow(?: Back)?$/, dot: /^(\w+)-Dot in (\w+) Run(?:ning| Back)$/, in: /^7-Color in (\w+) Run(?:ning| Back)$/,
  };
  // family -> [{id, back, tones, ground}]. The first of two equal effects is used.
  const variants = Object.fromEntries(Object.entries(FAMILIES).map(([family, pattern]) => [family, P.EFFECTS.flatMap((name, id) => {
    const match = name.match(pattern);
    if (!match) return [];
    const back = / (Back|Close)$/.test(name);
    if (family === "in") return [{ id, back, tones: "rygcbpw", ground: tones(match[1]) }];
    if (family === "flow") { // W-R-W: red on white
      const [ground, tone] = tones(match[1]);
      return [{ id, back, tones: tone, ground }];
    }
    return [{ id, back, tones: tones(match[1]), ground: match[2] ? tones(match[2]) : null }];
  })]));

  const isDark = (color) => Math.max(...color) < 24;
  // Brightness doesn't matter for finding the nearest colour, only the tone does.
  const pure = (color) => { const top = Math.max(...color, 1); return color.map((v) => v / top); };
  const distance = (a, b) => { const x = pure(a), y = pure(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
  const nearest = (color, list) => Math.min(...list.map((other) => distance(color, other)));
  const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;

  // The light's effect whose colours are nearest to the wanted ones. ground is null for a dark background.
  function pickLight(family, colors, ground, reverse) {
    const wanted = colors.filter((color) => !isDark(color));
    if (!wanted.length) wanted.push(RGB.w);
    // Without a background colour, effects that need one give way to plain running lights.
    if ((family === "dot" || family === "flow") && (!ground || isDark(ground))) family = "run";
    if (family === "in" && (!ground || isDark(ground))) family = "run";
    let best = null;
    for (const variant of variants[family]) {
      if (variant.back !== Boolean(reverse) && variants[family].some((v) => v.back)) continue;
      const own = [...variant.tones].map((tone) => RGB[tone]);
      let score = mean(wanted.map((c) => nearest(c, own))) + mean(own.map((c) => nearest(c, wanted)));
      if (variant.ground) score += 2 * distance(ground, RGB[variant.ground]);
      if (!best || score < best.score - 1e-9) best = { ...variant, family, score };
    }
    return { ...best, name: P.EFFECTS[best.id], colors: [...best.tones].map((t) => RGB[t]), ground: best.ground ? RGB[best.ground] : [0, 0, 0] };
  }

  // ---------- Patterns the page plays ----------

  const BLACK = [0, 0, 0];
  const MIN_FLASH = 500; // ms between flashes: never more than two a second, for people with photosensitive epilepsy
  const TICK = 100; // ms between colours; about as fast as the light takes them
  const blend = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const scale = (color, level) => color.map((value) => value * level);
  const triangle = (phase) => 1 - Math.abs((phase % 1) * 2 - 1);
  const between = (low, high, random) => low + (high - low) * random();
  const wheel = (position) => {
    const h = (((position % 1) + 1) % 1) * 6;
    return [5, 3, 1].map((n) => { const k = (n + h) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); });
  };

  // How long one round takes, in ms, as in WLED.
  const PERIOD = {
    blink: (sx) => Math.max(MIN_FLASH, (255 - sx) * 20),
    strobe: (sx) => Math.max(MIN_FLASH, (255 - sx) * 20),
    random: (sx) => Math.max(MIN_FLASH, 200 + (255 - sx) * 50),
    breathe: (sx) => 65536 / (sx / 8 + 10),
    fade: (sx) => 65536 / (sx / 8 + 10),
    loop: (sx) => 65536 / (sx / 4 + 2),
    trifade: (sx) => 65536 / (sx / 8 + 1),
    heartbeat: (sx) => 60000 / (40 + sx / 8),
    bpm: (sx) => Math.max(MIN_FLASH, 60000 / Math.max(sx, 1)),
    drift: (sx) => 60000 * Math.pow(1 / 12, sx / 255),
    traffic: (sx) => 12000 - sx * 36,
  };

  // Each pattern gets the live settings, the phase in rounds and a memory of its own, and returns [r, g, b].
  // s: {sx, ix, colors, main(position), random}; m: {t: ms played, dt: ms since the last colour, ...}
  const PLAY = {
    solid: (s) => s.colors[0],
    blink: (s, phase, m) => {
      // Shown for at least two ticks, so that a colour is never skipped.
      const on = Math.min(1 - 2 * TICK / m.period, Math.max(2 * TICK / m.period, s.ix / 256));
      return phase % 1 < on ? (s.rainbow ? wheel(m.t / 6000) : s.main(m.t / 20000)) : s.colors[1];
    },
    strobe: (s, phase, m) => (phase % 1 < TICK / m.period ? (s.rainbow ? wheel(m.t / 6000) : s.main(m.t / 20000)) : s.colors[1]),
    mega: (s, phase, m) => {
      const flashes = Math.floor(s.ix / 64) + 2;
      const pause = 600 + (255 - s.sx) * 20;
      const at = m.t % (flashes * MIN_FLASH + pause);
      return at < flashes * MIN_FLASH && at % MIN_FLASH < TICK ? s.colors[0] : s.hasPalette ? s.main(m.t / 20000) : s.colors[1];
    },
    random: (s, phase, m) => {
      const turn = Math.floor(phase);
      if (m.turn !== turn) {
        m.from = m.to ?? s.random();
        // A jump of at least a sixth of the wheel, so that the change shows.
        m.to = m.from + between(1 / 6, 5 / 6, s.random);
        m.turn = turn;
      }
      const fade = s.ix / 256;
      return blend(wheel(m.from), wheel(m.to), fade ? Math.min(1, (phase % 1) / fade) : 1);
    },
    breathe: (s, phase, m) => {
      const part = (phase % 1) / 0.8; // a breath, then a short rest
      return blend(s.colors[1], s.main(m.t / 20000), 0.12 + 0.88 * (part < 1 ? Math.sin(part * Math.PI) ** 2 : 0));
    },
    fade: (s, phase, m) => blend(s.colors[1], s.main(m.t / 20000), triangle(phase)),
    loop: (s, phase) => blend(wheel(phase), [255, 255, 255], s.ix < 128 ? (128 - s.ix) / 256 : 0),
    trifade: (s, phase) => {
      const part = (phase % 1) * 3;
      const i = Math.floor(part);
      const slot = (n) => (n % 3 === 2 && s.hasPalette ? s.main(phase / 4) : s.colors[n % 3]);
      return blend(slot(i), slot(i + 1), part - i);
    },
    heartbeat: (s, phase, m) => {
      const beat = phase % 1;
      const since = (beat < 1 / 3 ? beat : beat - 1 / 3) * m.period; // the second beat comes after a third
      const fade = 1200 - s.ix * 3.6;
      return blend(s.colors[1], s.main(m.t / 20000), Math.exp((-since * 2.5) / fade));
    },
    candle: (s, phase, m) => {
      m.level ??= 0.6;
      m.goal ??= 0.7;
      const depth = (s.ix / 255) * 0.55;
      if (Math.abs(m.goal - m.level) < 0.03) m.goal = 1 - depth * s.random();
      const pace = s.sx > 252 ? 0.6 : s.sx > 99 ? 0.4 : s.sx > 49 ? 0.25 : 0.14;
      m.level += (m.goal - m.level) * pace;
      return blend(s.colors[1], s.main(m.t / 20000), m.level);
    },
    flicker: (s, phase, m) => {
      const wait = 100 + (255 - s.sx);
      if (!(m.t < m.next)) { m.next = m.t + wait; m.goal = 1 - (0.1 + (s.ix / 255) * 0.4) * s.random(); }
      m.level = (m.level ?? 1) + (m.goal - (m.level ?? 1)) * 0.6;
      return scale(s.main(m.t / 20000), m.level);
    },
    fire: (s, phase, m) => {
      // The glow wanders through the middle of the palette; a spark lifts it for a moment.
      const spark = s.random() < (s.ix / 255) * 0.25 ? 0.22 : 0;
      const goal = 0.4 + 0.18 * Math.sin(m.t / 700) * s.random() + spark - (s.sx / 255) * 0.1;
      m.level = (m.level ?? goal) + (goal - (m.level ?? goal)) * 0.45;
      return s.main(m.level);
    },
    bpm: (s, phase, m) => scale(s.main(m.t / 5100), 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(phase * 2 * Math.PI))),
    lightning: (s, phase, m) => {
      if (m.flashes === undefined || (m.flashes === 0 && m.t >= m.next)) {
        m.flashes = 2 + Math.floor(s.random() * (1 + s.ix / 64));
        m.next = m.t;
      }
      if (m.flashes > 0 && m.t >= m.next) {
        m.flashes--;
        m.until = m.t + TICK;
        m.next = m.t + (m.flashes ? MIN_FLASH : 800 + s.random() * (255 - s.sx) * 100);
        m.power = between(0.4, 1, s.random);
      }
      return m.t < m.until ? scale(s.main(m.t / 20000), m.power) : s.colors[1];
    },
    tv: (s, phase, m) => {
      if (!(m.t < m.sceneEnd)) { m.sceneEnd = m.t + between(20000, 90000, s.random) * (0.5 + s.sx / 128); m.hue = s.random(); }
      if (!(m.t < m.shotEnd)) {
        m.shotEnd = m.t + between(MIN_FLASH, 6000, s.random);
        const spread = 0.04 + (s.ix / 255) * 0.16;
        const tone = blend([255, 255, 255], wheel(m.hue + between(-spread, spread, s.random)), between(0.2, 0.55, s.random));
        m.from = m.shot ?? BLACK;
        m.shot = scale(tone, between(0.4, 0.95, s.random));
        m.start = m.t;
        m.fade = s.random() < 0.5 ? 1 : between(300, 1500, s.random);
      }
      return blend(m.from, m.shot, Math.min(1, (m.t - m.start) / m.fade));
    },
    slow: (s, phase, m) => {
      const goal = s.hasPalette ? s.main(m.t / 60000) : s.colors[0];
      const key = s.key;
      if (m.key !== key) { m.from = m.shown ?? goal; m.start = m.t; m.key = key; }
      m.shown = blend(m.from, goal, Math.min(1, (m.t - m.start) / (s.sx ? s.sx * 60000 : 10000)));
      return m.shown;
    },
    sunrise: (s, phase, m) => {
      if (m.sx !== s.sx) { m.sx = s.sx; m.start = m.t; }
      const minutes = s.sx > 60 ? s.sx - 60 : s.sx;
      const done = Math.min(1, (m.t - m.start) / (minutes * 60000 || 1));
      const stage = s.sx > 120 ? triangle((m.t * ((s.sx - 120) / 2 + 1)) / 131072) : s.sx === 0 ? 1 : s.sx > 60 ? 1 - done : done;
      return s.main(stage * 0.92);
    },
    drift: (s, phase) => s.main(phase),
    traffic: (s, phase) => {
      const part = phase % 1;
      return part < 0.45 ? RGB.r : part < 0.9 ? RGB.g : [255, 190, 0];
    },
  };

  // Plays one effect. settings: {fx, sx, ix, colors: three [r, g, b], stops: the palette or null}
  class Pattern {
    phase = 0;
    memory = { t: 0 };

    constructor(random = Math.random) { this.random = random; }

    next(settings, elapsed) {
      const effect = catalogue.get(settings.fx);
      const m = this.memory;
      m.dt = elapsed;
      m.t += elapsed;
      m.period = PERIOD[effect.play]?.(settings.sx) ?? 1000;
      this.phase += elapsed / m.period;
      const { stops, colors } = settings;
      const color = PLAY[effect.play]({
        ...settings,
        random: this.random,
        rainbow: effect.rainbow,
        hasPalette: Boolean(stops),
        key: JSON.stringify([stops, colors[0], settings.sx]),
        // Fire and sunrise climb a palette from its start to its end; the others go round it.
        main: (position) => (stops ? sample(stops, position, effect.play !== "fire" && effect.play !== "sunrise") : colors[0]),
      }, this.phase, m);
      return color.map((v) => Math.round(Math.max(0, Math.min(255, v))));
    }
  }

  const api = { catalogue, pickLight, Pattern, TICK, MIN_FLASH, blend, scale, wheel, isDark };
  if (typeof module === "object") module.exports = api;
  else root.Effects = api;
})(this);
