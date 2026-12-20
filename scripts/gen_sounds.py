#!/usr/bin/env python3
"""Synthesizes the built-in alarm sounds (original, royalty-free) and writes
   iOS:     modules/session-bridge/ios/Sounds/<id>.caf   (IMA4, ≤30 s – UNNotification/AlarmKit limit)
   Android: modules/session-bridge/android/src/main/res/raw/<id>.ogg
   Web:     public/sounds/<id>.m4a (AAC, plays in every browser)
Requires ffmpeg. Run from the project root: python3 scripts/gen_sounds.py [--web]  (--web: browser files only)"""
import math
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

SR = 22050
ROOT = Path(__file__).resolve().parents[1]
IOS = ROOT / "modules/session-bridge/ios/Sounds"
AND = ROOT / "modules/session-bridge/android/src/main/res/raw"
WEB = ROOT / "public/sounds"


def env(t, a, d):
    return min(1.0, t / a) * math.exp(-t / d)


def tone(freqs, dur, decay, amp=0.5, attack=0.004):
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        s = sum(w * math.sin(2 * math.pi * f * t) for f, w in freqs)
        out.append(amp * env(t, attack, decay) * s)
    return out


def silence(dur):
    return [0.0] * int(SR * dur)


def mix(*parts):
    return [x for p in parts for x in p]


def chime():
    # bright two-note bell, repeated
    a = tone([(1318.5, 0.6), (2637, 0.25), (3951, 0.1)], 0.9, 0.35)
    b = tone([(987.8, 0.6), (1975.5, 0.25), (2963, 0.1)], 1.3, 0.5)
    phrase = mix(a, b, silence(0.6))
    return phrase * 7


def pulse():
    beep = tone([(880, 0.8), (1760, 0.2)], 0.12, 0.5, attack=0.002)
    group = mix(beep, silence(0.08), beep, silence(0.08), beep, silence(0.08), beep, silence(0.7))
    return group * 12


def rise():
    notes = [523.25, 659.25, 783.99, 1046.5]
    phrase = mix(*[tone([(f, 0.7), (2 * f, 0.2)], 0.28, 0.25) for f in notes], silence(0.7))
    return phrase * 9


def bell():
    # deeper, longer "desk bell"
    hit = tone([(587.3, 0.5), (1174.7, 0.3), (1567.98, 0.15), (2349, 0.08)], 2.4, 0.9)
    return mix(hit, silence(0.3)) * 7


SOUNDS = {"chime": chime, "pulse": pulse, "rise": rise, "bell": bell}


def write_wav(path, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    k = 0.89 / peak
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, s * k)) * 32767)) for s in samples))


def main():
    web_only = "--web" in sys.argv
    for d in ([] if web_only else [IOS, AND]) + [WEB]:
        d.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        for sid, fn in SOUNDS.items():
            samples = fn()[: SR * 28]
            wav = Path(td) / f"{sid}.wav"
            write_wav(wav, samples)
            if not web_only:
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-c:a", "adpcm_ima_qt", "-f", "caf", str(IOS / f"{sid}.caf")], check=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "3", str(AND / f"{sid}.ogg")], check=True)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", "-map_metadata", "-1", str(WEB / f"{sid}.m4a")], check=True)
            print(sid, f"{len(samples)/SR:.1f}s")


if __name__ == "__main__":
    main()
