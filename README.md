# Callmine

Hittar missade affärer i samtal som redan är ringda. Ladda upp samtalsinspelningar
och få tillbaka en rankad ringlista med motivering och föreslagen öppningsreplik.

Callmine är ett arbetsnamn.

## Så fungerar det

1. Webbläsaren laddar upp inspelningen direkt till en privat Supabase-bucket via en signerad URL.
2. Servern transkriberar ljudet med talaruppdelning (ElevenLabs Scribe).
3. Samtalsmått räknas fram ur tidsstämplarna: talandel, taltempo, svarstid, avbrott och långa pauser.
4. Claude analyserar transkript och mått och returnerar signaler med citat, poäng 0–100, motivering och öppningsreplik.
5. Samtal som är leads visas i ringlistan, högst poäng först. Statusen (kontaktad, affär, ingen affär) sparas per lead.

Koden för stegen ligger i `src/lib/` (`transcribe.ts`, `voice-metrics.ts`, `analyze.ts`, `pipeline.ts`).

## Köra lokalt

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Fyll i `.env.local` innan start. Databasen sätts upp genom att köra
`supabase/migrations/0001_init.sql` i Supabase-projektet.

## Deploy

Vercel. Lägg in samma miljövariabler som i `.env.local`, inklusive `APP_PASSWORD`.
Utan `APP_PASSWORD` svarar appen 503 i produktion.

## Kända begränsningar

- Ingen inloggning eller kundseparation, bara ett gemensamt lösenord. Appen är byggd för en användare i taget.
- Personuppgifter maskas inte. Transkript och ljud lagras som de är.
- Bearbetningen körs i ett HTTP-anrop (max 5 minuter). Mycket långa samtal eller stora batchar behöver en jobbkö.
- Inga integrationer mot växel, dialer eller CRM. Inspelningar laddas upp manuellt.
