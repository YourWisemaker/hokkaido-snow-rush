"""Packs Yuki's short words into src/audio/music/yuki.m4a, one every SLOT seconds, in the order of src/audio/voice.ts.
Usage, from apps/web: python3 tools/voice/build.py <dir with ohayou.wav, konnichiwa.wav, ...>. Needs numpy and ffmpeg."""
import re, subprocess, sys
import numpy as np
RATE = 48000
code = open('src/audio/voice.ts').read()
WORDS = re.findall(r"'(\w+)'", re.search(r'WORDS = \[(.*?)\]', code)[1])
SLOT = float(re.search(r'VOICE_SLOT = ([\d.]+)', code)[1])
out = np.zeros(int(len(WORDS) * SLOT * RATE), 'f4')
for i, word in enumerate(WORDS):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{sys.argv[1]}/{word}.wav', '-af', 'highpass=f=120', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4')
    loud = np.convolve(np.abs(x), np.ones(960) / 960, 'same')
    said = np.flatnonzero(loud > loud.max() * 0.05)
    x = x[max(0, said[0] - 960):said[-1] + 4800].copy()
    assert len(x) < (SLOT - 0.1) * RATE, f'{word} is too long: {len(x) / RATE:.2f} s'
    level = np.sqrt((x[np.abs(x) > np.abs(x).max() * 0.1] ** 2).mean())
    x = np.tanh(x * 0.24 / level)  # every word equally loud, peaks rounded off
    fade = np.linspace(1, 0, 2400); x[-2400:] *= fade; x[:240] *= fade[::-10]
    at = int(i * SLOT * RATE); out[at:at + len(x)] = x
    print(f'{word:11} {len(x) / RATE:.2f} s')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-i', '-', '-c:a', 'aac', '-b:a', '64k', 'src/audio/music/yuki.m4a'], input=out.tobytes(), check=True)
