#!/usr/bin/env python3
"""Fabrique les bruitages (synthèse, aucune voix) : sounds/miaou1-3.wav, pop.wav, fete.wav, ronron.wav, hop.wav.
Usage : python3 tools/make-sounds.py"""
import os, wave
import numpy as np
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'sounds')
os.makedirs(OUT, exist_ok=True)

def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.85
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())

def env(n, a, r):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.linspace(1, 0, nr) ** 1.5
    return e

def miaou(dur, f0a, f0b, f0c):
    """« mi-a-ou » : fondamentale qui monte puis redescend, formants qui s'ouvrent (i → a) puis se ferment (ou)."""
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur
    f0 = np.interp(u, [0, .35, 1], [f0a, f0b, f0c]) * (1 + .012 * np.sin(2 * np.pi * 6 * t))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    F1 = np.interp(u, [0, .15, .5, 1], [400, 700, 1000, 500])
    F2 = np.interp(u, [0, .15, .5, 1], [2400, 2200, 1500, 900])
    x = np.zeros(n)
    for k in range(1, 18):
        fk = k * f0
        a = np.exp(-((fk - F1) / 260) ** 2) + .6 * np.exp(-((fk - F2) / 380) ** 2) + .05 / k
        x += a * np.sin(k * ph)
    mouth = np.interp(u, [0, .1, .85, 1], [.25, 1, .9, 0])   # le « m » du début, plus doux
    return x * mouth * env(n, .03, .12)

save('miaou1.wav', miaou(.62, 520, 760, 430))
save('miaou2.wav', miaou(.5, 620, 880, 520))
save('miaou3.wav', miaou(.75, 470, 680, 380))

n = int(.14 * SR); t = np.arange(n) / SR
f = np.linspace(500, 1100, n); save('pop.wav', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 28))

notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]   # arpège do majeur
x = np.zeros(int(1.6 * SR))
for i, fq in enumerate(notes):
    s = int(i * .12 * SR); m = len(x) - s; tt = np.arange(m) / SR
    x[s:] += (np.sin(2 * np.pi * fq * tt) + .3 * np.sin(4 * np.pi * fq * tt)) * np.exp(-tt * 3.5)
save('fete.wav', x)
# ronron : grondement grave (≈ 26 battements/s) qui respire (inspiration / expiration)
n = int(1.6 * SR); t = np.arange(n) / SR
pulse = (0.5 + 0.5 * np.sin(2 * np.pi * 26 * t)) ** 3
breath = np.interp(t, [0, .1, .7, .8, 1.5, 1.6], [0, 1, .8, .3, .9, 0])
noise = np.convolve(np.random.randn(n), np.ones(30) / 30, 'same')
save('ronron.wav', (noise * .6 + np.sin(2 * np.pi * 55 * t) * .5) * pulse * breath)

# hop : petit « bloup » qui monte (le chat saute)
n = int(.18 * SR); t = np.arange(n) / SR
f = np.linspace(300, 900, n); save('hop.wav', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.abs(np.sin(np.pi * t / t[-1])) ** 1.5)
print('VERDICT: OK')
