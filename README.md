# Linge viltobs

Delt kart for å registrere hvor det er observert hjort og rådyr ved Linge i Valldal (Fjord kommune).

- **Appen:** https://magnusrt.github.io/viltobs-linge/ (`docs/`, publisert med GitHub Pages)
- **Skriptet:** `skript/Code.gs`, et Google Apps Script som lagrer observasjonene i et Google-regneark og henter snødata fra NVE

## Funksjoner

- Kartlag: flyfoto (Esri), «Terreng», «Terreng + flyfoto», Kartverkets topografiske kart i farger og gråtone, og OpenStreetMap. Over kartet kan terrengskygge fra laserdata (hoydedata.no) og høydekurver med stier og stedsnavn (over flyfoto) slås av og på.
- «Terreng» er satt sammen av Kartverkets WMS (FKB og AR5) i WeHunt-lignende stil: kremfarget bunn, 3D-skygge, rødbrune høydekurver (20 m på oversikt, 5 m fra zoom 15, 1 m fra zoom 17), skog, myr og innmark fra AR5, bygninger, veger, traktorveier og stier. Kartverket velger detaljnivå etter målestokk, og appen regner om oppløsningen så tjenesten får den ekte målestokken på bakken (Web Mercator overdriver den med omtrent det dobbelte her). «Terreng + flyfoto» tar lys og mørke fra flyfotoet og fargene fra Terreng. Design «Kartblad» med trådkors i midten og koordinatlinje i UTM 33.
- Art velges i en nedtrekksmeny: hjort, rådyr, elg, villrein, rev, hare, gaupe, grevling, mår, bever, storfugl, orrfugl, jerpe, lirype, fjellrype eller «Annen art» med fritekst. Artene du selv har registrert mest (etter navnet ditt i felles lagring) står øverst med antall. Hjort registreres i kategorier som i «Sett hjort», elg som i «Sett elg» (okse, ku uten kalv, ku med 1 kalv, ku med 2+ kalver, kalv og ukjent; kalvene føres under Kalv, også de som følger ku), rådyr som bukk, geit, kje og ukjent, villrein som bukk, simle, ungdyr, kalv og ukjent, og de andre artene med antall. Kategoriene har egne kolonner i regnearket; elg krever skriptversjon 6, rådyr og villrein versjon 7. Med eldre skript registreres arten med antall. «Dyr skutt» virker for alle arter: hjort og elg med kategoriene fra skjemaene, villrein som i fellingsstatistikken (hann-/hunnkalv, bukk/simle 1½ år, bukk/simle 2½ år og eldre), rådyr med kjønn og kje/voksen, andre arter uten kategorier (lagres som «Skutt»). Andre arter vises med grått merke.
- Nye observasjoner plasseres med krysset (flytt kartet og trykk «Legg til ved krysset»), eller med «Avstand fra meg»: skriv inn avstanden fra avstandsmåleren, så tegnes en sirkel rundt deg, og et trykk i kartet legger punktet på sirkelen i den retningen. Med «Kompass» følger retningen toppen av telefonen (hold den flatt og pek mot dyret).
- Hjort registreres i kategoriene fra «Sett hjort»-skjemaet: spissbukk, eldre bukk, kolle, kalv og ukjent. Rådyr registreres med totalt antall.
- Skutt dyr: «Dyr skutt» i skjemaet. Hjort i skjemaets kategorier for felte dyr (hannkalv, hunnkalv, bukk/kolle 1½ år, bukk/kolle 2½ år og eldre), rådyr som bukkekje, geitekje, bukk eller geit. Slaktevekt og skuddplass (min posisjon eller krysset); avstanden beregnes. Kartet viser en rød linje fra skuddplassen.
- Bilder: inntil 6 per observasjon. De krympes på telefonen (1600 punkter), lagres i Google Disk via skriptet og hentes bare med den felles koden. Uten nett venter de på telefonen.
- Luktkjegle fra din posisjon, beregnet fra vinden fra MET. Kartlaget «Luktkjegle».
- Varmekart (kartlaget «Varmekart») over hvor det er sett dyr, vektet med antall: totalt, siste uke eller siste måned, og eventuelt bare observasjoner gjort med vind fra samme kant som nå (±45°) og samme snø som i dag på stedet (ingen, flekkvis eller snødekt, fra NVE). Markørene skjules mens varmekartet vises.
- Felter: dato og klokkeslett, vær, vindretning (fra), retningen dyret gikk og snøforhold.
- Vær og vind fylles ut automatisk fra MET Nordic via Open-Meteo (de siste 90 døgnene og inntil 2 døgn fram, ellers ERA5-reanalyse). Feltene kan overstyres.
- Snøforhold fylles ut fra NVE for høyden der dyret sto (se under).
- «Lagre» venter høyst 10 sekunder på vær og snø som fortsatt hentes, så de kommer med.
- Felles lagring: alle som har den felles koden ser de samme observasjonene og stedsnavnene, med navnet på den som la dem inn.
- Jegere: med felles lagring deles posisjonen din med de andre hvert minutt mens appen er åpen på skjermen. De andre vises med navn og tid siden siste oppdatering, grå når posisjonen er eldre enn 5 minutter, og med prikket spor for siste time. Posisjoner vises til midnatt og kan skjules under kartlag («Jegere»). Er simulert posisjon på, deles den simulerte posisjonen, merket «sim».
- Egne stedsnavn: trykk «+ Navn» og lagre et navn ved krysset. Navnene kan endres, flyttes med krysset og slettes.
- Min posisjon (GPS). Testmodus under Filter → Testing simulerer at du sitter i campingvogna (felles stedsnavn, N 6 931 667 Ø 98 134). Den er av for nye brukere.
- Filter per art, person og periode. Retningen dyret gikk vises som pil på markøren.
- Alder: den hvite ringen rundt en observasjon tømmes med klokka fra ny til 90 dager gammel. Eldre observasjoner har ingen ring.
- Statistikk: hjort etter kategori med kalv per kolle og kolle per bukk, felte dyr med snittvekt, observasjoner per måned og per time på døgnet.
- Hver observasjon viser koordinater i UTM 33 (EUREF89) og grader, med lenke til norgeibilder.no.
- Appen kan installeres. En service worker (`docs/sw.js`) gjør at den åpner uten nett, og kartbilder du har sett lagres på enheten (inntil 12 000 bilder, omtrent 500 MB, også Terreng og terrengskygge).

## Snøforhold

Snøforhold fylles ut fra NVEs snøkart (seNorge, GridTimeSeries-API, temalag `sd` og `sdfsw`). Høyden for punktet hentes fra Kartverkets høyde-API (reserve: Open-Meteo). Ligger rutens snitthøyde mer enn 100 m fra punktets høyde, brukes ruten rundt som ligger nærmest i høyde. Regler: under 1 cm = Ingen, minst 2 cm nysnø siste døgn = Nysnø, under 10 cm = Flekkvis, ellers Dekket.

NVE tillater ikke oppslag direkte fra nettsider, så appen henter snødataene via skriptet.

## Felles lagring

Observasjoner og stedsnavn lagres i Google-regnearket «Linge viltobs – data» (fanene Observasjoner og Stedsnavn), som skriptet lager selv. Appen må oppgi den felles koden.

- Hver enhet lagrer først lokalt og sender endringene når det er nett.
- Er samme observasjon endret på to enheter, vinner den siste endringen.
- Slettede rader blir liggende i arket med tidspunkt i kolonnen «Slettet».
- Retter du en verdi direkte i arket, vises rettelsen i appen ved neste oppdatering.
- Uten felles lagring ligger observasjonene bare i nettleseren på enheten.

Brukere kobler til med knappen øverst til høyre i appen, med navnet sitt og den felles koden.

Under «Felles lagring» viser «Sist innom» hvem som har vært koblet til og når (én linje per navn). Skriptet husker det per enhet (skriptegenskap `SETT_…`) og oppdaterer høyst hvert 5. minutt. Den som åpner appen uten å koble til, vises ikke.

Jegernes posisjoner lagres ikke i regnearket, men som skriptegenskaper (`POS_…`) som slettes ved midnatt, eller når en enhet kobler fra.

Kolonnene i regnearket finnes etter navn. Mangler en kolonne, legger skriptet den til bakerst, og kolonner du legger til selv blir stående urørt. Bildene ligger i mappen «Linge viltobs – bilder» i Google Disk, og kolonnen «Bilder» lenker til dem.

## Oppsett av skriptet

1. Gå til [script.google.com](https://script.google.com), velg **Nytt prosjekt** og kall det «Linge viltobs».
2. Slett innholdet i `Kode.gs`, lim inn `skript/Code.gs` og lagre.
3. **Prosjektinnstillinger** (tannhjulet til venstre) → **Skriptegenskaper** → **Legg til skriptegenskap**. Egenskap: `KODE`, verdi: den felles koden. Lagre.
4. Velg funksjonen `oppsett` og trykk **Kjør**. Godkjenn tilgangen. Google varsler at appen ikke er bekreftet: velg **Avansert → Gå til … (utrygg)**, kryss av for alle tilgangene og trykk **Fortsett**. Loggen viser lenken til regnearket og om NVE svarer.
5. **Implementer → Ny implementering → Nettapp**. Kjør som: **Meg**. Hvem har tilgang: **Alle** (ikke «Alle med Google-konto», da stopper Google appen med innlogging). Kopier nettapp-adressen (slutter på `/exec`).
6. Sett adressen inn i `SKRIPT_URL` øverst i skriptet i `docs/index.html`.

Endrer du skriptet senere: **Implementer → Administrer implementeringer → blyanten → Versjon: Ny versjon**, så beholder du samme adresse. Ber den nye versjonen om mer tilgang (for eksempel Google Disk for bilder), kjører du `oppsett` én gang og godkjenner.

Endrer dere den felles koden: endre skriptegenskapen `KODE`. Alle skriver deretter inn den nye koden under «Felles lagring» i appen.

## Oppdatere appen

Endringer i `docs/` publiseres av GitHub Pages i løpet av et par minutter. Øk `SHELL` i `docs/sw.js` ved hver endring, så installerte apper henter den nye versjonen.

## Datakilder og lisenser

- Topografisk kart, Terreng (FKB, AR5, N50) og høydekurver: © Kartverket, CC BY 4.0.
- Terrengskygge: høydedata © Kartverket (hoydedata.no).
- Flyfoto: Esri, Maxar, Earthstar Geographics.
- Værdata: MET Norge (MET Nordic) og ERA5 via Open-Meteo. Open-Meteo er gratis for ikke-kommersiell bruk.
- Snødata: NVE (seNorge). Terrenghøyde: Kartverket.
- Norge i bilder kan ikke bygges inn i egne kart. Appen lenker derfor til innsynsløsningen på norgeibilder.no.
