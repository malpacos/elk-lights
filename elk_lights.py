#!/usr/bin/env python3
"""Control ELK/MELK Bluetooth LED lights (Magic Lantern / LotusLamp X) from Linux.

Packets were taken from the decompiled Android apps. Needs: pip install bleak

  elk_lights.py scan
  elk_lights.py list
  elk_lights.py ADDRESS on | off
  elk_lights.py ADDRESS color ff0000
  elk_lights.py ADDRESS brightness 50        (0-100)
  elk_lights.py ADDRESS effect 1 [speed]     (number from "list", speed 0-100)
  elk_lights.py ADDRESS scene 3              (number from "list")
  elk_lights.py ADDRESS custom MODE SPEED ff0000 00ff00 ...   (up to 15 colours)

Add --dry-run to print packets without using Bluetooth.
"""
import asyncio
import sys

WRITE_UUID = "0000fff3-0000-1000-8000-00805f9b34fb"
PREFIXES = ("ELK", "MELK", "LEDBLE", "ELBU", "LED", "JSY")
CUSTOM_MODES = ["static", "breathe", "strobe", "flow", "flow-back", "closing", "opening",
                "chase", "chase-back", "stack-mono", "stack-multi"]

EFFECTS = {0: 'Auto Play',
 1: 'Magic Forward',
 2: 'Magic Back',
 3: '7-Color Trans',
 4: '7-Color Trans Back',
 5: 'R-G-B Trans',
 6: 'R-G-B Trans Back',
 7: 'Y-C-P Trans',
 8: 'Y-C-P Trans Back',
 9: '6-Color to Red',
 10: '6-Color to Red Back',
 11: '6-Color to Green',
 12: '6-Color to Green Back',
 13: '6-Color to Blue',
 14: '6-Color to Blue Back',
 15: '6-Color to Cyan',
 16: '6-Color to Cyan Back',
 17: '6-Color to Yellow',
 18: '6-Color to Yellow Back',
 19: '6-Color to Purple',
 20: '6-Color to Purple Back',
 21: '6-Color to White',
 22: '6-Color to White Back',
 23: '7-Color Tail',
 24: '7-Color Tail Back',
 25: 'Red Tail',
 26: 'Red Tail Back',
 27: 'Green Tail',
 28: 'Green Tail Back',
 29: 'Blue Tail',
 30: 'Blue Tail Back',
 31: 'Yellow Tail',
 32: 'Yellow Tail Back',
 33: 'Cyan Tail',
 34: 'Cyan Tail Back',
 35: 'Purple Tail',
 36: 'Purple Tail Back',
 37: 'White Tail',
 38: 'White Tail Back',
 39: '7-Color Water',
 40: '7-Color Water Back',
 41: 'R-G-B Water',
 42: 'R-G-B Water Back',
 43: 'Y-C-P Water',
 44: 'Y-C-P Water Back',
 45: 'R-G Water',
 46: 'R-G Water Back',
 47: 'G-B Water',
 48: 'G-B Water Back',
 49: 'Y-B Water',
 50: 'Y-B Water Back',
 51: 'Y-C Water',
 52: 'Y-C Water Back',
 53: 'C-P Water',
 54: 'C-P Water Back',
 55: 'White Water',
 56: 'White Water Back',
 57: '7-Color Close',
 58: '7-Color Open',
 59: 'R-G-B Close',
 60: 'R-G-B Open',
 61: 'Y-C-P Close',
 62: 'Y-C-P Open',
 63: 'Red Close',
 64: 'Red Open',
 65: 'Green Close',
 66: 'Green Open',
 67: 'Blue Close',
 68: 'Blue Open',
 69: 'Yellow Close',
 70: 'Yellow Open',
 71: 'Cyan Close',
 72: 'Cyan Open',
 73: 'Purple Close',
 74: 'Purple Open',
 75: 'White Close',
 76: 'White Open',
 77: '7-Color Race',
 78: '7-Color Race Back',
 79: 'R-G-B Race',
 80: 'R-G-B Race Back',
 81: 'Y-C-P Race',
 82: 'Y-C-P Race Back',
 83: '7-Color Wave',
 84: '7-Color Wave Back',
 85: 'R-G-B Wave',
 86: 'R-G-B Wave Back',
 87: 'Y-C-P Wave',
 88: 'Y-C-P Wave Back',
 89: 'Red Running',
 90: 'Red Run Back',
 91: 'Green Running',
 92: 'Green Run Back',
 93: 'Blue Running',
 94: 'Blue Run Back',
 95: 'Yellow Running',
 96: 'Yellow Run Back',
 97: 'Cyan Running',
 98: 'Cyan Run Back',
 99: 'Purple Running',
 100: 'Purple Run Back',
 101: 'White Running',
 102: 'White Run Back',
 103: '7-Color Running',
 104: '7-Color Run Back',
 105: 'R-G-B Running',
 106: 'R-G-B Run Back',
 107: 'Y-C-P Running',
 108: 'Y-C-P Run Back',
 109: 'B-P-C-Y Running',
 110: 'B-P-C-Y Run Back',
 111: 'B-G-C-Y Running',
 112: 'B-G-C-Y Run Back',
 113: 'Red-Dot in White Running',
 114: 'Red-Dot in White Run Back',
 115: 'Green-Dot in Red Running',
 116: 'Green-Dot in Red Run Back',
 117: 'Blue-Dot in Green Running',
 118: 'Blue-Dot in Green Run Back',
 119: 'Yellow-Dot in Blue Running',
 120: 'Yellow-Dot in Blue Run Back',
 121: 'Cyan-Dot in Yellow Running',
 122: 'Cyan-Dot in Yellow Run Back',
 123: 'Purple-Dot in Cyan Running',
 124: 'Purple-Dot in Cyan Run Back',
 125: 'White-Dot in Purple Running',
 126: 'White-Dot in Purple Run Back',
 127: 'White-Dot in Red Running',
 128: 'White-Dot in Red Run Back',
 129: '7-Color in Red Running',
 130: '7-Color in Red Run Back',
 131: '7-Color in Green Running',
 132: '7-Color in Green Run Back',
 133: '7-Color in Blue Running',
 134: '7-Color in Blue Run Back',
 135: '7-Color in Yellow Running',
 136: '7-Color in Yellow Run Back',
 137: '7-Color in Cyan Running',
 138: '7-Color in Cyan Run Back',
 139: '7-Color in Purple Running',
 140: '7-Color in Purple Run Back',
 141: '7-Color in White Running',
 142: '7-Color in White Run Back',
 143: 'W-R-W Flow',
 144: 'W-R-W Flow Back',
 145: 'W-G-W Flow',
 146: 'W-G-W Flow Back',
 147: 'W-B-W Flow',
 148: 'W-B-W Flow Back',
 149: 'W-Y-W Flow',
 150: 'W-Y-W Flow Back',
 151: 'W-C-W Flow',
 152: 'W-C-W Flow Back',
 153: 'W-P-W Flow',
 154: 'W-P-W Flow Back',
 155: 'R-W-R Flow',
 156: 'R-W-R Flow Back',
 157: 'G-W-G Flow',
 158: 'G-W-G Flow Back',
 159: 'B-W-B Flow',
 160: 'B-W-B Flow Back',
 161: 'Y-W-Y Flow',
 162: 'Y-W-Y Flow Back',
 163: 'C-W-C Flow',
 164: 'C-W-C Flow Back',
 165: 'P-W-P Flow',
 166: 'P-W-P Flow Back',
 167: 'Green-Dot in Blue Running',
 168: 'Green-Dot in Blue Run Back',
 169: 'Green-Dot in Red Running',
 170: 'Green-Dot in Red Run Back',
 171: 'Red-Dot in Blue Running',
 172: 'Red-Dot in Blue Run Back',
 173: 'Cyan-Dot in Yellow Running',
 174: 'Cyan-Dot in Yellow Run Back',
 175: 'Yellow-Dot in Purple Running',
 176: 'Yellow-Dot in Purple Run Back',
 177: 'White-Dot in Yelllow Running',
 178: 'White-Dot in Yelllow Run Back',
 179: 'Yellow-Dot in White Running',
 180: 'Yellow-Dot in White Run Back',
 181: '7-Color Flush',
 182: '7-Color Flush Back',
 183: 'R-G-B Flush',
 184: 'R-G-B Flush Back',
 185: 'Y-C-P Flush',
 186: 'Y-C-P Flush Back',
 187: '7-Color Flush Close',
 188: '7-Color Flush Open',
 189: 'R-G-B Flush Close',
 190: 'R-G-B Flush Open',
 191: 'Y-C-P Flush Close',
 192: 'Y-C-P Flush Open',
 193: '7-Color Jump',
 194: 'R-G-B Jump',
 195: 'Y-C-P Jump',
 196: '7-Color Strobe',
 197: 'R-G-B Strobe',
 198: 'Y-C-P Strobe',
 199: '7-Color Gradual',
 200: 'R-Y Gradual',
 201: 'R-P Gradual',
 202: 'G-C Gradual',
 203: 'G-Y Gradual',
 204: 'B-P Gradual',
 205: 'Red Marquee',
 206: 'Green Marquee',
 207: 'Blue Marquee',
 208: 'Yellow Marquee',
 209: 'Cyan Marquee',
 210: 'Purple Marquee',
 211: 'White Marquee',
 212: '7-Color Energy'}

SCENES = {1: 'Sunrise',
 2: 'Sunset',
 3: 'Birthday',
 4: 'Candlelight',
 5: 'Fireworks',
 6: 'Party',
 7: 'Datiny',
 8: 'Starry sky',
 9: 'Romantic',
 10: 'Disco',
 11: 'Rainbow',
 12: 'Movie',
 13: 'Christmas',
 14: 'Flowing',
 15: 'Sleeping',
 16: 'Ocean',
 17: 'Forest',
 18: 'Reading',
 19: 'Working',
 20: 'Dazzle',
 21: 'Gentle',
 22: 'Wedding',
 23: 'Snow',
 24: 'Fire',
 25: 'Lightning',
 26: "Valentine's Day",
 27: 'Hallowmas',
 28: 'Warnning'}


def rgb(text):
    value = bytes.fromhex(text.lstrip("#"))
    if len(value) != 3:
        raise ValueError(f"colour must look like ff0000, got {text!r}")
    return value


def number(text, low, high):
    value = int(text)
    if not low <= value <= high:
        raise ValueError(f"{value} is outside {low}-{high}")
    return value


def custom_scene(mode, speed, colors):
    """0x32 header, 0x33 colour packets (two colours each), 0x34 footer."""
    size = len(colors) * 3
    packets = [bytearray([0x7E, 0x32, size & 255, size >> 8, 0, 0, 0xFF, 0xFF, 0xEF])]
    for i in range(0, len(colors), 2):
        data = b"".join(colors[i:i + 2]).ljust(6, b"\xff")
        packets.append(bytearray([0x7E, 0x33, *data, i // 2 + 1]))
    packets.append(bytearray([0x7E, 0x34, mode, 0, speed, 0xFF, 0xFF, 0xFF, 0xEF]))
    checksum = sum(map(sum, packets)) & 0xFFFF
    packets[0][4], packets[0][5] = checksum >> 8, checksum & 255
    return [bytes(p) for p in packets]


def build(command, args):
    if command in ("on", "off"):
        v = int(command == "on")
        return [bytes([0x7E, 4, 4, v, 0, v, 0xFF, 0, 0xEF])]
    if command == "color":
        return [bytes([0x7E, 7, 5, 3, *rgb(args[0]), 0x10, 0xEF])]
    if command == "brightness":
        return [bytes([0x7E, 4, 1, number(args[0], 0, 100), 0xFF, 0xFF, 0xFF, 0, 0xEF])]
    if command == "effect":
        packets = [bytes([0x7E, 5, 3, number(args[0], 0, 255), 6, 0xFF, 0xFF, 0, 0xEF])]
        if len(args) > 1:
            packets.append(bytes([0x7E, 4, 2, number(args[1], 0, 100), 0xFF, 0xFF, 0xFF, 0, 0xEF]))
        return packets
    if command == "scene":
        return [bytes([0x7E, 5, 0x31, number(args[0], 0, 255), 7, 0xFF, 0xFF, 1, 0xEF])]
    if command == "custom":
        mode = CUSTOM_MODES.index(args[0]) if args[0] in CUSTOM_MODES else number(args[0], 0, 10)
        colors = [rgb(c) for c in args[2:]]
        if not 1 <= len(colors) <= 15:
            raise ValueError("give 1 to 15 colours")
        return custom_scene(mode, number(args[1], 0, 100), colors)
    raise ValueError(f"unknown command {command!r}")


async def scan():
    from bleak import BleakScanner
    print("Scanning for 10 seconds...")
    found = await BleakScanner.discover(timeout=10, return_adv=True)
    rows = [(adv.rssi, dev.address, adv.local_name or dev.name or "") for dev, adv in found.values()]
    rows = [r for r in rows if r[2].upper().startswith(PREFIXES)]
    for rssi, address, name in sorted(rows, reverse=True):
        print(f"{address}  {rssi:4} dBm  {name}")
    if not rows:
        print("No matching lights. Is the phone app closed and the string powered?")


async def send(address, packets):
    from bleak import BleakClient, BleakScanner
    device = await BleakScanner.find_device_by_address(address, timeout=15)
    if device is None:
        sys.exit("Device not found. Close the phone app and check the address.")
    if "ELK-*" in (device.name or ""):
        sys.exit("This model encrypts some commands; this script does not support that yet.")
    async with BleakClient(device) as client:
        for packet in packets:
            await client.write_gatt_char(WRITE_UUID, packet)
            await asyncio.sleep(0.1)
    print("Sent.")


def main():
    args = [a for a in sys.argv[1:] if a != "--dry-run"]
    if args == ["scan"]:
        return asyncio.run(scan())
    if args == ["list"]:
        for title, table in (("Effects", EFFECTS), ("Scenes", SCENES)):
            print(title)
            for key, name in table.items():
                print(f"  {key:3}  {name}")
        print("Custom modes: " + ", ".join(CUSTOM_MODES))
        return
    if len(args) < 2:
        sys.exit(__doc__)
    try:
        packets = build(args[1], args[2:])
    except (ValueError, IndexError) as error:
        sys.exit(f"Bad command: {error}\n{__doc__}")
    if "--dry-run" in sys.argv:
        for packet in packets:
            print(packet.hex(" "))
        return
    asyncio.run(send(args[0], packets))


if __name__ == "__main__":
    main()
