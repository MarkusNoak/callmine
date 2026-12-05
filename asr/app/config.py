"""Settings read from the environment once at startup."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

KB_SIZES = {"tiny", "base", "small", "medium", "large"}


def _bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _int(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    return int(raw) if raw else default


def _model_id(raw: str) -> str:
    """'small' -> 'KBLab/kb-whisper-small'. A full repo id or a local path is used as is."""
    raw = raw.strip() or "small"
    return f"KBLab/kb-whisper-{raw}" if raw in KB_SIZES else raw


@dataclass(frozen=True)
class Settings:
    token: str | None = field(default_factory=lambda: os.environ.get("ASR_TOKEN") or None)
    model: str = field(default_factory=lambda: _model_id(os.environ.get("ASR_MODEL", "small")))
    # "main" is KB's default (Stage 2). "strict" is more verbatim, "subtitle" more condensed.
    revision: str = field(default_factory=lambda: os.environ.get("ASR_REVISION", "main").strip() or "main")
    device: str = field(default_factory=lambda: os.environ.get("ASR_DEVICE", "auto").strip() or "auto")
    compute_type: str = field(default_factory=lambda: os.environ.get("ASR_COMPUTE_TYPE", "").strip())
    cpu_threads: int = field(default_factory=lambda: _int("ASR_CPU_THREADS", 0))
    beam_size: int = field(default_factory=lambda: _int("ASR_BEAM_SIZE", 5))
    # Concurrent jobs. One model on one GPU: keep it at 1 and scale with more containers.
    concurrency: int = field(default_factory=lambda: max(1, _int("ASR_CONCURRENCY", 1)))
    preload: bool = field(default_factory=lambda: _bool("ASR_PRELOAD", True))
    # auto: pyannote -> stereo -> none. Or force one of pyannote/stereo/none.
    diarization: str = field(default_factory=lambda: os.environ.get("ASR_DIARIZATION", "auto").strip().lower() or "auto")
    diarization_model: str = field(
        default_factory=lambda: os.environ.get("DIARIZATION_MODEL", "pyannote/speaker-diarization-3.1").strip()
    )
    hf_token: str | None = field(default_factory=lambda: os.environ.get("HF_TOKEN") or None)
    max_bytes: int = field(default_factory=lambda: _int("ASR_MAX_UPLOAD_MB", 500) * 1024 * 1024)
    url_timeout: int = field(default_factory=lambda: _int("ASR_URL_TIMEOUT_SECONDS", 120))
    # Comma separated hostnames that audio_url may point to, e.g. "abc.supabase.co". Empty = any https host.
    allowed_url_hosts: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            h.strip().lower() for h in os.environ.get("ASR_ALLOWED_URL_HOSTS", "").split(",") if h.strip()
        )
    )


settings = Settings()
