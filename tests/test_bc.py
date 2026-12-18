import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import bc
from build import build


class TestBC(unittest.TestCase):
    def test_first_edition(self):
        bc.verify(bc.PUBLIC)
        data = json.loads((bc.PUBLIC / "2026-12-16.json").read_bytes())
        self.assertEqual(data["columns"], [
            "Licence Number", "Licence Type", "Licence Sub Category Id",
            "Establishment", "Establishment Address City", "LG / IN"
        ])
        rows = data["rows"]
        self.assertEqual(len(rows), 10555)
        self.assertEqual(len({row[0] for row in rows}), 10555)
        self.assertEqual(sum(row[0].startswith("0") for row in rows), 1304)
        self.assertEqual(sum(not row[4] for row in rows), 455)
        self.assertEqual(sum(not row[3] for row in rows), 442)
        self.assertTrue(all(len(row) == 6 for row in rows))
        self.assertEqual(bc.selected(rows), rows)
        self.assertEqual(data["testLikeNames"], ["312465", "999999"])
        self.assertEqual(data["source"], bc.BOOK)
        self.assertEqual(data["credit"], bc.CREDIT)

    def test_exact_identifier_and_public_columns(self):
        row = ["00341", "Manufacturer", "Winery", " Sample   (00341)", None, ""]
        self.assertEqual(bc.selected([row]), [["00341", "Manufacturer", "Winery", "Sample", "", ""]])
        for bad in [
            [row, row], [row + ["extra"]], [[341, *row[1:]]],
            [["", *row[1:]]], [["00341", "Wine Store", *row[2:]]],
            [[*row[:3], "info@sample.example", "", ""]],
            [[*row[:3], "555-555-0100", "", ""]],
        ]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                bc.selected(bad)

    def test_edited_or_partial_capture_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "bc"
            shutil.copytree(bc.PUBLIC, folder)
            path = folder / "2026-12-16.json"
            original = json.loads(path.read_bytes())
            original["rows"][0][3] = "Unexpected"
            path.write_bytes(bc.pack(original))
            with self.assertRaises(ValueError):
                bc.verify(folder)
            original["rows"].pop()
            path.write_bytes(bc.pack(original))
            with self.assertRaises(ValueError):
                bc.verify(folder)

    def test_no_workbook_in_dist(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ["README.md", "tool.json"]:
                shutil.copyfile(bc.ROOT / name, root / name)
            for name in ["web", "common-pages"]:
                shutil.copytree(bc.ROOT / name, root / name)
            (root / "web/source.XLSX").touch()
            with self.assertRaisesRegex(ValueError, "workbooks"):
                build(root)
            self.assertFalse((root / "dist").exists())
