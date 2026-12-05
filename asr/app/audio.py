"""Decoding: any container/codec PyAV (ffmpeg) can read, resampled to 16 kHz float32.

Telephony audio is often 8 kHz; it is upsampled here so Whisper and pyannote both get 16 kHz.
Stereo files keep both channels so the stereo fallback can tell the parties apart.
"""

from __future__ import annotations

from dataclasses import dataclass

import av
import numpy as np
from faster_whisper.audio import decode_audio

SAMPLE_RATE = 16000

# Channels whose difference is below this share of their level are treated as the same signal
# (dual mono), which carries no information about who is speaking.
DUAL_MONO_RATIO = 0.05


@dataclass
class Audio:
    mono: np.ndarray  # float32, 16 kHz, used for ASR and pyannote
    left: np.ndarray | None  # only for real two-channel recordings
    right: np.ndarray | None
    source_sample_rate: int | None
    source_channels: int

    @property
    def duration(self) -> float:
        return len(self.mono) / SAMPLE_RATE

    @property
    def is_stereo(self) -> bool:
        return self.left is not None and self.right is not None


def _probe(path: str) -> tuple[int, int | None]:
    with av.open(path) as container:
        if not container.streams.audio:
            raise ValueError("Filen saknar ljudspår")
        stream = container.streams.audio[0]
        ctx = stream.codec_context
        channels = getattr(ctx, "channels", None) or len(getattr(ctx.layout, "channels", ())) or 1
        return int(channels), int(ctx.sample_rate) if ctx.sample_rate else None


def load_audio(path: str) -> Audio:
    channels, rate = _probe(path)

    if channels >= 2:
        left, right = decode_audio(path, sampling_rate=SAMPLE_RATE, split_stereo=True)
        n = min(len(left), len(right))
        left, right = left[:n], right[:n]
        mono = ((left + right) / 2).astype(np.float32)
        level = float(np.mean(np.abs(left)) + np.mean(np.abs(right))) / 2
        diff = float(np.mean(np.abs(left - right)))
        if level > 0 and diff / level > DUAL_MONO_RATIO:
            return Audio(mono, left, right, rate, channels)
        return Audio(mono, None, None, rate, channels)

    mono = decode_audio(path, sampling_rate=SAMPLE_RATE)
    return Audio(mono, None, None, rate, channels)
