"""Makes IRON's own rest alert, iron-go.wav: two quick strikes on a plate and a long, higher one, twice.
Made from sine waves here, so nobody else holds rights to it. Most of it sits between 1 and 5 kHz, where gym
music leaves room and a phone's small speaker is loudest. Usage: python3 make-sound.py ios/App/Iron/iron-go.wav"""
import math
import struct
import sys
import wave

RATE = 44100
LENGTH = 2.9
# how a struck steel plate rings: frequency ratio, loudness, how fast it fades
PLATE = [(1.0, 0.9, 5.0), (2.02, 0.75, 6.5), (2.76, 0.6, 8.0), (3.9, 0.35, 11.0), (5.4, 0.2, 16.0)]
ONCE = [(0.0, 1046.5, 0.75), (0.17, 1046.5, 0.85), (0.36, 1568.0, 1.0)]
STRIKES = ONCE + [(at + 1.15, note, loud) for at, note, loud in ONCE]

out = [0.0] * int(RATE * LENGTH)
for start, note, loud in STRIKES:
    first = int(start * RATE)
    for n in range(len(out) - first):
        t = n / RATE
        attack = min(1.0, t / 0.002)
        ring = sum(a * math.exp(-fade * t * (1 if note > 1500 else 1.8)) * math.sin(2 * math.pi * note * ratio * t) for ratio, a, fade in PLATE)
        out[first + n] += loud * attack * ring
top = max(abs(x) for x in out)
# a soft limit keeps the ring loud after the strike, then a short fade to silence
out = [math.tanh(2.2 * x / top) / math.tanh(2.2) * 0.96 for x in out]
tail = int(0.08 * RATE)
for n in range(tail):
    out[-1 - n] *= n / tail
with wave.open(sys.argv[1], 'wb') as f:
    f.setnchannels(1)
    f.setsampwidth(2)
    f.setframerate(RATE)
    f.writeframes(b''.join(struct.pack('<h', int(x * 32767)) for x in out))
