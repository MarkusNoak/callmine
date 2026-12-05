# Från insamlad data till en egen modell

Claude är och förblir standard för analysen. Den här vägen gör det möjligt att senare köra en egen, öppen modell, utan att något kostar pengar i dag. Allt nedan är av som standard.

## 1. Köra en öppen modell redan nu (utan träning)

Appen kan analysera mot ett OpenAI-kompatibelt chat completions-API. Det är vad llama.cpp server, Ollama och vLLM har.

```bash
ANALYZE_PROVIDER=local
LOCAL_LLM_URL=http://127.0.0.1:8080/v1
LOCAL_LLM_MODEL=qwen2.5-7b-instruct
# LOCAL_LLM_KEY=   (om servern kräver nyckel)
```

Koden ligger i `src/lib/analyze-local.ts`. Den följer samma steg för varje analys:

1. Svaret begärs som JSON enligt analysens zod-schema.
2. I första hand begärs det med `response_format: json_schema`. Säger servern nej provas `json_object` med schemat (llama.cpp gör det till en grammatik), och sist bara instruktioner i prompten.
3. Svaret valideras med zod. Är det ogiltigt körs ett nytt försök med valideringsfelet, och blir det fel igen kastas ett tydligt fel.

Claude-vägen är oförändrad: samma modell, parametrar och schema.

### Uppmätt på CPU (2026-12-05)

Testet kördes på en molnmaskin med 4 vCPU, 15 GB RAM och ingen GPU. Servern var llama-cpp-python 0.3.38 (`python -m llama_cpp.server`, `n_ctx 8192`, 4 trådar). Samtalet var `DEMO_CALLS[0]` (Wallgrens Måleri) med `DEMO_PROFILE`, genom samma `analyzeCall` som appen använder.

| Modell (GGUF Q4_K_M) | Fil | Prompt | Generering | Tid per samtal |
| --- | --- | --- | --- | --- |
| Qwen2.5-1.5B-Instruct | 1,1 GB | 158 token/s (2 857 token) | 10,5 token/s | 80 s, med historik 95 s |
| Qwen2.5-7B-Instruct | 4,7 GB | 46 token/s (2 857 token) | 3,6 token/s | 202 s, med historik 168 s |

Serverprocessen med 7B hade 11,6 GB RSS, inklusive minnesmappad modellfil. RAM för 1.5B mättes inte. llama-cpp-python tar inte emot `json_schema`, så alla svar gick via `json_object` med schemat. Alla fyra svaren klarade zod-valideringen på första försöket.

### Kvalitet jämfört med facit i exempeldatan

Facit hade tre signaler (merförsäljning, köpsignal, missat avslut), värdet 86 400 kr, poängen 82 och utfallet "ingen affär i samtalet".

- **1.5B** fann inga signaler och tog säljarens bolag (Nordvox) för kundens. Värdet blev 60 000 kr. Flera fält var upprepade fraser ur profilens tonexempel, och svenskan hade fel ("tacksamt för din interesse"). Med historik kopierade modellen ett citat, värdet 120 000 kr och ett tipsbolag från *andra* samtal i historiken. Den är oanvändbar för analysen.
- **7B** fann en av tre signaler (köpsignalen, med ordagrant citat men fel tidpunkt) och missade merförsäljningen och det missade avslutet.
  - Utan historik blev värdet 7 200 kr (6 × 1 200 kr, rimligt räknat på det som sägs) och utfallet "uppföljning bokad", vilket är fel.
  - Med historik blev värdet 72 000 kr för samma räkning (räknefel), och branschen "Fastighetsservice" kom troligen från historiken.
  - Svenskan är begriplig men har fel ("kontakter kunden", "six mobilväxelanvändare"). Öppningsrepliken var kopierad ur profilens tonexempel.

Slutsatsen är att ingen av modellerna ersätter Claude i dag. Det är just därför vägen nedan börjar med data och utvärdering, inte med att byta.

## 2. Samla data

Se [larande.md](larande.md): återkoppling, utfall och export. Bara organisationer med `orgs.training_consent = true` exporteras. Hur många exempel som behövs är okänt. Det beror på hur lika samtalen är och ska mätas med utvärderingen nedan. Skriptet vägrar under 50 exempel, vilket är en spärr och inte ett mått.

## 3. LoRA-finjustering

LoRA tränar små tilläggsmatriser i stället för hela modellen. QLoRA gör samma sak på en bas som är kvantiserad till 4 bitar.

- LoRA-artikeln anger att metoden jämfört med full finjustering av GPT-3 175B med Adam "can reduce the number of trainable parameters by 10,000 times and the GPU memory requirement by 3 times" (Hu m.fl. 2021, [arXiv:2106.09685](https://arxiv.org/abs/2106.09685)).
- QLoRA-artikeln anger att metoden "reduces memory usage enough to finetune a 65B parameter model on a single 48GB GPU", och att deras modell nådde sitt resultat med "24 hours of finetuning on a single GPU" (Dettmers m.fl. 2023, [arXiv:2305.14314](https://arxiv.org/abs/2305.14314)).

Ett utkast finns i `scripts/finetune/train_lora.py`. Det är **otestat och har aldrig körts**. Det läser exporten, delar upp samtalen i träning och utvärdering och sparar de utelämnade samtalen i `held_out.jsonl`. Sedan tränar det en LoRA-adapter med transformers, peft och trl, med förlusten bara på analysen och inte på transkriptet.

```bash
python -m venv .venv-ft   # utanför repot, eller ignorerad
pip install -r scripts/finetune/requirements.txt
python -I scripts/finetune/train_lora.py --data training-export --base Qwen/Qwen2.5-7B-Instruct --out lora-out --qlora
```

### Hårdvara

| Fråga | Svar |
| --- | --- |
| GPU-minne för LoRA/QLoRA på en 7B-modell med kontext 8 192 | okänt (inte mätt). Det enda citerade värdet ovan gäller 65B på 48 GB med QLoRA. |
| Träningstid per epok | okänt |
| Kostnad för att hyra GPU | okänt, och den kostar pengar, så det görs inte nu |
| Köra en färdig 7B-modell på CPU | uppmätt ovan: cirka 3 minuter per samtal på 4 vCPU |
| Köra på GPU | okänt (inte mätt) |

Inget av detta behövs förrän det finns tillräckligt med granskade exempel.

### Efter träningen

1. Slå ihop adaptern med basen, eller ladda den som adapter i vLLM.
2. Konvertera till GGUF med llama.cpp:s konverteringsskript och kvantisera, om modellen ska köras med llama.cpp eller Ollama.
3. Peka `LOCAL_LLM_URL` och `LOCAL_LLM_MODEL` på servern.

## 4. Utvärdera mot Claude innan byte

Byt aldrig på känsla. Gör så här:

1. Använd samtalen i `held_out.jsonl`. De har inte setts i träningen.
2. Facit är exportens `output`: Claudes analys, rättad med säljarnas återkoppling och utfall. Där säljare har rättat är facit bättre än Claude.
3. Kör den egna modellen på samma `input`, med `ANALYZE_PROVIDER=local` eller direkt mot servern, och spara i samma JSONL-form.
4. Jämför:

   ```bash
   python -I scripts/finetune/evaluate.py --reference held_out.jsonl --candidate egen.jsonl
   ```

   Skriptet mäter F1 för signaltyper, om is_lead och utfallet stämmer, poängavvikelse, relativ värdeavvikelse och andelen citat som finns ordagrant i transkriptet. Det använder bara standardbiblioteket och är provat på testsvaren ovan. För 7B utan historik gav det F1 0,50, fel utfall och 92 % värdeavvikelse.
5. Kör samma jämförelse för Claude mot facit. Claude får sämre än 100 % där säljarna har rättat, och den siffran är ribban.
6. Byt bara om den egna modellen är minst lika bra som Claude på signaler och citat. Ett påhittat citat är värre än en missad signal. Läs också ett tjugotal analyser för hand, för svenskan och tonen.
7. Byt först för en organisation som har samtyckt, och följ utfallen en tid innan nästa.

## 5. Licenser

- **Qwen2.5-1.5B-Instruct och 7B-Instruct (även GGUF):** Apache-2.0 enligt modellkorten på Hugging Face. LICENSE-filen hämtades och är Apache License 2.0. Även 14B-Instruct är Apache-2.0.
- **Qwen2.5-3B-Instruct och 72B-Instruct:** licensen anges som "other" på Hugging Face och är inte Apache-2.0. Läs licensen innan de används kommersiellt.
- **Mistral-7B-Instruct-v0.3:** Apache-2.0 enligt Hugging Face.
- **Llama 3.x, inklusive AI Swedens Llama-3-8B-instruct:** egna community-licenser (`llama3`, `llama3.1`) med villkor. Läs dem före användning.
- **LoRA-adaptern** är ett verk härlett från basmodellen och följer basens licens.
- **Träningsdatan** är kundernas samtal, alltså persondata. Det krävs samtycke (`training_consent`), personuppgiftsbiträdesavtal och radering när datan inte behövs.
- **Claudes utdata som facit:** Anthropics villkor begränsar användning av tjänstens utdata för att utveckla konkurrerande modeller. Läs de villkor som gäller för kontot, och fråga en jurist, innan analyser från Claude används som träningsdata. Säljarnas rättelser och de faktiska utfallen är Callmines och kundernas egen data.

Licensuppgifterna är lästa från Hugging Face den 2026-12-05 och är ingen juridisk bedömning.
