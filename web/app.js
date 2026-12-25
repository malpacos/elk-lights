// The page: controls, connection details, the bulb preview and the debug log.
(function () {
  "use strict";

  const P = window.Protocol;
  const Patterns = window.Patterns;
  const light = new window.Light();
  const $ = (id) => document.getElementById(id);
  const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

  // ---------- Bulb preview ----------

  const BULBS = 15;
  const UNLIT = "#46526e";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = { colors: null, on: true, brightness: 100, direction: 0, step: 0 };
  const bulbs = [];

  (function drawString() {
    const svg = $("string");
    const add = (tag, attributes, parent = svg) => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      return parent.appendChild(node);
    };
    // Three sagging spans between hooks at the top.
    const spans = 3;
    const width = 1000 / spans;
    let path = "M0 14";
    for (let i = 0; i < spans; i++) path += ` Q${(i + 0.5) * width} 104 ${(i + 1) * width} 14`;
    add("path", { d: path, class: "cable" });
    for (let i = 0; i < BULBS; i++) {
      const x = ((i + 0.5) * 1000) / BULBS;
      const t = (x % width) / width;
      const y = 14 + 180 * t * (1 - t);
      const group = add("g", { transform: `translate(${x} ${y})` });
      add("rect", { x: -7, y: -3, width: 14, height: 15, rx: 3, class: "cap" }, group);
      bulbs.push(add("path", { d: "M-9 12C-19 26-13 48 0 54C13 48 19 26 9 12Z", class: "bulb" }, group));
    }
  })();

  function paint() {
    const lit = light.state === "connected" && preview.on && preview.colors;
    $("string").classList.toggle("lit", Boolean(lit));
    const level = 25 + preview.brightness * 0.75;
    bulbs.forEach((bulb, i) => {
      if (!lit) {
        bulb.style.color = UNLIT;
        return;
      }
      const count = preview.colors.length;
      const color = preview.colors[(((i - preview.step) % count) + count) % count];
      bulb.style.color = `color-mix(in srgb, ${color} ${level}%, ${UNLIT})`;
    });
  }

  function show(changes, note) {
    Object.assign(preview, changes);
    if (note) $("preview-note").textContent = `Last sent: ${note}`;
    paint();
  }

  let lastStep = 0;
  setInterval(() => {
    const pause = 900 - Number($("speed").value) * 8;
    if (!preview.direction || !preview.on || still.matches || document.hidden || Date.now() - lastStep < pause) return;
    lastStep = Date.now();
    preview.step += preview.direction;
    paint();
  }, 100);

  // ---------- Colours in effect names ----------

  const TONES = { r: "#ff2b2b", g: "#23e04b", b: "#2f62ff", y: "#ffd91a", c: "#1fe5f2", p: "#c23bff", w: "#ffffff" };
  const WORDS = { red: "r", green: "g", blue: "b", yellow: "y", cyan: "c", purple: "p", white: "w" };
  const ALL = ["r", "y", "g", "c", "b", "p", "w"];

  function effectColors(name) {
    const words = name.toLowerCase().split(/[^a-z0-9]+/);
    const found = words.flatMap((word) => {
      if (word === "7" || word === "6") return ALL;
      return WORDS[word] ?? (word in TONES ? word : []);
    });
    const tones = found.length ? found : ALL;
    if (/-Dot in /.test(name)) return [tones[0], tones[1], tones[1], tones[1], tones[1]].map((t) => TONES[t]);
    return tones.map((t) => TONES[t]);
  }

  // ---------- Controls ----------

  let current = null; // {type: "effect" | "custom", ...}: what the speed slider applies to

  function press(selected) {
    document.querySelectorAll("#controls [aria-pressed]").forEach((b) => b.removeAttribute("aria-pressed"));
    selected?.setAttribute("aria-pressed", "true");
  }

  const speed = () => Number($("speed").value);

  const player = new Patterns.Player(speed, (hex) => {
    light.send("Pattern colour", P.color(hex), { key: "color", quiet: true });
    show({ colors: [hex], direction: 0, on: true });
  });

  function play(label, style, colors, button, note) {
    current = null;
    press(button);
    light.note(`${label}, played by this page`);
    show({}, note);
    player.play(style, colors);
    render();
  }

  document.querySelectorAll("[data-power]").forEach((button) => {
    button.onclick = () => {
      const on = button.dataset.power === "on";
      const label = on ? "Turn on" : "Turn off";
      if (!on) player.stop();
      light.send(label, P.power(on));
      show({ on }, label.toLowerCase());
    };
  });

  $("brightness").oninput = () => {
    const value = Number($("brightness").value);
    $("brightness-value").textContent = `${value}%`;
    light.send(`Brightness ${value}%`, P.brightness(value), { key: "brightness" });
    show({ brightness: value }, `brightness ${value}%`);
  };

  function hslToHex(h, s) {
    const channel = (n) => {
      const k = (n + h / 60) % 6;
      const value = 1 - s * Math.max(0, Math.min(k, 4 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, "0");
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
  }

  function hexToHueSaturation(hex) {
    const [r, g, b] = hex.match(/[0-9a-f]{2}/gi).map((part) => parseInt(part, 16));
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (!range) return { h: Number($("hue").value), s: 0 };
    const sector = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: Math.round(sector * 60) % 360, s: range / max };
  }

  function showColor(hex, { h, s }) {
    $("hue").value = h;
    $("saturation").value = Math.round(s * 100);
    $("saturation-value").textContent = `${Math.round(s * 100)}%`;
    $("saturation").style.setProperty("--h", h);
    $("picker").value = hex;
    $("hex").textContent = hex;
  }

  function sendColor(hex, position, button, note = `colour ${hex}`) {
    player.stop();
    current = null;
    press(button);
    showColor(hex, position ?? hexToHueSaturation(hex));
    light.send(`Colour ${hex}`, P.color(hex), { key: "color" });
    show({ colors: [hex], direction: 0, on: true }, note);
  }

  const fromSliders = () => {
    const position = { h: Number($("hue").value), s: Number($("saturation").value) / 100 };
    sendColor(hslToHex(position.h, position.s), position);
  };
  $("hue").oninput = fromSliders;
  $("saturation").oninput = fromSliders;
  $("picker").oninput = () => sendColor($("picker").value);

  const SWATCHES = { Red: "#ff0000", Orange: "#ff6a00", Amber: "#ffb000", Yellow: "#ffee00", Green: "#00ff00", Cyan: "#00ffff",
    Blue: "#0000ff", Violet: "#7a00ff", Magenta: "#ff00ff", Pink: "#ff4f8b", "Warm white": "#ffd6a1", White: "#ffffff" };
  for (const [name, hex] of Object.entries(SWATCHES)) {
    const button = make("button", { title: name });
    button.setAttribute("aria-label", name);
    button.style.setProperty("--c", hex);
    button.onclick = () => sendColor(hex, null, button);
    $("swatches").append(button);
  }

  function sendEffect(id, button, note = `effect “${P.EFFECTS[id]}”`) {
    const name = P.EFFECTS[id];
    const colors = effectColors(name);
    player.stop();
    current = { type: "effect" };
    press(button);
    light.send(`Effect ${id}: ${name}`, P.effect(id, speed()), { key: "pattern" });
    show({ colors: colors.length > 1 ? colors : [colors[0], colors[0], UNLIT, UNLIT],
      direction: / Back$/.test(name) ? -1 : 1, on: true }, note);
  }

  P.EFFECTS.forEach((name, id) => {
    const colors = effectColors(name);
    const button = make("button", { textContent: name });
    const stripe = make("span", { className: "stripe" });
    stripe.style.background = colors.length > 1 ? `linear-gradient(90deg, ${colors.join(", ")})` : colors[0];
    button.append(stripe);
    button.onclick = () => sendEffect(id, button);
    $("effects").append(button);
  });

  $("search").oninput = () => {
    const words = $("search").value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const button of $("effects").children) {
      const match = words.every((word) => button.textContent.toLowerCase().includes(word));
      button.hidden = !match;
      shown += match;
    }
    $("no-effects").hidden = shown > 0;
  };

  P.SCENES.forEach((name, index) => {
    const button = make("button", { textContent: name });
    button.onclick = () => {
      if (light.hasScenes) {
        player.stop();
        current = null;
        press(button);
        light.send(`Scene ${index + 1}: ${name}`, P.scene(index + 1), { key: "pattern" });
        show({ colors: ["#ffd6a1"], direction: 0, on: true }, `scene “${name}”. Its colours are stored in the light, so they aren’t previewed.`);
        return;
      }
      const scene = Patterns.SCENES[index];
      if ("speed" in scene) {
        $("speed").value = scene.speed;
        $("speed-value").textContent = `${scene.speed}%`;
      }
      if ("color" in scene) sendColor(scene.color, null, button, `scene “${name}”`);
      else if ("effect" in scene) sendEffect(scene.effect, button, `scene “${name}”`);
      else play(`Scene: ${name}`, scene.style, scene.colors, button, `scene “${name}”`);
    };
    $("scenes").append(button);
  });

  // Models that can store a pattern get the light's own movements, the others the ones the page can play.
  let modesFor = null;
  function drawModes() {
    if (modesFor === light.hasCustom) return;
    modesFor = light.hasCustom;
    const modes = modesFor
      ? P.CUSTOM_MODES.map((name, value) => [value, name[0].toUpperCase() + name.slice(1).replace("-", " ")])
      : Object.entries(Patterns.CUSTOM_STYLES);
    $("custom-mode").replaceChildren(...modes.map(([value, textContent]) => make("option", { value, textContent })));
    $("custom-note").textContent = modesFor
      ? "The light stores this pattern and plays it by itself."
      : "The whole string changes colour together. Your light can’t store patterns, so this page plays them: keep it open.";
  }

  const customColors = ["#ff0000", "#00ff00", "#0000ff"];

  function drawCustom() {
    $("custom-colors").replaceChildren(...customColors.map((hex, i) => {
      const cell = make("span");
      const input = make("input", { type: "color", value: hex });
      input.setAttribute("aria-label", `Colour ${i + 1}`);
      input.oninput = () => { customColors[i] = input.value; };
      const remove = make("button", { className: "small", textContent: "Remove", disabled: customColors.length === 1 });
      remove.setAttribute("aria-label", `Remove colour ${i + 1}`);
      remove.onclick = () => { customColors.splice(i, 1); drawCustom(); };
      cell.append(input, remove);
      return cell;
    }));
    $("add-color").disabled = customColors.length >= 15;
  }
  drawCustom();
  $("add-color").onclick = () => { customColors.push("#ffffff"); drawCustom(); };

  function sendCustom() {
    if (!light.hasCustom) {
      const style = $("custom-mode").value;
      play(`Own pattern: ${style}`, style, [...customColors], null, `your own ${style} pattern`);
      return;
    }
    const mode = Number($("custom-mode").value);
    const name = P.CUSTOM_MODES[mode];
    player.stop();
    current = { type: "custom" };
    press(null);
    light.send(`Own pattern: ${name}, ${customColors.length} colours`, P.custom(mode, speed(), customColors), { key: "pattern" });
    show({ colors: [...customColors], direction: name === "static" ? 0 : /back$/.test(name) ? -1 : 1, on: true },
      `your own ${name.replace("-", " ")} pattern`);
  }
  $("send-custom").onclick = sendCustom;
  $("stop").onclick = () => { player.stop(); press(null); render(); };

  $("speed").oninput = () => {
    $("speed-value").textContent = `${speed()}%`;
    if (current?.type === "effect") light.send(`Speed ${speed()}%`, P.speed(speed()), { key: "speed" });
  };
  // A pattern of your own carries its speed inside, so it is sent again once the slider is let go.
  $("speed").onchange = () => { if (current?.type === "custom") sendCustom(); };

  $("length-form").onsubmit = (event) => {
    event.preventDefault();
    const count = $("led-count").valueAsNumber;
    const note = $("length-note");
    try {
      light.send(`Number of LEDs: ${count}`, P.ledCount(count));
      note.textContent = `Sent ${count}. Play an effect to check it: if it stops before the end of the string, use a higher number. If it runs past the end, use a lower one.`;
      note.classList.remove("bad");
    } catch (error) {
      note.textContent = error.message;
      note.classList.add("bad");
    }
  };

  $("run-setup").onclick = () => {
    player.stop();
    light.send("MELK setup message", P.MELK_SETUP, { gap: 1000 });
  };

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(tab) {
    for (const other of tabs) {
      const selected = other === tab;
      other.setAttribute("aria-selected", selected);
      other.tabIndex = selected ? 0 : -1;
      $(other.getAttribute("aria-controls")).hidden = !selected;
    }
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = (event) => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!move) return;
      const next = tabs[(i + move + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    };
  });

  // ---------- Connection ----------

  function explain(error) {
    if (!error) return "";
    if (/adapter not available|globally disabled/i.test(error.message)) return "This computer’s Bluetooth is off or missing. Turn it on, then try again.";
    if (error.name === "SecurityError") return "Chrome blocked Bluetooth for this page. Allow it in the site settings, then try again.";
    if (light.state === "failed") return "Chrome couldn’t get a steady connection to the light. Turn off Bluetooth on any phone with the light’s app, unplug the light for 10 seconds, plug it back in and try again.";
    return error.message;
  }

  function render() {
    const { state } = light;
    // A pattern goes on after a reconnect, but not after a disconnect or a failure.
    if (state === "idle" || state === "failed") player.stop();
    drawModes();
    $("playing").hidden = !player.playing;
    const connected = state === "connected";
    const busy = state === "connecting" || state === "choosing";
    const box = $("connection");
    box.dataset.state = state;
    box.classList.toggle("has-error", Boolean(light.error));
    $("status-text").textContent = {
      idle: "Not connected",
      choosing: "Choose your light in Chrome’s list",
      connecting: light.attempt > 1 ? `Connecting, try ${light.attempt} of ${light.attempts}` : light.drops ? "Reconnecting" : "Connecting",
      connected: "Connected",
      failed: "Could not connect",
    }[state];
    $("device-name").textContent = light.device?.name?.trim() || (light.device ? "Unnamed light" : "No light chosen");
    $("advice").textContent = explain(light.error)
      || (state === "idle" ? "Close the phone app first. The lights accept one connection at a time." : "");
    $("connect").textContent = connected ? "Disconnect" : state === "connecting" ? "Cancel" : state === "failed" ? "Try again" : "Connect";
    $("connect").classList.toggle("primary", !connected && !busy);
    $("connect").disabled = state === "choosing" || !navigator.bluetooth;
    $("other").hidden = state !== "failed";
    $("facts").hidden = !connected;
    $("controls").disabled = !connected;
    $("raw-send").disabled = !connected;
    $("setup").hidden = $("length").hidden = !light.isMelk;
    $("listen").disabled = !connected || light.listening;
    $("listen").textContent = light.listening ? "Listening" : "Listen for replies";
    $("fact-sent").textContent = light.failed ? `${light.sent} (${light.failed} failed)` : light.sent;
    $("fact-drops").textContent = light.drops;
    $("fact-mode").textContent = light.writeMode ?? "";
    $("fact-firmware-box").hidden = !light.info.firmware;
    $("fact-firmware").textContent = light.info.firmware ?? "";
    const last = light.lastCommand;
    $("fact-last").textContent = last ? `${last.label}${last.ok ? "" : " (failed)"}` : "None yet";
    paint();
    tick();
  }

  function tick() {
    if (!light.connectedAt) return;
    const total = Math.floor((Date.now() - light.connectedAt) / 1000);
    const two = (n) => String(n).padStart(2, "0");
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    $("fact-time").textContent = hours ? `${hours}:${two(minutes)}:${two(total % 60)}` : `${minutes}:${two(total % 60)}`;
  }
  setInterval(tick, 1000);

  $("connect").onclick = () => {
    if (light.state === "connected" || light.state === "connecting") light.close();
    else if (light.state === "failed") light.open();
    else light.choose();
  };
  $("other").onclick = () => light.choose();
  light.addEventListener("change", render);

  // ---------- Debug log ----------

  // Entries are kept while the log is hidden, so that switching it on after a problem shows what happened.
  const entries = [];
  const LIMIT = 500;
  const asText = (entry) => `${entry.time}  ${entry.mark} ${entry.text}`;

  function drawEntry(entry) {
    const line = make("div", { className: entry.level });
    line.append(make("span", { className: "time", textContent: `${entry.time}  ` }), `${entry.mark} ${entry.text}`);
    const box = $("log");
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
    box.append(line);
    while (box.childElementCount > LIMIT) box.firstChild.remove();
    if (atEnd) box.scrollTop = box.scrollHeight;
  }

  function log(level, text) {
    const now = new Date();
    const time = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, "0")}`;
    const entry = { level, text, time, mark: { out: "→", in: "←", error: "✗", warn: "!", ok: "✓" }[level] ?? "·" };
    entries.push(entry);
    if (entries.length > LIMIT) entries.shift();
    if ($("debug-toggle").checked) drawEntry(entry);
  }
  light.addEventListener("log", (event) => log(event.detail.level, event.detail.text));

  const storage = {
    get: () => { try { return localStorage.getItem("debug") === "1"; } catch { return false; } },
    set: (on) => { try { localStorage.setItem("debug", on ? "1" : "0"); } catch { /* storage is blocked */ } },
  };
  function toggleDebug() {
    const on = $("debug-toggle").checked;
    storage.set(on);
    $("debug").hidden = !on;
    $("log").replaceChildren();
    if (on) entries.forEach(drawEntry);
  }
  $("debug-toggle").onchange = toggleDebug;
  $("debug-toggle").checked = storage.get();
  toggleDebug();

  async function copy(button, text) {
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed";
    }
    setTimeout(() => { button.textContent = label; }, 1500);
  }
  $("copy-log").onclick = () => copy($("copy-log"), entries.map(asText).join("\n"));
  $("clear-log").onclick = () => { entries.length = 0; $("log").replaceChildren(); };
  $("copy-flag").onclick = () => copy($("copy-flag"), "chrome://flags/#enable-experimental-web-platform-features");
  $("listen").onclick = () => light.listen();
  $("raw").onsubmit = (event) => {
    event.preventDefault();
    $("raw-error").textContent = "";
    try {
      const packet = P.fromHex($("raw-input").value);
      player.stop();
      light.send("Raw packet", [packet]);
    } catch (error) {
      $("raw-error").textContent = error.message;
    }
  };

  // ---------- Start ----------

  log("info", navigator.userAgent);
  log("info", `Secure page: ${isSecureContext}, Web Bluetooth: ${Boolean(navigator.bluetooth)}`);
  if (navigator.bluetooth) {
    navigator.bluetooth.getAvailability().then((available) => {
      log(available ? "info" : "warn", `Bluetooth adapter available: ${available}`);
    });
  } else {
    $("unsupported").hidden = false;
    const chromium = /Chrome\//.test(navigator.userAgent);
    $("flag-steps").hidden = !chromium || !isSecureContext;
    $("unsupported-text").textContent = !isSecureContext
      ? "Chrome allows Bluetooth only on https:// or http://localhost addresses. Open the page from one of those."
      : chromium
        ? "On Linux, Chrome keeps Bluetooth for web pages behind a setting:"
        : "This browser can’t use Bluetooth from a web page. Open the page in Chrome or Chromium.";
  }
  render();
})();
