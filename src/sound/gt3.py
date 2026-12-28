"""Rebuild both 48 kHz mono banks from locally downloaded masters (SOUND.md).
Run from the root with NumPy, SciPy, SoundFile and FFmpeg.
"""
import base64
import io
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage, signal
import soundfile as sf

root = Path('.tmp/sound/gt3')
sr = 48000
cuts = []
tracks = {}
masters = {}
counts = {}


def rpm_trace(x):
    # Score the firing frequency and both banks' half orders above the local
    # spectral floor. Keep the path continuous except at cuts / gear changes.
    y = signal.resample_poly(x, 1, 8)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(y, 300), 600)[::60]
    hz = np.arange(40, 461, 2)
    orders = [(1, 1.8), (2, .95), (3, .54), (4, .38), (.5, .47), (1.5, .4),
              (2.5, .27), (3.5, .14), (2/3, .18), (4/3, .18)]
    scores = []
    for i in range(0, len(frames), 256):
        a = abs(np.fft.rfft(frames[i:i+256] * np.hanning(600), 3000))[:, :950]
        v = np.log1p(a / (.006 + np.mean(a, axis=1, keepdims=True)))
        s = v - ndimage.gaussian_filter1d(v, 13, axis=1)
        scores.append(sum(g * s[:, np.round(k*hz/2).astype(int)] for k, g in orders)
                      + np.minimum(0, (hz-100)/65))
    scores = np.concatenate(scores)
    prev, back = scores[0], []
    for row in scores[1:]:
        c = np.vstack([np.roll(prev, i) - (i*.43)**2 for i in range(-3, 4)])
        c[:3, -3:] = c[4:, :3] = -np.inf
        dest, top = c.argmax(0), c.max(0)
        j = prev.argmax()
        back.append(np.where(top < prev[j]-13, j, np.arange(len(hz))+3-dest))
        prev = row + np.maximum(top, prev[j]-13)
    ids = [prev.argmax()]
    for q in reversed(back):
        ids.append(q[ids[-1]])
    return hz[ids[::-1]]*20


def master(n):
    if n not in masters:
        wav, rate = sf.read(root / f'{n}.wav', dtype='float32', always_2d=True)
        assert rate == sr
        masters[n] = wav.mean(axis=1)
    return masters[n]


def pitch(n, a, x, divisor):
    if n not in tracks:
        cache = root / f'{n}.npy'
        if not cache.exists():
            np.save(cache, rpm_trace(master(n)))
        tracks[n] = np.load(cache).reshape(-1, int(len(master(n))//480+1))[0]
    # At idle the second firing harmonic dominates. Resolve its octave by
    # hand, then lock to the carrier phase over successive 720 degree cycles.
    i = round(a*100)
    grid = np.arange(len(x)//480+1)
    r = tracks[n][i:i+len(grid)] / divisor
    r = ndimage.gaussian_filter1d(ndimage.median_filter(r, 7), 2)
    t = np.arange(0, len(x), 8) / 480
    phase = np.cumsum(np.interp(t, grid, r)) / (6000*20)
    # A cycle at 9k lasts 13.3 ms. Measure phase each firing, smooth
    # across neighbouring firings to retain natural within-cycle variation.
    z = x[::8] * np.exp(-2j*np.pi*phase)
    demod = signal.fftconvolve(z, signal.windows.gaussian(721, 97), mode='same')
    error = np.gradient(np.unwrap(np.angle(demod))) * (6000*20/(2*np.pi))
    refined = r + np.interp(grid, t, np.clip(error, -115, 115))
    return np.round(ndimage.gaussian_filter1d(refined, 1.65)).astype(int)


def high(x, hz):
    return signal.sosfiltfilt(signal.butter(3, hz, 'high', fs=sr, output='sos'), x)


def audio(n, a, b):
    return master(n)[round(sr*a):round(sr*b)].astype(float)


def store(kind, n, a, b, x):
    global cursor
    # Separate all cuts to protect transient edges from codec overlap.
    pos = cursor
    chunks.extend([x, np.zeros(2304)])
    cursor += len(x)+2304
    counts[kind] = counts.get(kind, 0) + len(x)/sr
    cuts.append((str(n), kind, a, b))
    return pos


def equalise(x, rpm, kind, bumps):
    # Compare energy in wide order bands. Aim for similar colour across
    # mics, without replacing partials, aligning their phases or flattening
    # the small variations in combustion from one stroke to the next.
    _, t, z = signal.stft(x, sr, nperseg=3072, noverlap=2592)
    order = np.arange(len(z))[:, None]*(sr/3072)*40/np.interp(t*100, np.arange(len(rpm)), rpm)
    band = np.searchsorted([.57, 1.48, 2.56, 3.45, 4.52, 5.52, 7.6, 12.5, 23], order)
    power = abs(z)**2
    measured = np.stack([np.bincount(b, w, minlength=10) for b, w in zip(band.T, power.T)])
    measured = ndimage.gaussian_filter1d(measured, 8, axis=0)
    db = 10*np.log10(1e-10 + measured/(1e-10+measured.sum(axis=1, keepdims=True)))
    r = np.interp(t*100, np.arange(len(rpm)), rpm)
    low = [-17, -11, -4, -10, -8, -14, -12, -14, -19, -25]
    mid = [-19, -13, -3, -15, -9, -15, -12, -13, -17, -24]
    high = [-19, -12, -4, -13, -6, -12, -12, -13, -18, -25]
    if kind == 'steady':
        high = [-14, -9, -3, -13, -11, -14, -16, -18, -23, -29]
    if kind in ('cabin', 'trail'):
        high = [-10, -8, -5, -12, -11, -18, -16, -18, -22, -30]
    if kind in ('coast', 'trail'):
        high = [-13, -10, -4, -15, -10, -15, -16, -19, -25, -31]
    if kind == 'roll':
        low = [-17, -14, -6, -11, -7, -13, -9, -10, -18, -24]
        mid = [-15, -12, -4, -14, -9, -15, -12, -14, -21, -28]
    target = np.stack([np.interp(r, [2100, 4800, 8100], anchors) for anchors in zip(low, mid, high)], axis=1)
    strength = .43 if kind in ('steady', 'cabin') else .61 if kind == 'roll' else .76
    gain = np.clip((target-db)*strength, -9, 8)
    gain = np.take_along_axis(gain, band.T, axis=1)
    gain = ndimage.gaussian_filter1d(gain, 1.7, axis=1)
    if kind == 'steady':
        # The long sixth-gear take includes a lot of tyre wash and a few
        # suspension bumps. Reduce the floor between whole and half firing
        # orders. Widen the pass bands upward so the rasp stays broadband.
        distance = abs(order - np.rint(order)) / (.145 + .016*order)
        gain -= 2.4*(1-np.exp(-distance.T**2))
        # In sixth gear a few road bumps overwhelm the firing order.
        # Bring it forward, shaving the rumble between half orders.
        blend = np.clip((r-7750)/580, 0, 1)
        shape = np.interp(order, [0, .45, .60, .71, .86, 1, 1.24, 1.6, 1.85, 2, 2.24, 3.9, 6, 12],
                          [-1, 0, -3, -6, -1, 1, -3, -3, 1, 4, 1, -2, -2, -2])
        gain += (shape*blend).T
        for at in bumps:
            # At these two bumps reduce short broadband peaks
            # relative to the surrounding 0.6 s, preserving crank phase.
            local = abs(t-at) < .31
            delta = abs(t[local]-at)
            rms = np.sqrt(np.mean(power[:, local][:, delta > .11], axis=1))
            over = np.maximum(0, 20*np.log10((abs(z[:, local])+1e-8)/(rms[:, None]+1e-8)))
            gain[local] -= (over*np.exp(-(delta/.073)**2)*.94).T
    out = signal.istft(z * 10**(gain.T/20), sr, nperseg=3072, noverlap=2592)[1]
    return out[:len(x)]


def runs(kind, n, spans, hp=44, tilt=0):
    for a, b, *octave in spans:
        x = high(audio(n, a, b), hp)
        r = pitch(n, a, x, octave[0] if octave else 1)
        # Match broad spectral tilt between microphones. Leave the changing
        # balance of firing orders and the original induction noise intact.
        x += tilt*high(x, 1150)
        if kind == 'limit':
            # Do not correct the individual rev dips. Keep the actual
            # misses, bank imbalance and recovery of the RS recording.
            r[:] = int(np.median(r))
            x = high(x, 570) - .46*high(x, 3300)
        elif kind == 'grit':
            # Reduce the steady pitched lines of the close exhaust without
            # replacing the real broadband combustion noise between them.
            x = high(x, 670)
            _, _, z = signal.stft(x, sr, nperseg=1536, noverlap=1296)
            v = np.abs(z)
            bed = ndimage.percentile_filter(v, 45, size=(31, 1))
            ceiling = 2.4*ndimage.gaussian_filter(bed, (4, 2))
            z *= np.minimum(1, ceiling/(v+1e-8))**.81
            x = signal.istft(z, sr, nperseg=1536, noverlap=1296)[1][:len(x)]
        elif kind == 'braking':
            # A single bank fires at half the combined firing frequency.
            # Keep its growl, carving space for the main exhaust at 3x rpm.
            f, t, z = signal.stft(x, sr, nperseg=3072, noverlap=2592)
            shaft = np.interp(t*100, np.arange(len(r)), r)/60
            order = f[:, None]/shaft
            gain = np.interp(order, [0, .86, 1.28, 1.75, 2.45, 3.55, 4.30, 7],
                             [0, .08, 1, 1, .01, .01, .39, .53])
            x = signal.istft(z*gain, sr, nperseg=3072, noverlap=2592)[1][:len(x)]
        elif kind == 'idle':
            # Avoid chasing individual clatters as changes in idle speed.
            r = np.rint(ndimage.gaussian_filter1d(r.astype(float), 9)).astype(int)
        elif kind in ('edge', 'induction'):
            # Key to the unfiltered firing order first. Preserve the upper
            # partials and air from this mic without doubling the bass.
            if kind == 'induction':
                # The RS onboard contains tyre rumble as well as engine.
                # Keep the moving upper orders and mechanical air. Leave
                # the lower two firing harmonics to the exhaust mic.
                x = high(x, 1050)
                x += .69*high(x, 3300)
            else:
                x = high(x, 1280 if n == 'a9' else 1530)
        else:
            if n == 'ak15242_1':
                # Follow the slope of the dyno sweep, leaving short fluctuations
                # in combustion speed on the tape instead of correcting them.
                v = ndimage.median_filter(r, 9).astype(float)
                r = np.rint(signal.savgol_filter(v, 39, 2)).astype(int)
            if kind in ('steady', 'roll'):
                # Track the overall slope and leave small variations between
                # successive strokes intact on sustained notes.
                v = ndimage.median_filter(r, 13).astype(float)
                r = np.rint(.27*v+.73*ndimage.gaussian_filter1d(v, 18)).astype(int)
            bumps = [t-a for t in (421.30, 423.32) if n == 'lap' and a < t < b]
            # Preserve the naturally changing partials and air from the
            # close rear microphone throughout the rise and overrun.
            if kind == 'coast' and n in ('a2', 'a3', 'a0'):
                # Preserve the rough high orders on overrun without
                # normalizing their level against the exhaust drone.
                x += .23*high(x, 1040)
            elif n not in ('a7', 'a9', 'ak15242_1'):
                x = equalise(x, r, kind, bumps)
            if kind == 'power' and str(n).startswith('a') and n not in ('a7', 'a9', 'ak15242_1'):
                x += (.27 if 'sync' in index else .39)*high(x, 1600)
        energy = np.mean(x.reshape(-1, 480)**2, axis=1)
        slow = ndimage.gaussian_filter1d(energy, 8)
        if kind == 'coast' and 'sync' in index:
            slow = ndimage.gaussian_filter1d(energy, 23)
        if kind == 'steady':
            slow = np.maximum(ndimage.gaussian_filter1d(energy, 33),
                              ndimage.gaussian_filter1d(energy, 2)*.54)
        if kind in ('roll', 'cabin'):
            slow = ndimage.gaussian_filter1d(energy, 20)
        if kind == 'power' and str(n).startswith('a'):
            slow = ndimage.gaussian_filter1d(energy, 13)
        if (kind == 'power' and n == 'a9') or n == 'ak15242_1' or kind in ('limit', 'grit', 'braking'):
            slow = .28*slow + .72*np.mean(energy)
        gain = .175 / np.sqrt(.89*slow+.11*np.median(slow)+1e-8)
        x *= np.interp(np.arange(len(x))/480, np.arange(len(gain))+.5, gain)
        pos = store(kind, n, a, b, x)
        mic = 'rear' if str(n).startswith('a') else str(n)
        index['takes'].append([pos, kind, int(min(r)), int(max(r)), r.tolist(), mic, str(n)])
        print(n, kind, a, b, min(r), max(r), max(abs(np.diff(r))))


def stereo_run(kind, n, a, b, cutoff):
    # Derive pitch from the centre, then high-pass both channels identically.
    # A common slow gain keeps the original mid/side level and phase intact.
    pair, rate = sf.read(root / f'{n}.wav', start=round(a*sr), stop=round(b*sr))
    assert rate == sr and pair.shape[1] == 2
    mid = pair.mean(axis=1)
    r = pitch(n, a, mid, 1)
    mid = high(mid, cutoff)
    side = high((pair[:, 0]-pair[:, 1])*.5, cutoff)
    energy = np.mean(mid.reshape(-1, 480)**2, axis=1)
    gain = .175 / np.sqrt(.77*ndimage.gaussian_filter1d(energy, 24)+.23*np.mean(energy)+1e-8)
    env = np.interp(np.arange(len(mid))/480, np.arange(len(gain))+.5, gain)
    pos = store(kind, n, a, b, mid*env)
    stereo = store('side', n, a, b, side*env)
    index['takes'].append([pos, kind, int(min(r)), int(max(r)), r.tolist(), n, n, stereo])
    print(n, kind, a, b, min(r), max(r), max(abs(np.diff(r))), np.std(side*env))


def shots(kind, n, spans, hp=58, tilt=0):
    for a, b, base, *rest in spans:
        # On the extended bank keep the same mic rolling into engine
        # braking. The PCM starter bank retains its original short cuts.
        original = round((b-a)*sr)
        follow = kind in ('down', 'insideDown') and 'sync' in index
        if follow:
            b += .27 if n == 'a7' else .36
        x = high(audio(n, a, b), hp)
        x += tilt*high(x, 1600)
        if kind == 'insideUp' and n == 213735:
            # Match the body and close induction noise of the other onboard mic.
            x += 1.99*(x-high(x, 245))-.42*high(x, 553)
        if kind == 'start':
            # The first uneven firings drop 15 dB between the initial flare
            # and stable idle. Keep that passage audible in the same take.
            t = np.arange(len(x))/sr
            x *= np.interp(t, [0, .39, .59, .87, 1.16, 1.35, 2.1, 2.67],
                           [1.32, 1.32, .91, 1.55, 2.38, 1.3, 1.29, 1.78])
        if kind == 'rush':
            # Use only the broadband air displaced by a real passing 992.
            # Suppress the Doppler-shifted partials before adding this to
            # the moving source, whose own pitch follows the camera.
            _, _, z = signal.stft(x, sr, nperseg=1536, noverlap=1296)
            magnitude = abs(z)
            bed = ndimage.percentile_filter(magnitude, 35, size=(43, 1))
            ceiling = 1.45*ndimage.gaussian_filter(bed, (5, 2))
            z *= np.minimum(1, ceiling/(magnitude+1e-9))
            x = signal.istft(z, sr, nperseg=1536, noverlap=1296)[1][:len(x)]
        x *= .17 / (np.std(x[:original])+1e-6)
        fade = min(round(sr*.006), len(x)//6)
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
        pos = store(kind, n, a, b, x)
        row = [pos, len(x), base]
        if rest:
            row.extend([*rest, str(n)])
        if follow:
            # The fast blip itself has a hand-marked apex. Measure the
            # slower, coupled tail in 10 ms steps from the end of the cut.
            length = (len(x)-original)//480
            row.append(pitch(n, b-length*.01, x[original:], 1).tolist())
        index.setdefault(kind, []).append(row)


def write(name, callback, mp3=False):
    x = np.concatenate(chunks)
    # Reserve headroom for MP3 reconstruction overshoots.
    peak = np.maximum(0, abs(x)-.62)
    x = np.sign(x)*(np.minimum(.62, abs(x))+.25*np.tanh(peak/.25))
    for (pos, length, _), (off, *_) in zip(index.get('tyre', []), info['tyre']):
        x[pos:pos+length] = wave[off:off+length]
    buf = io.BytesIO()
    sf.write(buf, x, sr, format='WAV', subtype='PCM_16')
    data = buf.getvalue()
    if mp3:
        path = root/'runs.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-codec:a', 'libmp3lame',
                        '-b:a', '160k', '-write_xing', '1', str(path)], input=data, check=True)
        data = path.read_bytes()
    text = 'window.'+callback+'('+json.dumps(index, separators=(',', ':'))+',"'+base64.b64encode(data).decode()+'")'
    print(name, len(x)/sr, len(text))
    Path('public/sound/'+name+'.js').write_text(text)
    return len(text)


# Small PCM set. This also works by itself on file:// or without an MP3 decoder.
index, chunks, cursor = {'takes': []}, [], 0
shots('start', 'a3', [(.16, 4.82, 950)], 30)
runs('idle', 'a3', [(2.05, 4.82, 2)], 30)
runs('power', 'a1', [(13.02, 14.16, 2), (14.23, 17.71), (18.01, 19.93)], 32, .25)
runs('coast', 'a1', [(21.23, 24.7), (29.36, 32.53)], 42, .16)
shots('down', 'a1', [(24.769, 25.105, 6890, 5200, 148, 6750),
                      (28.957, 29.266, 5840, 4090, 161, 5660)])
shots('up', 'a1', [(19.958, 20.213, 8900, 6520, 126, 6790)])
# Retain the supplied skid takes and their playback rates / gains.
old = Path('public/sound/gt3.js').read_text().split('(', 1)[1]
info, data = json.loads('['+old[:-1]+']')
wave, _ = sf.read(io.BytesIO(base64.b64decode(data)))
index['tyre'] = []
for off, *_, length, base in info['tyre']:
    index['tyre'].append([cursor, length, base])
    chunks.extend([wave[off:off+length], np.zeros(2)])
    cursor += length+2
size = write('gt3', 'sustenGT3')

# A single sync impulse measures the actual leading delay of each browser's
# MP3 decoder. No marker or codec padding can reach the player.
sync = np.zeros(5760)
sync[2304] = .6
index, chunks, cursor = {'takes': [], 'sync': 2304}, [sync], len(sync)
runs('idle', 'a3', [(9.94, 11.39, 2), (35.17, 36.87, 2)], 30)
runs('power', 'a0', [(17.08, 18.06, 2), (18.16, 21.64), (22.06, 24.02)], 33, .18)
runs('power', 'a3', [(11.89, 14.56), (14.84, 16.26), (16.52, 19.35), (19.64, 20.51)], 45, -.13)
runs('power', 'a2', [(10.01, 12.32), (12.65, 14.32), (14.62, 17.37)], 35, -.15)
runs('power', 'a5', [(16.52, 18.98), (19.33, 21.11)], 43, -.1)
runs('coast', 'a1', [(25.15, 28.88)], 55, .25)
runs('coast', 'a0', [(25.38, 27.64), (28.08, 30.34), (30.93, 34.58)], 48)
runs('coast', 'a3', [(20.99, 24.71), (25.15, 26.65), (27.18, 31.03), (31.46, 33.96)], 70, -.23)
runs('coast', 'a2', [(18.55, 21.18), (21.66, 24.46), (24.95, 27.72), (28.15, 29.74)], 60)
runs('coast', 'a5', [(22.83, 26.29), (26.86, 28.63), (29.27, 32.53)], 66, -.05)
# Mounted road microphones. Avoid the repeated edits and the trackside passes.
runs('power', 173346, [(24.55, 26.53), (28.41, 30.89), (41.24, 42.51),
                       (42.76, 46.14), (46.41, 49.28), (131.79, 134.53),
                       (134.93, 136.99), (141.25, 144.35), (217.12, 219.39),
                       (219.81, 222.39)], 62, .53)
runs('roll', 173346, [(20.64, 24.24), (201.24, 204.02), (204.68, 206.69), (209.38, 213.17)], 63, .22)
runs('coast', 173346, [(206.88, 208.26), (208.66, 209.53)], 75)
runs('power', 298509, [(11.12, 12.49), (233.77, 235.38)], 68, .18)
# One continuous exhaust recording across successive ratios. The stock run from
# the same model stays outside the bank as a blind listening reference.
runs('edge', 'a9', [(6.13, 8.08), (8.39, 10.64), (10.91, 14.22), (14.53, 18.42)])
shots('up', 'a9', [(8.107, 8.491, 8640, 5820, 243, 5920),
                   (10.676, 11.01, 8680, 6250, 192, 6420),
                   (14.252, 14.635, 8580, 6810, 228, 6830)])
shots('down', 'a9', [(20.91, 21.295, 8100, 6700, 258, 8000),
                     (23.842, 24.193, 6630, 5260, 213, 6480)])
runs('coast', 'a7', [(18.69, 21.48), (26.92, 28.50)])
runs('roll', 298509, [(149.69, 154.31), (155.27, 159.99),
                      (235.73, 240.04), (242.76, 245.87), (256.2, 259.04)], 58, -.28)
runs('roll', 298509, [(60.95, 63.67)], 64)
runs('power', 'tour', [(67.6, 72.89), (116.38, 119.68), (126.66, 132.73),
                       (157.73, 159.99)], 64, .26)
runs('roll', 'tour', [(75.35, 78.72), (120.1, 125.06)], 64)
# Cabin, high gears and long braking runs. Keep the throttle cuts separate.
runs('cabin', 'lap', [(29.97, 32.87), (35.89, 39.45), (58.21, 62.26),
                      (76.25, 82.49), (214.91, 219.75), (395, 400.69)], 118, .64)
runs('trail', 'lap', [(25.36, 26.1), (26.6, 27.43), (41.34, 41.98), (42.63, 43.26),
                      (56.1, 57.58), (97.13, 98.42), (185.04, 185.86), (329.24, 330.24)], 115, .45)
runs('cabin', 213735, [(8.72, 12.16), (17.39, 19.87), (20.37, 24.9),
                       (64.73, 70.53), (86.44, 89.49), (201, 205.61),
                       (377.15, 383.98)], 126, .15)
runs('steady', 'lap', [(230.18, 236.8), (401.39, 424.39)], 68, .14)
runs('steady', 173346, [(81.91, 84.76), (85.14, 88.31)], 70, .12)
runs('trail', 213735, [(37.6, 39.77), (84.17, 86.03),
                       (149.84, 151.57), (314.19, 315.69), (409.43, 412.49)], 128, .15)

# Trim each recording to its first audible change. Each row gives the cut
# bounds, two shaft speeds, time to re-engagement / blip apex in ms and
# measured tail speed. Keep each clutch exchange continuous through the cut.
shots('up', 'a1', [(17.772, 18.076, 8890, 5990, 159, 6280)])
shots('up', 'a3', [(14.635, 14.94, 8750, 5800, 172, 6060),
                   (16.323, 16.60, 8320, 6030, 134, 6270),
                   (19.421, 19.71, 8570, 6670, 146, 6800)])
shots('up', 'a0', [(21.83, 22.14, 8900, 6000, 173, 6220),
                   (24.048, 24.316, 8940, 6650, 128, 6780)])
shots('up', 'a2', [(14.405, 14.695, 8400, 6200, 124, 6440),
                   (17.383, 17.643, 8660, 6760, 111, 6900)])
shots('rush', 173346, [(106.60, 108.14, 7600)], 590, -.21)
shots('up', 173346, [(26.515, 26.78, 7190, 4790, 122, 4990),
                     (51.89, 52.17, 5130, 3640, 129, 3640)])
shots('down', 'a3', [(24.786, 25.122, 6240, 5060, 162, 6160),
                     (26.759, 27.1, 6840, 5040, 186, 6770),
                     (31.096, 31.391, 5820, 3870, 173, 5630)])
shots('down', 'a0', [(27.73, 28.029, 7690, 5850, 172, 7570),
                     (30.415, 30.798, 8610, 5810, 219, 8530)])
shots('down', 'a2', [(21.299, 21.638, 7100, 5510, 141, 6820),
                     (24.586, 24.904, 6380, 4650, 153, 6140),
                     (27.786, 28.10, 4890, 3250, 159, 4560)])
shots('down', 'a5', [(26.45, 26.762, 7530, 5760, 149, 7400),
                     (28.959, 29.29, 7600, 5370, 202, 7440)])
shots('down', 173346, [(208.304, 208.628, 4390, 2910, 135, 3980)])
shots('insideUp', 213735, [(16.966, 17.231, 8300, 6260, 105, 6220),
                           (20.012, 20.25, 8650, 7190, 92, 7050),
                           (49.568, 49.819, 8580, 6950, 108, 6830),
                           (115.531, 115.818, 8440, 6450, 118, 6420),
                           (164.211, 164.458, 8640, 6670, 103, 6530)], 97, -.47)
shots('insideUp', 'lap', [(29.551, 29.836, 8580, 6540, 95, 6570),
                          (33.061, 33.315, 8960, 7500, 97, 7350),
                          (62.46, 62.744, 8810, 7230, 96, 7190),
                          (129.148, 129.472, 8830, 6680, 109, 6860),
                          (155.546, 155.855, 8820, 6650, 110, 6830),
                          (219.916, 220.24, 8640, 7540, 127, 7200),
                          (400.917, 401.248, 8620, 7760, 136, 7470)], 116, .42)
shots('insideDown', 'lap', [(t, t+.353, r, f, peak, end) for t, r, f, peak, end in
      [(24.955, 7140, 5710, 107, 6560), (26.236, 7100, 5610, 110, 6630),
       (42.108, 7400, 6580, 176, 7070), (43.424, 7560, 6370, 178, 7200),
       (95.744, 7790, 6820, 162, 7460), (96.65, 7950, 6800, 159, 7820),
       (119.41, 8260, 6650, 148, 7580), (152.654, 8290, 6330, 158, 8110),
       (171.54, 8430, 6650, 137, 8190), (206.36, 7650, 6700, 128, 7030),
       (207.305, 7840, 6700, 179, 7510)]], 106, .53)
shots('snap', 173346, [(51.937, 52.065, 5100), (208.537, 208.64, 4100),
                       (178.74, 178.875, 7100), (62.55, 62.72, 7000)], 910)
# Isolate the broadband exhaust pops from the 991.2 free revs. Keep
# their original decay and leave the pitched component to the 992.
shots('spit', 'a9', [(3.053, 3.18, 4300), (3.763, 3.876, 4300), (4.209, 4.32, 4300),
                    (4.36, 4.487, 4300), (4.522, 4.628, 4300)], 365)
runs('power', 'a7', [(9.62, 11.51), (11.79, 14.32), (14.63, 17.22)])
runs('induction', 'rs', [(112.15, 114.75), (162.41, 165.61)])
runs('edge', 'track', [(137.42, 140.07)])
shots('down', 'a7', [(28.61, 28.95, 5670, 3820, 175, 5520)])
stereo_run('induction', 'sweet', 5.34, 8.24, 940)
stereo_run('induction', 'sweet', 8.91, 10.77, 1160)
stereo_run('edge', 'regime', 5.88, 7.36, 1240)
stereo_run('edge', 'regime', 26.38, 27.68, 1240)
shots('up', 'regime', [(7.37, 7.78, 9000, 6200, 214, 6360)])
# Evolution Race is a distinct master. The stock recording supplied
# alongside it is identical to the held-out reference and is unused.
runs('power', 'ak15242_1', [(7.52, 10.02), (10.49, 12.68), (13.08, 16.65), (17.12, 20.26)])
runs('coast', 'ak15242_1', [(20.67, 22.68), (23.19, 25.64), (26.24, 28.80)])
shots('up', 'ak15242_1', [(10.045, 10.46, 8240, 5580, 302, 5630),
                          (12.693, 13.061, 8420, 6130, 244, 6190),
                          (16.702, 17.091, 8620, 6800, 208, 6820)])
shots('down', 'ak15242_1', [(22.744, 23.132, 8210, 6840, 241, 8130),
                            (25.708, 26.111, 6980, 5370, 236, 6820)])
# The full-band Slip-On pull keeps its original harmonic balance.
runs('power', 'a9', [(14.53, 18.42)])
# Engine-only sections of the RS demo, away from the voice tags.
runs('limit', 'regime', [(11.83, 12.45), (14.72, 16.37)])
runs('grit', 'a7', [(9.62, 11.51), (11.79, 14.32), (14.63, 17.22)])
runs('grit', 'a9', [(10.91, 14.22), (14.53, 18.42)])
runs('braking', 'a7', [(18.69, 21.48), (26.92, 28.50)])
runs('braking', 'a2', [(21.66, 24.46)])
size += write('gt3-runs', 'sustenRuns', True)
print(size, counts)
assert size < 14_000_000
with (root/'cuts.tsv').open('w') as f:
    for row in cuts:
        print(*row, sep='\t', file=f)
