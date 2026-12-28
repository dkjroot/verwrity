from unittest import TestCase

from desktop.build import HOSTS, read_lock
from desktop.review import REVIEWED, read
from desktop.sbom import inventory_bom, BUNDLED, SETUP, OPTIONAL


class BillOfMaterials(TestCase):
    def test_delivery_scopes_and_pinned_hashes(self):
        for t in HOSTS:
            with self.subTest(t):
                lock = read_lock(t)
                baseline = read(REVIEWED / f"{t}.json")
                inventory = {"native": ["bin/program"],
                             "files": {"bin/program": {"sha256": "a"*64},
                                       "lib/faster_whisper/assets/silero_vad_v6.onnx": {"sha256": "b"*64}},
                             "packages": {k: {"version": baseline["package/" + k][0]} for k in lock["packages"]}}
                candidate = {"target": t, "revision": "1"*40, "installer_tool": "6",
                             "hashes": {"test": "c"*64}}
                bom = inventory_bom(candidate, inventory)
                self.assertEqual(bom["specVersion"], "1.6")
                parts = bom["components"]
                self.assertEqual(len(parts), len({item["bom-ref"] for item in parts}))
                for item in parts:
                    delivery = item["properties"][0]["value"]
                    if item["bom-ref"].startswith("pkg:npm/"):
                        self.assertEqual(delivery, BUNDLED)
                    if item["bom-ref"].startswith("pkg:pypi/"):
                        self.assertEqual(delivery, SETUP)
                        self.assertEqual(item["hashes"][0]["content"], lock["packages"][item["name"]]["sha256"])
                    if item["bom-ref"].startswith("model:"):
                        self.assertEqual(delivery, OPTIONAL)
                        self.assertEqual(item["scope"], "optional")
                        self.assertTrue(all(file["hashes"] for file in item["components"]))
                self.assertEqual(sum(item["bom-ref"].startswith("model:") for item in parts), 11)
                self.assertNotIn("edge-tts", {item["name"] for item in parts})
                self.assertEqual(any(item["name"] == "Inno Setup" for item in parts), t == "windows")
