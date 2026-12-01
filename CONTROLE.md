# Controle · JDO Academy, deel 3

## Welke antwoorden mag de chat gebruiken?

JDO heeft voor deze oplevering nog geen officiële antwoorden aangeleverd. Het interview van **29 september 2026** geeft achtergrond. Actuele bedragen, regelingen en beschikbaarheid vereisen afzonderlijke bevestiging. De acht bestaande records met hun bronvermelding staan daarom op **Concept**. De enige vooraf goedgekeurde vraag legt uit hoe je in dit prototype een **voorbeeldafspraak** maakt.

| Bestaand onderwerp | Wat staat in de interview- of demotekst? | Wat moet JDO bevestigen? |
|---|---|---|
| Opleidingen & leerwegen | Hair en make-up, met de namen Online Guided, Hybride en Immersion | Actueel aanbod, officiële namen, verschillen en doelgroep per opleiding |
| Online Guided | Online in eigen tempo, met maandelijkse calls als eerdere pilot | Huidige begeleiding, contactfrequentie, toegangstermijn en beschikbaarheid |
| Hybride | Combinatie van online leren en fysieke lesdagen in Amsterdam | Actuele locaties, aantal lesdagen, rooster, startmomenten en plaatsen |
| Immersion | Combinatie met een lesweek op locatie | Bestemming, duur, inhoud, bijkomende kosten en beschikbare data |
| Prijzen & betalen | Termijnbetaling kwam in het interview aan bod | Prijs en valuta per opleiding, bijkomende kosten, eventuele belasting, termijnen en voorwaarden |
| Persoonlijk advies | In het interview werd ongeveer 30–45 minuten genoemd | Actuele duur, werkwijze, wie het gesprek voert en de officiële boekingsroute |
| Startdata & toelating | Antwoord verwees naar een medewerker | Startdata, deadlines, toelatingseisen, vereiste ervaring en beschikbare plaatsen |
| Persoonlijke of onbekende vragen | Het prototype kan doorzetten naar een medewerker | Welke vragen JDO laat overnemen, door wie en via welk kanaal |

## Aan te vullen met officiële informatie

| Onderwerp in het paneel | Vraag voor JDO |
|---|---|
| Opleidingsduur | Hoeveel weken, lessen en studie-uren horen bij iedere leerweg? |
| Leslocaties | Welke adressen en praktische reisinformatie mogen we publiceren? |
| Betalingsvoorwaarden | Welke betaalmethoden zijn beschikbaar? Wat zijn de betaaltermijnen en eventuele kosten of uitzonderingen? |
| Annulering en terugbetaling | Welke regeling geldt per product en termijn, waar dient de klant een verzoek in en wie beslist? |
| Certificaten en erkenning | Welk document ontvangt een deelnemer? Wie geeft het uit? Op welke opleiding en erkenning heeft het precies betrekking? |
| Materialen | Wat krijgt de deelnemer, wat moet die zelf meenemen of bestellen, en welke kosten horen daarbij? |
| Online leeromgeving | Hoe start de toegang, hoe lang geldt die, hoe werkt herstel en waar kan iemand technische hulp vragen? |
| Contact en bereikbaarheid | Welke algemene contactgegevens, openingstijden en sluitingsdagen zijn actueel? Welke reactietijden mag de chat communiceren? |
| Acties, kortingen en bedrijfsinformatie | Voor wie geldt een actie, in welke periode, voor welke producten en onder welke voorwaarden? Welke overige bedrijfsinformatie is vrijgegeven? |
| Overige FAQ | Welke vragen krijgt het team vaak en heeft JDO daarvoor een algemeen, publiceerbaar antwoord? |

Vraag per antwoord om de **exacte formulering, de betreffende opleiding, een bron en de datum waarop JDO deze heeft bevestigd**. Zet verschillende prijzen of voorwaarden voor verschillende leerwegen waar mogelijk in afzonderlijke items. Controleer na wijzigingen of het voorstel een oudere versie moet vervangen. Markeer verlopen acties of achterhaalde informatie als **Verouderd**. De medewerker beheert de geldigheid handmatig.

## Acceptatie van deel 3

| Onderdeel | Uitgevoerde controle |
|---|---|
| Database en eerste vulling | SQL uitgevoerd op PostgreSQL via PGlite. Tabellen en functies opnieuw geïnstalleerd, 18 records met hun deel 2-inhoud en status exact vergeleken. RLS, beperkte schemarechten, uitvoerrechten op RPC’s en het toewijzen van een medewerker getest. |
| Migratie | Deel 2-export ingelezen. De exportpagina maakt een JSON-download en behoudt de bron. Vergelijken wijzigt niets. Toevoegen, gecontroleerd vervangen van beginwaarden, behouden van centrale wijzigingen, herhaalde import en afscherming van oude gesprekken getest. |
| Medewerkers en bezoekers | Niet-ingelogde gebruiker geweigerd, account zonder teamrol geweigerd, agent en beheerder onderscheiden. Twee bezoekers kunnen alleen eigen gesprekken openen. Ingetrokken medewerkersrol werkt direct. Een verkeerd websiteadres bij een schrijfverzoek wordt geweigerd. Supabase Auth en het Data API-transport zijn nagebootst. |
| Publicatie | In de echte React-componenten ingelogd, een categorie toegevoegd, hernoemd en verplaatst. Nieuw item als concept bewaard en daarna goedgekeurd. Nieuw bezoekersgesprek gebruikt het bevestigde antwoord. Selectie, redactie en beoordeling van een medewerkersantwoord, afwijzen, verwijderen en verouderen zijn getest. |
| Chat | Eenvoudige, gecombineerde en onbekende vragen, context van de leerweg, deelantwoorden en profielherkenning getest. Een onderbroken beurt kan opnieuw worden opgehaald. Overname tijdens een lopend antwoord onderdrukt dat antwoord. |
| Instellingen en AI | Model, stijl, vertraging, welkomsttekstconfiguratie en overdrachtsregels hebben blijvende centrale opslag. OpenAI-modelkeuze, beperkte bronselectie, gemaskeerde context, brongebonden antwoord en storing of bereikte daglimiet getest met mocks. Geen betaalde modelaanroepen. |
| Inbox en demo | Berichten, medewerkersantwoorden, notities, taakstatus, feedback, WhatsApp-kanaal, voorbeeldafspraak, demosituatie en gesimuleerde opvolging geverifieerd. Gelijktijdige verouderde notitie- en catalogusupdates geven een conflict. |
| Grafiek | Tellingen, oorspronkelijke vraagteksten per onderwerp, kanaaloverdracht, lege inbox en afzonderlijke voorbeelddata gecontroleerd. De bestaande interactieve grafiek en stijlen zijn behouden. |
| Verwijderen en bewaartermijn | Verwijdering wist bijbehorende berichten. De handmatige opruimactie bewaart actieve gesprekken en verwijdert gesprekken die de ingestelde termijn overschrijden. |
| Productie en herstart | Installatie uit het lockbestand, tests, TypeScript en productiebuild. De productieserver draaide tweemaal als onafhankelijk Node-proces. Ook na heropening van de database bleven chat, kennisbank, instellingen, notitie en taak beschikbaar. |
| Foutafhandeling | Tijdelijk onbereikbare opslag geeft een zichtbare fout. Het herstelpad voor een bewaard klantbericht en de blokkade van herhaalde geldige IDs zijn getest. |

De lokale suite rapporteerde **23 geslaagde tests**. Vanuit de uitgepakte ZIP zijn de vastgelegde afhankelijkheden geïnstalleerd en zijn de tests, TypeScript-controle, productiebuild en herstartproef geslaagd.

De aanvullende proef in **Chromium** gebruikte de productieserver, een bezoekersscherm van 390 pixels breed en een afzonderlijk ingelogd medewerkersprofiel. De proef controleerde vraag en antwoord, overname, herladen, privénotitie, taak en het downloaden en importeren van een echt JSON-bestand. Ook het doorklikken op een grafiekbalk, starten van een demosituatie, de WhatsApp-overstap, voorbeeldboeking en gesimuleerde opvolging zijn doorlopen. De diensten van Supabase Auth en OpenAI zijn in deze tests lokaal nagebootst. De SQL en de applicatiecode werden daadwerkelijk uitgevoerd.

## Voor gebruik door JDO

1. Laat de inhoudseigenaar de open items uit de tabellen hierboven controleren. Alleen de werking van de voorbeeldboeking is vooraf bevestigd. Leg bij officiële inhoud vast wie de bron bevestigde en op welke datum.
2. Spreek af wie als agent of beheerder werkt, wie de gedeelde klantinbox mag lezen, hoe lang gesprekken bewaard blijven en hoe een bezoeker verwijdering aanvraagt. Persoonlijke gegevens in een export of gepubliceerde tekst vragen een afzonderlijke beoordeling.
3. Doorloop in je eigen Supabase-project de SQL-installatie, inlog met twee rollen, de importvergelijking en een volledige klantvraag tot en met publicatie. Vergelijk aantallen uit de eigen export met het importverslag.
4. Kies eerst of de onderwijsdemo online mag. Controleer na een eigen Render-deploy de desktop- en mobiele weergave, de slaapstand en een herstart. Een echte OpenAI-reactie vereist een geactiveerde eigen sleutel en een positief dagmaximum.
5. WhatsApp Business, externe agenda, e-mail, MailBlue/ActiveCampaign en de automatische 24-uursopvolging zijn nog demonstraties. De eigen Supabase- en Render-accounts zijn bij de oplevering niet gewijzigd.

## Medewerkerschat en klantprofiel · 24 november 2026

De lokale API- en interfacetests controleren de overdracht van medewerker naar chatbot, het opslaan, wissen en wijzigen van een telefoonnummer en het opnieuw starten van de bezoekerschat. Een nieuwe chat krijgt een eigen bezoekerssessie. Na verversen is alleen het nieuwe gesprek in de klantweergave zichtbaar. Het team behoudt toegang tot het eerdere gesprek. Nieuwe telefoonnummers staan in het bestaande profielveld in PostgreSQL. Oudere profielen mogen dit veld missen.

Controleer na publicatie op Render met een testbezoeker en een apart medewerkersaccount de knop voor teruggave, één nieuw klantbericht, het wijzigen van een fictief telefoonnummer en het resetten van de chat. De automatische tests gebruiken een lokale database en bootsen de externe AI na.
