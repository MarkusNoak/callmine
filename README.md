# Callmine

Hittar affärerna i samtal som redan är ringda. Samtalen kommer från telefonin eller
laddas upp, analyseras och blir en rankad ringlista med affärsvärde, kundens egna ord
och en föreslagen öppning. Agenter tar nästa steg: loggar i CRM, skriver uppföljningsmejl
och pingar säljaren i Slack.

Callmine är ett arbetsnamn.

## Sidor

- **Översikt**: hittat affärsvärde idag, viktad pipeline, vunnet denna månad, senaste samtalet, ringlistans topp och agenternas senaste steg.
- **Ringlista**: alla leads, hanterade leads och övriga samtal.
- **Lead** (`/calls/[id]`): tidslinje med numrerade signaler, citat, öppningsreplik, mejlutkast, coachtips, samtalsmått och transkript.
- **Agenter**: slå på och av agenterna, se allt de gjort.
- **Integrationer**: vilka kopplingar som är anslutna.

## Så fungerar det

1. Ett samtal kommer in, antingen från telefonins webhook (`POST /api/telephony/webhook`) eller via uppladdning.
2. Servern transkriberar ljudet med talaruppdelning (ElevenLabs Scribe).
3. Samtalsmått räknas fram: talandel, taltempo, svarstid, avbrott och långa pauser.
4. Claude analyserar transkript och mått: signaler med citat, poäng 0–100, uppskattat affärsvärde med motivering, öppningsreplik, uppföljningsmejl och coachtips.
5. De påslagna agenterna körs (`src/lib/agents/`). Ett fel i en agent sparas i aktivitetsloggen och stoppar inte de andra.

## Kopplingar

**Telefoni.** Webhooken tar emot JSON med `external_id`, `recording_url` (https) och gärna
`seller_name`, `seller_email`, `customer_phone`, `started_at`, och kräver
`Authorization: Bearer <TELEPHONY_WEBHOOK_SECRET>`. Formatet är appens eget, så varje
operatör eller en mellanhand som Zapier kan skicka hit. Operatörsspecifika adaptrar läggs
i `src/lib/telephony/`. Telness har inget öppet gränssnitt för inspelningar som vi hittat;
det behöver bekräftas med Telness.

**CRM.** Agenterna pratar med ett gemensamt gränssnitt (`src/lib/crm/types.ts`). HubSpot
finns idag (`src/lib/crm/hubspot.ts`). Ett nytt CRM är en ny adapter i `src/lib/crm/`.

**Slack.** En inkommande webhook. `SLACK_USER_MAP` kopplar säljarnas mejl till Slack-id
så att rätt person nämns.

**Mejl och kalender.** Mejlanalys och bokning kräver Google Workspace-koppling (OAuth) och är inte byggda än.

## Köra lokalt

```bash
npm install
```

```bash
cp .env.local.example .env.local
```

```bash
npm run dev
```

Fyll i `.env.local` innan start. Databasen sätts upp genom att köra migreringarna i
`supabase/migrations/` i ordning i Supabase-projektet. Sätt `DEMO_MODE=1` för att se
appen med påhittad exempeldata utan databas och nycklar.

## Deploy

Vercel. Lägg in samma miljövariabler som i `.env.local`, inklusive `APP_PASSWORD`.
Utan `APP_PASSWORD` svarar appen 503 i produktion. Telefoniwebhooken går förbi
lösenordet och skyddas av sin egen hemlighet.

## Kända begränsningar

- Ingen inloggning eller kundseparation, bara ett gemensamt lösenord. För att sälja till flera kunder behövs konton och data per kund.
- Personuppgifter maskas inte. Transkript och ljud lagras som de är.
- Ingen livelyssning: analysen startar när samtalet är avslutat och inspelningen finns.
- Bearbetningen körs i samma anrop som tar emot samtalet (max 5 minuter). Stora volymer behöver en jobbkö.
- Mejlutkasten skickas inte automatiskt. Säljaren kopierar och markerar som skickat.
