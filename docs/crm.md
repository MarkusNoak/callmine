# CRM-kopplingar i Callmine

Callmine loggar analyserade samtal i kundens CRM och kan skapa offerter där CRM:et stöder det.
All kod finns i `src/lib/crm/`. Varje CRM är en adapter med samma gränssnitt (`CrmAdapter` i `types.ts`):

- `logCall(log, deal)` – hittar eller skapar kontakten, loggar samtalet och skapar en affär om samtalet är ett lead med ett uppskattat värde. Returnerar `{ ref, url, summary }`. `ref` har formen `deal:<id>`, `contact:<id>` eller `person:<id>` och sparas på samtalet.
- `createQuote(input)` – **valfri**. Skapar en offert med rader. Skicka med `dealRef` (den `ref` som `logCall` gav) för att lägga offerten på samma affär; annars skapas en ny affär. Returnerar `{ id, url, signable }`.

Vilket CRM som används styrs av `CRM_PROVIDER` (standard `hubspot`). Ett CRM räknas som kopplat när dess miljövariabler är satta. `crmStatus()` i `index.ts` ger `{ provider, name, connected, supportsQuotes }` för UI:t.

Nycklar läggs alltid i miljövariabler (t.ex. i Vercel), aldrig i koden.

| CRM | `CRM_PROVIDER` | Logga samtal | Offert | Status |
| --- | --- | --- | --- | --- |
| HubSpot | `hubspot` | ja | ja, med e-signatur där licensen tillåter | stabil |
| Pipedrive | `pipedrive` | ja | ja, som produkter på affären | stabil |
| Salesforce | `salesforce` | ja | ja, Quote + QuoteLineItem (annars produkter på affären) | stabil |
| Microsoft Dynamics 365 | `dynamics` | ja | nej | stabil |
| Lime CRM | `lime` | ja | nej | beta |
| Upsales | `upsales` | ja | nej | beta |
| SuperOffice | `superoffice` | ja | nej | beta |
| Webhook (Zapier, Make, n8n …) | `webhook` | ja | ja | stabil |

---

## HubSpot

**Miljövariabler**

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `HUBSPOT_ACCESS_TOKEN` | krävs | Token från en privat app |
| `HUBSPOT_PORTAL_ID` | valfri | Konto-id, används för länkar till poster |
| `HUBSPOT_PIPELINE` | valfri | Pipeline för nya affärer (standard `default`) |
| `HUBSPOT_DEAL_STAGE` | valfri | Steg för nya affärer (standard `qualifiedtobuy`) |
| `HUBSPOT_QUOTE_TEMPLATE_ID` | valfri | Offertmall. Annars används kontots första mall |
| `HUBSPOT_QUOTE_ESIGN` | valfri | Sätt `false` för att stänga av e-signatur |
| `HUBSPOT_QUOTE_LANGUAGE` | valfri | Språk på offerten, t.ex. `sv` |

**Så får du en token:** Inställningar → Integrationer → Privata appar → Skapa privat app. Ge behörigheterna
`crm.objects.contacts.read/write`, `crm.objects.deals.read/write`, och för offerter även
`crm.objects.quotes.read/write`, `crm.objects.line_items.read/write` och `crm.schemas.quotes.read`.
Kopiera token till `HUBSPOT_ACCESS_TOKEN`.

**Vad som händer**

- *Logga samtal:* kontakten söks på telefon (eller för- och efternamn) och skapas om den saknas. Samtalet blir en anteckning på kontakten. Är samtalet ett lead skapas en affär kopplad till kontakten.
- *Offert:* en radpost (line item) skapas per rad och offerten skapas med koppling till affären, kontakten, mallen och raderna. Finns kontaktens e-post och e-signatur är påslaget kopplas kontakten som signerare och offerten publiceras med e-signatur; nekar HubSpot (t.ex. licensen saknar e-signatur) publiceras den utan. Returnerad `url` är den publika offertlänken (`hs_quote_link`), `signable` visar om e-signatur blev påslagen.

## Pipedrive

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `PIPEDRIVE_API_TOKEN` | krävs | Personlig API-token |
| `PIPEDRIVE_DOMAIN` | valfri | Företagets underdomän, t.ex. `acme` för acme.pipedrive.com. Behövs för länkar |
| `PIPEDRIVE_STAGE_ID` | valfri | Steg för nya affärer (annars första steget i standardpipelinen) |

**Så får du en token:** i Pipedrive, klicka på din profil → Personliga inställningar → API. Kopiera token.
Tokenen gäller användaren, så skapade poster ägs av den användaren.

**Vad som händer**

- *Logga samtal:* personen söks på telefon (eller namn) och skapas om den saknas. Är samtalet ett lead skapas en affär i SEK. Samtalet blir en anteckning på personen (och affären).
- *Offert:* Pipedrive har inget offert-API. Raderna läggs som produkter på affären (produkten skapas i produktkatalogen om den inte redan finns med exakt samma namn) och en anteckning om offerten läggs på affären. `signable` är alltid `false`.

## Salesforce

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `SALESFORCE_INSTANCE_URL` | krävs | T.ex. `https://acme.my.salesforce.com` |
| `SALESFORCE_ACCESS_TOKEN` | krävs | OAuth-åtkomsttoken |
| `SALESFORCE_API_VERSION` | valfri | Standard `v62.0` |
| `SALESFORCE_OPPORTUNITY_STAGE` | valfri | Steg för nya affärsmöjligheter (standard `Prospecting`) |
| `SALESFORCE_PRICEBOOK_ID` | valfri | Prislista för offerter (annars standardprislistan) |
| `SALESFORCE_MULTICURRENCY` | valfri | `true` om organisationen har flera valutor aktiverat |

**Så får du en token:** skapa en Connected App (eller External Client App) under Setup → App Manager med OAuth-scopen `api` och `refresh_token`, och hämta en åtkomsttoken via OAuth-flödet (t.ex. client credentials med en integrationsanvändare). Notera att åtkomsttokens löper ut; en integrationsanvändare med client credentials-flöde är enklast att förnya. Förnyelse av token sköts än så länge utanför Callmine.

**Vad som händer**

- *Logga samtal:* Contact söks på telefon (eller namn) och skapas om den saknas. Är samtalet ett lead skapas en Opportunity (stängningsdatum om 30 dagar) med kontakten som primär kontaktroll. Samtalet blir en avslutad Task av typen Call på kontakten.
- *Offert:* affärsmöjligheten får standardprislistan om den saknar prislista. Varje rad blir en Product2 + PricebookEntry (återanvänds om namnet finns). Sedan skapas en Quote med QuoteLineItem. Är Quotes inte aktiverat i organisationen läggs raderna i stället som produkter (OpportunityLineItem) på affärsmöjligheten. `signable` är `false` (Salesforce har ingen inbyggd e-signatur via REST).

## Microsoft Dynamics 365

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `DYNAMICS_URL` | krävs | Organisationens adress, t.ex. `https://acme.crm4.dynamics.com` |
| `DYNAMICS_ACCESS_TOKEN` | krävs | Entra ID-token med scope `<DYNAMICS_URL>/.default` |

**Så får du en token:** registrera en app i Microsoft Entra ID, skapa en klienthemlighet och lägg till appen som *applikationsanvändare* i Power Platform admin center med en säkerhetsroll som får skapa kontakter, aktiviteter och affärsmöjligheter. Hämta token med client credentials-flödet. Token löper ut efter ungefär en timme och förnyelse sköts än så länge utanför Callmine.

**Vad som händer**

- *Logga samtal:* kontakten söks på telefon (eller namn) och skapas om den saknas. Är samtalet ett lead skapas en opportunity kopplad till kontakten. Samtalet loggas som telefonsamtalsaktivitet (phonecall); om det inte går blir det en anteckning (annotation) på kontakten.
- *Offert:* stöds inte ännu (offerter i Dynamics kräver prislista och produktkatalog).

## Lime CRM (beta)

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `LIME_URL` | krävs | Applikationens adress, t.ex. `https://acme.lime-crm.com/acme` |
| `LIME_API_KEY` | krävs | API-nyckel för en API-användare |
| `LIME_PERSON_TYPE` / `LIME_HISTORY_TYPE` / `LIME_DEAL_TYPE` | valfri | Limetype-namn, standard `person`, `history`, `deal` |
| `LIME_HISTORY_KIND` | valfri | Historiktyp för samtal, standard `talkedto` |

**Så får du en nyckel:** en administratör skapar en API-användare och genererar en nyckel i Lime Admin (eller LISA för on-premise). Nyckeln visas bara en gång.

**Vad som händer:** personen söks på mobilnummer och skapas annars, affär skapas för leads och samtalet loggas som historikpost kopplad till personen (och affären).

**Osäkerhet:** Limes datamodell skiljer sig mellan installationer. Adaptern utgår från grundmodellens typer och fält (`firstname`, `lastname`, `mobilephone`, `note`, `type`, `date`, `value`). Kontrollera mot installationens egen API-dokumentation på `<LIME_URL>/api/v1/docs/` och justera typnamnen med variablerna ovan. Fältnamn som avviker kräver ändring i `lime.ts`.

## Upsales (beta)

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `UPSALES_API_TOKEN` | krävs | API-nyckel |
| `UPSALES_USER_ID` | valfri | Användare som äger poster (annars den som äger nyckeln) |
| `UPSALES_ACTIVITY_TYPE_ID` | valfri | Aktivitetstyp för samtal |
| `UPSALES_STAGE_ID` | valfri | Steg för nya möjligheter |

**Så får du en nyckel:** Inställningar → Integrationer/API-nycklar i Upsales (kräver administratör). Skapa en nyckel för Callmine.

**Vad som händer:** företaget (kunden) söks på namn och skapas annars, eftersom kontakter i Upsales måste höra till ett företag. Kontakten söks på telefon och skapas annars. Samtalet blir en aktivitet och leads blir en möjlighet (opportunity) i SEK.

**Osäkerhet:** Upsales publika API-dokumentation (integration.upsales.com/docs, api.upsales.com) är tunn. Endpoints (`/accounts`, `/contacts`, `/activities`, `/opportunities`, `/self`) och fältnamn bygger på deras v2-modell men är inte verifierade mot ett riktigt konto. Aktivitetstyp och steg kan vara obligatoriska i vissa konton; sätt då variablerna ovan. Testa på ett testkonto innan skarp drift.

## SuperOffice (beta)

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `SUPEROFFICE_URL` | krävs | Kundens tenant-adress, t.ex. `https://online2.superoffice.com/Cust12345` |
| `SUPEROFFICE_ACCESS_TOKEN` | krävs | OAuth-token (Bearer) |
| `SUPEROFFICE_APP_TOKEN` | valfri, oftast krävd online | Appens klienthemlighet, skickas som `SO-AppToken` |

**Så får du en token:** registrera en app i SuperOffice Developer Portal, låt kunden godkänna appen och hämta en åtkomsttoken via OAuth (eller system user-flödet för server-till-server).

**Vad som händer:** personen söks på fullt namn och skapas annars (utifrån `/Person/default`). Samtalet blir en avslutad aktivitet (Appointment) på personen och leads blir en försäljning (Sale) med säljdatum om 30 dagar.

**Osäkerhet:** adaptern följer SuperOffices mönster att hämta en `default`-entitet och spara den med `POST`. Sökfiltret (`fullName eq ...`), telefonfältet (`MobilePhones`) och om Sale/Appointment kräver ett företag (Contact) är inte verifierade och kan behöva justeras i `superoffice.ts`.

## Webhook – koppla vilket CRM som helst

Med `CRM_PROVIDER=webhook` skickar Callmine en HTTP POST med JSON för varje åtgärd. Peka den mot en Zapier-webhook (Catch Hook), ett Make-scenario, ett n8n-flöde eller egen kod och mappa vidare till valfritt CRM.

| Variabel | Krav | Beskrivning |
| --- | --- | --- |
| `CRM_WEBHOOK_URL` | krävs | Adressen som tar emot anropen |
| `CRM_WEBHOOK_SECRET` | valfri | Hemlighet för signering |

**Headers:** `Content-Type: application/json`, `X-Callmine-Event: <event>` och, om hemlighet finns,
`X-Callmine-Signature: sha256=<hex>` = HMAC-SHA256 av hela kroppen med `CRM_WEBHOOK_SECRET`.

**Kuvert (alla händelser):**

```json
{
  "event": "call.logged",
  "version": 1,
  "id": "6f1c…",
  "sentAt": "2026-12-04T09:12:00.000Z",
  "source": "callmine",
  "data": { }
}
```

**`call.logged`** – `data`:

```json
{
  "call": {
    "customerName": "Anna Svensson",
    "company": "Bygg AB",
    "phone": "+46701234567",
    "sellerEmail": "saljare@foretag.se",
    "summary": "Kort sammanfattning",
    "body": "Hela texten som ska loggas",
    "occurredAt": "2026-12-04T08:30:00.000Z",
    "appUrl": "https://…/samtal/123"
  },
  "deal": { "name": "Bygg AB · Callmine", "amount": 45000, "basis": "Vad värdet bygger på" }
}
```

`deal` är `null` när samtalet inte är ett lead.

**`quote.created`** – `data`:

```json
{
  "quote": {
    "dealRef": "deal:123",
    "contact": { "name": "Anna Svensson", "company": "Bygg AB", "phone": "+46701234567", "email": "anna@bygg.se" },
    "title": "Offert takbyte",
    "lines": [{ "name": "Takplåt", "qty": 120, "price": 350 }],
    "currency": "SEK",
    "validUntil": "2026-12-31",
    "sellerEmail": "saljare@foretag.se",
    "total": 42000
  }
}
```

**Svar (valfritt):** svarar mottagaren med JSON används fälten, annars standardvärden.

- För `call.logged`: `{ "ref": "deal:123", "url": "https://…", "summary": "…" }`
- För `quote.created`: `{ "id": "…", "url": "https://…", "signable": true }`

Ett svar som inte är 2xx räknas som fel och agenten markeras som misslyckad.

---

## Lägga till ett nytt CRM

1. Skapa `src/lib/crm/<namn>.ts` som returnerar ett `CrmAdapter` (använd gärna `jsonClient` i `http.ts`).
2. Lägg till CRM:et i `CRM_PROVIDERS` och i `switch` i `getCrm()` i `index.ts`.
3. Implementera `createQuote` om CRM:et har offerter eller produkter på affärer.
4. Dokumentera variablerna här.
