"""La configuration Nginx du site se lit sans erreur au démarrage (EXT-241, AUD-11)."""

import re
import unittest
from pathlib import Path

TEMPLATE = (Path(__file__).resolve().parents[2] / "apps" / "web" / "nginx.conf.template").read_text(
    encoding="utf-8"
)
REGEX_LOCATION = re.compile(r"^\s*location\s+~\*?\s+(.+?)\s*\{\s*$", re.MULTILINE)


class NginxTemplateTest(unittest.TestCase):
    def test_a_location_regex_with_braces_is_quoted(self) -> None:
        # Sans guillemets, Nginx lit « { » comme le début du bloc : « ^/logos/([A-Z0-9][A-Z0-9-] »
        # ne se compile pas et le site ne démarre plus (mise en ligne du 26/11/2026)
        locations = REGEX_LOCATION.findall(TEMPLATE)
        self.assertTrue(locations)
        unquoted_with_braces = [
            regex for regex in locations if "{" in regex and not regex.startswith('"')
        ]
        self.assertEqual(unquoted_with_braces, [])


if __name__ == "__main__":
    unittest.main()
