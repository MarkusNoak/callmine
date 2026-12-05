"""Builds the response. The shape follows ElevenLabs Scribe's speech-to-text JSON
(language_code, text, words[] with type/start/end/speaker_id, audio_duration_secs), so the
app's TypeScript adapter maps it 1:1 to its SttWord/Turn types. Extra fields are additive.
"""

from __future__ import annotations

from .asr import AsrWord
from .diarize import Diarization, Segment

DEFAULT_SPEAKER = "speaker_0"


def speaker_for(start: float, end: float, segments: list[Segment]) -> str:
    """The speaker whose segments overlap the word the most; the nearest segment if none overlap."""
    if not segments:
        return DEFAULT_SPEAKER
    overlap: dict[str, float] = {}
    for s in segments:
        if s.start >= end:
            break  # segments are sorted by start
        o = min(end, s.end) - max(start, s.start)
        if o > 0:
            overlap[s.speaker] = overlap.get(s.speaker, 0.0) + o
    if overlap:
        return max(overlap.items(), key=lambda kv: kv[1])[0]
    mid = (start + end) / 2
    nearest = min(segments, key=lambda s: 0.0 if s.start <= mid <= s.end else min(abs(s.start - mid), abs(s.end - mid)))
    return nearest.speaker


def build_words(words: list[AsrWord], diarization: Diarization) -> list[dict]:
    out: list[dict] = []
    prev: dict | None = None
    for w in words:
        speaker = speaker_for(w.start, w.end, diarization.segments)
        if prev is not None:
            # Scribe puts an explicit spacing token between words; the app joins text on these.
            # No timestamps: the app's toTurns() would otherwise stretch a turn over the silence
            # after it, which hides pauses and inflates talk time.
            out.append({"text": " ", "type": "spacing", "start": None, "end": None, "speaker_id": prev["speaker_id"]})
        item = {
            "text": w.text,
            "type": "word",
            "start": round(w.start, 3),
            "end": round(max(w.end, w.start), 3),
            "speaker_id": speaker,
            "probability": round(w.probability, 3),
        }
        out.append(item)
        prev = item
    return out


def build_response(
    *,
    words: list[AsrWord],
    diarization: Diarization,
    language: str,
    language_probability: float,
    duration: float,
    model: dict,
    timings: dict,
) -> dict:
    items = build_words(words, diarization)
    speakers = sorted({w["speaker_id"] for w in items if w["type"] == "word"})
    return {
        "language_code": language,
        "language_probability": round(language_probability, 3),
        "text": "".join(w["text"] for w in items),
        "words": items,
        "audio_duration_secs": round(duration, 3),
        "diarization": diarization.mode,
        "diarization_note": diarization.note,
        "speakers": speakers,
        "model": model,
        "timings": timings,
    }
