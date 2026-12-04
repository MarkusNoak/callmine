# Telefoni: automatisk analys av samtal

Avslutade samtal från operatören analyseras automatiskt, utan att någon laddar upp filer. Flödet är detsamma som vid uppladdning: inspelningen hämtas, sparas i lagringen (`recordings`), en rad skapas i `calls` med `source = 'telephony'` och `processCall` kör transkribering, analys och agenter.

Koden ligger i `src/lib/telephony/`. Varje operatör är en adapter (`TelephonyProvider`) i `providers/` med:

- `verify(request, rawBody)`: kontrollerar signatur eller delad hemlighet
- `parse(payload)`: översätter anropet till `{ externalId, recordingUrl, from, to, direction, startedAt, durationSeconds, agentEmail?, agentName? }` eller `null`
- `fetchRecording(url)` (valfri): hämtar inspelningen med operatörens inloggning. Inloggningen skickas bara till operatörens egna värdar.
- `enrich(call)` (valfri): kompletterar uppgifter som saknas i anropet
- `listRecent(since)` (valfri): listar inspelningar för schemalagd hämtning

Samma samtal läggs bara in en gång. `calls.external_id` blir `<operatör>:<id>` (den allmänna webhooken behåller id:t som det är).

## Adresser

| Adress | Vad |
|---|---|
| `POST /api/telephony/telness` | Telness |
| `POST /api/telephony/46elks` | 46elks |
| `POST /api/telephony/twilio` | Twilio |
| `POST /api/telephony/generic` | Allmän webhook (Zapier, Make, egen växel) |
| `POST /api/telephony/webhook` | Äldre adress. Går till operatören i `TELEPHONY_PROVIDER`. |
| `GET /api/telephony/poll` | Schemalagd hämtning, skyddad med `CRON_SECRET` |

Hela adressen är appens publika adress plus sökvägen, t.ex. `https://callmine.example.se/api/telephony/46elks`. Adresserna under `/api/telephony/` ligger utanför appens lösenordsskydd (se `src/proxy.ts`) och skyddas i stället av varje operatörs egen kontroll.

## Gemensamma miljövariabler

| Variabel | Beskrivning |
|---|---|
| `TELEPHONY_PROVIDER` | `telness`, `46elks`, `twilio` eller `generic` (standard). Styr `/api/telephony/webhook`, `/api/telephony/poll` och statusen i gränssnittet. |
| `TELEPHONY_AGENT_MAP` | Valfri. JSON som kopplar våra nummer till säljare när operatören inte skickar säljaren: `{"+46701234567":{"name":"Anna","email":"anna@bolag.se"}}` |
| `TELEPHONY_PUBLIC_URL` | Valfri. Appens publika adress, t.ex. `https://callmine.example.se`. Behövs för Twilios signatur om appen ligger bakom en proxy som ändrar adressen. |
| `CRON_SECRET` | Krävs för `/api/telephony/poll`. Skickas som `Authorization: Bearer <CRON_SECRET>` (Vercel Cron gör det automatiskt). |
| `TELEPHONY_POLL_HOURS` | Valfri. Hur många timmar bakåt hämtningen tittar. Standard 24. |
| `TELEPHONY_POLL_LIMIT` | Valfri. Högst antal nya samtal per körning. Standard 5. |

Nummer anges i samma format som operatören skickar dem, normalt E.164 (`+46...`).

## Telness

**Status: väntar på bekräftelse från Telness.** Telness har ingen publik dokumentation av webhooks eller API för samtalsinspelningar (varken telness.se eller sökningar ger något). Adaptern är därför byggd så att fältnamn, signatur och inloggning kan ställas in utan kodändring när Telness bekräftat formatet.

Webhookadress att ge Telness: `https://<appens adress>/api/telephony/telness`

| Variabel | Beskrivning |
|---|---|
| `TELNESS_WEBHOOK_SECRET` | Delad hemlighet. Skickas i huvudet `TELNESS_SECRET_HEADER` (med eller utan `Bearer`), eller som `?secret=` i adressen om Telness inte kan sätta egna huvuden. |
| `TELNESS_SECRET_HEADER` | Valfri. Huvudet med hemligheten. Standard `Authorization`. |
| `TELNESS_SIGNING_SECRET` | Valfri. Om Telness signerar anrop med HMAC-SHA256 av kroppen (hex). |
| `TELNESS_SIGNATURE_HEADER` | Valfri. Huvudet med signaturen. Standard `X-Telness-Signature`. Prefixet `sha256=` tas bort. |
| `TELNESS_API_TOKEN` | Valfri. Skickas som `Authorization: Bearer` när inspelningen hämtas, om den kräver inloggning. |
| `TELNESS_RECORDING_HOSTS` | Valfri. Värdar som får token, kommaseparerade. Standard `telness.se,telness.com` (inklusive underdomäner). |
| `TELNESS_NUMBERS` | Valfri. Våra nummer, kommaseparerade, för att räkna ut riktning om Telness inte skickar den. |
| `TELNESS_FIELD_MAP` | Valfri. JSON med sökvägar (punktnotation) till fälten i Telness anrop. |

Antagna fält (den första som har ett värde används):

| Fält | Antagna sökvägar |
|---|---|
| `externalId` | `call_id`, `callId`, `id`, `call.id`, `uuid` |
| `recordingUrl` | `recording_url`, `recordingUrl`, `recording.url`, `recording`, `url` |
| `from` | `from`, `caller`, `a_number`, `call.from` |
| `to` | `to`, `callee`, `b_number`, `call.to` |
| `direction` | `direction`, `call.direction` (in/inbound/incoming eller out/outbound/outgoing) |
| `startedAt` | `started_at`, `startedAt`, `start_time`, `timestamp`, `call.started_at` |
| `durationSeconds` | `duration`, `duration_seconds`, `call.duration` |
| `agentEmail` | `agent_email`, `user.email`, `agent.email`, `email` |
| `agentName` | `agent_name`, `user.name`, `agent.name` |

Exempel när formatet är känt: `TELNESS_FIELD_MAP={"externalId":"data.call.uuid","recordingUrl":"data.recording.href","agentEmail":"data.user.email"}`

Att bekräfta med Telness:

1. Finns en webhook när ett samtal med inspelning är klart? Vilken händelse, och JSON eller formulärdata?
2. Exakt format på anropet (fältnamn för id, inspelningens adress, nummer, riktning, start, längd, användare/säljare).
3. Hur anropet autentiseras: egen hemlighet i huvud, HMAC-signatur (vilket huvud, vilken algoritm, vad signeras) eller ingenting.
4. Kräver inspelningens adress inloggning, och i så fall vilken (API-token, Basic)? Från vilken värd serveras filen? Hur länge är den giltig?
5. Finns ett API för att lista inspelningar (för schemalagd hämtning)? Schemalagd hämtning är avstängd för Telness tills detta är bekräftat.
6. Ljudformat (mp3/wav) och om samtalet spelas in i två kanaler.

Om Telness inte har en webhook kan en mellanhand (Zapier, Make) posta till den allmänna webhooken i stället.

## 46elks

**Status: bekräftad mot 46elks dokumentation.** Inspelning slås på med `recordcall` i samtalsflödet (inkommande eller utgående). När samtalet är slut postar 46elks formulärdata med `callid`, `created`, `duration`, `wav`, `from` och `to`. Inspelningar måste hämtas inom 72 timmar.

Adress att ange som `recordcall`: `https://<appens adress>/api/telephony/46elks?secret=<ELKS_WEBHOOK_SECRET>`

Exempel i `voice_start`: `{"recordcall": "https://<appens adress>/api/telephony/46elks?secret=...", "connect": "+46701234567"}`

| Variabel | Beskrivning |
|---|---|
| `ELKS_WEBHOOK_SECRET` | Hemlighet i adressen. 46elks signerar inte sina anrop, så den skyddar webhooken. |
| `ELKS_API_USERNAME` | API-användarnamn, för att hämta inspelningen och lista inspelningar. |
| `ELKS_API_PASSWORD` | API-lösenord. |
| `ELKS_NUMBERS` | Valfri. Våra 46elks-nummer, kommaseparerade, för att räkna ut riktning (46elks skickar inte riktning i inspelningsanropet). |

Schemalagd hämtning stöds via `GET https://api.46elks.com/a1/recordings`. Antaganden som bör kontrolleras i första test: att inspelningens id går att läsa ur `wav`-adressen (`.../recordings/<id>.wav`) så att webhook och hämtning ger samma id, och att filen kan hämtas från `https://api.46elks.com/a1/recordings/<id>.wav` när listan inte har med `wav`. Listan innehåller inte nummer, så samtal som bara kommer in via hämtningen saknar kundens nummer.

## Twilio

**Status: bekräftad mot Twilios dokumentation.** Sätt `recordingStatusCallback` (på `<Dial>`, `<Record>` eller vid samtal via API) till `https://<appens adress>/api/telephony/twilio`. Anrop med annan `RecordingStatus` än `completed` kvitteras och ignoreras. Signaturen i `X-Twilio-Signature` kontrolleras med `TWILIO_AUTH_TOKEN`. Nummer och riktning hämtas från samtalet via Twilios API.

| Variabel | Beskrivning |
|---|---|
| `TWILIO_ACCOUNT_SID` | Kontots SID. |
| `TWILIO_AUTH_TOKEN` | Används för signaturen och, om API-nyckel saknas, för att hämta inspelningar. |
| `TWILIO_API_KEY_SID` | Valfri. API-nyckel för hämtning i stället för auth token. |
| `TWILIO_API_KEY_SECRET` | Valfri. Hemligheten till API-nyckeln. |
| `TELEPHONY_PUBLIC_URL` | Sätt den om signaturen inte stämmer bakom en proxy. Adressen måste vara exakt den som är inlagd hos Twilio. |

Schemalagd hämtning stöds via Twilios lista över inspelningar (filtreras per dygn).

## Allmän webhook (alla växlar)

För växlar utan egen adapter, t.ex. via Zapier eller Make.

Adress: `POST https://<appens adress>/api/telephony/generic` (eller `/api/telephony/webhook` när `TELEPHONY_PROVIDER` är `generic`)

| Variabel | Beskrivning |
|---|---|
| `TELEPHONY_WEBHOOK_SECRET` | Skickas som `Authorization: Bearer <hemlighet>` eller i huvudet `X-Callmine-Secret`. |

JSON-kropp:

```json
{
  "external_id": "abc-123",
  "recording_url": "https://...",
  "from": "+46701234567",
  "to": "+46812345678",
  "direction": "outbound",
  "started_at": "2026-12-01T09:30:00Z",
  "duration_seconds": 312,
  "agent_email": "anna@bolag.se",
  "agent_name": "Anna Andersson"
}
```

`external_id` och `recording_url` (https) krävs. De äldre fälten `seller_name`, `seller_email` och `customer_phone` fungerar fortfarande.

## Schemalagd hämtning

`GET /api/telephony/poll` med `Authorization: Bearer <CRON_SECRET>`. Valfritt `?provider=46elks`, annars `TELEPHONY_PROVIDER`. Stöds för 46elks och Twilio. Exempel i `vercel.json`:

```json
{ "crons": [{ "path": "/api/telephony/poll", "schedule": "*/15 * * * *" }] }
```

## Svar från webhookarna

| Kod | Betydelse |
|---|---|
| 202 | Samtalet är sparat och analysen startad (`{ id }`), eller anropet gällde ingen färdig inspelning (`{ ignored: true }`). |
| 200 | Samtalet fanns redan (`{ id, duplicate: true }`). |
| 400 | Kroppen kunde inte tolkas, eller (allmän webhook) fält saknas. |
| 401 | Fel hemlighet eller signatur. |
| 404 | Okänd operatör. |
| 413 / 502 | Inspelningen är för stor eller kunde inte hämtas. |
