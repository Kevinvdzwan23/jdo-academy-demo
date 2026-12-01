# JDO Academy · Deel 3

Website met chat rechtsonder en een afgeschermd medewerkerspaneel. Deze versie bouwt voort op de complete deel 2-export van gepubliceerde versie 4 (broncommit `ce3e10ee3c5b80569edaef22798806ae348a94f8`). De huisstijl, lokale lettertypen, opleidingskeuzehulp en interactieve vragengrafiek zijn behouden.

**Begin bij [INSTALLATIE.md](INSTALLATIE.md).** Daar staan de stappen voor een eigen Supabase-project, de eerste medewerker, het overzetten van browsergegevens en het later publiceren op Render. De ZIP bevat geen accountgegevens.

## Dagelijks gebruik

| Plaats | Wat kun je doen? |
|---|---|
| Website en chat | Vraag stellen, voorkeuren aangeven, doorvragen, feedback geven en persoonlijke hulp vragen. De herkomst staat bij elk automatisch antwoord. |
| Gesprekken | Zoek en filter de inbox, neem over, antwoord, sla een interne notitie op en rond de opvolgtaak af. Bij overname stopt de assistent, ook als een antwoord onderweg is. Bezoekers zien het medewerkersantwoord bij het vernieuwen van de chat. |
| Kennisbank | Doorzoek één catalogus, filter op categorie of status en voeg vragen, antwoorden of wijzigingen als concept toe. Het team vergelijkt voorstellen met mogelijk dubbele of tegenstrijdige items. |
| Toevoegen aan kennisbank | Kies de knop bij een medewerkersantwoord. Controleer de voorgestelde klantvraag, verwijder persoonlijke details, vul een algemene formulering en bron in en sla op als concept. |
| Beoordelen | Een beheerder kan afwijzen of goedkeuren, officiële bronnen markeren, categorieën beheren, items verouderen of verwijderen. Een goedgekeurde revisie vervangt het antwoord onder hetzelfde ID. Nieuwe vragen raadplegen direct de actuele publicaties. |
| Chatbotinstellingen | Beheer model, stijl, welkomsttekst, ontbrekende informatie, overdracht en minimumvertraging van 0 tot 5 seconden. Standaard 1,5 seconde. De tijd die OpenAI al nodig heeft telt mee. Hier staan ook import en bewaartermijn. |
| Koppelingen | Bekijk of AI is ingesteld en geactiveerd. Bij afwezigheid van een sleutel, fouten of een bereikt dagmaximum kan de chat met vaste regels beantwoorden. Het bericht vermeldt de gebruikte bron. |
| Statistieken en demo | Klik op een balk om de oorspronkelijke vragen te lezen. De voorbeeldgrafiek heeft eigen fictieve vragen. Start via **Start demosituatie** een scenario of leeg gesprek om de kanaaloverstap, voorbeeldboeking, het CRM en de gesimuleerde opvolging na 24 uur uit te proberen. |

**Inhoud bij de eerste installatie.** De 18 items omvatten de acht oorspronkelijke onderwerpen. Zeventien zijn concepten. Alleen de uitleg over de voorbeeldafspraak is vooraf goedgekeurd. JDO kan de open vragen in [CONTROLE.md](CONTROLE.md) beantwoorden. De chatbot gebruikt het actuele goedgekeurde deel van deze ene catalogus. OpenAI formuleert per deelvraag een antwoord in de gekozen stijl en levert bijbehorende passages uit goedgekeurde bronnen. De server controleert de bron-ID’s, citaten en cijfers en meldt ontbrekende informatie. Het model wordt niet getraind op gesprekken.

## Techniek en gegevens

| Bestand | Verantwoordelijkheid |
|---|---|
| `supabase/01-schema.sql`, `02-seed.sql`, `03-medewerker.sql` | Tabellen, relaties, indexen, toegangsregels en transacties, eerste vulling en toewijzing van medewerkersrechten |
| `app/api/work/route.ts`, `lib/server/supabase.ts` | Centrale API, Supabase Auth-sessies, rolcontrole, sessie-eigendom, JSON-validatie en gebruikslimieten |
| `lib/server/conversations.ts`, `catalog.ts`, `openai.ts` | Gespreksmutaties, overname, publicatieproces en optionele modelaanroepen |
| `lib/knowledge.ts`, `demo.ts`, `settings.ts` | Zoekfunctie, privacyfilter voor voorstellen, vaste regels, scenario’s en standaardinstellingen |
| `lib/question-insights.ts`, `components/question-insights.tsx` | Groeperen en doorklikken naar de oorspronkelijke klantvragen |
| `hooks/use-demo.ts`, `components/access.tsx` | Opvragen, bevestigen en vernieuwen van centrale gegevens, inloggen en importeren |
| `public/deel2-export.html`, `lib/repository.ts`, `lib/server/migration.ts`, `scripts/migrate.mjs` | Lokale export, lezen van het deel 2-formaat, vergelijking en gecontroleerde import |
| `render.yaml`, `.env.example` | Hostingconfiguratie en namen van omgevingsvariabelen |

De bezoeker heeft een willekeurige sessiecookie. De database bewaart de hash. In dezelfde browser kan de bezoeker maximaal 30 dagen met die cookie terugkeren. Het team deelt één inbox. Een agent mag gesprekken behandelen en concepten indienen. Publicatie, configuratie, persoonsgegevens verwijderen en import zijn voor beheerders. De server controleert de rol bij ieder medewerkersverzoek. De medewerkerssessie duurt maximaal een uur, waarna je opnieuw inlogt. Cookies zijn HttpOnly, SameSite=Strict en op HTTPS ook Secure.

Het interne schema `jdo` heeft Row Level Security op alle tabellen. Browserrollen hebben geen tabeltoegang of uitvoerrechten op JDO-functies. De backend benadert specifiek toegestane SQL-functies via de Supabase Data API. Auth en de servicetoegang gebruiken verschillende sleutels. De browser bewaart alleen de geselecteerde gespreks-ID voor het paneel in de tab. Nieuwe bedrijfsgegevens staan in PostgreSQL. Er is geen lokale schrijfbuffer. Bij een fout toont het scherm welke actie niet kon worden bevestigd.

Gesprekstaken, berichten en notities worden transactioneel met het gesprek opgeslagen. Bij tegelijk wijzigen van een notitie of catalogus ziet de medewerker een conflict. Een actieve tab haalt de gedeelde stand iedere zes seconden op en na een eigen wijziging direct. Bij een onderbroken botbeurt kan de bezoeker na circa 35 seconden het antwoord opnieuw ophalen. De knop hergebruikt het opgeslagen klantbericht.

## Wat is gesimuleerd?

WhatsApp toont de kanaaloverstap binnen hetzelfde gesprek. De boeking slaat een voorbeeldmoment op. Het CRM en de 24-uursknop tonen het resultaat van opvolging. Deze acties versturen geen WhatsApp-bericht, agenda-uitnodiging of e-mail en synchroniseren niet met MailBlue of ActiveCampaign. De rollen, notities, taken en publicatiestatussen zijn functioneel en worden opgeslagen. Gebruik voor de demonstratie fictieve persoonsgegevens.

## Tests uitvoeren

Gebruik Node 24 en installeer de versies uit het lockbestand zoals beschreven in de installatiehandleiding.

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm test:restart
```

De tests gebruiken tijdelijke PostgreSQL-databases via PGlite. De testadapter bootst de HTTP-antwoorden van Supabase Auth en de Data API na en voert de meegeleverde SQL uit. OpenAI wordt nagebootst. De interfacetest gebruikt de echte React-componenten. De herstarttest gebruikt twee onafhankelijke Next-productieprocessen, sluit ook de database en opent de gegevens opnieuw. Voor deze tests zijn geen externe accounts nodig. Resultaten en resterende acceptatietests staan in [CONTROLE.md](CONTROLE.md).


Optioneel kun je de productieproef ook in Chromium draaien. Met Python, Playwright voor Python en de bijbehorende Chromium-installatie beschikbaar gebruik je `node scripts/check-restart.mjs --browser`. Op Windows kun je `PYTHON_BIN=python` als omgevingsvariabele kiezen. De browserproef gebruikt twee gescheiden profielen en uitsluitend tijdelijk aangemaakte testaccounts.

## Meertalige bezoekerschat

De AI-modus bepaalt de antwoordtaal per bericht en onthoudt die bij korte vervolgvragen. Een bezoeker kan ook expliciet van taal wisselen. Cursusinhoud komt uit dezelfde actuele, goedgekeurde kennisbank. Een taalverzoek, begroeting of bedankje heeft geen kennisbankartikel nodig. De oorspronkelijke klantvraag blijft zichtbaar voor medewerkers.

Activeer hiervoor OpenAI in het medewerkerspaneel onder **Koppelingen**. De bestaande serverinstellingen voor model, API-sleutel en daglimiet blijven van toepassing. Een inhoudelijke AI-vraag gebruikt doorgaans twee of drie API-aanroepen voor zoeken, formuleren en controleren. Alle aanroepen tellen mee voor de bestaande daglimiet.

Bij uitgeschakelde AI werken de Nederlandse regels en enkele Engelse basisreacties, waaronder de taalvraag en de opties voor Hairstyling wanneer de bijbehorende goedgekeurde bron overeenkomt. Vrije meertalige vragen vereisen werkende AI. De beheerinterface is Nederlandstalig.

### Hoe een antwoord tot stand komt

De assistent kan meerdere goedgekeurde bronnen combineren en een keuze uitleggen vanuit de wensen van de bezoeker. Een antwoord met kennisbankfeiten wordt eerst gecontroleerd op letterlijke broncitaten en getallen. Een afzonderlijke modelaanroep toetst vervolgens ook de inhoud en voorwaarden aan de geciteerde bronnen en verzorgt de uiteindelijke vertaling. Bij onvoldoende onderbouwing toont de chatbot de melding voor ontbrekende informatie. De antwoordtaal staat naast het assistentlabel, bijvoorbeeld MT voor Maltees. Modelcontroles verkleinen de kans op onjuiste antwoorden.

Bij een afwijkende antwoordtaal of een ongeldige vertaling krijgt de AI één gerichte herstelpoging binnen de resterende tijd en de ingestelde daglimiet. Een expliciete afwijzing door de broncontrole blijft gelden. In de Render-logs staat bij een mislukte AI-beurt een regel met [JDO chat], de stap en een foutcategorie. Deze regel bevat geen klanttekst.

## Chat teruggeven, resetten en telefoonnummer

- In **Gesprekken** kan een medewerker een overgenomen gesprek teruggeven via **Terug naar AI** (of **Terug naar chatbot** bij vaste regels). De assistent reageert vanaf het volgende bezoekersbericht. De geschiedenis blijft beschikbaar.
- De bezoeker kan onderaan de chat **Chat resetten** kiezen. Na bevestiging opent een nieuwe websitechat met het ingestelde welkomstbericht en een leeg profiel. Het eerdere gesprek blijft in de medewerkersinbox.
- Onder **Gesprekken → Klantgegevens → Telefoonnummer** kan een medewerker het nummer invullen, aanpassen of leegmaken en opslaan. Het nummer wordt opgeslagen in het bestaande klantprofiel. Hiervoor is geen SQL-migratie nodig.
