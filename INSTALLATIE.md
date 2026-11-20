# Installatie · JDO Academy

Je kunt de website eerst op je eigen computer gebruiken met je eigen Supabase-database. Render en GitHub zijn pas nodig wanneer je besluit de website te publiceren. Voor de onderstaande stappen hoef je geen applicatiecode te schrijven.

## 1. Pak de ZIP uit

Kies in Windows **Alles uitpakken**. Open de map **JDO-Academy**. Zodra je `package.json`, `render.yaml` en de map `supabase` ziet, zit je goed. Gebruik voor het testen fictieve gesprekken.

## 2. Maak de database aan

1. Open het dashboard, log in of maak een account aan. Kies een organisatie met het abonnement **Free**. [Supabase Dashboard](https://supabase.com/dashboard)
2. Kies **New project**, selecteer de organisatie en geef het project bijvoorbeeld de naam **jdo-academy-demo**. Genereer een databasewachtwoord en bewaar het in je wachtwoordmanager. Kies een Europese regio, bijvoorbeeld Frankfurt wanneer beschikbaar. Klik op **Create new project** en wacht op de gereedmelding.
3. Open in het project **SQL Editor → New query**. Open op je computer `supabase/01-schema.sql` met Kladblok of VS Code. Kopieer de volledige inhoud naar de editor en kies **Run**. Wacht op **Success**.
4. Open een **nieuwe** query en herhaal dit met `supabase/02-seed.sql`. Deze stap vult de 18 kennisbankitems en standaardinstellingen. Opnieuw uitvoeren bewaart latere wijzigingen en verwijderingen.
5. Gebruik de standaard **Data API** met het schema `public` als blootgesteld schema. De applicatiefuncties staan in `public`. Het interne schema `jdo` blijft privé. In **Table Editor** kun je als projecteigenaar het schema **jdo** kiezen om de tabellen te bekijken.

## 3. Geef jezelf toegang tot het medewerkerspaneel

1. Open **Authentication → Sign In / Providers** (bij sommige dashboards **Sign In / Up**). Laat **Email** als inlogmethode aan. Schakel **Allow new users to sign up** uit en sla op. De projecteigenaar maakt de medewerkers aan. [Instellingen voor aanmelding](https://supabase.com/docs/guides/auth/general-configuration)
2. Ga naar **Authentication → Users → Add user → Create new user**. Vul je eigen e-mailadres en een uniek wachtwoord in. Kies **Auto Confirm User** als die keuze zichtbaar is. Klik op **Create user**.
3. Open `supabase/03-medewerker.sql` in Kladblok. Kopieer de tekst naar een nieuwe query in **SQL Editor**. Vul tussen de bestaande enkele aanhalingstekens je eigen e-mailadres en gewenste schermnaam in. Laat voor jezelf `beheerder` staan. Klik op **Run**. Bij een verkeerd adres volgt een melding en wordt geen rol toegekend.
4. Herhaal dit voor een collega met de rol `agent`. Die kan alle gesprekken in de gedeelde inbox behandelen en concepten opslaan. Alleen een `beheerder` kan publiceren, instellingen beheren, migreren of gesprekken verwijderen. Intrekken kan als projecteigenaar via **Table Editor → jdo → staff** door de juiste rolrij te verwijderen. Controleer daarbij het user-ID in **Authentication → Users**.

## 4. Verzamel drie waarden voor je eigen server

| Omgevingsvariabele | Waar je de waarde vindt |
|---|---|
| `SUPABASE_URL` | Open **Connect** bovenin het project. Kopieer de **Project URL** in de vorm `https://jouw-project.supabase.co`. |
| `SUPABASE_PUBLISHABLE_KEY` | Ga naar **Project Settings → API Keys** en kopieer de publishable key (`sb_publishable_…`). |
| `SUPABASE_SECRET_KEY` | Kopieer of maak op dezelfde pagina een **secret key** (`sb_secret_…`). Deze waarde geeft ruime bevoegdheden. Vul hem uitsluitend in de serveromgeving in. |

De applicatie gebruikt geen databasewachtwoord in haar configuratie. In een ouder project werken ook de bijbehorende legacy-sleutels `anon` en `service_role`. Deel sleutels niet in de chat, GitHub, schermafbeeldingen of bestanden die je verstuurt. [Supabase API-sleutels](https://supabase.com/docs/guides/getting-started/api-keys)

## 5. Start de website op je computer

1. Installeer **Node.js 24** (minimaal 24.13, getest met 24.22.3). Open de uitgepakte projectmap in VS Code en kies **Terminal → New Terminal**. Onder Windows kun je als terminalprofiel **Command Prompt** kiezen. [Node.js](https://nodejs.org/en/download)
2. Maak in de projectmap een kopie van `.env.example` met de naam `.env.local`. Vul in die kopie de drie waarden uit stap 4 in. Laat `APP_ORIGIN=http://127.0.0.1:3000`, `OPENAI_DAILY_LIMIT=0` en `RETENTION_DAYS=0` staan. Controleer in Verkenner met **Beeld → Weergeven → Bestandsnaamextensies** of er geen `.txt` achter de naam staat.
3. Plak deze drie opdrachten één voor één in de terminal. De eerste is alleen nodig als de juiste pnpm-versie nog ontbreekt.

   ```sh
   npm install --global pnpm@11.25.0
   pnpm install --frozen-lockfile
   pnpm dev
   ```

4. Open **http://127.0.0.1:3000**. Klik op **Stel je vraag**. Open een tweede browser of een privévenster voor **Medewerkerspaneel** onderaan de pagina. Log in met stap 3. In het paneel verschijnt het gesprek nadat de bezoeker de chat heeft geopend.
5. Probeer de voorbeeldafspraak en een onbekende prijsvraag. Neem het gesprek over en stuur een medewerkersantwoord. Laat het bezoekersvenster actief of vernieuw het. Stop de lokale server met **Ctrl+C**. Een volgende keer is `pnpm dev` voldoende. Start opnieuw na wijzigingen in `.env.local`.

## 6. Zet je eigen deel 2-gegevens over

De 18 meegeleverde kennisbankitems staan al centraal na stap 2. Eigen wijzigingen, notities en gesprekken uit deel 2 staan alleen in de browser waarin je ze maakte. Herhaal de export voor elk browserprofiel of websiteadres met afzonderlijke gegevens.

1. Gebruik **dezelfde browser, hetzelfde profiel en exact hetzelfde oorspronkelijke adres**. `localhost` en `127.0.0.1`, verschillende poorten of een andere site hebben elk hun eigen browseropslag.
2. Voor een eigen lokale deel 2-installatie kopieer je `public/deel2-export.html` uit deze ZIP naar de map `public` van deel 2. Start die oude installatie op het oorspronkelijke adres en open daar `/deel2-export.html`. Als deel 3 al op precies dat adres draait, kun je de exportpagina van deel 3 direct openen. Gebruik één lokale server tegelijk op dezelfde poort.
3. Kies **Download lokale JSON-export** en bewaar het bestand privé buiten de GitHub-map. De pagina leest de oude gegevens zonder ze te wijzigen. Als de oude demo op een ander adres staat waarop je geen bestanden kunt plaatsen, open die oude demo en kies in Chrome of Edge **F12 → Application → Local Storage → het oorspronkelijke adres**. Selecteer de sleutel `jdo-academy:demo:v2`, kopieer de volledige **waarde** en bewaar die met Kladblok als UTF-8-bestand met de extensie `.json`. Er is alleen iets te migreren als deze sleutel bestaat.
4. Log in deel 3 in als beheerder. Ga naar **Chatbotinstellingen → Gegevens uit deel 2 importeren**. Kies de JSON-export en klik op **Vergelijk gegevens**. Dit is een leesactie. Het rapport toont welke IDs nieuw, gelijk of in conflict zijn.
5. Heb je in deel 2 een meegeleverd item of een standaardinstelling gewijzigd? Vink **Gewijzigde exportwaarden toestaan …** aan en vergelijk opnieuw. Alleen een nog ongewijzigde centrale beginwaarde komt voor vervanging in aanmerking. Centraal bewerkte versies blijven staan. Een in deel 2 verwijderd item wordt niet automatisch centraal verwijderd. Beoordeel zulke verschillen in de kennisbank.
6. Controleer de vergelijking en klik op **Bevestig import**. Ververs de inbox en controleer één gesprek, notitie, taak en kennisbankitem. Een tweede import van dezelfde export levert geen dubbele IDs op. Bespreek inhoudelijke conflicten apart. Historische gesprekken komen alleen in de teaminbox, zonder koppeling aan een huidige bezoeker. Bewaar de export privé tot je de overdracht hebt gecontroleerd.

Voor een technische beheerder is dezelfde vergelijking beschikbaar met `node --env-file=.env.local scripts/migrate.mjs "pad/naar/export.json"`. Gebruik eventueel `--vervang-beginwaarden`. Alleen met `--bevestig` en het token van de getoonde vergelijking schrijft het script. Het paneel accepteert bestanden kleiner dan 8 MiB. Voor grotere bestanden kan de CLI worden gebruikt, binnen de beschikbare database- en geheugenruimte.

## 7. OpenAI optioneel activeren

1. De vaste regels en goedgekeurde kennisbank werken zonder OpenAI-account. Voor AI kun je in je eigen OpenAI-project een server-API-sleutel aanmaken en facturatie instellen. [OpenAI Platform](https://platform.openai.com/api-keys)
2. Zet de waarde in `OPENAI_API_KEY` op je server. Kies een positief geheel getal voor `OPENAI_DAILY_LIMIT`, bijvoorbeeld `10` voor maximaal tien antwoordpogingen per UTC-dag voor de hele installatie. De limiet telt ook een mislukte modelpoging en is een aanvraaglimiet, geen gegarandeerd geldbedrag. Herstart de server.
3. Kies in **Chatbotinstellingen** je model en sla op. Ga naar **Koppelingen → AI inschakelen**. De toegangstest controleert of je project het model kan opvragen. Een andere modelkeuze schakelt AI eerst uit, zodat je de toegang voor het nieuwe model kunt controleren. Na inschakelen kun je met de goedgekeurde vraag over de voorbeeldafspraak één echt antwoord testen.
4. Alleen een antwoord met het bijschrift **AI · JDO-kennisbank** heeft de modelselectie gebruikt. Voor simpele keuzes, ontbrekende bronnen, een fout of een bereikt maximum kan **Vaste regels** verschijnen. Maximaal acht bronnen, tien recente klant- en botberichten en 450 uitvoertokens per modeloproep beperken het verbruik. De inhoud wordt waar mogelijk gemaskeerd. Een beheerder controleert alsnog op herleidbare details.

## 8. Zet de broncode privé op GitHub

1. Maak zo nodig een gratis GitHub-account en download GitHub Desktop. Meld je in GitHub Desktop aan. [GitHub](https://github.com/) · [GitHub Desktop](https://desktop.github.com/download/)
2. Kies in GitHub Desktop **File → New repository**, geef die bijvoorbeeld de naam **jdo-academy** en kies een nieuwe map naast de uitgepakte broncode. Kies **Create repository** en vervolgens **Repository → Show in Explorer**.
3. Kopieer de projectbestanden uit de uitgepakte ZIP naar die nieuwe map. Bovenin de repository moeten direct `render.yaml`, `package.json` en `.gitignore` staan. Neem `.env.example` mee. Laat `.env.local`, privé-exports, `node_modules` en `.next` buiten de kopie.
4. Controleer de lijst **Changes**, geef de commit een naam en kies **Commit to main**. Kies daarna **Publish repository** en laat **Keep this code private** aangevinkt. Dit deelt de broncode privé met je eigen GitHub-account. De website komt pas online bij de volgende stap.

## 9. Publiceer op Render wanneer je daarvoor kiest

1. Ga naar je bestaande account. Kies **New → Blueprint**, verbind GitHub en geef Render toegang tot deze repository. Kies **Connect** bij de juiste repository, de branch **main** en het bestand `render.yaml` in de hoofdmap. [Render Dashboard](https://dashboard.render.com/) · [Blueprints](https://render.com/docs/infrastructure-as-code)
2. Controleer de voorgenomen inrichting. Je hebt één **Node Web Service**, regio **Frankfurt**, instance **Free** en een gratis `.onrender.com`-adres. Vul de drie Supabase-waarden uit stap 4 in wanneer Render daarom vraagt. Laat `APP_ORIGIN` op Render weg. De code gebruikt op Render het eigen HTTPS-adres uit `RENDER_EXTERNAL_URL`. Kopieer de lokale waarde met 127.0.0.1 dus niet.
3. **De knop Deploy Blueprint zet de website online.** Klik pas als je wilt publiceren. De build installeert het vastgelegde lockbestand met pnpm en voert `npm run build` uit. De startopdracht is `npm start`. Next luistert op `0.0.0.0` en de poort die Render opgeeft. De statuscontrole gebruikt `/api/health`.
4. Open na **Live** de aangeboden URL en doorloop stap 10. `/api/health` bevestigt dat Node draait. Een chat starten en inloggen bevestigen ook de verbinding met je Supabase-project. Voor een eigen domein stel je op de server `APP_ORIGIN` in op de exacte HTTPS-oorsprong zonder pad.
5. Voor een volgende versie commit en push je wijzigingen met GitHub Desktop. Publiceer de gekozen versie via **Manual Deploy → Deploy latest commit** in de service. Automatische codepublicatie staat in deze configuratie uit. Wijzigingen aan het Blueprint-bestand kunnen bij synchroniseren de serviceconfiguratie wijzigen.
6. Eventuele latere AI- en bewaartermijninstellingen voeg je in Render toe onder **Environment**. Sla op en herstart de service. Voor gegevensopslag gebruikt deze configuratie uitsluitend de externe Supabase-database.

## 10. Controleer je eigen omgeving

| Proef | Verwacht resultaat |
|---|---|
| Bezoeker A stelt de voorbeeldvraag. Bezoeker B opent de website in een ander browserprofiel. | B krijgt een apart gesprek. De beheerder ziet beide in de inbox. |
| Inloggen met je medewerker, een gebruiker zonder teamrol en een uitgelogd privévenster. | Alleen de bevoegde medewerker krijgt de inbox. Een agent kan geen concept goedkeuren of instellingen aanpassen. |
| Een agent neemt over, antwoordt en maakt een concept. Een beheerder keurt het goed. | Een nieuwe vergelijkbare klantvraag kan het antwoord gebruiken. Tijdens overname antwoordt alleen de medewerker. |
| Beheerder sluit een taak af, schrijft een notitie en herstart de webservice. | Gesprek, notitie, taak en instellingen blijven beschikbaar. |
| Supabase is onbereikbaar of gepauzeerd. | De app toont de fout. Controleer het project, hervat het in het dashboard en gebruik **Opnieuw laden**. |
| Je wilt persoonsgegevens verwijderen. | In **Gesprekken** kies je als beheerder het juiste gesprek en **Gespreksgegevens verwijderen**. Dit verwijdert ook berichten, profiel, taak en notitie. Beoordeel afzonderlijk eventuele gepubliceerde kennisbanktekst en privé-exports. |
| Een bewaartermijn is afgesproken met JDO. | Stel op de server `RETENTION_DAYS` in. Als beheerder kun je in **Chatbotinstellingen → Verlopen gesprekken opruimen** gesprekken definitief verwijderen op basis van de laatste activiteit. Bij nul is opruimen uit. Deze versie heeft geen automatische opruimplanning. |

## Kosten en grenzen

| Dienst | Wat dit voor de demo betekent |
|---|---|
| Render Free | Gratis webadres en 750 gratis draaiuren per werkruimte per kalendermaand. Na 15 minuten zonder verkeer slaapt de service. De volgende bezoeker kan ongeveer een minuut wachten. Bij doorlopend gebruik of wanneer die wachttijd onacceptabel is, kies je een betaalde instance. [Render Free](https://render.com/docs/free) |
| Supabase Free | Maximaal twee actieve gratis projecten, 500 MB database per project, 5 GB egress en 50.000 maandelijks actieve gebruikers inbegrepen. Na een week inactiviteit kan het project pauzeren. Automatische databaseback-ups ontbreken in Free. Grotere volumes, continuïteit of beheerde back-ups zijn redenen om op te schalen. [Supabase-tarieven](https://supabase.com/pricing) |
| GitHub Free | Een privérepository is gratis. Voor de beschreven publicatieroute heb je geen betaalde GitHub-functies nodig. [GitHub-abonnementen](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) |
| OpenAI | Standaard uit. De API wordt bij activering afzonderlijk gefactureerd. GPT-4.1 mini staat op $0,40 per miljoen reguliere invoertokens en $1,60 per miljoen uitvoertokens. Controleer je projectverbruik en de prijs van het gekozen model. [Modelprijs](https://developers.openai.com/api/docs/models/gpt-4.1-mini) |

Gecontroleerd op 20 november 2026. De gratis opzet is bedoeld voor de onderwijsdemo. Voor inzet bij echte klanten horen de bevestigde JDO-inhoud, toegangsafspraken, bewaartermijn, back-ups en passende beschikbaarheid bij de acceptatie.

