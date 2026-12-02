import json
import unittest
from unittest.mock import patch

from services import observatory_orbits as orbit


class Handler:
    command = "GET"

    def _send_bytes(self, body, *, status, content_type):
        self.status, self.data = status, json.loads(body)


class ObservatoryOrbitsTest(unittest.TestCase):
    def test_exact_designation_before_provider_request(self):
        handler = Handler()
        with patch.object(orbit, "horizons") as provider:
            for query in ("designation=Halley", "designation=12P%3BCAP", "id=webb&at=tomorrow",
                          "id=webb&id=gaia&at=y", "id=unknown&at=2026-12-02T00:00:00Z"):
                orbit.serve(handler, query)
                self.assertEqual(handler.status, 400)
            provider.assert_not_called()
            provider.return_value = "JPL/HORIZONS  12P/Pons-Brooks  2026-Dec-01\n"
            orbit.identify.cache_clear()
            orbit.serve(handler, "designation=12P")
            self.assertEqual((handler.status, handler.data["id"]), (200, "12P"))
            self.assertEqual(provider.call_args.args[0]["COMMAND"], "'DES=12P;CAP;NOFRAG;'")
            orbit.identify.cache_clear()

    def test_phase_ranges_enclose_requested_instant(self):
        for mission in orbit.MISSIONS.values():
            points = [orbit.utc(mission["launch"])+1, orbit.utc(mission.get("ended", "2101-01-01"))-1]
            for boundary in map(orbit.utc, mission.get("l2", [])):
                points.extend(boundary+offset for offset in (-86401,-60,-1,0,1,86401))
            for stamp in points:
                with self.subTest(mission=mission["id"], at=orbit.iso(stamp)):
                    frame,start,stop,step = orbit.interval(mission,stamp)
                    self.assertLessEqual(start,stamp)
                    self.assertLessEqual(stamp,stop)
                    self.assertEqual((stop-start)%step,0)
                    self.assertLessEqual((stop-start)//step,240)
                    self.assertGreaterEqual(stop-start,step)
            with self.assertRaises(orbit.NoCoverage):
                orbit.interval(mission,orbit.utc(mission["launch"])-1)

    def test_mismatched_target_and_no_provider_coverage(self):
        with patch.object(orbit,"horizons",return_value="Target body name: Different (-79)\n$$SOE\n$$EOE"):
            with self.assertRaisesRegex(orbit.NoCoverage,"different target"):
                orbit.vectors("-48","399",0,3600,60,0)
            with self.assertRaisesRegex(orbit.NoCoverage,"different target"):
                orbit.vectors(orbit.command("12P"),"10",0,3600,60,0)
        with patch.object(orbit,"horizons",return_value="No ephemeris"):
            handler=Handler()
            orbit.serve(handler,"id=webb&at=2039-01-01T00:00:00Z")
            self.assertEqual(handler.status,404)
            self.assertIn("trajectory",handler.data["error"])
