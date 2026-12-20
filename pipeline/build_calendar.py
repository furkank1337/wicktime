#!/usr/bin/env python3
"""
Builds calendar.json for the Seans app from official, public-domain sources.

  BLS iCal  (CPI, NFP, PPI, JOLTS, ECI)      https://www.bls.gov/schedule/news_release/bls.ics
  BEA iCal  (GDP, PCE / Personal Income, Trade) https://www.bea.gov/news/schedule/ics
  manual_events.json  (FOMC, ECB, BoE, BoJ decision days)
  rule: US weekly Initial Jobless Claims, Thursday 08:30 ET (Wednesday if Thursday is a federal holiday)

stdlib only. Output times are UTC epoch seconds.

  python3 build_calendar.py --out dist/calendar.json [--previous old.json] [--offline]

--previous: a source that fails this run keeps its events from the previous file,
            so a temporary 403 from bls.gov never wipes CPI from users' phones.
--offline:  no network; uses seed_events.json instead of BLS/BEA (app's bundled seed).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
# Honest, contactable bot identity (BLS asks automated clients to identify themselves).
# Publisher contact (Trader Post). A CALENDAR_CONTACT Actions variable overrides it.
CONTACT = os.environ.get("CALENDAR_CONTACT", "").strip() or "turkishtraders1337@gmail.com"
UA = f"WicktimeCalendarBot/1.2 (Trader Post; +{CONTACT}; once-daily release-calendar fetch)"
SOURCES = {
    "bls": "https://www.bls.gov/schedule/news_release/bls.ics",
    "bea": "https://www.bea.gov/news/schedule/ics",
}
NY = ZoneInfo("America/New_York")
TZ_ALIASES = {
    "US-Eastern": "America/New_York",
    "US/Eastern": "America/New_York",
    "Eastern Standard Time": "America/New_York",
    "EST5EDT": "America/New_York",
}


@dataclass(frozen=True)
class Rule:
    pattern: re.Pattern[str]
    key: str
    name: str
    impact: str
    ccy: str = "USD"


RULES: dict[str, list[Rule]] = {
    "bls": [
        Rule(re.compile(r"^Employment Situation$", re.I), "nfp", "NFP (Tarım Dışı İstihdam)", "high"),
        Rule(re.compile(r"^Consumer Price Index$", re.I), "cpi", "CPI", "high"),
        Rule(re.compile(r"^Producer Price Index$", re.I), "ppi", "PPI", "medium"),
        Rule(re.compile(r"^Job Openings and Labor Turnover Survey$", re.I), "jolts", "JOLTS", "medium"),
        Rule(re.compile(r"^Employment Cost Index$", re.I), "eci", "Employment Cost Index", "medium"),
    ],
    "bea": [
        Rule(re.compile(r"^(GDP|Gross Domestic Product)\b.*\(Advance Estimate\)", re.I), "gdp", "GDP (Öncü)", "high"),
        Rule(re.compile(r"^(GDP|Gross Domestic Product)\b.*\((Second|Third) Estimate\)", re.I), "gdp", "GDP (Revize)", "medium"),
        Rule(re.compile(r"^Personal Income and Outlays", re.I), "pce", "PCE / Kişisel Gelir", "high"),
        Rule(re.compile(r"International Trade in Goods and Services", re.I), "trade", "Dış Ticaret Dengesi", "medium"),
    ],
}


# ---------------------------------------------------------------- iCal parsing
def unfold(text: str) -> list[str]:
    """RFC 5545 line unfolding (continuation lines start with space or tab)."""
    lines: list[str] = []
    for raw in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if raw[:1] in (" ", "\t") and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return [l for l in lines if l.strip()]


def parse_prop(line: str) -> tuple[str, dict[str, str], str]:
    head, _, value = line.partition(":")
    parts = head.split(";")
    params = {}
    for p in parts[1:]:
        k, _, v = p.partition("=")
        params[k.upper()] = v.strip('"')
    return parts[0].upper(), params, value


def unescape(v: str) -> str:
    return v.replace("\\,", ",").replace("\\;", ";").replace("\\n", " ").replace("\\N", " ").replace("\\\\", "\\").strip()


def zone_for(name: str | None, default: str) -> ZoneInfo:
    z = TZ_ALIASES.get(name or "", name) or default
    try:
        return ZoneInfo(z)
    except Exception:
        return ZoneInfo(TZ_ALIASES.get(default, default))


def parse_dt(value: str, params: dict[str, str], default_tz: str) -> datetime | None:
    value = value.strip()
    if params.get("VALUE") == "DATE" or re.fullmatch(r"\d{8}", value):
        return None  # date-only: no release time → not usable for alarms
    m = re.fullmatch(r"(\d{8})T(\d{4})(\d{2})?(Z?)", value)
    if not m:
        return None
    dt = datetime.strptime(m.group(1) + m.group(2), "%Y%m%d%H%M")
    if m.group(4) == "Z":
        return dt.replace(tzinfo=timezone.utc)
    return dt.replace(tzinfo=zone_for(params.get("TZID"), default_tz))


def parse_ics(text: str) -> list[dict]:
    lines = unfold(text)
    default_tz = "America/New_York"
    for l in lines:
        name, _, val = parse_prop(l)
        if name in ("X-WR-TIMEZONE", "TZID") and val.strip():
            default_tz = TZ_ALIASES.get(val.strip(), val.strip())
            break
    events, cur, in_tz = [], None, False
    for l in lines:
        name, params, val = parse_prop(l)
        if name == "BEGIN" and val == "VTIMEZONE":
            in_tz = True
        elif name == "END" and val == "VTIMEZONE":
            in_tz = False
        elif in_tz:
            continue
        elif name == "BEGIN" and val == "VEVENT":
            cur = {}
        elif name == "END" and val == "VEVENT":
            if cur and cur.get("summary") and cur.get("start"):
                events.append(cur)
            cur = None
        elif cur is not None:
            if name == "SUMMARY":
                cur["summary"] = unescape(val)
            elif name == "DTSTART":
                cur["start"] = parse_dt(val, params, default_tz)
            elif name == "UID":
                cur["uid"] = val.strip()
            elif name == "STATUS":
                cur["status"] = val.strip().upper()
    return [e for e in events if e.get("status") != "CANCELLED"]


def classify(source: str, events: list[dict]) -> list[dict]:
    out = []
    for e in events:
        for r in RULES[source]:
            if r.pattern.search(e["summary"]):
                start: datetime = e["start"]
                day = start.astimezone(NY).date().isoformat()
                out.append(
                    {
                        "id": f"{r.key}-{day}",
                        "t": int(start.timestamp()),
                        "ccy": r.ccy,
                        "name": r.name,
                        "impact": r.impact,
                        "src": source,
                    }
                )
                break
    return out


# ---------------------------------------------------------------- rule-based / manual
def nth_weekday(y: int, m: int, weekday: int, n: int) -> date:
    d = date(y, m, 1)
    d += timedelta(days=(weekday - d.weekday()) % 7)
    return d + timedelta(weeks=n - 1)


def last_weekday(y: int, m: int, weekday: int) -> date:
    d = (date(y, m + 1, 1) if m < 12 else date(y + 1, 1, 1)) - timedelta(days=1)
    return d - timedelta(days=(d.weekday() - weekday) % 7)


def observed(d: date) -> date:
    return d - timedelta(days=1) if d.weekday() == 5 else d + timedelta(days=1) if d.weekday() == 6 else d


def us_federal_holidays(y: int) -> set[date]:
    MON, THU = 0, 3
    return {
        observed(date(y, 1, 1)),
        nth_weekday(y, 1, MON, 3),
        nth_weekday(y, 2, MON, 3),
        last_weekday(y, 5, MON),
        observed(date(y, 6, 19)),
        observed(date(y, 7, 4)),
        nth_weekday(y, 9, MON, 1),
        nth_weekday(y, 10, MON, 2),
        observed(date(y, 11, 11)),
        nth_weekday(y, 11, THU, 4),
        observed(date(y, 12, 25)),
    }


def jobless_claims(start: date, end: date) -> list[dict]:
    out = []
    d = start + timedelta(days=(3 - start.weekday()) % 7)  # first Thursday
    hols = set().union(*(us_federal_holidays(y) for y in range(start.year, end.year + 2)))
    while d <= end:
        rel = d - timedelta(days=1) if d in hols else d
        t = datetime(rel.year, rel.month, rel.day, 8, 30, tzinfo=NY)
        out.append({"id": f"claims-{rel.isoformat()}", "t": int(t.timestamp()), "ccy": "USD", "name": "İşsizlik Başvuruları", "impact": "medium", "src": "rule"})
        d += timedelta(weeks=1)
    return out


def series_events(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    out = []
    for s in data["series"]:
        z = ZoneInfo(s["zone"])
        hh, mm = map(int, s["time"].split(":"))
        for ds in s["dates"]:
            y, m, d = map(int, ds.split("-"))
            t = datetime(y, m, d, hh, mm, tzinfo=z)
            e = {"id": f"{s['key']}-{ds}", "t": int(t.timestamp()), "ccy": s["ccy"], "name": s["name"], "impact": s["impact"], "src": s.get("src", "manual")}
            if s.get("approx"):
                e["approx"] = True
            out.append(e)
    return out


# ---------------------------------------------------------------- build
def fetch(url: str, timeout: int = 30) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/calendar,text/plain,*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")


def build(now: datetime, offline: bool, previous: dict | None, fetcher=fetch) -> tuple[dict, dict[str, str]]:
    status: dict[str, str] = {}
    events: list[dict] = []
    if offline:
        events += series_events(HERE / "seed_events.json")
        status["seed"] = "ok"
    else:
        for src, url in SOURCES.items():
            try:
                got = classify(src, parse_ics(fetcher(url)))
                if not got:
                    raise ValueError("0 eşleşen etkinlik (format değişmiş olabilir)")
                events += got
                days = sorted(datetime.fromtimestamp(e["t"], timezone.utc).date().isoformat() for e in got)
                status[src] = f"ok ({len(got)}; {days[0]}..{days[-1]})"
            except Exception as ex:  # keep last good data for this source
                kept = [e for e in (previous or {}).get("events", []) if e.get("src") == src]
                note = f"önceki {len(kept)} kayıt korundu"
                if not kept:
                    # Nothing published yet → fall back to the dates copied from the official schedule pages.
                    kept = [e for e in series_events(HERE / "seed_events.json") if e["src"] == src]
                    note = f"seed'den {len(kept)} kayıt"
                events += kept
                status[src] = f"HATA: {ex!s:.120} – {note}"
    events += series_events(HERE / "manual_events.json")
    status["manual"] = "ok"
    events += jobless_claims(now.date() - timedelta(days=2), now.date() + timedelta(days=400))
    status["claims"] = "ok"

    lo = int((now - timedelta(days=2)).timestamp())
    hi = int((now + timedelta(days=400)).timestamp())
    by_id: dict[str, dict] = {}
    for e in events:
        if lo <= e["t"] <= hi:
            by_id[e["id"]] = e
    # A live feed can be "ok" yet not reach the coming months yet (BLS lists the next year late).
    # Any seeded series with nothing in the window is filled from the dates copied off the official pages.
    if not offline:
        have = {i.rsplit("-", 3)[0] for i in by_id}
        added = 0
        for e in series_events(HERE / "seed_events.json"):
            key = e["id"].rsplit("-", 3)[0]
            if key not in have and lo <= e["t"] <= hi:
                by_id[e["id"]] = e
                added += 1
        if added:
            status["seed"] = f"{added} kayıt eklendi (kaynakta ileri tarih yok)"
    out = sorted(by_id.values(), key=lambda e: (e["t"], e["id"]))
    return {"v": 1, "generatedAt": now.astimezone(timezone.utc).isoformat(timespec="seconds"), "sources": status, "events": out}, status


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--previous")
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--now", help="ISO datetime override (tests / reproducible seed)")
    a = ap.parse_args()
    now = datetime.fromisoformat(a.now) if a.now else datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    prev = None
    if a.previous and Path(a.previous).exists():
        try:
            prev = json.loads(Path(a.previous).read_text(encoding="utf-8"))
        except Exception:
            prev = None
    cal, status = build(now, a.offline, prev)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(cal, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for k, v in status.items():
        print(f"{k:8} {v}")
    print(f"events   {len(cal['events'])} → {a.out}")
    failed = [k for k, v in status.items() if v.startswith("HATA")]
    return 1 if failed and len(failed) == len(SOURCES) and not a.offline else 0


if __name__ == "__main__":
    sys.exit(main())
