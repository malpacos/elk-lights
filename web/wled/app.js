// WLED-style controls for one light: state, controls, presets, playlist, timer and the peek strip.
(function () {
  "use strict";

  const P = window.Protocol;
  const { PALETTES, sample, resolve, parse, byName } = window.Palettes;
  const { catalogue, pickLight, Pattern, TICK, scale, wheel, isDark } = window.Effects;
  const link = new window.Light();
  const $ = (id) => document.getElementById(id);
  const make = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const toHex = (color) => "#" + color.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const effectId = (name) => [...catalogue.values()].find((effect) => effect.name === name).id;
  const paletteId = (name) => PALETTES.find((palette) => palette.name === name).id;
  const pressed = (button, on) => button.setAttribute("aria-pressed", String(on));

  // ---------- State ----------

  // Starts like a new WLED: solid orange at half brightness.
  const state = { on: true, bri: 128, fx: 0, sx: 128, ix: 128, pal: 0, col: [[255, 160, 0], [0, 0, 0], [0, 0, 0]], rev: false };
  let slot = 0;
  let touched = false; // until something is chosen here, connecting leaves the light as it is
  let pattern = new Pattern();
  let builtIn = null; // the light's own effect that is playing
  let sentLook = ""; // what the light was last told, to skip repeats
  let sentAt = 0;
  let sentSpeed = null; // the speed of the light's own effect
  let shown = [0, 0, 0]; // the last colour of a pattern that the page plays
  let cycle = { colors: null, until: 0 }; // for the palette "* Random Cycle"

  const effect = () => catalogue.get(state.fx);

  function stops() {
    if (effect().noPalette) return effect().fallback ? byName(effect().fallback) : null;
    if (state.pal === 1 && performance.now() > cycle.until) {
      const start = Math.random();
      cycle = { colors: [0, 0.2, 0.45, 0.7].map((step) => wheel(start + step + Math.random() * 0.1)), until: performance.now() + 10000 };
    }
    return resolve(state.pal, state.col, effect().fallback, cycle.colors);
  }

  // ---------- Sending ----------

  const percent = (value) => Math.round((value * 100) / 255);
  const sendBrightness = (value = state.bri) => link.send(`Brightness ${percent(value)}%`, P.brightness(Math.max(1, percent(value))), { key: "brightness" });

  function sendColor(color, { quiet, label } = {}) {
    const look = toHex(color);
    shown = color;
    // An unchanged colour is repeated once a second, in case the light missed it.
    if (quiet && look === sentLook && performance.now() - sentAt < 1000) return;
    sentLook = look;
    sentAt = performance.now();
    link.send(label ?? `Colour ${look}`, P.color(look), { key: "look", quiet });
  }

  // Brings the light in line with the state. restart begins the effect from its start.
  function apply({ restart = false } = {}) {
    touched = true;
    if (!state.on) {
      state.on = true;
      link.send("Turn on", P.power(true));
      sentLook = "";
    }
    const now = effect();
    if (restart) pattern = new Pattern();
    if (now.play === "light") {
      const palette = stops();
      const slots = state.col.filter((_, i) => now.colors[i]);
      const uses = now.family === "dot" ? 1 : slots.length;
      // With a palette its colours count, otherwise those of the slots. Colour 2 is the background, except
      // where WLED uses all three slots side by side.
      const bySlots = now.colors.length === 3 && now.family !== "dot";
      const swapped = now.colors[0] === "Bg";
      const main = palette ?? (bySlots ? state.col.slice(0, uses) : [state.col[swapped ? 1 : 0]]);
      const pick = pickLight(now.family, main, bySlots ? null : state.col[swapped ? 0 : 1], state.rev);
      const look = `effect ${pick.id}`;
      const speed = percent(state.sx);
      builtIn = pick;
      if (look !== sentLook || restart) {
        sentLook = look;
        link.send(`${now.name}: light effect ${pick.id}, ${pick.name}`, P.effect(pick.id, speed), { key: "look" });
      } else if (speed !== sentSpeed) {
        // On its own, so that the effect doesn't start over while the slider moves.
        link.send(`Speed ${speed}%`, P.speed(speed), { key: "speed" });
      }
      sentSpeed = speed;
    } else {
      builtIn = null;
      if (now.play === "solid") sendColor(state.col[0]);
      else if (restart) link.note(`${now.name}, played by this page`);
    }
    render();
  }

  let last = performance.now();
  function tick() {
    const now = performance.now();
    const elapsed = now - last;
    last = now;
    if (state.on && !builtIn && effect().play !== "solid") {
      sendColor(pattern.next({ fx: state.fx, sx: state.sx, ix: state.ix, colors: state.col, stops: stops() }, elapsed), { quiet: true });
    }
    runTimer(now);
    runPlaylist(now);
  }

  // Timers in a worker keep their pace when the tab is in the background.
  const source = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK})`], { type: "text/javascript" }));
  const clock = new Worker(source);
  URL.revokeObjectURL(source);
  clock.onmessage = tick;

  function chooseEffect(id, { defaults = true } = {}) {
    state.fx = id;
    if (defaults) {
      // Like WLED, an effect starts with its own default speed, intensity and palette.
      const { sx, ix, pal } = effect();
      Object.assign(state, { sx, ix, pal });
    }
    if (!effect().colors[slot]) selectSlot(Math.max(0, effect().colors.findIndex(Boolean)));
    apply({ restart: true });
  }

  // ---------- Power, brightness, timer ----------

  $("power").onclick = () => {
    if (state.on) {
      touched = true;
      state.on = false;
      stopTimer();
      stopPlaylist();
      link.send("Turn off", P.power(false));
      render();
    } else {
      apply({ restart: true });
      sendBrightness();
    }
  };

  $("brightness").oninput = () => {
    state.bri = Number($("brightness").value);
    touched = true;
    stopTimer();
    sendBrightness();
    render();
  };

  let timer = null; // {start, length, sent}
  function stopTimer({ restore = true } = {}) {
    if (!timer) return;
    timer = null;
    if (restore) sendBrightness();
    render();
  }
  function runTimer(now) {
    if (!timer) return;
    const left = timer.start + timer.length - now;
    if (left <= 0) {
      stopTimer({ restore: false });
      stopPlaylist();
      state.on = false;
      link.send("Timer: turn off", P.power(false));
      render();
      return;
    }
    const level = Math.max(1, percent((state.bri * left) / timer.length));
    if (level !== timer.sent) {
      timer.sent = level;
      link.send(`Timer: brightness ${level}%`, P.brightness(level), { key: "brightness" });
    }
    $("timer-label").textContent = left > 60000 ? `${Math.ceil(left / 60000)} min` : `${Math.ceil(left / 1000)} s`;
  }
  $("timer").onclick = () => (timer ? stopTimer() : $("timer-dialog").showModal());
  $("timer-dialog").onclose = () => {
    if ($("timer-dialog").returnValue !== "start") return;
    if (!state.on) apply({ restart: true });
    timer = { start: performance.now(), length: $("timer-minutes").valueAsNumber * 60000, sent: null };
    render();
  };

  // ---------- Colours ----------

  function toHsv(color) {
    const [r, g, b] = color;
    const max = Math.max(...color);
    const range = max - Math.min(...color);
    if (!range) return { h: null, s: 0, v: max / 255 };
    const sector = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: sector / 6, s: range / max, v: max / 255 };
  }
  const fromHsv = (h, s, v) => wheel(h).map((c) => Math.round((255 - (255 - c) * s) * v));
  const picked = { h: 0.1, s: 1 }; // kept apart from the colour, which loses them when it is black or white

  function readPicked() {
    const { h, s, v } = toHsv(state.col[slot]);
    if (h !== null) picked.h = h;
    if (v) picked.s = s;
  }
  function selectSlot(i) {
    slot = i;
    readPicked();
  }

  function setColor(color, keep) {
    state.col[slot] = color.map(Math.round);
    if (!keep) readPicked();
    apply();
  }

  const fromWheel = (event) => {
    const box = $("wheel").getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    picked.h = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    picked.s = Math.min(1, Math.hypot(x, y) / (box.width / 2));
    // Black hides every colour, so picking one brings the light back.
    setColor(fromHsv(picked.h, picked.s, toHsv(state.col[slot]).v || 1), true);
  };
  $("wheel").onpointerdown = (event) => { $("wheel").setPointerCapture(event.pointerId); fromWheel(event); };
  $("wheel").onpointermove = (event) => { if (event.buttons) fromWheel(event); };
  $("value").oninput = () => setColor(fromHsv(picked.h, picked.s, $("value").value / 100), true);

  const WHITES = [[1900, "ff8410"], [2700, "ffad5c"], [4000, "ffd4a4"], [6500, "ffffff"], [10000, "cddcff"]];
  $("kelvin").oninput = () => {
    const kelvin = Number($("kelvin").value);
    const i = Math.max(1, WHITES.findIndex(([k]) => k >= kelvin));
    const [[from, a], [to, b]] = [WHITES[i - 1], WHITES[i]];
    $("kelvin-out").textContent = `${kelvin} K`;
    setColor(sample([parse(a), parse(b)], (kelvin - from) / (to - from), false));
  };
  const rgb = [...document.querySelectorAll(".rgb")];
  rgb.forEach((input) => { input.oninput = () => setColor(rgb.map((other) => Number(other.value))); });

  const QUICK = { Red: "#ff0000", Orange: "#ffa000", Amber: "#ffc800", "Warm white": "#ffe0a0", White: "#ffffff", Black: "#000000",
    Magenta: "#ff00ff", Blue: "#0000ff", Turquoise: "#00ffc8", Green: "#08ff00" };
  for (const [name, hex] of Object.entries(QUICK)) {
    const button = make("button", { title: name, onclick: () => setColor(parse(hex)) });
    button.setAttribute("aria-label", name);
    button.style.setProperty("--c", hex);
    $("quick").append(button);
  }
  const random = make("button", { title: "Random colour", textContent: "R", onclick: () => setColor(wheel(Math.random())) });
  random.setAttribute("aria-label", "Random colour");
  random.style.background = "linear-gradient(90deg, red, orange, #cc0, green, blue, purple)";
  $("quick").append(random);

  const slots = [0, 1, 2].map((i) => {
    const button = make("button", { onclick: () => { selectSlot(i); render(); } });
    $("slots").append(button);
    return button;
  });

  $("hex-form").onsubmit = (event) => {
    event.preventDefault();
    const text = $("hex").value.trim();
    const valid = /^#?[0-9a-f]{6}$/i.test(text);
    $("hex").setCustomValidity(valid ? "" : "Use six hex digits, such as ffa000.");
    if (valid) setColor(parse(text));
    else $("hex").reportValidity();
  };
  $("hex").oninput = () => $("hex").setCustomValidity("");

  // ---------- Lists ----------

  const gradient = (colors) => {
    if (colors.length === 1) return toHex(colors[0]);
    const marks = colors.hard
      ? colors.flatMap((c, i) => [`${toHex(c)} ${(i * 100) / colors.length}%`, `${toHex(c)} ${((i + 1) * 100) / colors.length}%`])
      : colors.map(toHex);
    return `linear-gradient(90deg, ${marks.join(", ")})`;
  };

  const order = (a, b) => a.name.localeCompare(b.name);
  const paletteRows = [...PALETTES.slice(0, 6), ...PALETTES.slice(6).sort(order)].map((palette) => {
    const bar = make("span", { className: "bar" });
    const button = make("button", { onclick: () => { state.pal = palette.id; apply(); } }, make("span", { className: "name", textContent: palette.name }), bar);
    $("palettes").append(button);
    return { palette, bar, button };
  });

  const FITS = { close: "Close match", similar: "Similar", none: "Can’t play" };
  const solid = catalogue.get(0);
  const effectRows = [solid, ...[...catalogue.values()].filter((e) => e !== solid).sort(order)].map((item) => {
    const mark = make("span", { className: `fit ${item.fit}`, title: FITS[item.fit] });
    const button = make("button", { className: item.fit === "none" ? "none-row" : "" }, make("span", { className: "name", textContent: item.name }), mark);
    button.setAttribute("aria-label", `${item.name}, ${FITS[item.fit]}`);
    button.onclick = () => {
      if (item.fit === "none") { refused = item; render(); return; }
      stopPlaylist();
      chooseEffect(item.id);
    };
    $("effect-list").append(button);
    return { item, button };
  });
  let refused = null; // the effect that was clicked but can't be played

  const FILTERS = [
    ["playable", "Playable", (e) => e.fit !== "none", "A full dot is a close match. A half dot is only similar."],
    ["close", "Close", (e) => e.fit === "close", "WLED lights the whole string in one colour here, as your light does."],
    ["similar", "Similar", (e) => e.fit === "similar", "These use your light’s own nearest effect, or the right colours without the movement."],
    ["none", "Can’t play", (e) => e.fit === "none", "Press one to see why."],
  ];
  let filter = FILTERS[0];
  const filterButtons = FILTERS.map((entry) => {
    const [id, label, test] = entry;
    const button = make("button", { onclick: () => { filter = entry; showEffects(); } });
    if (id !== "playable") button.append(make("span", { className: `fit ${id}` }));
    button.append(`${label} ${effectRows.filter((row) => test(row.item)).length}`);
    $("filters").append(button);
    return button;
  });

  const matches = (name, search) => search.toLowerCase().split(/\s+/).every((word) => name.toLowerCase().includes(word));
  function showEffects() {
    FILTERS.forEach((entry, i) => pressed(filterButtons[i], entry === filter));
    $("filter-note").textContent = filter[3];
    for (const { item, button } of effectRows) button.hidden = !filter[2](item) || !matches(item.name, $("effect-search").value);
    $("no-effects").hidden = effectRows.some((row) => !row.button.hidden);
  }
  $("effect-search").oninput = showEffects;
  $("palette-search").oninput = () => {
    for (const { palette, button } of paletteRows) button.hidden = !matches(palette.name, $("palette-search").value);
  };

  $("speed").oninput = () => { state.sx = Number($("speed").value); apply(); };
  $("intensity").oninput = () => { state.ix = Number($("intensity").value); apply(); };
  $("reverse").onchange = () => { state.rev = $("reverse").checked; apply(); };

  // ---------- Presets ----------

  const starter = (n, ql, name, palette, colors, settings = {}) => {
    const id = effectId(name);
    const { sx, ix, pal } = catalogue.get(id);
    return { n, ql, fx: id, sx, ix, pal: palette ? paletteId(palette) : pal, col: colors.split(" ").map((hex) => `#${hex}`), rev: false, ...settings };
  };
  const STARTERS = [
    starter("Warm white", "☀️", "Solid", null, "ffc880 000000 000000"),
    starter("Candlelight", "🕯️", "Candle", null, "ff8020 000000 000000"),
    starter("Fireplace", "🔥", "Fire 2012", "Fire", "ff5000 000000 000000"),
    starter("Rainbow loop", "🌈", "Colorloop", null, "ffa000 000000 000000", { sx: 60 }),
    starter("Aurora", "🌌", "Aurora", "Aurora", "00ff60 0060ff 8000ff"),
    starter("Pacific", "🌊", "Pacifica", "Atlantica", "0060ff 000000 000000"),
    starter("Sunset", "🌇", "Palette", "Sunset", "ff6000 000000 000000", { sx: 60 }),
    starter("Red heartbeat", "❤️", "Heartbeat", null, "ff0010 100000 000000"),
    starter("Red, green, white", "🎄", "Tri Fade", null, "ff0000 00ff00 ffffff", { sx: 60 }),
    starter("Blue comet", "☄️", "Meteor", null, "0000ff 000000 000000"),
    starter("Television", "📺", "TV Simulator", null, "ffffff 000000 000000"),
  ];

  const STORE = "wled-presets";
  // Stored text can be old or damaged, so only complete presets are used.
  const isPreset = (p) => p && typeof p.n === "string" && catalogue.get(p.fx)?.play && PALETTES[p.pal]
    && [p.sx, p.ix].every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
    && Array.isArray(p.col) && p.col.length === 3 && p.col.every((c) => /^#[0-9a-f]{6}$/i.test(c));
  let saved = [];
  try { saved = [JSON.parse(localStorage.getItem(STORE) ?? "[]")].flat().filter(isPreset); } catch { /* damaged or blocked storage */ }

  let current = null; // the preset that was loaded last
  function loadPreset(preset) {
    const { fx, sx, ix, pal, col, rev, bri } = preset;
    Object.assign(state, { fx, sx, ix, pal, rev: Boolean(rev), col: col.map(parse) });
    if (Number.isInteger(bri) && bri >= 1 && bri <= 255) state.bri = bri;
    selectSlot(0);
    chooseEffect(fx, { defaults: false });
    if (bri) sendBrightness();
    current = preset;
    render();
  }

  let presetRows = [];
  function drawPresets() {
    const all = [...saved, ...STARTERS];
    const play = (preset) => () => { stopPlaylist(); loadPreset(preset); };
    $("quick-load").replaceChildren(...all.filter((p) => p.ql).map((p) => {
      const button = make("button", { textContent: p.ql, title: p.n, onclick: play(p) });
      button.setAttribute("aria-label", p.n);
      return button;
    }));
    presetRows = [];
    $("preset-list").replaceChildren(...all.map((preset) => {
      const button = make("button", { onclick: play(preset) },
        make("span", { className: "name", textContent: preset.n }), make("span", { className: "note", textContent: catalogue.get(preset.fx).name }));
      presetRows.push({ preset, button });
      const row = make("div", { className: "preset" }, button);
      if (saved.includes(preset)) {
        const remove = make("button", { className: "remove", textContent: "Delete", onclick: () => { saved = saved.filter((p) => p !== preset); store(); } });
        remove.setAttribute("aria-label", `Delete ${preset.n}`);
        row.append(remove);
      }
      return row;
    }));
  }
  function store() {
    let ok = true;
    try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { ok = false; }
    drawPresets();
    render();
    return ok;
  }
  $("save-form").onsubmit = (event) => {
    event.preventDefault();
    const name = $("preset-name").value.trim();
    if (!name) return;
    const { fx, sx, ix, pal, rev, bri } = state;
    const preset = { n: name, ql: $("preset-label").value.trim(), fx, sx, ix, pal, rev, bri, col: state.col.map(toHex) };
    saved = [preset, ...saved.filter((p) => p.n !== name)]; // the same name replaces a preset
    current = preset;
    const ok = store();
    $("save-form").reset();
    if (!ok) $("advice").textContent = "This browser didn’t store the preset, so it lasts until you close the page.";
  };

  // ---------- Playlist ----------

  let playlist = null; // {items, at, next}
  function stopPlaylist() {
    if (!playlist) return;
    playlist = null;
    render();
  }
  function runPlaylist(now) {
    if (!playlist || now < playlist.next) return;
    const seconds = Math.max(3, $("playlist-seconds").valueAsNumber || 15);
    playlist.next = now + seconds * 1000;
    playlist.at = (playlist.at + 1) % playlist.items.length;
    playlist.items[playlist.at].load();
  }
  $("playlist").onsubmit = (event) => {
    event.preventDefault();
    if (playlist) { stopPlaylist(); return; }
    const what = $("playlist-what").value;
    const items = what === "presets"
      ? [...saved, ...STARTERS].map((preset) => ({ name: preset.n, load: () => loadPreset(preset) }))
      : effectRows.map((row) => row.item).filter((e) => (what === "close" ? e.fit === "close" : e.fit !== "none"))
        .map((e) => ({ name: e.name, load: () => chooseEffect(e.id) }));
    playlist = { items, at: -1, next: 0 };
    runPlaylist(performance.now());
  };

  // ---------- What the page shows ----------

  const fill = (input, value) => {
    input.value = value;
    input.style.setProperty("--fill", `calc(14px + (100% - 28px) * ${(value - input.min) / (input.max - input.min)})`);
  };
  const ink = ([r, g, b]) => (r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#000" : "#fff");

  function explainEffect() {
    const now = effect();
    if (builtIn) {
      return `Plays your light’s own effect “${builtIn.name}”, the nearest one to these colours. WLED’s exact movement and shades aren’t possible.`;
    }
    const parts = [];
    if (now.note) parts.push(now.note);
    else if (now.play === "drift") parts.push("WLED spreads the palette along the string and moves it. Here the whole string moves through the palette.");
    else parts.push("WLED lights the whole string in one colour here too, so this should look the same.");
    if (now.fit === "close" && now.play !== "slow" && state.pal > 2 && !now.noPalette) parts.push("With this palette, WLED would show several colours along the string. Here they come one after another.");
    if (now.play === "trifade" && isDark(state.col[1]) && isDark(state.col[2])) parts.push("Colours 2 and 3 are black now, so set them to see all three.");
    if (now.play !== "solid") parts.push("This page plays it, so keep it open.");
    return parts.join(" ");
  }

  function render() {
    const now = effect();
    pressed($("power"), state.on);
    pressed($("timer"), Boolean(timer));
    if (!timer) $("timer-label").textContent = "Timer";
    fill($("brightness"), state.bri);
    $("brightness-value").textContent = `${percent(state.bri)}%`;

    // Colours
    const color = state.col[slot];
    const { v } = toHsv(color);
    const angle = picked.h * 2 * Math.PI;
    $("knob").style.left = `${50 + 50 * picked.s * Math.sin(angle)}%`;
    $("knob").style.top = `${50 - 50 * picked.s * Math.cos(angle)}%`;
    $("knob").style.background = toHex(color);
    $("value").value = Math.round(v * 100);
    $("value").style.setProperty("--full", toHex(fromHsv(picked.h, picked.s, 1)));
    $("value-out").textContent = `${Math.round(v * 100)}%`;
    rgb.forEach((input, i) => { fill(input, color[i]); input.previousElementSibling.textContent = Math.round(color[i]); });
    if (document.activeElement !== $("hex")) $("hex").value = toHex(color);
    slots.forEach((button, i) => {
      const label = now.colors[i];
      button.textContent = label ?? i + 1;
      button.setAttribute("aria-label", `Colour ${i + 1}${label ? "" : ", not used by this effect"}`);
      button.classList.toggle("unused", !label);
      pressed(button, i === slot);
      button.style.setProperty("--c", toHex(state.col[i]));
      button.style.setProperty("--ink", ink(state.col[i]));
    });
    const used = now.colors.some(Boolean);
    $("slots-note").textContent = used ? (now.colors.includes("Fx") ? "Fx is the effect colour. Bg is the background." : "") : `${now.name} doesn’t use these colours.`;

    // Palettes
    $("palettes").classList.toggle("unused", Boolean(now.noPalette));
    $("palette-note").textContent = now.noPalette ? `${now.name} doesn’t use a palette.` : "Colours are approximate.";
    for (const { palette, bar, button } of paletteRows) {
      pressed(button, palette.id === state.pal);
      const colors = palette.id === 1 ? cycle.colors ?? byName("Rainbow") : resolve(palette.id, state.col, now.fallback, null);
      bar.style.background = gradient(colors ?? [state.col[0]]);
    }

    // Effects
    const info = refused ?? now;
    $("now-name").textContent = info.name;
    $("now-fit").replaceChildren(make("span", { className: `fit ${info.fit}` }), FITS[info.fit]);
    $("now-text").textContent = refused ? `${refused.reason} Still playing: ${now.name}.` : explainEffect();
    refused = null;
    $("speed-row").hidden = !now.speed;
    $("speed-label").textContent = now.speed ?? "";
    fill($("speed"), state.sx);
    $("speed-out").textContent = state.sx;
    $("intensity-row").hidden = !now.intensity;
    $("intensity-label").textContent = now.intensity ?? "";
    fill($("intensity"), state.ix);
    $("intensity-out").textContent = state.ix;
    $("reverse-row").hidden = !builtIn;
    $("reverse").checked = state.rev;
    for (const { item, button } of effectRows) pressed(button, item === now);

    // Presets
    if (current && (current.fx !== state.fx || current.sx !== state.sx || current.ix !== state.ix || current.pal !== state.pal
      || current.col.some((hex, i) => hex !== toHex(state.col[i])))) current = null;
    for (const { preset, button } of presetRows) pressed(button, preset === current);
    $("playlist-toggle").textContent = playlist ? "Stop playlist" : "Start playlist";
    $("playlist-what").disabled = Boolean(playlist);
    $("playlist-status").textContent = playlist && playlist.at >= 0 ? `Playing ${playlist.items[playlist.at].name}, ${playlist.at + 1} of ${playlist.items.length}` : "";
    $("info-playing").textContent = !state.on ? "Off" : builtIn ? `${now.name} (light effect ${builtIn.id}, ${builtIn.name})` : now.name;
  }

  // ---------- Peek ----------

  // The page's own patterns are exact. The light's effects are drawn from their names, as an estimate.
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = $("strip");
  const paint = canvas.getContext("2d");
  const image = paint.createImageData(100, 1);
  const wrap = (value) => ((value % 1) + 1) % 1;
  const DRAW = { // x: place on the string, t: rounds played
    open: (x, t, look) => (Math.abs(x - 0.5) * 2 < t % 1 ? look(Math.floor(t)) : look(Math.floor(t) - 1)),
    tail: (x, t, look) => { const behind = wrap(t - x); return scale(look(Math.floor(t - x)), Math.max(0, 1 - behind * 3)); },
    trans: (x, t, look, count) => look.smooth(x * count - t * 2),
    marquee: (x, t, look, count, ground) => (Math.floor(x * 50 - t * 8) % 3 === 0 ? look(0) : ground),
    run: (x, t, look, count, ground) => (wrap(x * 6 - t * 2) < 0.4 ? look(Math.floor(x * 6 - t * 2)) : ground),
    race: (x, t, look) => look(Math.floor(x * 10 - t * 4)),
    wave: (x, t, look, count) => scale(look.smooth(x * count - t), 0.35 + 0.65 * Math.sin((x * 3 - t * 2) * Math.PI) ** 2),
    flush: (x, t, look) => look(Math.floor(t * 2 - x)),
  };
  Object.assign(DRAW, { dot: DRAW.run, in: DRAW.run, flow: DRAW.run });

  let drawn = 0;
  let round = 0;
  function peek(now) {
    requestAnimationFrame(peek);
    if (canvas.hidden || now - drawn < 40) return;
    if (!still.matches) round += ((now - drawn) / 1000) * (0.1 + (state.sx / 255) * 0.9);
    drawn = now;
    const level = 0.25 + 0.75 * (state.bri / 255);
    let look;
    if (builtIn) {
      const { colors } = builtIn;
      look = (i) => colors[((i % colors.length) + colors.length) % colors.length];
      look.smooth = (i) => sample(colors, i / colors.length);
    }
    for (let i = 0; i < 100; i++) {
      const x = (state.rev ? 99 - i : i) / 100;
      let color = !state.on ? [0, 0, 0] : builtIn ? DRAW[builtIn.family](x, round + 10, look, builtIn.colors.length, builtIn.ground) : shown;
      color = scale(color, level);
      image.data.set([...color, 255], i * 4);
    }
    paint.putImageData(image, 0, 0);
  }
  $("peek").onclick = () => { canvas.hidden = !canvas.hidden; pressed($("peek"), !canvas.hidden); };

  // ---------- Connection ----------

  let wasConnected = false;
  function renderConnection() {
    const connected = link.state === "connected";
    const name = link.device?.name?.trim() || "Unnamed light";
    $("connection").dataset.state = link.state;
    $("status").textContent = {
      idle: "Not connected",
      choosing: "Choose your light",
      connecting: `Connecting, try ${link.attempt} of ${link.attempts}`,
      connected: name,
      failed: "Could not connect",
    }[link.state];
    $("connect").textContent = connected ? "Disconnect" : link.state === "connecting" ? "Cancel" : link.state === "failed" ? "Try again" : "Connect";
    $("connect").classList.toggle("primary", !connected && link.state !== "connecting");
    $("connect").disabled = link.state === "choosing" || !navigator.bluetooth;
    $("advice").textContent = !navigator.bluetooth
      ? "This browser can’t use Bluetooth from a web page yet. Open Info to see how to turn it on. You can still look around."
      : !link.error ? ""
        : /adapter not available|globally disabled/i.test(link.error.message) ? "This computer’s Bluetooth is off or missing. Turn it on, then try again."
          : link.state === "failed" ? "Chrome couldn’t get a steady connection. Close the phone app and the other ELK Lights page, unplug the light for 10 seconds, then try again."
            : link.error.message;
    $("info-name").textContent = link.device ? name : "None";
    $("info-sent").textContent = link.failed ? `${link.sent} (${link.failed} failed)` : link.sent;
    $("info-drops").textContent = link.drops;
    $("setup").disabled = !connected;
    if (connected && !wasConnected && touched) resend();
    wasConnected = connected;
  }
  // After connecting, the light gets what was chosen before or during the break.
  function resend() {
    link.send(state.on ? "Turn on" : "Turn off", P.power(state.on));
    if (!state.on) return;
    sendBrightness();
    sentLook = "";
    apply();
  }
  link.addEventListener("change", renderConnection);
  $("connect").onclick = () => {
    if (link.state === "connected" || link.state === "connecting") link.close();
    else if (link.state === "failed") link.open();
    else link.choose();
  };
  $("setup").onclick = () => link.send("MELK setup message", P.MELK_SETUP, { gap: 1000 });

  // ---------- Info and tabs ----------

  const lines = [];
  link.addEventListener("log", ({ detail }) => {
    const mark = { out: "→", in: "←", error: "✗", warn: "!", ok: "✓" }[detail.level] ?? "·";
    lines.push(`${new Date().toTimeString().slice(0, 8)}  ${mark} ${detail.text}`);
    if (lines.length > 500) lines.shift();
    if ($("info-dialog").open) showLog();
  });
  function showLog() {
    $("log").textContent = lines.join("\n");
    $("log").scrollTop = $("log").scrollHeight;
  }
  $("info").onclick = () => { $("info-dialog").showModal(); showLog(); };
  $("close-info").onclick = () => $("info-dialog").close();
  $("copy-log").onclick = async () => {
    try {
      await navigator.clipboard.writeText([navigator.userAgent, ...lines].join("\n"));
      $("copy-log").textContent = "Copied";
    } catch {
      $("copy-log").textContent = "Copy failed";
    }
    setTimeout(() => { $("copy-log").textContent = "Copy log"; }, 1500);
  };
  $("unsupported").hidden = Boolean(navigator.bluetooth);

  const tabs = [...document.querySelectorAll("#tabs button")];
  function openTab(name) {
    document.body.dataset.tab = name;
    tabs.forEach((tab) => tab.setAttribute("aria-current", String(tab.dataset.tab === name)));
    scrollTo(0, 0);
  }
  tabs.forEach((tab) => { tab.onclick = () => openTab(tab.dataset.tab); });

  // ---------- Start ----------

  openTab("effects");
  shown = state.col[0];
  drawPresets();
  showEffects();
  render();
  renderConnection();
  requestAnimationFrame(peek);
})();
