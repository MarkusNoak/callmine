# Callmine ASR

Callmines egen transkriberingstjänst för säljsamtal på svenska. Den ersätter ElevenLabs Scribe
och ger samma sak som appen använder i dag: text med tidsstämpel per ord och vem som talar,
så att appen kan räkna talandel, avbrott, ord per minut och rita tidslinjen.

Allt är öppen källkod och körs på egen server. Inget ljud lämnar maskinen.

- **Taligenkänning:** [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (CTranslate2) med
  Kungliga bibliotekets svenska modeller [KB-Whisper](https://huggingface.co/KBLab/kb-whisper-large).
  Ordtider och VAD-filter (Silero) är alltid på.
- **Talaruppdelning:** [pyannote/speaker-diarization-3.1](https://huggingface.co/pyannote/speaker-diarization-3.1)
  när `HF_TOKEN` finns. Annars en enkel reserv, se nedan.
- **API:** FastAPI, skyddat med en hemlig token.

## Så fungerar det

1. Ljudet läses med PyAV (ffmpeg) i nästan vilket format som helst och samplas om till 16 kHz.
   Telefoniljud på 8 kHz fungerar alltså direkt.
2. KB-Whisper transkriberar med ordtider. Produktnamn och bolagstermer skickas som `hotwords`
   och ges till modellen i varje 30-sekundersfönster, så att de stavas rätt oftare.
3. Talarna bestäms, i den här ordningen:

   | `diarization` | När | Hur pålitligt |
   | --- | --- | --- |
   | `pyannote` | `HF_TOKEN` är satt och modellen laddas | Riktig talaruppdelning |
   | `stereo` | pyannote saknas eller misslyckas, och filen har två olika kanaler | Bra för telefoni där säljaren och kunden ligger på var sin kanal. Vänster kanal blir `speaker_0`, höger `speaker_1`. Bygger bara på ljudnivå per kanal. |
   | `none` | pyannote saknas och ljudet är mono | Ingen uppdelning: allt räknas som `speaker_0`. Talandel och avbrott blir då meningslösa. |

   Fältet `diarization_note` förklarar varför en reserv användes.
4. Varje ord får den talare vars tal överlappar ordet mest (eller närmaste talsegment).

## API

### `GET /health`

Ingen token krävs. Visar modell, enhet, om modellen är laddad och läget för pyannote
(`loaded`, `not_loaded`, `no_token` eller `error`).

### `POST /transcribe`

`Authorization: Bearer <ASR_TOKEN>` och `multipart/form-data`:

| Fält | Standard | Beskrivning |
| --- | --- | --- |
| `file` | | Ljudfilen. Ange den eller `audio_url`. |
| `audio_url` | | En https-adress att hämta ljudet från, t.ex. en signerad länk från lagringen. |
| `language` | `sv` | Språkkod. `auto` låter modellen gissa. |
| `num_speakers` | `2` | Antal talare för pyannote. `0` låter pyannote avgöra. |
| `hotwords` | | Ett fält per term (upprepa fältet) eller en JSON-lista. Högst 100. |
| `initial_prompt` | | Valfri fritext som bara påverkar de första 30 sekunderna. |

```bash
curl -H "Authorization: Bearer $ASR_TOKEN" \
  -F file=@samtal.wav -F language=sv -F num_speakers=2 \
  -F hotwords=Nordvox -F 'hotwords=Nordvox Växel' \
  http://localhost:8000/transcribe
```

Svaret har samma form som Scribe (`language_code`, `text`, `words`, `audio_duration_secs`), så
appens adapter `src/lib/transcribe/callmine.ts` kan översätta det rakt av:

```json
{
  "language_code": "sv",
  "language_probability": 1.0,
  "text": "Hej, Elin på Nordvox. ...",
  "words": [
    { "text": "Hej,", "type": "word", "start": 0.0, "end": 0.32, "speaker_id": "speaker_0", "probability": 0.91 },
    { "text": " ", "type": "spacing", "start": null, "end": null, "speaker_id": "speaker_0" }
  ],
  "audio_duration_secs": 312.4,
  "diarization": "pyannote",
  "diarization_note": null,
  "speakers": ["speaker_0", "speaker_1"],
  "model": { "asr": "KBLab/kb-whisper-large", "revision": "main", "device": "cuda", "compute_type": "float16", "...": "..." },
  "timings": { "decode_secs": 0.4, "asr_secs": 20.1, "diarization_secs": 6.2, "total_secs": 26.7, "realtime_factor": 0.085 }
}
```

Mellanslagen har ingen tidsstämpel med avsikt: appens `toTurns()` skulle annars dra ut en tur
över tystnaden efter den, och då försvinner pauserna.

Felkoder: `401` fel token, `413` för stor fil, `422` fel indata eller oläsbart ljud,
`503` om tjänsten saknar `ASR_TOKEN`.

## Miljövariabler

| Variabel | Standard | Beskrivning |
| --- | --- | --- |
| `ASR_TOKEN` | | **Krävs.** Hemlig token som appen skickar. Utan den tar tjänsten inte emot jobb. |
| `ASR_MODEL` | `small` | `tiny`, `base`, `small`, `medium` eller `large` (blir `KBLab/kb-whisper-<storlek>`). Ett fullständigt modell-id eller en lokal sökväg går också. |
| `ASR_REVISION` | `main` | Modellversion. `main` är KB:s standard, `strict` skriver mer ordagrant (fler utfyllnadsord), `subtitle` mer komprimerat. Taggen `standard` saknar CTranslate2-vikter och fungerar inte. |
| `ASR_DEVICE` | `auto` | `auto`, `cuda` eller `cpu`. |
| `ASR_COMPUTE_TYPE` | `float16` på GPU, `int8` på CPU | Se [CTranslate2 quantization](https://opennmt.net/CTranslate2/quantization.html). |
| `ASR_CPU_THREADS` | `0` (4 trådar) | Trådar på CPU. |
| `ASR_BEAM_SIZE` | `5` | Strålbredd vid avkodning. |
| `ASR_CONCURRENCY` | `1` | Samtidiga jobb per process. Skala hellre med fler containrar. |
| `ASR_PRELOAD` | `1` | Ladda modellen vid start i stället för vid första anropet. |
| `ASR_DIARIZATION` | `auto` | `auto` (pyannote, sedan stereo, sedan none), `pyannote`, `stereo` eller `none`. |
| `HF_TOKEN` | | Hugging Face-token från ett konto som godkänt villkoren för pyannote. Utan den används reserven. |
| `DIARIZATION_MODEL` | `pyannote/speaker-diarization-3.1` | Pyannote-pipeline. |
| `HF_HOME` | `/models` i Docker | Var modellerna sparas. |
| `ASR_MAX_UPLOAD_MB` | `500` | Största fil. |
| `ASR_URL_TIMEOUT_SECONDS` | `120` | Tidsgräns för att hämta `audio_url`. |
| `ASR_ALLOWED_URL_HOSTS` | | Kommaseparerade värdar som `audio_url` får peka på, t.ex. `abcd.supabase.co`. Tomt betyder alla https-värdar. Sätt den i produktion. |
| `LOG_LEVEL` | `INFO` | Loggnivå. |

I appen (`.env.local`):

| Variabel | Beskrivning |
| --- | --- |
| `TRANSCRIBE_PROVIDER` | `elevenlabs` (standard) eller `callmine`. |
| `ASR_URL` | Tjänstens adress, t.ex. `https://asr.exempel.se`. |
| `ASR_TOKEN` | Samma värde som tjänstens `ASR_TOKEN`. |
| `ASR_TIMEOUT_MS` | Valfritt. Hur länge appen väntar, standard 15 minuter. |

Appen skickar bolagets namn och produktnamnen ur verksamhetsprofilen som `hotwords`.

## Köra lokalt (CPU)

Kräver Python 3.10–3.13. Lägg den virtuella miljön utanför repot.

```bash
python3 -m venv ~/.venvs/callmine-asr
source ~/.venvs/callmine-asr/bin/activate
# Mindre CPU-hjul för torch; hoppa över raden om du har GPU.
pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu
pip install -r asr/requirements.txt

cd asr
export ASR_TOKEN=$(openssl rand -hex 24)   # valfri hemlighet för lokal körning
export ASR_MODEL=small                      # tiny går snabbast, large ger bäst text
export HF_HOME=~/.cache/callmine-asr        # modellerna hamnar här, inte i repot
uvicorn app.main:app --port 8000
```

Första starten laddar ner modellen (tiny cirka 75 MB, small cirka 480 MB, large cirka 3,1 GB).

Enhetstester (kräver inga modeller):

```bash
pip install pytest && cd asr && python -m pytest tests
```

## Docker

```bash
# GPU (CUDA 12, cuDNN 9)
docker build -t callmine-asr asr/
docker run --gpus all -p 8000:8000 -v callmine-models:/models \
  -e ASR_TOKEN -e HF_TOKEN -e ASR_MODEL=large callmine-asr

# CPU
docker build -t callmine-asr:cpu \
  --build-arg BASE_IMAGE=python:3.11-slim-bookworm \
  --build-arg TORCH_INDEX=https://download.pytorch.org/whl/cpu asr/
docker run -p 8000:8000 -v callmine-models:/models -e ASR_TOKEN -e ASR_MODEL=small callmine-asr:cpu
```

Modellerna laddas ner till volymen `/models` vid första starten. `HEALTHCHECK` ger tio minuter för det.

## Driftsätta på en GPU-värd i EU

Tjänsten är en vanlig Docker-container och fungerar på alla värdar som kan köra Docker med
NVIDIA-GPU (egen server, en virtuell maskin med GPU eller en container-plattform med GPU).
Välj ett datacenter i EU så att samtalsljudet stannar där.

1. Värden behöver NVIDIA-drivrutin för CUDA 12 och
   [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/).
   Kontrollera med `docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi`.
2. Bygg avbilden och lägg den i ett eget register, eller bygg direkt på värden.
3. Skapa hemligheterna på värden, inte i avbilden: `ASR_TOKEN` (lång slumpsträng) och `HF_TOKEN`.
4. Starta med `ASR_MODEL=large`, en volym på `/models`, `ASR_ALLOWED_URL_HOSTS` satt till
   lagringens värd och `--restart unless-stopped`.
5. Lägg tjänsten bakom https (en omvänd proxy som Caddy eller nginx, eller plattformens egen).
   Exponera inte port 8000 direkt mot internet utan TLS.
6. Sätt `TRANSCRIBE_PROVIDER=callmine`, `ASR_URL` och `ASR_TOKEN` i appen och skicka ett testsamtal.
   Kontrollera att svaret har `"diarization": "pyannote"`.

Hårdvara, så långt det är känt:

- **Uppmätt här, CPU** (4 kärnor, ingen GPU, `int8`, beam 5, 28 sekunder svenskt tal):
  `tiny` 0,08 × realtid, `small` 0,23 × realtid, `large` 0,86 × realtid med cirka 4 GB RAM.
  `large` på CPU räcker alltså knappt för realtid och inte för många samtal.
- **GPU, inte uppmätt här.** faster-whispers egen benchmark (Whisper large-v2, samma storlek som
  KB-Whisper large, fp16, beam 5, RTX 3070 Ti 8 GB) transkriberade 13 minuter på 63 sekunder med
  4,5 GB VRAM, och med `int8` 59 sekunder med 2,9 GB. Det motsvarar ungefär 0,08 × realtid.
  Pyannote behöver mer minne och tid utöver det; hur mycket är inte uppmätt.
  Ett grafikkort med minst 8 GB VRAM är därför en rimlig utgångspunkt, men mät på riktiga samtal.

## Licenser

| Komponent | Licens | Att tänka på |
| --- | --- | --- |
| KB-Whisper (`KBLab/kb-whisper-*`) | Apache-2.0 | Fri att använda kommersiellt. Inte gated. |
| `pyannote/speaker-diarization-3.1` och `pyannote/segmentation-3.0` | MIT | **Gated** på Hugging Face: kontot vars `HF_TOKEN` används måste godkänna villkoren för båda modellerna (kontaktuppgifter delas med pyannote). |
| `pyannote/wespeaker-voxceleb-resnet34-LM` (talarinbäddning som pipelinen laddar) | CC-BY-4.0 | Kräver erkännande av upphovet. |
| Silero VAD (följer med faster-whisper) | MIT | |
| faster-whisper, CTranslate2, pyannote.audio, FastAPI | MIT | |
| PyTorch, PyAV | BSD-3-Clause | PyAV-hjulen innehåller FFmpeg-bibliotek med egen licens. |
| SpeechBrain (beroende till pyannote.audio) | Apache-2.0 | |

Licenserna gäller programvaran och vikterna. Ansvaret för att samtalen spelas in och behandlas
lagligt (information till kunden, GDPR) ligger kvar hos den som använder tjänsten.

## Begränsningar

- Reserven `stereo` förutsätter att parterna ligger på var sin kanal. Om båda hörs lika starkt i
  båda kanalerna behandlas filen som mono.
- Vilken stereokanal som är säljaren vet tjänsten inte. Appens analys avgör det, som i dag.
- Ett jobb i taget per process som standard. Långa samtal på CPU tar lång tid; appen väntar
  högst `ASR_TIMEOUT_MS`.
- Pyannote med torch 2.6 laddas med `TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD=1`, som tjänsten sätter själv,
  eftersom pyannotes kontrollpunkter innehåller mer än rena tensorer. Variabeln gäller hela
  processen, men det enda som laddas med `torch.load` där är pyannotes modeller från Hugging Face.
- Pyannote-vägen är inte provkörd i utvecklingsmiljön (ingen `HF_TOKEN` där). Prova den först
  på GPU-värden och kontrollera `diarization` i svaret.
