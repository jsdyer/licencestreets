import unittest, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from collect import year, group


class Test(unittest.TestCase):
    def test_year(self):
        self.assertEqual(
            [year(x) for x in ["99", "00", "31", "2032"]], [1999, 2000, 2031, 2032]
        )
        self.assertEqual(group("MAIN ST"), group("MAIN ST"))
