import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from common import Refused
from release_contract import APPLICATIONS, DERIVED, validate_images


class ImagePinTests(unittest.TestCase):
    def test_release_requires_private_valkey_derivative_and_all_platform_images(self):
        lock = json.loads((ROOT / "images.lock.json").read_text())
        repository = "registry.example.com/app"
        ref = repository + "@sha256:" + "a" * 64
        value = {
            "images": {name: ref for name in APPLICATIONS},
            "platform_images": {name: ref for name in DERIVED},
        }
        validate_images(value, repository, lock)
        value["platform_images"]["valkey"] = lock["images"]["valkey"]["image"]
        with self.assertRaises(Refused):
            validate_images(value, repository, lock)
        del value["platform_images"]["valkey"]
        with self.assertRaises(Refused):
            validate_images(value, repository, lock)



if __name__ == "__main__":
    unittest.main()
