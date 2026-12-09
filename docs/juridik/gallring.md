# UTKAST – granskas av jurist innan användning

# Gallring och radering i Callmine

Vad Callmine sparar om samtalen, hur länge, och hur det tas bort. Beskrivningen utgår från hur tjänsten är byggd i dag (migrationerna i `supabase/migrations/` och koden i `src/`). Uppgifter om underbiträdenas egen lagring är markerade **att verifiera**.

---

## 1. Vad som sparas

| Uppgift | Var | Innehåll |
| --- | --- | --- |
| **Inspelningen** | Supabase Storage, privat bucket `recordings`, sökväg `<org_id>/<samtals-id>.<filändelse>`. Sökvägen står i `calls.storage_path`. | Ljudfilen från uppladdning eller telefoni. Mejl har ingen inspelning. |
| **Transkriptet** | `calls.transcript` | Allt som sades, uppdelat per talare med tidsstämplar. För mejl: ämne och text. Används också i fulltextsökningen (`calls.search`). |
| **Samtalsmått** | `calls.voice_metrics` | Talandel, ord per minut, avbrott och pauser per talare. Ingen text. |
| **Analysen** | `calls.analysis`, `score`, `is_lead`, `deal_value` | Sammanfattning, kundens namn och bolag, köpsignaler med korta **citat ur samtalet**, invändningar, förslag på nästa steg, utkast till uppföljningsmejl, uppskattat värde. |
| **Samtalets uppgifter** | `calls` | Filnamn, telefonnummer, säljarens namn och mejl, status, källa, id hos operatören, referens i CRM. |
| **Återkoppling** | `call_feedback` | Säljarnas "stämmer det?" och rättade värden. |
| **Agenternas steg** | `agent_runs`, `automation_runs` | Vad agenterna gjort för samtalet, med texter som mejlutkast och offerter. |
| **Prospekt** | `prospects` | Bolag som nämnts i samtal som tips, med citat. |
| **Integritetsloggen** | `privacy_log` | Vad som gallrats och raderats, när och av vem. Innehåller inga namn på kunder (en radering av en kund loggas med antal samtal och ett kort kännetecken, inte namnet). |

Utanför Callmine, och därför inte påverkat av gallring eller radering här:
- det agenterna redan skickat till CRM, Slack, mejl eller kalender;
- veckorapporter som redan mejlats;
- operatörens egen kopia av inspelningen;
- underbiträdenas eventuella egna loggar och säkerhetskopior (**att verifiera**: Supabase, Vercel, Anthropic, ElevenLabs, Resend).

## 2. Hur länge

Varje organisation väljer under **Mer → Integritet** (bara administratörer kan ändra):

| | Val | Standard | Vad som händer |
| --- | --- | --- | --- |
| **Ljud** | 7, 30, 90 eller 365 dagar, eller Spara | **30 dagar** | Inspelningen raderas ur lagringen och `storage_path` töms. Analysen, transkriptet och måtten står kvar. Samtalet kan inte bearbetas om. |
| **Transkript** | 90 eller 365 dagar, eller Spara | **Spara** | `transcript` töms. Fulltextsökningen räknas om utan transkriptets ord. Analysen (med sina korta citat), signalerna, värdet och samtalsmåtten står kvar. |

Åldern räknas från samtalets tidpunkt (`calls.created_at`; för telefoni när samtalet började).

**Obs vid första körningen:** organisationer som fanns innan migrationen 0010 får också 30 dagar för ljud. Första nattens körning raderar då all ljud som är äldre än 30 dagar. Ändra till Spara innan dess om det inte är önskat.

Analysen, återkopplingen och agenternas steg har ingen automatisk gallring i dag. De finns kvar tills samtalet raderas eller organisationen avslutas. **Att besluta:** om även de ska ha en längsta tid.

## 3. Hur gallringen körs

1. Vercel Cron anropar `/api/cron/retention` en gång per natt (vercel.json, 02.23 UTC), med `Authorization: Bearer <CRON_SECRET>`.
2. Funktionen `expired_audio()` i databasen listar inspelningar som passerat organisationens gräns.
3. Filerna raderas via Supabase Storage-API:t med serverns nyckel. (Supabase avråder från att radera i `storage.objects` med SQL, eftersom filen då blir kvar.)
4. Funktionen `purge_expired()` tömmer `storage_path` för samtal vars fil nu är borta, tömmer transkript som passerat sin gräns och skriver en rad per organisation och åtgärd i `privacy_log`.
5. En fil som inte gick att radera behåller sin sökväg och försöks igen nästa natt. Högst cirka 5 000 filer hanteras per körning; resten tas nästa natt.

Gallringen kan köras för hand med samma anrop:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" https://<appens-adress>/api/cron/retention
```

På Vercels gratisplan (Hobby) får schemalagda körningar gå högst en gång per dag och starttiden kan variera inom timmen. Gallringen går en gång per dygn och klarar det.

## 4. Radera på begäran

När en person begär radering (art. 17):

- **Allt om en kund:** Kunder → kunden → **Radera kunden** längst ned. Bekräfta genom att skriva kundens namn eller RADERA. Alla samtal med samma kundnyckel tas bort, även de som inte analyserats: inspelningar, transkript, analyser, återkoppling, agenternas och automationernas steg samt prospekt som skapats ur samtalen.
- **Ett samtal:** samtalets sida → Mer om samtalet → **Radera samtalet**. Bekräfta med RADERA.

Bara administratörer kan radera. Varje radering loggas i `privacy_log` och visas under Integritet.

Kundnyckeln bygger på bolagsnamnet i analysen, annars kontaktpersonens namn, annars telefonnumret. Samtal där namnet stavats olika eller där bolaget saknas kan därför hamna under en annan nyckel. **Sök igenom kundlistan** efter varianter av namnet och efter telefonnumret innan ni bekräftar för den registrerade att allt är raderat.

Kom ihåg att också radera hos er själva det som skickats vidare: i CRM, Slack, mejl och hos telefonioperatören.

## 5. När avtalet upphör

[Rutin för att radera hela organisationen och bekräfta det skriftligt. Att radera raden i `orgs` tar bort alla tabellrader (on delete cascade), men inte filerna i lagringen; de måste raderas via Storage-API:t först.] **Att verifiera:** hur länge uppgifterna finns kvar i Supabases säkerhetskopior.
