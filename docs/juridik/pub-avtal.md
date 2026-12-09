# UTKAST – granskas av jurist innan användning

# Personuppgiftsbiträdesavtal (mall)

Mall för ett personuppgiftsbiträdesavtal enligt artikel 28 i dataskyddsförordningen (GDPR) mellan en kund till Callmine och leverantören av Callmine. Texten är ett utkast skrivet utifrån hur tjänsten är byggd i dag. Den är inte juridiskt granskad. Hakparenteser [ ] fylls i för varje kund. Avsnitt markerade **att verifiera** bygger på uppgifter som inte kunnat kontrolleras i koden.

---

## 1. Parter

**Personuppgiftsansvarig** ("Kunden")
[Bolagsnamn], org.nr [ ], [adress], företrätt av [namn, roll].

**Personuppgiftsbiträde** ("Leverantören")
[Leverantörens bolagsnamn], org.nr [ ], [adress], som tillhandahåller tjänsten Callmine.

Avtalet gäller som bilaga till [huvudavtalet / användarvillkoren] daterat [ ] ("Huvudavtalet"). Vid motstridighet gäller detta avtal i frågor om personuppgifter.

## 2. Bakgrund och definitioner

Leverantören tillhandahåller Callmine, en tjänst som tar emot inspelade säljsamtal, transkriberar dem, analyserar dem med en språkmodell och visar missade affärsmöjligheter för Kundens säljare. Leverantören behandlar därmed personuppgifter för Kundens räkning.

Begrepp som "personuppgifter", "behandling", "personuppgiftsansvarig", "personuppgiftsbiträde", "registrerad" och "personuppgiftsincident" har samma betydelse som i artikel 4 GDPR.

## 3. Behandlingens föremål, art och ändamål (art. 28.3)

| | |
| --- | --- |
| **Ändamål** | Att transkribera och analysera Kundens inspelade säljsamtal (och, om Kunden kopplar det, säljmejl) för att hitta köpsignaler, risker och nästa steg; visa resultatet för Kundens användare; på Kundens begäran föra över uppgifter till Kundens egna system (CRM, Slack, mejl, kalender). |
| **Behandlingens art** | Lagring, transkribering (tal till text), automatiserad textanalys, sammanställning, visning, överföring till system Kunden anvisar, gallring och radering. |
| **Varaktighet** | Så länge Huvudavtalet gäller, med de gallringstider Kunden väljer i tjänsten (se avsnitt 11 och dokumentet *Gallring och radering*). |
| **Kategorier av registrerade** | (a) Personer som Kundens säljare talar med i telefon eller skriver med (kunder, presumtiva kunder, deras anställda). (b) Kundens säljare och övriga användare av tjänsten. |
| **Kategorier av personuppgifter** | Röstinspelning; transkript av samtalet; telefonnummer; namn, bolag och roll som nämns i samtalet; allt annat som sägs i samtalet; analys (sammanfattning, citat, köpsignaler, uppskattat affärsvärde, poäng); röst- och samtalsmått per talare (talandel, tempo, avbrott); säljarens namn och mejladress; användarnas mejladresser och roller; säljarnas återkoppling på analysen; utkast till mejl och offerter. |
| **Särskilda kategorier (art. 9)** | Ska inte behandlas. Samtal kan ändå innehålla sådana uppgifter om den uppringda själv nämner dem. Kunden ansvarar för att instruera sina säljare och, vid behov, radera sådana samtal (se avsnitt 11). |

## 4. Kundens instruktioner

4.1 Leverantören behandlar personuppgifterna endast enligt Kundens dokumenterade instruktioner. Detta avtal, Huvudavtalet och de inställningar Kunden gör i tjänsten (t.ex. gallringstider, vilka integrationer och agenter som är påslagna) utgör Kundens instruktioner.

4.2 Leverantören ska utan dröjsmål informera Kunden om Leverantören anser att en instruktion strider mot GDPR eller annan dataskyddslagstiftning.

4.3 Kunden ansvarar för att det finns rättslig grund för behandlingen, för att de registrerade informeras (se mallen *Information till uppringda*) och för att inspelning av samtal är tillåten i varje enskilt fall.

## 5. Sekretess

Leverantören säkerställer att personer med behörighet att behandla personuppgifterna har åtagit sig att iaktta konfidentialitet eller omfattas av lagstadgad tystnadsplikt (art. 28.3 b).

## 6. Säkerhet (art. 32)

Leverantören vidtar lämpliga tekniska och organisatoriska åtgärder. Utifrån hur tjänsten är byggd i dag omfattar det bland annat:

- Varje kunds uppgifter är märkta med Kundens organisation och skyddas i databasen med radnivåsäkerhet (Row Level Security), så att inloggade användare bara når sin egen organisations rader.
- Inspelningarna ligger i en privat lagringsbucket under en mapp per organisation och nås bara via kortlivade signerade länkar.
- Serverns nyckel med full behörighet används bara på servern och aldrig i webbläsaren.
- Inloggning med engångslänk via mejl. Endast administratörer kan bjuda in, ta bort användare, ändra gallringstider och radera kunder och samtal.
- Schemalagda körningar och telefoniwebbhookar skyddas med hemliga nycklar.
- Gallring och radering loggas i en logg som Kundens användare kan läsa men inte ändra.

**Att verifiera:** kryptering i vila och under överföring hos respektive underbiträde, säkerhetskopiornas lagringstid och plats, åtkomstloggning hos Leverantören, rutin för behörighetsgranskning.

## 7. Underbiträden (art. 28.2 och 28.4)

7.1 Kunden ger genom detta avtal ett allmänt förhandstillstånd till att Leverantören anlitar de underbiträden som anges i 7.4.

7.2 Leverantören ska informera Kunden minst [30] dagar innan ett underbiträde läggs till eller byts ut. Kunden får invända inom den tiden. Om parterna inte kommer överens har Kunden rätt att säga upp Huvudavtalet till upphörande [utan kostnad].

7.3 Leverantören ska genom avtal ålägga varje underbiträde samma skyldigheter som i detta avtal och ansvarar gentemot Kunden för underbiträdets fullgörande.

### 7.4 Underbiträden som tjänsten använder i dag

Listan bygger på koden och miljövariablerna i Callmine. Uppgifter om region och tredjelandsöverföring är **att verifiera** mot respektive leverantörs avtal och inställningarna i Leverantörens konton innan avtalet används.

| Underbiträde | Används till | Vilka uppgifter | Var uppgifterna behandlas | Tredjeland |
| --- | --- | --- | --- | --- |
| **Supabase** (Supabase Inc.) | Databas, inloggning och lagring av inspelningar | Allt i avsnitt 3: inspelningar, transkript, analyser, användare | Projektet är avsett att ligga i AWS-regionen eu-north-1 (Stockholm). **Att verifiera** i projektets inställningar, liksom var säkerhetskopior och supportåtkomst finns. | Att verifiera (bolaget är amerikanskt; supportåtkomst kan ske från tredjeland) |
| **Vercel** (Vercel Inc.) | Driftar webbappen och serverfunktionerna, schemalagda körningar | Allt som passerar appen när den används och när samtal bearbetas, samt driftloggar | **Att verifiera:** vilken funktionsregion projektet använder och var loggar lagras | Att verifiera |
| **Anthropic** (Anthropic PBC) | Analys av samtal med språkmodellen Claude; utkast till verksamhetsprofil och öppningsrepliker; assistenten Nova | Transkriptets text, samtalsmått, Kundens verksamhetsprofil, liknande tidigare samtal som kalibrering, sammanfattningar av leads | **Att verifiera:** region och om data sparas eller används för träning enligt Leverantörens avtal med Anthropic | Att verifiera (sannolikt USA) |
| **ElevenLabs** (Eleven Labs Inc.) | Transkribering (tal till text). Standardval i tjänsten. Ersätts om Kunden väljer Callmines egen transkribering | Röstinspelningen, via en signerad länk som är giltig i 30 minuter | Standardadressen är api.elevenlabs.io. Tjänsten kan ställas om till ElevenLabs EU-adress. **Att verifiera:** vilken som används och lagringstid hos ElevenLabs | Att verifiera |
| **Resend** (Resend Inc.) | Utskick av inbjudningar och veckorapport | Användarnas mejladresser; veckorapporten innehåller kunders namn eller bolag, säljares namn och affärsvärden | **Att verifiera** | Att verifiera |

Används bara om Leverantören slår på det:

| Underbiträde | Används till | Kommentar |
| --- | --- | --- |
| Callmines egen transkribering (asr/) | Transkribering med öppna modeller på egen server, i stället för ElevenLabs | Ljudet lämnar inte den servern. **Att verifiera:** var servern driftas och av vem. Om den körs hos en molnleverantör är den leverantören ett underbiträde. |
| Egen språkmodell (ANALYZE_PROVIDER=local) | Analys i stället för Anthropic | Samma som ovan: var och hos vem modellen körs avgör om det är ett nytt underbiträde. |

### 7.5 Inte underbiträden för samtalsdata

- **Stripe** tar betalt för abonnemanget. Stripe behandlar uppgifter om Kunden som betalar (namn, mejl, betaluppgifter), inte uppgifter ur samtalen. För de uppgifterna är Leverantören personuppgiftsansvarig, inte biträde.
- **Google Fonts.** Appen hämtar typsnitt från fonts.googleapis.com i användarens webbläsare, vilket skickar användarens IP-adress till Google. Ingen samtalsdata skickas. **Att verifiera** om typsnitten i stället ska levereras från egen server.

### 7.6 Kundens egna integrationer

När Kunden kopplar egna system skickar tjänsten uppgifter dit på Kundens instruktion. Dessa leverantörer har avtal med Kunden, inte med Leverantören, och är inte Leverantörens underbiträden. Det gäller:

- CRM: HubSpot, Pipedrive, Salesforce, Lime, Upsales, SuperOffice, Microsoft Dynamics eller en egen webbhook.
- Slack (aviseringar om leads till säljare och chefer).
- Google (Gmail och Kalender), om Kunden kopplar det.
- Telefonioperatörer som skickar inspelningar till tjänsten: Telness, 46elks, Twilio eller via Zapier.

**Att verifiera:** om någon integration i praktiken körs med Leverantörens konto i stället för Kundens. I dag är integrationerna som ställs in med miljövariabler kopplade till en enda organisation (PRIMARY_ORG_ID); för den organisationen kan kontona tillhöra Leverantören.

## 8. Överföring till tredjeland (kapitel V GDPR)

Leverantören får överföra personuppgifter till land utanför EU/EES endast om det finns stöd i kapitel V GDPR, till exempel ett beslut om adekvat skyddsnivå (art. 45) eller standardavtalsklausuler (art. 46). Leverantören ska på begäran redovisa vilket stöd som används för varje underbiträde i 7.4. **Att verifiera** för varje underbiträde.

## 9. Hjälp till Kunden

9.1 **De registrerades rättigheter (art. 12–22).** Leverantören hjälper Kunden att besvara begäranden, i första hand genom funktioner i tjänsten:
- *Radering (art. 17):* administratörer kan radera allt om en kund ("Radera kunden" på kundens sida) eller ett enskilt samtal ("Radera samtalet").
- *Tillgång (art. 15) och dataportabilitet (art. 20):* [funktion saknas i tjänsten i dag; Leverantören tar fram ett utdrag på begäran inom [ ] dagar].
- *Rättelse (art. 16):* säljare kan markera signaler och sammanfattning som fel och rätta affärsvärdet i tjänsten. Transkriptet kan inte redigeras i dag.

9.2 **Säkerhet, konsekvensbedömning och förhandssamråd (art. 32–36).** Leverantören bistår Kunden med den information Leverantören har.

## 10. Personuppgiftsincidenter (art. 33)

Leverantören ska underrätta Kunden utan onödigt dröjsmål, och senast inom [24/48] timmar, efter att ha fått kännedom om en personuppgiftsincident. Underrättelsen ska innehålla det som anges i art. 33.3 i den mån det är känt. Kunden ansvarar för en eventuell anmälan till Integritetsskyddsmyndigheten (IMY) och för information till de registrerade.

## 11. Gallring, radering och återlämnande (art. 28.3 g)

11.1 Under avtalstiden gallras uppgifter enligt de tider Kunden väljer under *Integritet* i tjänsten. Standard är att inspelningen raderas efter 30 dagar och att transkriptet sparas tills vidare. Se dokumentet *Gallring och radering*.

11.2 När Huvudavtalet upphör ska Leverantören, enligt Kundens val, återlämna eller radera alla personuppgifter inom [30] dagar, och radera befintliga kopior om inte lagring krävs enligt lag. **Att verifiera:** hur länge uppgifterna finns kvar i underbiträdenas säkerhetskopior efter radering.

## 12. Revision (art. 28.3 h)

Leverantören ska ge Kunden tillgång till den information som behövs för att visa att skyldigheterna i art. 28 fullgörs, och möjliggöra och bidra till granskningar som utförs av Kunden eller en revisor som Kunden utsett. Granskningen ska meddelas [30] dagar i förväg och bekostas av Kunden, om inte granskningen visar väsentliga brister.

## 13. Ansvar

[Ansvarsfördelning och eventuell begränsning av skadestånd. Observera art. 82 GDPR om rätt till ersättning. Formuleras av jurist.]

## 14. Giltighet

Avtalet gäller så länge Leverantören behandlar personuppgifter för Kundens räkning. Avsnitt 5, 10, 11 och 12 gäller även därefter så länge det behövs.

## 15. Underskrifter

| Kunden | Leverantören |
| --- | --- |
| Ort och datum: | Ort och datum: |
| Namn: | Namn: |
| Underskrift: | Underskrift: |
