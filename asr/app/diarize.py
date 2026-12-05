"""Who spoke when.

Order in "auto" mode:
  1. pyannote/speaker-diarization-3.1, when HF_TOKEN is set and the gated model loads.
  2. "stereo": per-channel energy, when the recording has two different channels
     (telephony often records the seller on one channel and the customer on the other).
  3. "none": everything is one speaker.
The mode actually used is returned so the caller can see how much to trust the speakers.
"""

from __future__ import annotations

import logging
import os
import threading
import time
from dataclasses import dataclass, field

import numpy as np

from .audio import SAMPLE_RATE, Audio
from .config import settings

log = logging.getLogger("asr.diarize")

MODES = ("pyannote", "stereo", "none")


@dataclass
class Segment:
    start: float
    end: float
    speaker: str


@dataclass
class Diarization:
    mode: str  # "pyannote" | "stereo" | "none"
    segments: list[Segment] = field(default_factory=list)
    note: str | None = None  # why a fallback was used, in Swedish, safe to show


# ---------------------------------------------------------------- pyannote

_pipeline = None
_pipeline_error: str | None = None
_pipeline_failed_at = 0.0
_pipeline_lock = threading.Lock()
RETRY_LOAD_AFTER_SECONDS = 600


def _load_pipeline():
    global _pipeline, _pipeline_error, _pipeline_failed_at
    with _pipeline_lock:
        if _pipeline is not None:
            return _pipeline
        if not settings.hf_token:
            raise RuntimeError("HF_TOKEN saknas, pyannote används inte")
        if _pipeline_error and time.monotonic() - _pipeline_failed_at < RETRY_LOAD_AFTER_SECONDS:
            raise RuntimeError(_pipeline_error)
        try:
            # pyannote 3.x checkpoints pickle more than plain tensors. torch >= 2.6 refuses that by
            # default; the checkpoints come from pyannote's own gated repos, so allow it here.
            os.environ.setdefault("TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD", "1")
            import torch
            from pyannote.audio import Pipeline

            pipeline = Pipeline.from_pretrained(settings.diarization_model, use_auth_token=settings.hf_token)
            if pipeline is None:
                # from_pretrained returns None when the terms are not accepted or the token is wrong.
                raise RuntimeError(
                    f"{settings.diarization_model} kunde inte laddas. Har kontot godkänt villkoren för "
                    "pyannote/speaker-diarization-3.1 och pyannote/segmentation-3.0?"
                )
            if torch.cuda.is_available():
                pipeline.to(torch.device("cuda"))
            _pipeline, _pipeline_error = pipeline, None
            return pipeline
        except Exception as err:  # noqa: BLE001 - any failure means fallback
            _pipeline_error = f"pyannote kunde inte laddas: {type(err).__name__}: {str(err)[:300]}"
            _pipeline_failed_at = time.monotonic()
            raise RuntimeError(_pipeline_error) from err


def pyannote_status() -> str:
    if _pipeline is not None:
        return "loaded"
    if not settings.hf_token:
        return "no_token"
    return "error" if _pipeline_error else "not_loaded"


def _pyannote(audio: Audio, num_speakers: int | None) -> list[Segment]:
    import torch

    pipeline = _load_pipeline()
    waveform = torch.from_numpy(audio.mono).unsqueeze(0)
    kwargs = {"num_speakers": num_speakers} if num_speakers else {}
    annotation = pipeline({"waveform": waveform, "sample_rate": SAMPLE_RATE}, **kwargs)

    labels: dict[str, str] = {}
    segments: list[Segment] = []
    for turn, _, label in annotation.itertracks(yield_label=True):
        # Stable ids in order of first appearance: speaker_0, speaker_1 ... like Scribe.
        speaker = labels.setdefault(label, f"speaker_{len(labels)}")
        segments.append(Segment(float(turn.start), float(turn.end), speaker))
    segments.sort(key=lambda s: s.start)
    return segments


# ---------------------------------------------------------------- stereo

FRAME_SECONDS = 0.05
ACTIVE_ABOVE_FLOOR_DB = 12.0  # a channel is speaking when this far above its own noise floor
LEAKAGE_DB = 6.0  # ...and not this much quieter than the other channel (echo/crosstalk)
MERGE_GAP_SECONDS = 0.3
MIN_SEGMENT_SECONDS = 0.2


def _frame_db(signal: np.ndarray) -> np.ndarray:
    hop = int(FRAME_SECONDS * SAMPLE_RATE)
    n = len(signal) // hop
    if n == 0:
        return np.zeros(0)
    frames = signal[: n * hop].reshape(n, hop).astype(np.float64)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    return 20 * np.log10(rms + 1e-10)


def _runs(active: np.ndarray, speaker: str) -> list[Segment]:
    segments: list[Segment] = []
    start = None
    for i, on in enumerate(np.append(active, False)):
        if on and start is None:
            start = i
        elif not on and start is not None:
            segments.append(Segment(start * FRAME_SECONDS, i * FRAME_SECONDS, speaker))
            start = None
    merged: list[Segment] = []
    for s in segments:
        if merged and s.start - merged[-1].end <= MERGE_GAP_SECONDS:
            merged[-1].end = s.end
        else:
            merged.append(s)
    return [s for s in merged if s.end - s.start >= MIN_SEGMENT_SECONDS]


def _stereo(audio: Audio) -> list[Segment]:
    assert audio.left is not None and audio.right is not None
    left, right = _frame_db(audio.left), _frame_db(audio.right)
    segments: list[Segment] = []
    for speaker, own, other in (("speaker_0", left, right), ("speaker_1", right, left)):
        floor = np.percentile(own, 10) if len(own) else 0.0
        active = (own > floor + ACTIVE_ABOVE_FLOOR_DB) & (own > other - LEAKAGE_DB)
        segments.extend(_runs(active, speaker))
    segments.sort(key=lambda s: s.start)
    return segments


# ---------------------------------------------------------------- entry point


def diarize(audio: Audio, num_speakers: int | None) -> Diarization:
    wanted = settings.diarization
    notes: list[str] = []

    if wanted in ("auto", "pyannote"):
        try:
            return Diarization("pyannote", _pyannote(audio, num_speakers))
        except Exception as err:  # noqa: BLE001
            log.warning("pyannote misslyckades, använder reserv: %s", err)
            notes.append(str(err).rstrip(".") + ".")

    if wanted in ("auto", "pyannote", "stereo"):
        if audio.is_stereo:
            notes.append("Talare uppdelade per stereokanal (vänster = speaker_0, höger = speaker_1).")
            return Diarization("stereo", _stereo(audio), " ".join(notes))
        notes.append("Monoljud utan talaruppdelning: allt tal räknas som en talare.")

    return Diarization("none", [], " ".join(notes) or None)
