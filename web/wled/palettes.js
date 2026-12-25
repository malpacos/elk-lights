// WLED's palettes by name and number. The colours are our own short versions, picked by eye to suggest
// each palette, so they are not exact copies.
(function (root) {
  "use strict";

  const parse = (hex) => hex.match(/[0-9a-f]{2}/gi).map((part) => parseInt(part, 16));
  const list = (text) => text.split(" ").map(parse);

  // The index is WLED's number. The first six are made from the colour slots.
  const PALETTES = [
    ["Default"], ["* Random Cycle"], ["* Color 1"], ["* Colors 1&2"], ["* Color Gradient"], ["* Colors Only"],
    ["Party", "5000b0 a00070 e00020 e07000 b0b000 c04000 d00030 7000a0 0000ff"],
    ["Cloud", "0000ff 000090 000090 4080ff a0d0ff ffffff a0d0ff"],
    ["Lava", "000000 700000 900000 ff0000 ff9000 ffffff ff9000 ff0000"],
    ["Ocean", "000060 000090 0000d0 008060 0090ff 60c0ff 40e0c0"],
    ["Forest", "004000 006000 208020 509000 80c030 30a060 60ff00"],
    ["Rainbow", "ff0000 ffa000 ffff00 00ff00 00ffff 0000ff a000ff ff0080"],
    ["Rainbow Bands", "ff0000 000000 ffb000 000000 00ff00 000000 00c0ff 000000 6000ff 000000"],
    ["Sunset", "b00000 e05000 ffa000 d04050 a000a0 4000b0 0000d0"],
    ["Rivendell", "104020 406040 809050 d0d0a0"],
    ["Breeze", "003040 10a0b0 c0e8ff 009098"],
    ["Red & Blue", "200060 900040 e82020 700040 200060 a03050"],
    ["Yellowout", "e0c000 a06000 703000"],
    ["Analogous", "2000ff 6000ff 9000ff c00070 ff0000"],
    ["Splash", "b030ff e00050 f0c0d0 d020b0"],
    ["Pastel", "3080c0 80c0a0 d0f090 ffe070 ffa080 ffe070 fff070"],
    ["Sunset 2", "b07030 604030 ffb030 e8e080 507080 001880"],
    ["Beach", "105000 d08000 ffc010 60c090 005000"],
    ["Vintage", "280818 500010 b0b020 ffc040 903020 280818"],
    ["Departure", "402000 a07030 f0d0b0 ffffff b0ffb0 00ff00 008000"],
    ["Landscape", "003000 40b020 a0f020 e0f0ff 80b0ff 1060e0"],
    ["Beech", "fff8e0 c0c080 a0ffe0 20e0e0 00a0b0 0080c0"],
    ["Sherbet", "ff6020 ff9060 ff3050 ffa0b0 ffffff 70ff50"],
    ["Hult", "ffd8ff ffb0ff f050f0 30a0e0 10b8a8"],
    ["Hult 64", "10b8a8 00a090 808810 b8b810 00a090 008070"],
    ["Drywet", "806020 f0c850 a0f070 20f0e8 0070f0 1800b0"],
    ["Jul", "e00010 106048 80c050 b00010"],
    ["Grintage", "200800 500000 a06010 d8c030 708020"],
    ["Rewhi", "b0a0d0 d89890 f09850 ff5030 c06070 8060a0"],
    ["Tertiary", "0020ff 208878 50ff00 b08810 ff2020"],
    ["Fire", "000000 500000 b00000 e04000 ff9010 ffd020 ffff40 ffffff"],
    ["Icefire", "000000 003080 0068ff 30a0ff a0e0ff ffffff"],
    ["Cyane", "309820 80c060 b08080 e0a090 ffffc0 50b0d8"],
    ["Light Pink", "501870 703088 b0b0f0 e8f8ff b090e0 c868b8"],
    ["Autumn", "600800 a03000 c0c070 b08800 c0c070 a03000 500000"],
    ["Magenta", "000000 0000ff 8000ff ff00ff ff80ff ffffff"],
    ["Magred", "000000 800080 ff00ff ff0070 ff0000"],
    ["Yelmag", "000000 ff0000 ff0080 ff00ff ff8070 ffff00"],
    ["Yelblu", "0000ff 0080ff 00ffff 80ff70 ffff00"],
    ["Orange & Teal", "009860 009860 807030 ff4800 ff4800"],
    ["Tiamat", "000818 008060 30ffc0 ff00ff 30ff98 00d8f0 c0d8ff"],
    ["April Night", "000830 00a8b0 000830 30b020 000830 ff9800 000830 e03048"],
    ["Orangery", "ff6010 ff5000 e01000 902800 ff7010 a01000 f05010 d82000"],
    ["C9", "c00000 902800 006000 000860"],
    ["Sakura", "c81008 ff4830 e03048 ff5068 e01010"],
    ["Aurora", "000830 00c818 00ff00 00f030 008800"],
    ["Atlantica", "002078 2060ff 00f030 106050 20c060"],
    ["C9 2", "008000 001878 ff0000 c83800 885000"],
    ["C9 New", "ff0000 c83800 008000 001878"],
    ["Temperature", "1058a8 00a0e0 50c8c8 c0e840 fff010 ffa000 e02020 982020"],
    ["Aurora 2", "10b008 78f800 18b080 ff5080 a860e0"],
    ["Retro Clown", "f8a820 e05050 a030e8"],
    ["Candy", "f8f010 f8a820 701898 401898 000078"],
    ["Toxy Reaf", "00f080 5080b0 9020e0"],
    ["Fairy Reaf", "e010c0 10e0e0 d0f8e0 ffffff"],
    ["Semi Blue", "000000 380858 2830a0 2058f0 401860 000000"],
    ["Pink Candy", "ffffff 3040ff f810c0 ffffff f810c0 7008a8"],
    ["Red Reaf", "204878 90c8ff ff0000 600808"],
    ["Aqua Flash", "000000 80f8f8 ffff30 ffffff ffff30 80f8f8"],
    ["Yelblu Hot", "281838 480080 580048 c83818 e07018 f8f818"],
    ["Lite Light", "000000 181818 302830 401040"],
    ["Red Flash", "000000 f80800 ffe8a0 f80800"],
    ["Blink Red", "080808 401028 d02860 ff98b8 b848d0 6840f8"],
    ["Red Shift", "681060 c02838 f0c038 e85018 e03830 100000"],
    ["Red Tide", "ff3000 f8a040 f8e080 b84008 fff070 b84008 ff6000 800800"],
    ["Candy2", "706868 283048 f8e018 e06828 283048 ffb030"],
    ["Traffic Light", "000000 00ff00 ffff00 ff0000"],
    ["Fireworks", "ff2800 ffa000 ffff00 00ff50 0070ff 8000ff ffffff"],
  ].map(([name, colors], id) => ({ id, name, stops: colors ? list(colors) : null }));

  const byName = (name) => PALETTES.find((palette) => palette.name === name).stops;

  // The colour at a position from 0 to 1. Round palettes blend from the last colour back into the first.
  function sample(stops, position, round = true) {
    if (stops.length === 1) return stops[0];
    const count = round ? stops.length : stops.length - 1;
    const place = round ? (((position % 1) + 1) % 1) * count : Math.max(0, Math.min(1, position)) * count;
    const i = Math.min(Math.floor(place), count - 1);
    const next = stops[(i + 1) % stops.length];
    // "hard" palettes jump instead of blending.
    const t = stops.hard ? 0 : place - i;
    return stops[i].map((value, k) => value + (next[k] - value) * t);
  }

  // The colours of a palette, or null when the effect should use Colour 1.
  // fallback names the palette that an effect has by default.
  function resolve(id, colors, fallback, randomColors) {
    if (id === 0) return fallback ? byName(fallback) : null;
    if (id === 1) return randomColors;
    if (id === 2) return null;
    if (id === 3) return [colors[0], colors[1]];
    if (id === 4) return [colors[2], colors[1], colors[0]];
    if (id === 5) return Object.assign([...colors], { hard: true });
    return PALETTES[id].stops;
  }

  const api = { PALETTES, sample, resolve, parse, byName };
  if (typeof module === "object") module.exports = api;
  else root.Palettes = api;
})(this);
