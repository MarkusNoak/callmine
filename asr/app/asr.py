"""Speech recognition with faster-whisper (CTranslate2) and KBLab's KB-Whisper models."""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass

import ctranslate2
import numpy as np
from faster_whisper import WhisperModel

from .config import settings

log = logging.getLogger("asr")

# Product names can be long; Whisper's prompt is capped at about 223 tokens anyway.
MAX_HOTWORDS_CHARS = 600


@dataclass
class AsrWord:
    text: str
    start: float
    end: float
    probability: float


@dataclass
class AsrResult:
    words: list[AsrWord]
    language: str
    language_probability: float


_model: WhisperModel | None = None
_model_lock = threading.Lock()


def runtime() -> tuple[str, str]:
    """(device, compute_type) after resolving 'auto'."""
    device = settings.device
    if device == "auto":
        device = "cuda" if ctranslate2.get_cuda_device_count() > 0 else "cpu"
    compute_type = settings.compute_type or ("float16" if device == "cuda" else "int8")
    return device, compute_type


def get_model() -> WhisperModel:
    global _model
    with _model_lock:
        if _model is None:
            device, compute_type = runtime()
            log.info("Laddar %s@%s på %s (%s)", settings.model, settings.revision, device, compute_type)
            _model = WhisperModel(
                settings.model,
                device=device,
                compute_type=compute_type,
                cpu_threads=settings.cpu_threads,
                revision=settings.revision,
                # KB-Whisper is not gated; the token only matters for a private fine-tune.
                use_auth_token=settings.hf_token,
            )
        return _model


def is_loaded() -> bool:
    return _model is not None


def build_hotwords(hotwords: list[str]) -> str | None:
    seen: set[str] = set()
    parts: list[str] = []
    for raw in hotwords:
        word = " ".join(raw.split())
        if word and word.lower() not in seen:
            seen.add(word.lower())
            parts.append(word)
    text = ", ".join(parts)[:MAX_HOTWORDS_CHARS]
    return text or None


def transcribe(
    audio: np.ndarray,
    language: str | None,
    hotwords: list[str],
    initial_prompt: str | None,
) -> AsrResult:
    model = get_model()
    segments, info = model.transcribe(
        audio,
        language=language,
        beam_size=settings.beam_size,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 500},
        # KB's model card: can reduce hallucinations. Hotwords are still sent with every window.
        condition_on_previous_text=False,
        hotwords=build_hotwords(hotwords),
        initial_prompt=(initial_prompt or None),
    )
    words: list[AsrWord] = []
    for segment in segments:  # generator: decoding happens here
        for w in segment.words or []:
            text = w.word.strip()
            if text:
                words.append(AsrWord(text, float(w.start), float(w.end), float(w.probability)))
    return AsrResult(words, info.language, float(info.language_probability))
