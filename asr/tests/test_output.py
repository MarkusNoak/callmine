"""Unit tests without models: speaker assignment, response shape and the stereo heuristic.

Run: pip install pytest && python -m pytest asr/tests
"""

import numpy as np

from app.asr import AsrWord, build_hotwords
from app.audio import SAMPLE_RATE, Audio
from app.diarize import Diarization, Segment, _stereo
from app.output import build_response, speaker_for


def test_speaker_by_overlap_and_nearest():
    segs = [Segment(0, 2, "speaker_0"), Segment(1.8, 4, "speaker_1")]
    assert speaker_for(0.1, 0.5, segs) == "speaker_0"
    assert speaker_for(1.7, 2.5, segs) == "speaker_1"  # more overlap with speaker_1
    assert speaker_for(5.0, 5.2, segs) == "speaker_1"  # no overlap: nearest
    assert speaker_for(1.0, 1.2, []) == "speaker_0"


def test_response_matches_scribe_shape():
    words = [AsrWord("Hej", 0.0, 0.3, 0.9), AsrWord("där.", 0.35, 0.6, 0.8), AsrWord("Hallå!", 1.0, 1.4, 0.95)]
    dia = Diarization("stereo", [Segment(0, 0.7, "speaker_0"), Segment(0.9, 1.5, "speaker_1")])
    res = build_response(
        words=words, diarization=dia, language="sv", language_probability=1, duration=2.0, model={}, timings={}
    )
    assert res["text"] == "Hej där. Hallå!"
    assert [w["type"] for w in res["words"]] == ["word", "spacing", "word", "spacing", "word"]
    assert [w["speaker_id"] for w in res["words"] if w["type"] == "word"] == ["speaker_0", "speaker_0", "speaker_1"]
    for w in res["words"]:
        assert set(w) >= {"text", "type", "start", "end", "speaker_id"}
    assert res["speakers"] == ["speaker_0", "speaker_1"]
    assert res["audio_duration_secs"] == 2.0 and res["diarization"] == "stereo"


def test_stereo_energy_splits_channels_and_ignores_leakage():
    t = np.arange(SAMPLE_RATE * 4) / SAMPLE_RATE
    tone = 0.3 * np.sin(2 * np.pi * 220 * t)
    noise = 0.001 * np.random.default_rng(0).standard_normal(len(t))
    left = noise.copy()
    right = noise.copy()
    left[: SAMPLE_RATE * 2] += tone[: SAMPLE_RATE * 2]
    right[SAMPLE_RATE * 2 :] += tone[SAMPLE_RATE * 2 :]
    right[: SAMPLE_RATE * 2] += 0.02 * tone[: SAMPLE_RATE * 2]  # echo of the left party, -24 dB
    audio = Audio(((left + right) / 2).astype(np.float32), left.astype(np.float32), right.astype(np.float32), 8000, 2)
    segs = _stereo(audio)
    assert [s.speaker for s in segs] == ["speaker_0", "speaker_1"]
    assert abs(segs[0].end - 2.0) < 0.1 and abs(segs[1].start - 2.0) < 0.1


def test_hotwords_dedup_and_join():
    assert build_hotwords(["Nordvox  Växel", "nordvox växel", "", "Callmine"]) == "Nordvox Växel, Callmine"
    assert build_hotwords([]) is None


def test_pyannote_labels_map_to_scribe_ids(monkeypatch):
    from pyannote.core import Annotation
    from pyannote.core import Segment as PSegment

    import app.diarize as d

    seen = {}

    def fake_pipeline(inputs, **kwargs):
        seen.update(kwargs, shape=tuple(inputs["waveform"].shape), sr=inputs["sample_rate"])
        ann = Annotation()
        ann[PSegment(0.0, 1.0)] = "SPEAKER_01"
        ann[PSegment(1.2, 2.0)] = "SPEAKER_00"
        ann[PSegment(2.1, 3.0)] = "SPEAKER_01"
        return ann

    monkeypatch.setattr(d, "_load_pipeline", lambda: fake_pipeline)
    mono = np.zeros(SAMPLE_RATE * 3, dtype=np.float32)
    res = d.diarize(Audio(mono, None, None, 16000, 1), 2)
    assert res.mode == "pyannote"
    assert [(s.speaker, s.start) for s in res.segments] == [("speaker_0", 0.0), ("speaker_1", 1.2), ("speaker_0", 2.1)]
    assert seen == {"num_speakers": 2, "shape": (1, SAMPLE_RATE * 3), "sr": SAMPLE_RATE}


def test_pyannote_failure_falls_back_to_stereo(monkeypatch):
    import app.diarize as d

    def boom():
        raise RuntimeError("HF_TOKEN saknas, pyannote används inte")

    monkeypatch.setattr(d, "_load_pipeline", boom)
    left = np.zeros(SAMPLE_RATE, dtype=np.float32)
    left[: SAMPLE_RATE // 2] = 0.3
    right = np.zeros(SAMPLE_RATE, dtype=np.float32)
    res = d.diarize(Audio((left + right) / 2, left, right, 8000, 2), 2)
    assert res.mode == "stereo" and "HF_TOKEN" in (res.note or "")
    res = d.diarize(Audio(left, None, None, 8000, 1), 2)
    assert res.mode == "none" and res.segments == []
