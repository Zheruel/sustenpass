"""Make blind, level-matched stereo comparisons of two or three sound reels."""
import argparse
from pathlib import Path
import random
import re
import subprocess

import numpy as np
from scipy.io import wavfile

# Same controls and edit points across builds. Keep each version under
# one letter throughout so a listener can score the whole mix coherently.
scenes = {
    'pull': [('gt3-drive', 5, 9)],
    'braking': [('gt3-drive', 14.7, 8)],
    'cabin': [('gt3-cabin', 8, 5), ('gt3-cabin', 25.5, 5)],
    'limit': [('gt3-drive', 53.7, 5.5)],
    'loaded': [('loaded', 0, 8)],
    'contacts': [('hits', .5, 9)],
    'road': [('surfaces', 0, 10)],
    'slip': [('tyres', 1, 7)],
    'valley': [('pasture', .5, 4.5), ('water', 1, 5), ('pass', 1.8, 3.8)],
    'mountain': [('alpine', 6, 9), ('alpine', 31, 7)],
}
rate = 48000
# Separate mono trials keep the reference microphone format from giving
# away its identity. The real car follows a different drive in each case.
reference_edits = {
    'pull': ('gt3-drive', 6.1, 6.6),
    'lift': ('gt3-drive', 18.45, 5.32),
    'cabin': ('gt3-cabin', 9.0, 6.02),
    'pass': ('pass', .17, 6.66),
}


def excerpt(folder, edits):
    samples = []
    for name, start, duration in edits:
        sr, data = wavfile.read(folder / (name + '.wav'), mmap=True)
        a = round(start * rate)
        b = a + round(duration * rate)
        if sr != rate or data.dtype != np.int16 or data.shape[1:] != (2,) or len(data) < b:
            raise ValueError(f'Expected a full 48 kHz stereo PCM16 reel for {name}')
        x = data[a:b].astype(np.float32) / 32768
        x[:960] *= np.linspace(0, 1, 960)[:, None]
        x[-960:] *= np.linspace(1, 0, 960)[:, None]
        samples.extend([x, np.zeros((7200, 2), np.float32)])
    return np.concatenate(samples)


def match(track):
    meter = subprocess.run(
        ['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(rate), '-ac', '2',
         '-i', '-', '-af', 'ebur128', '-f', 'null', '-'],
        input=track.tobytes(), capture_output=True, check=True)
    loudness = float(re.findall(rb'I:\s+([-0-9.]+) LUFS', meter.stderr)[-1])
    return track * 10 ** ((-18 - loudness) / 20)


def save_group(output, scene, letters, tracks):
    tracks = [match(x) for x in tracks]
    scale = min(1, .86 / np.max(np.abs(tracks)))
    for letter, track in zip(letters, tracks):
        wavfile.write(output / f'{letter}-{scene}.wav', rate,
                      np.rint(track * scale * 32767).astype('int16'))


def reference(folder, scene, duration):
    decoded = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(folder / f'{scene}.wav'),
        '-t', str(duration), '-ac', '2', '-ar', str(rate), '-f', 'f32le', '-'])
    data = np.frombuffer(decoded, dtype='<f4').reshape(-1, 2).copy()
    if len(data) != round(duration * rate):
        raise ValueError(f'Short reference for {scene}')
    data[:960] *= np.linspace(0, 1, 960)[:, None]
    data[-960:] *= np.linspace(1, 0, 960)[:, None]
    return np.pad(data, ((0, 7200), (0, 0)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('versions', type=Path, nargs='+')
    parser.add_argument('output', type=Path)
    parser.add_argument('--references', type=Path, help='Add four separately shuffled trials with real takes')
    args = parser.parse_args()
    if len(args.versions) not in (2, 3):
        parser.error('Supply two or three reel directories, then a new output directory')
    if args.references and len(args.versions) != 2:
        parser.error('Reference trials require two game versions')
    args.output.mkdir(parents=True)
    random.SystemRandom().shuffle(args.versions)
    for scene, edits in scenes.items():
        tracks = [excerpt(folder, edits) for folder in args.versions]
        save_group(args.output, scene, 'ABC', tracks)
    key = ''.join(f'{letter} {folder}\n' for letter, folder in zip('ABC', args.versions))
    if args.references:
        trials = args.versions + [args.references]
        random.SystemRandom().shuffle(trials)
        for scene, edit in reference_edits.items():
            tracks = [reference(folder, scene, edit[2]) if folder == args.references
                      else excerpt(folder, [edit]) for folder in trials]
            save_group(args.output, scene, 'XYZ', [
                x.mean(axis=1, keepdims=True).repeat(2, axis=1) for x in tracks])
        key += ''.join(f'{letter} {folder}\n' for letter, folder in zip('XYZ', trials))
    args.output.with_name(args.output.name + '.key').write_text(key)
