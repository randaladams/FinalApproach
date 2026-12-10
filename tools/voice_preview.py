"""Renders a few sample tower calls from js/radio_audio.js to an MP3 so the voice can be heard
without the game. Applies a similar radio effect to the in-game one.
Usage: python3 tools/voice_preview.py out.mp3
"""
import base64, io, json, os, re, subprocess, sys, tempfile
import numpy as np
import soundfile as sf

JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'src', 'main', 'assets', 'www', 'js', 'radio_audio.js')
src = open(JS).read()
clips = json.loads(re.search(r'clips: (\{.*?\}),\n', src).group(1))
data = base64.b64decode(re.search(r'data: "([^"]+)"', src).group(1))
audio, sr = sf.read(io.BytesIO(data), dtype='float32')

def clip(cid):
    s, d = clips[cid]
    return audio[int(s * sr):int((s + d) * sr)]

def digits(s): return ['d' + c for c in s]

def call(parts, radio=True):
    out = []
    for i, p in enumerate(parts):
        out.append(clip(p))
        num = p[0] in 'dn' and p[1:].isdigit()
        nxt = i + 1 < len(parts) and parts[i + 1][0] in 'dn' and parts[i + 1][1:].isdigit()
        out.append(np.zeros(int(sr * (0.02 if num and nxt else 0.06)), np.float32))
    x = np.concatenate(out)
    if radio:
        # band-limit 320-3300 Hz with FFT masking, light overdrive, static
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr)
        X[(f < 320) | (f > 3300)] = 0
        x = np.fft.irfft(X, len(x)).astype(np.float32)
        x = np.tanh(x * 2.6) / np.tanh(2.6)
        noise = np.random.randn(len(x)).astype(np.float32) * 0.02
        click = np.random.randn(int(sr * 0.08)).astype(np.float32) * 0.15
        x = np.concatenate([click, x + noise, click])
    return np.concatenate([x, np.zeros(int(sr * 0.9), np.float32)])

samples = [
    call(['app_evening', 'app_tail_2'], radio=False),
    call(['cs', 't_greenfield', 'g_day1', 'wind'] + digits('270') + ['at', 'n8', 'runway'] + digits('27') + ['cl_takeoff', 'wx_clear_1']),
    call(['to_1', 'cs_end', 'to_1b']),
    call(['cs', 't_pineridge', 'g_night1', 'onfinal', 'n2', 'mile_final', 'runway'] + digits('9') + ['cl_land', 'wind'] + digits('120') + ['at', 'n18', 'gusting', 'n27', 'xw_1', 'n12', 'xw_2', 'right']),
    call(['wx_storm_2']),
    call(['cs', 'gear_short']),
    call(['land_A1', 'cs_end', 'brake_1']),
    call(['cs', 'ch_desert_2']),
]
track = np.concatenate(samples)
track = track / max(1e-6, np.max(np.abs(track))) * 0.9
with tempfile.TemporaryDirectory() as td:
    w = os.path.join(td, 'p.wav'); sf.write(w, track, sr)
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '96k', sys.argv[1]])
print('wrote', sys.argv[1], '%.0f s' % (len(track) / sr))
