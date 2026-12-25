# elk-lights

Control ELK/MELK Bluetooth LE LED lights from Chrome, or from the Linux command
line. These are the cheap USB
light strings and strips whose QR code points to elklantern.com and which are
normally controlled by the Magic Lantern or LotusLamp X phone apps.

**Status:** colour and effects are confirmed on a `MELK-OA10`. The other packets
match what the Android apps build. Reports are welcome.

## Web app

A page that connects to the lights from Chrome or Chromium. It has power,
brightness, colour, effects, scenes and patterns of your own, and an optional
debug log with every packet.

1. On Linux, open `chrome://flags/#enable-experimental-web-platform-features`,
   set it to Enabled and relaunch Chrome. Other systems don't need this.
2. Open <https://malpacos.github.io/elk-lights/>, press **Connect** and pick
   your light.

Close the phone app first: the lights accept one connection at a time. If a
`MELK` light connects but ignores commands, press **Send setup message**, then
**Turn on**.

If you shortened or extended a `MELK` string, set **Number of LEDs** so that
effects fit it. The light stores the value.

### WLED-style version

<https://malpacos.github.io/elk-lights/wled/> controls the same light with the
layout, effects and palettes of [WLED](https://github.com/wled/WLED) 16.1. Press
**Disconnect** on the main page first.

WLED sets every LED by itself and these lights can't, so each effect is marked:

- **Close match** (15): WLED lights the whole string in one colour too. The page
  plays it, so it has to stay open.
- **Similar** (70): the light's own nearest effect, or the right colours without
  the movement.
- **Can't play** (134): effects that need single LEDs, a 2D matrix or a
  microphone.

Palette colours are approximate. WLED comes without presets, so the starter
presets are made for this page. Your own are stored in the browser. The page
uses no WLED code.

To run the pages from a clone instead, use one of these and open
<http://localhost:8000> or
<http://localhost:8000/wled/>:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

```bash
nix --extra-experimental-features 'nix-command flakes' run .#web
```

Changes to `web/` on `main` are published to GitHub Pages by
`.github/workflows/pages.yml`.

The rest of this page is about the command line script, `elk_lights.py`.

## NixOS

Enable Bluetooth in your configuration and rebuild:

```nix
hardware.bluetooth.enable = true;
```

Then, from a clone of this repository:

```bash
nix --extra-experimental-features 'nix-command flakes' run . -- scan
```

## Other Linux

Needs Python 3, BlueZ and a Bluetooth 4.0+ adapter.

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

```bash
.venv/bin/python elk_lights.py scan
```

## Commands

Close the phone app first: the lights accept one connection at a time.

| Command | What it does |
|---|---|
| `scan` | Find nearby lights |
| `list` | Show effects, scenes and custom modes |
| `ADDRESS on` / `off` | Power |
| `ADDRESS color ff0000` | One colour for the whole string |
| `ADDRESS brightness 50` | Brightness, 0-100 |
| `ADDRESS effect 1 80` | Effect number, optional speed 0-100 |
| `ADDRESS scene 13` | Built-in scene |
| `ADDRESS custom flow 50 ff0000 00ff00` | Up to 15 colours of your own |

Add `--dry-run` to print the packets without using Bluetooth.

## Limits

- Custom colours are enabled in the app only for some models, such as
  `MELK-OD`, `MELK-OE`, `MELK-OG` and `MELK-OH`. `MELK-OF` needs an extra setup
  packet that is not implemented.
- The app shows scenes only for `MELK-OC` and `MELK-OT`. Others, such as
  `MELK-OA10`, react to scene and custom packets unreliably. For them the web
  app builds scenes from colours and effects, and plays your own patterns by
  sending one colour after another, so the page has to stay open.
- Models with `ELK-*` (including the asterisk) in the name encrypt some
  commands and are not supported.
- Individual LEDs cannot be set.

## Protocol

Commands are written to characteristic `fff3`. Most are 9 bytes, starting with
`7e` and ending with `ef`:

| Packet | Meaning |
|---|---|
| `7e 04 04 01 00 01 ff 00 ef` | On |
| `7e 04 04 00 00 00 ff 00 ef` | Off |
| `7e 07 05 03 RR GG BB 10 ef` | Colour |
| `7e 04 01 NN ff ff ff 00 ef` | Brightness |
| `7e 05 03 NN 06 ff ff 00 ef` | Effect |
| `7e 04 02 NN ff ff ff 00 ef` | Effect speed |
| `7e 05 31 NN 07 ff ff 01 ef` | Scene |
| `7e 07 21 LO HI 00 ff 00 ef` | Number of LEDs, low byte first (web app only) |

Unofficial, and not affiliated with the manufacturer. See also
[elkbledom](https://github.com/dave-code-ruiz/elkbledom) for Home Assistant and
[controle-led-melk](https://github.com/naberezny/controle-led-melk), the source
of the LED count packet.

## Tests

```bash
python3 -m unittest
```

```bash
node --test
```

The second one also checks that the web app builds the same packets as the script.

## License

MIT
