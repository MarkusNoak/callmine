# Callmine lär sig av användningen

Callmine blir bättre av det säljarna redan gör: markerar en signal som rätt eller fel, rättar ett värde och sätter status på leadet. Inget av detta kostar något. Allt fungerar likadant med Claude i dag och med en egen modell senare (se [egen-modell.md](egen-modell.md)).

## Vad som samlas in

| Källa | Var | Hur |
| --- | --- | --- |
| Utfall | `calls.lead_status` (vunnen, ingen affär, avfärdad) och `calls.deal_value` | Finns sedan tidigare. Statusväljaren på leadsidan. |
| Stämmer signalen? | `call_feedback`, `kind = 'signal'` | Två små knappar, rätt och fel, under varje signal i "Vad kunden sa". |
| Rätta värdet | `call_feedback`, `kind = 'value'`, `correction = {"value_sek": …}` | Textknappen under det uppskattade värdet. |
| Sammanfattning, transkript | `call_feedback`, `kind = 'summary'` eller `'transcript'` | Finns i tabellen och API:t, men har ingen knapp ännu. |

`call_feedback` läggs bara till och ändras aldrig. Den senaste raden per samtal och mål gäller, så att någon kan ändra sig. Raderna hör till en organisation (`org_id`), med RLS via `is_member` som de andra kundtabellerna. Dessutom pekar de på `(org_id, call_id)`, så att de inte kan hamna på en annan organisations samtal.

Knapparna är ren DOM (`src/lib/feedback-ui.ts`) med data-attribut, och kopplas in med `<FeedbackMount />`, på samma sätt som firandet i `celebrate.ts`. De skickar till `POST /api/calls/[id]/feedback`. I exempelläget (`DEMO_MODE=1`) svarar API:t ok utan att spara. I en statisk förhandsvisning (`file:`, `data-static` på `<html>` eller `data-feedback-static` på en förälder) syns valet, men inget skickas.

Stilarna ligger i `src/app/styles/feedback.css`. Den filen måste importeras i `globals.css`:

```css
@import "./styles/feedback.css";
```

## Historiken i analysen

Innan ett nytt samtal analyseras hämtas upp till tre liknande tidigare samtal i samma organisation. De måste ha ett känt utfall (vunnen, ingen affär, avfärdad) eller återkoppling.

- Likheten bygger på Postgres fulltextsökning med den svenska ordlistan. Kolumnen `calls.search` är en `tsvector` över transkriptets text och analysens sammanfattning, och en trigger håller den uppdaterad. Funktionen `similar_calls()` söker med `websearch_to_tsquery('swedish', …)`.
- Söksträngen byggs i `src/lib/learning/keyphrases.ts`. Ord som återkommer och längre ord väger tyngst, och vanliga ord tas bort. Profilens signalfraser och produktnamn tas med när de sägs i samtalet, men säljarens eget bolagsnamn tas inte med.
- Träffarna blir ett kort block, "Liknande samtal hos er och vad som hände: …". Varje samtal får bolaget, utfallet, värdet (rättat om någon rättat det), ett nyckelcitat, signalerna och säljarnas rättelser (`src/lib/learning/context.ts`).
- Blocket läggs som `<historik>` efter `<verksamhet>` och före transkriptet. En rad i systemprompten säger åt modellen att använda det som kalibrering, inte som fakta om samtalet.
- Går hämtningen fel, till exempel innan migrationen är körd, analyseras samtalet utan historik.

Inga embeddings och inga betaltjänster används.

**Känd risk:** svaga modeller kan kopiera fakta ur historiken till det nya samtalet. I testet med Qwen2.5-1.5B hände det: modellen tog ett citat, ett värde och ett tipsbolag från andra samtal (se egen-modell.md). Med Claude är det inte uppmätt. Med en egen modell bör historiken provas på utelämnade samtal innan den slås på. En kontroll i koden av att varje citat finns ordagrant i transkriptet skulle fånga det värsta.

## Export för träning

```bash
npx tsx --conditions=react-server --env-file=.env.local scripts/export-training.ts [--out ./training-export] [--org <org-id>] [--only-reviewed]
```

- Bara organisationer med `orgs.training_consent = true` exporteras. Kolumnen är `false` som standard och sätts för hand, efter skriftligt samtycke från kunden.
- Skriptet skriver en JSONL-fil per organisation, `<org_id>.jsonl`, och en `system.txt` med analysens systemprompt.
- Varje rad har tre delar:
  - `input`: samma text som analysen får, alltså verksamhetsprofilen, transkriptet och samtalsmåtten. Historiken tas inte med.
  - `output`: analysen rättad med återkoppling och utfall.
  - `meta`: samtalets id, status, om samtalet är granskat och vilka rättningar som gjorts.
- Så här rättas analysen:
  - signaler som markerats som fel tas bort;
  - ett rättat värde ersätter AI:ns, annars används värdet på en vunnen affär;
  - en rättad sammanfattning ersätter AI:ns;
  - en vunnen affär blir alltid ett lead;
  - ett avfärdat lead blir inget lead och får högst 30 i poäng;
  - samtal där transkriptet markerats som fel tas inte med.
- `--only-reviewed` tar bara med samtal med återkoppling eller avgjort utfall.
- Skriptet läser bara. Det behöver `NEXT_PUBLIC_SUPABASE_URL` och `SUPABASE_SERVICE_ROLE_KEY`.
- Filerna innehåller kunddata och persondata. `training-export/` ligger i `.gitignore`. Hantera filerna som annan persondata (GDPR), och radera dem när de inte behövs.

## Migration

`supabase/migrations/0009_learning.sql`. Den går att köra flera gånger och fyller i `calls.search` för samtal som redan finns.
