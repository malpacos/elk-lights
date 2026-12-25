// Packets for ELK/MELK lights. Must stay byte-for-byte equal to elk_lights.py (see protocol.test.js).
// A classic script rather than a module, so that index.html also works when opened as a file.
(function (root) {
  "use strict";

  const PREFIXES = ["MELK", "ELK", "LEDBLE", "ELBU", "LED", "JSY"];
  const CUSTOM_MODES = ["static", "breathe", "strobe", "flow", "flow-back", "closing", "opening",
    "chase", "chase-back", "stack-mono", "stack-multi"];

  // The index is the effect number.
  const EFFECTS = [
    "Auto Play", "Magic Forward", "Magic Back", "7-Color Trans", "7-Color Trans Back",
    "R-G-B Trans", "R-G-B Trans Back", "Y-C-P Trans", "Y-C-P Trans Back", "6-Color to Red",
    "6-Color to Red Back", "6-Color to Green", "6-Color to Green Back", "6-Color to Blue",
    "6-Color to Blue Back", "6-Color to Cyan", "6-Color to Cyan Back", "6-Color to Yellow",
    "6-Color to Yellow Back", "6-Color to Purple", "6-Color to Purple Back", "6-Color to White",
    "6-Color to White Back", "7-Color Tail", "7-Color Tail Back", "Red Tail", "Red Tail Back",
    "Green Tail", "Green Tail Back", "Blue Tail", "Blue Tail Back", "Yellow Tail",
    "Yellow Tail Back", "Cyan Tail", "Cyan Tail Back", "Purple Tail", "Purple Tail Back",
    "White Tail", "White Tail Back", "7-Color Water", "7-Color Water Back", "R-G-B Water",
    "R-G-B Water Back", "Y-C-P Water", "Y-C-P Water Back", "R-G Water", "R-G Water Back",
    "G-B Water", "G-B Water Back", "Y-B Water", "Y-B Water Back", "Y-C Water", "Y-C Water Back",
    "C-P Water", "C-P Water Back", "White Water", "White Water Back", "7-Color Close",
    "7-Color Open", "R-G-B Close", "R-G-B Open", "Y-C-P Close", "Y-C-P Open", "Red Close",
    "Red Open", "Green Close", "Green Open", "Blue Close", "Blue Open", "Yellow Close",
    "Yellow Open", "Cyan Close", "Cyan Open", "Purple Close", "Purple Open", "White Close",
    "White Open", "7-Color Race", "7-Color Race Back", "R-G-B Race", "R-G-B Race Back",
    "Y-C-P Race", "Y-C-P Race Back", "7-Color Wave", "7-Color Wave Back", "R-G-B Wave",
    "R-G-B Wave Back", "Y-C-P Wave", "Y-C-P Wave Back", "Red Running", "Red Run Back",
    "Green Running", "Green Run Back", "Blue Running", "Blue Run Back", "Yellow Running",
    "Yellow Run Back", "Cyan Running", "Cyan Run Back", "Purple Running", "Purple Run Back",
    "White Running", "White Run Back", "7-Color Running", "7-Color Run Back", "R-G-B Running",
    "R-G-B Run Back", "Y-C-P Running", "Y-C-P Run Back", "B-P-C-Y Running", "B-P-C-Y Run Back",
    "B-G-C-Y Running", "B-G-C-Y Run Back", "Red-Dot in White Running",
    "Red-Dot in White Run Back", "Green-Dot in Red Running", "Green-Dot in Red Run Back",
    "Blue-Dot in Green Running", "Blue-Dot in Green Run Back", "Yellow-Dot in Blue Running",
    "Yellow-Dot in Blue Run Back", "Cyan-Dot in Yellow Running", "Cyan-Dot in Yellow Run Back",
    "Purple-Dot in Cyan Running", "Purple-Dot in Cyan Run Back", "White-Dot in Purple Running",
    "White-Dot in Purple Run Back", "White-Dot in Red Running", "White-Dot in Red Run Back",
    "7-Color in Red Running", "7-Color in Red Run Back", "7-Color in Green Running",
    "7-Color in Green Run Back", "7-Color in Blue Running", "7-Color in Blue Run Back",
    "7-Color in Yellow Running", "7-Color in Yellow Run Back", "7-Color in Cyan Running",
    "7-Color in Cyan Run Back", "7-Color in Purple Running", "7-Color in Purple Run Back",
    "7-Color in White Running", "7-Color in White Run Back", "W-R-W Flow", "W-R-W Flow Back",
    "W-G-W Flow", "W-G-W Flow Back", "W-B-W Flow", "W-B-W Flow Back", "W-Y-W Flow",
    "W-Y-W Flow Back", "W-C-W Flow", "W-C-W Flow Back", "W-P-W Flow", "W-P-W Flow Back",
    "R-W-R Flow", "R-W-R Flow Back", "G-W-G Flow", "G-W-G Flow Back", "B-W-B Flow",
    "B-W-B Flow Back", "Y-W-Y Flow", "Y-W-Y Flow Back", "C-W-C Flow", "C-W-C Flow Back",
    "P-W-P Flow", "P-W-P Flow Back", "Green-Dot in Blue Running", "Green-Dot in Blue Run Back",
    "Green-Dot in Red Running", "Green-Dot in Red Run Back", "Red-Dot in Blue Running",
    "Red-Dot in Blue Run Back", "Cyan-Dot in Yellow Running", "Cyan-Dot in Yellow Run Back",
    "Yellow-Dot in Purple Running", "Yellow-Dot in Purple Run Back",
    "White-Dot in Yellow Running", "White-Dot in Yellow Run Back", "Yellow-Dot in White Running",
    "Yellow-Dot in White Run Back", "7-Color Flush", "7-Color Flush Back", "R-G-B Flush",
    "R-G-B Flush Back", "Y-C-P Flush", "Y-C-P Flush Back", "7-Color Flush Close",
    "7-Color Flush Open", "R-G-B Flush Close", "R-G-B Flush Open", "Y-C-P Flush Close",
    "Y-C-P Flush Open", "7-Color Jump", "R-G-B Jump", "Y-C-P Jump", "7-Color Strobe",
    "R-G-B Strobe", "Y-C-P Strobe", "7-Color Gradual", "R-Y Gradual", "R-P Gradual",
    "G-C Gradual", "G-Y Gradual", "B-P Gradual", "Red Marquee", "Green Marquee", "Blue Marquee",
    "Yellow Marquee", "Cyan Marquee", "Purple Marquee", "White Marquee", "7-Color Energy",
  ];

  // The first scene is number 1.
  const SCENES = [
    "Sunrise", "Sunset", "Birthday", "Candlelight", "Fireworks", "Party", "Dating", "Starry sky",
    "Romantic", "Disco", "Rainbow", "Movie", "Christmas", "Flowing", "Sleeping", "Ocean",
    "Forest", "Reading", "Working", "Dazzle", "Gentle", "Wedding", "Snow", "Fire", "Lightning",
    "Valentine's Day", "Halloween", "Warning",
  ];

  function byte(value, high = 100) {
    if (!Number.isInteger(value) || value < 0 || value > high) {
      throw new RangeError(`${value} is outside 0-${high}`);
    }
    return value;
  }

  function rgb(hex) {
    const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!match) throw new RangeError(`colour must look like ff0000, got "${hex}"`);
    return match.slice(1).map((part) => parseInt(part, 16));
  }

  const power = (on) => [[0x7e, 4, 4, on ? 1 : 0, 0, on ? 1 : 0, 0xff, 0, 0xef]];
  const color = (hex) => [[0x7e, 7, 5, 3, ...rgb(hex), 0x10, 0xef]];
  const brightness = (percent) => [[0x7e, 4, 1, byte(percent), 0xff, 0xff, 0xff, 0, 0xef]];
  const speed = (percent) => [[0x7e, 4, 2, byte(percent), 0xff, 0xff, 0xff, 0, 0xef]];
  const effect = (id, percent) => [[0x7e, 5, 3, byte(id, 255), 6, 0xff, 0xff, 0, 0xef], ...speed(percent)];
  const scene = (id) => [[0x7e, 5, 0x31, byte(id, 255), 7, 0xff, 0xff, 1, 0xef]];

  // 0x32 header, 0x33 colour packets (two colours each), 0x34 footer.
  function custom(mode, percent, colors) {
    if (colors.length < 1 || colors.length > 15) throw new RangeError("give 1 to 15 colours");
    const size = colors.length * 3;
    const packets = [[0x7e, 0x32, size & 255, size >> 8, 0, 0, 0xff, 0xff, 0xef]];
    for (let i = 0; i < colors.length; i += 2) {
      const data = colors.slice(i, i + 2).flatMap(rgb);
      while (data.length < 6) data.push(0xff);
      packets.push([0x7e, 0x33, ...data, i / 2 + 1]);
    }
    packets.push([0x7e, 0x34, byte(mode, 10), 0, byte(percent), 0xff, 0xff, 0xff, 0xef]);
    const checksum = packets.flat().reduce((sum, value) => sum + value, 0) & 0xffff;
    packets[0][4] = checksum >> 8;
    packets[0][5] = checksum & 255;
    return packets;
  }

  // Tells the controller how many LEDs its string has. It keeps the value. Low byte first. Not in
  // elk_lights.py; taken from naberezny/controle-led-melk, which tested it on a MELK-OA10.
  function ledCount(count) {
    if (!Number.isInteger(count) || count < 10 || count > 1000) throw new RangeError("Enter a whole number from 10 to 1000");
    return [[0x7e, 7, 0x21, count & 255, count >> 8, 0, 0xff, 0, 0xef]];
  }

  // Some MELK lights ignore commands until they get these two, about a second apart. The second
  // one can switch the light off. Not in elk_lights.py; taken from the elkbledom project.
  const MELK_SETUP = [[0x7e, 0x07, 0x83], [0x7e, 0x04, 0x04]];

  const toHex = (packet) => Array.from(packet, (b) => b.toString(16).padStart(2, "0")).join(" ");

  function fromHex(text) {
    const digits = text.replace(/0x|[\s,:]/gi, "");
    if (!/^([0-9a-f]{2}){1,20}$/i.test(digits)) {
      throw new RangeError("Enter 1 to 20 bytes in hex, such as 7e 04 04 01 00 01 ff 00 ef");
    }
    return digits.match(/../g).map((pair) => parseInt(pair, 16));
  }

  const api = { PREFIXES, CUSTOM_MODES, EFFECTS, SCENES, MELK_SETUP,
    power, color, brightness, speed, effect, scene, custom, ledCount, toHex, fromHex };
  if (typeof module === "object") module.exports = api;
  else root.Protocol = api;
})(this);
