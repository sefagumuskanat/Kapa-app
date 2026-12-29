"""Olay listesinden ses efekti izi üretir (konuşma ve müzik yok).

Kullanım: python3 sfx.py olaylar.json cikis.wav
Olay türleri: tap, key, pop, whoosh, coin, ding, tick
"""
import json
import sys
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / decay)


def tone(freq, dur, attack=0.002, decay=0.08, harm=()):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * freq * t)
    for mult, amp in harm:
        x += amp * np.sin(2 * np.pi * freq * mult * t)
    return x * env(n, attack, decay)


def noise(dur, attack, decay):
    n = int(dur * SR)
    return rng.standard_normal(n) * env(n, attack, decay)


def lowpass(x, alpha):
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[: len(p)] += p
    return out


def make(kind):
    if kind == "tap":
        return mix(0.5 * tone(520, 0.09, decay=0.025), 0.25 * lowpass(noise(0.05, 0.001, 0.01), 0.25))
    if kind == "key":
        return mix(0.22 * tone(1500, 0.04, decay=0.008), 0.12 * lowpass(noise(0.03, 0.001, 0.006), 0.4))
    if kind == "tick":
        return 0.3 * tone(1900, 0.03, decay=0.006)
    if kind == "pop":
        n = int(0.16 * SR)
        t = np.arange(n) / SR
        f = 320 + 520 * np.exp(-t / 0.03)
        return 0.45 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.05)
    if kind == "whoosh":
        n = int(0.42 * SR)
        t = np.arange(n) / SR
        shape = np.sin(np.pi * t / t[-1]) ** 2
        return 0.3 * lowpass(rng.standard_normal(n), 0.06) * shape * 3.0
    if kind == "coin":
        a = tone(1318.5, 0.5, decay=0.16, harm=((2.0, 0.35), (3.01, 0.18)))
        b = tone(1975.5, 0.6, decay=0.2, harm=((2.0, 0.3), (2.99, 0.15)))
        out = np.zeros(int(0.75 * SR))
        out[: len(a)] += 0.34 * a
        off = int(0.085 * SR)
        out[off : off + len(b)] += 0.34 * b
        return out
    if kind == "ding":
        out = np.zeros(int(1.6 * SR))
        for i, f in enumerate((659.25, 830.61, 987.77, 1318.5)):
            x = tone(f, 1.2, attack=0.004, decay=0.38, harm=((2.0, 0.25),))
            off = int(i * 0.07 * SR)
            out[off : off + len(x)] += 0.2 * x
        return out
    raise ValueError(kind)


def main():
    spec = json.load(open(sys.argv[1]))
    total = int((spec["duration"] + 0.3) * SR)
    track = np.zeros(total)
    cache = {}
    for ev in spec["events"]:
        kind = ev["type"]
        if kind not in cache:
            cache[kind] = make(kind)
        x = cache[kind] * ev.get("gain", 1.0)
        start = int(ev["t"] * SR)
        end = min(total, start + len(x))
        if start < total:
            track[start:end] += x[: end - start]
    peak = np.max(np.abs(track)) if track.size else 0
    if peak > 0.89:
        track *= 0.89 / peak
    pcm = (track * 32767).astype(np.int16)
    stereo = np.column_stack([pcm, pcm]).ravel()
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())


if __name__ == "__main__":
    main()
