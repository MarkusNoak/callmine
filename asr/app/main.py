"""Callmine ASR: Swedish transcription with word timestamps and speakers.

POST /transcribe  multipart/form-data
  file            audio file (any format ffmpeg reads), or
  audio_url       https URL to fetch it from, e.g. a signed storage URL
  language        default "sv"; "auto" lets Whisper detect it
  num_speakers    default 2; 0 lets pyannote decide
  hotwords        repeat the field once per term, or send one JSON array
  initial_prompt  optional free text for the first 30 seconds
GET  /health
"""

from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import tempfile
import time
from contextlib import asynccontextmanager
from urllib.parse import urlparse

import httpx
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from . import asr
from .audio import load_audio
from .config import settings
from .diarize import Diarization, diarize, pyannote_status
from .output import build_response

logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
log = logging.getLogger("asr")

CHUNK = 1024 * 1024
MAX_HOTWORDS = 100


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not settings.token:
        log.warning("ASR_TOKEN är inte satt: /transcribe svarar 503 tills den finns.")
    if settings.preload:
        await run_in_threadpool(asr.get_model)
    yield


app = FastAPI(title="Callmine ASR", version="0.1.0", lifespan=lifespan)
_slots = asyncio.Semaphore(settings.concurrency)


def require_token(authorization: str | None = Header(default=None)) -> None:
    if not settings.token:
        raise HTTPException(503, "Tjänsten saknar ASR_TOKEN och tar inte emot jobb")
    scheme, _, given = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(given.strip().encode(), settings.token.encode()):
        raise HTTPException(401, "Fel eller saknad token", headers={"WWW-Authenticate": "Bearer"})


@app.get("/health")
def health() -> dict:
    device, compute_type = asr.runtime()
    return {
        "ok": True,
        "model": settings.model,
        "revision": settings.revision,
        "device": device,
        "compute_type": compute_type,
        "model_loaded": asr.is_loaded(),
        "diarization": settings.diarization,
        "pyannote": pyannote_status(),
        "auth": bool(settings.token),
    }


def _parse_hotwords(values: list[str]) -> list[str]:
    terms: list[str] = []
    for value in values:
        value = value.strip()
        if value.startswith("["):
            try:
                parsed = json.loads(value)
            except json.JSONDecodeError as err:
                raise HTTPException(422, "hotwords är inte en giltig JSON-lista") from err
            terms.extend(str(t) for t in parsed if isinstance(t, (str, int, float)))
        elif value:
            terms.append(value)
    return [t for t in (t.strip() for t in terms) if t][:MAX_HOTWORDS]


async def _save_upload(upload: UploadFile, dest) -> None:
    size = 0
    while chunk := await upload.read(CHUNK):
        size += len(chunk)
        if size > settings.max_bytes:
            raise HTTPException(413, "Filen är för stor")
        dest.write(chunk)


async def _download(url: str, dest) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname:
        raise HTTPException(422, "audio_url måste vara en https-adress")
    if settings.allowed_url_hosts and parsed.hostname.lower() not in settings.allowed_url_hosts:
        raise HTTPException(422, "audio_url pekar på en värd som inte är tillåten")
    size = 0
    # No redirects: the host check above must hold for the address actually fetched.
    async with httpx.AsyncClient(timeout=settings.url_timeout, follow_redirects=False) as client:
        async with client.stream("GET", url) as res:
            if res.status_code != 200:
                raise HTTPException(422, f"Kunde inte hämta ljudet ({res.status_code})")
            async for chunk in res.aiter_bytes(CHUNK):
                size += len(chunk)
                if size > settings.max_bytes:
                    raise HTTPException(413, "Filen är för stor")
                dest.write(chunk)


def _run(path: str, language: str | None, num_speakers: int | None, hotwords: list[str], prompt: str | None) -> dict:
    t0 = time.perf_counter()
    audio = load_audio(path)
    t1 = time.perf_counter()
    result = asr.transcribe(audio.mono, language, hotwords, prompt)
    t2 = time.perf_counter()
    dia = diarize(audio, num_speakers) if result.words else Diarization("none", [], "Inget tal hittades.")
    t3 = time.perf_counter()
    device, compute_type = asr.runtime()
    return build_response(
        words=result.words,
        diarization=dia,
        language=result.language,
        language_probability=result.language_probability,
        duration=audio.duration,
        model={
            "asr": settings.model,
            "revision": settings.revision,
            "device": device,
            "compute_type": compute_type,
            "diarization": settings.diarization_model if dia.mode == "pyannote" else None,
            "source_sample_rate": audio.source_sample_rate,
            "source_channels": audio.source_channels,
        },
        timings={
            "decode_secs": round(t1 - t0, 2),
            "asr_secs": round(t2 - t1, 2),
            "diarization_secs": round(t3 - t2, 2),
            "total_secs": round(t3 - t0, 2),
            "realtime_factor": round((t3 - t0) / audio.duration, 3) if audio.duration else None,
        },
    )


@app.post("/transcribe", dependencies=[Depends(require_token)])
async def transcribe(
    file: UploadFile | None = File(default=None),
    audio_url: str | None = Form(default=None),
    language: str = Form(default="sv"),
    num_speakers: int = Form(default=2),
    hotwords: list[str] = Form(default=[]),
    initial_prompt: str | None = Form(default=None),
) -> dict:
    if (file is None) == (not audio_url):
        raise HTTPException(422, "Skicka antingen file eller audio_url")
    if not 0 <= num_speakers <= 10:
        raise HTTPException(422, "num_speakers ska vara 0–10")
    lang = language.strip().lower()
    lang = None if lang in ("", "auto") else lang

    with tempfile.NamedTemporaryFile(prefix="asr-", suffix=".audio") as tmp:
        if file is not None:
            await _save_upload(file, tmp)
        else:
            await _download(audio_url or "", tmp)
        tmp.flush()

        async with _slots:
            try:
                return await run_in_threadpool(
                    _run, tmp.name, lang, num_speakers or None, _parse_hotwords(hotwords), initial_prompt
                )
            except ValueError as err:
                raise HTTPException(422, f"Ljudet kunde inte läsas: {err}") from err
            except Exception as err:
                # PyAV raises its own errors for broken or unsupported files.
                if type(err).__module__.startswith("av"):
                    raise HTTPException(422, f"Ljudet kunde inte läsas: {err}") from err
                raise
