"""python3 -m unittest pipeline/test_build_calendar.py  (stdlib only)

Fixtures mirror the real feed formats observed on 2026-12-18:
  BLS: X-WR-TIMEZONE:US-Eastern, VTIMEZONE US-Eastern, DTSTART;TZID=US-Eastern:20250110T083000, DURATION:PT0M
  BEA: top-level TZID:America/New_York, DTSTART;VALUE=DATE-TIME:20250130T133000Z (or without param), folded SUMMARY
"""
import json
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_calendar as bc  # noqa: E402

BLS = """BEGIN:VCALENDAR\r
PRODID:-//Department of Labor//Bureau of Labor Statistics//EN\r
VERSION:2.0\r
CALSCALE:GREGORIAN\r
METHOD:PUBLISH\r
X-WR-TIMEZONE:US-Eastern\r
BEGIN:VTIMEZONE\r
TZID:US-Eastern\r
BEGIN:DAYLIGHT\r
TZOFFSETFROM:-0500\r
TZOFFSETTO:-0400\r
DTSTART:20070311T020000\r
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU\r
TZNAME:EDT\r
END:DAYLIGHT\r
BEGIN:STANDARD\r
TZOFFSETFROM:-0400\r
TZOFFSETTO:-0500\r
DTSTART:20071104T020000\r
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU\r
TZNAME:EST\r
END:STANDARD\r
END:VTIMEZONE\r
BEGIN:VEVENT\r
SEQUENCE:0\r
CLASS:PUBLIC\r
UID:3a09855e-d5c6-45b2-a74f-2429f44d0418\r
DTSTART;TZID=US-Eastern:20270108T083000\r
DURATION:PT0M\r
SUMMARY:Employment Situation\r
LOCATION:Washington\\, DC\r
TRANSP:TRANSPARENT\r
CATEGORIES:IMPORTANT, BLS\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:6f82e6b8\r
DTSTART;TZID=US-Eastern:20270413T083000\r
DURATION:PT0M\r
SUMMARY:Consumer Price Index\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:x1\r
DTSTART;TZID=US-Eastern:20270413T083000\r
SUMMARY:Real Earnings\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:x2\r
DTSTART;TZID=US-Eastern:20270105T100000\r
SUMMARY:Job Openings and Labor Turnover Survey\r
END:VEVENT\r
END:VCALENDAR\r
"""

BEA = """BEGIN:VCALENDAR
VERSION:2.0
PRODID://BEA-Release-Calendar-Subscription//
NAME:BEA-Release-Calendar-Subscription
X-WR-CALNAME:BEA-Release-Calendar-Subscription
TZID:America/New_York
X-WR-TIMEZONE:America/New_York
BEGIN:VEVENT
SUMMARY:Gross Domestic Product, 4th Quarter and Year 2026 (Advance Estima
 te)
DTSTART;VALUE=DATE-TIME:20270128T133000Z
DURATION:PT30M
UID:2ec758be
DESCRIPTION:www.bea.gov
END:VEVENT
BEGIN:VEVENT
SUMMARY:Personal Income and Outlays, May 2027
DTSTART:20270625T123000Z
DURATION:PT30M
UID:83941c1f
END:VEVENT
BEGIN:VEVENT
SUMMARY:Gross Domestic Product by State
DTSTART:20270625T140000Z
UID:zz
END:VEVENT
END:VCALENDAR
"""

NOW = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
iso = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%dT%H:%MZ")  # noqa: E731


class T(unittest.TestCase):
    def test_bls(self):
        ev = bc.classify("bls", bc.parse_ics(BLS))
        got = {e["id"]: iso(e["t"]) for e in ev}
        self.assertEqual(got, {"nfp-2027-01-08": "2027-01-08T13:30Z", "cpi-2027-04-13": "2027-04-13T12:30Z", "jolts-2027-01-05": "2027-01-05T15:00Z"})

    def test_bea_folded_and_utc(self):
        ev = bc.classify("bea", bc.parse_ics(BEA))
        got = {e["id"]: (iso(e["t"]), e["impact"]) for e in ev}
        self.assertEqual(got, {"gdp-2027-01-28": ("2027-01-28T13:30Z", "high"), "pce-2027-06-25": ("2027-06-25T12:30Z", "high")})

    def test_manual_series_dst_aware(self):
        ev = {e["id"]: e for e in bc.series_events(bc.HERE / "manual_events.json")}
        self.assertEqual(iso(ev["fomc-2027-01-27"]["t"]), "2027-01-27T19:00Z")  # 14:00 EST
        self.assertEqual(iso(ev["fomc-2027-06-09"]["t"]), "2027-06-09T18:00Z")  # 14:00 EDT
        self.assertEqual(iso(ev["ecb-2027-02-04"]["t"]), "2027-02-04T13:15Z")  # 14:15 CET
        self.assertEqual(iso(ev["boe-2027-06-17"]["t"]), "2027-06-17T11:00Z")  # 12:00 BST
        self.assertTrue(ev["boj-2027-01-22"]["approx"])
        self.assertNotIn("fomc-2027-10-27", ev)  # strategy-only meeting, no decision

    def test_claims_shift_on_thanksgiving(self):
        ev = bc.jobless_claims(datetime(2027, 11, 1).date(), datetime(2027, 12, 31).date())
        ids = [e["id"] for e in ev]
        self.assertIn("claims-2027-11-24", ids)  # Thanksgiving Thu 25th → Wed 24th
        self.assertNotIn("claims-2027-11-25", ids)
        self.assertIn("claims-2027-12-23", ids)  # Christmas observed Fri 24th → Thu stays
        self.assertEqual(iso([e for e in ev if e["id"] == "claims-2027-11-04"][0]["t"]), "2027-11-04T12:30Z")  # 08:30 EDT (DST ends Nov 7)

    def test_build_online_with_failure_keeps_previous(self):
        prev = {"events": [{"id": "cpi-2027-01-13", "t": 1800000000, "ccy": "USD", "name": "CPI", "impact": "high", "src": "bls"}]}

        def fake(url):
            if "bls" in url:
                raise OSError("HTTP Error 403: Forbidden")
            return BEA

        cal, status = bc.build(NOW, offline=False, previous=prev, fetcher=fake)
        ids = {e["id"] for e in cal["events"]}
        self.assertIn("cpi-2027-01-13", ids)
        self.assertIn("gdp-2027-01-28", ids)
        self.assertTrue(status["bls"].startswith("HATA"))
        self.assertTrue(status["bea"].startswith("ok"))

    def test_bls_blocked_without_previous_falls_back_to_seed(self):
        def fake(url):
            if "bls" in url:
                raise OSError("HTTP Error 403: Forbidden")
            return BEA

        cal, status = bc.build(NOW, offline=False, previous={}, fetcher=fake)
        ids = {e["id"] for e in cal["events"]}
        self.assertIn("cpi-2027-01-13", ids)
        self.assertIn("nfp-2027-01-08", ids)
        self.assertIn("seed'den", status["bls"])

    def test_bea_short_gdp_title(self):
        ev = [{"summary": "GDP (Advance Estimate), 1st Quarter 2027", "start": datetime(2027, 4, 29, 12, 30, tzinfo=timezone.utc)},
              {"summary": "GDP (Second Estimate) and Corporate Profits, 1st Quarter 2027", "start": datetime(2027, 5, 27, 12, 30, tzinfo=timezone.utc)},
              {"summary": "GDP by County and Personal Income by County, 2025", "start": datetime(2026, 12, 8, 13, 30, tzinfo=timezone.utc)}]
        got = bc.classify("bea", ev)
        self.assertEqual([(e["id"], e["impact"]) for e in got], [("gdp-2027-04-29", "high"), ("gdp-2027-05-27", "medium")])

    def test_live_feed_without_future_dates_is_filled_from_seed(self):
        past_only = BLS.replace("20270108T083000", "20251205T083000").replace("20270413T083000", "20251210T083000")

        def fake(url):
            return past_only if "bls" in url else BEA

        cal, status = bc.build(NOW, offline=False, previous={}, fetcher=fake)
        ids = {e["id"] for e in cal["events"]}
        self.assertTrue(status["bls"].startswith("ok"))
        self.assertIn("cpi-2027-01-13", ids)
        self.assertIn("nfp-2027-01-08", ids)
        self.assertIn("seed", status)

    def test_user_agent_is_identifiable(self):
        self.assertTrue(bc.UA.startswith("WicktimeCalendarBot/") and "@" in bc.UA)
        self.assertIn("+", bc.UA)

    def test_build_offline_seed(self):
        cal, _ = bc.build(NOW, offline=True, previous=None)
        ids = {e["id"] for e in cal["events"]}
        for must in ("cpi-2027-01-13", "nfp-2027-01-08", "fomc-2027-01-27", "boe-2027-02-04", "ecb-2027-02-04", "boj-2027-01-22"):
            self.assertIn(must, ids)
        json.dumps(cal)


if __name__ == "__main__":
    unittest.main()
