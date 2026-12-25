import unittest

from elk_lights import build


def packets(command, *args):
    return [p.hex(" ") for p in build(command, list(args))]


class PacketTests(unittest.TestCase):
    def test_power(self):
        self.assertEqual(packets("on"), ["7e 04 04 01 00 01 ff 00 ef"])
        self.assertEqual(packets("off"), ["7e 04 04 00 00 00 ff 00 ef"])

    def test_color(self):
        self.assertEqual(packets("color", "ff0000"), ["7e 07 05 03 ff 00 00 10 ef"])

    def test_effect_with_speed(self):
        self.assertEqual(packets("effect", "1", "80"),
                         ["7e 05 03 01 06 ff ff 00 ef", "7e 04 02 50 ff ff ff 00 ef"])

    def test_custom_checksum(self):
        result = build("custom", ["flow", "50", "ff0000", "00ff00", "0000ff"])
        header = bytearray(result[0])
        checksum = header[4] << 8 | header[5]
        header[4] = header[5] = 0
        self.assertEqual(checksum, sum(header) + sum(map(sum, result[1:])))

    def test_rejects_bad_values(self):
        for command, value in (("brightness", "200"), ("color", "xx"), ("nope", "1")):
            with self.assertRaises(ValueError):
                build(command, [value])


if __name__ == "__main__":
    unittest.main()
