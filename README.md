# Viltobservasjoner Linge

Delt kart for å registrere hvor det er observert vilt ved Linge i Valldal (Fjord kommune). Appen kjører som en Google Apps Script-webapp. Observasjonene lagres i et Google-regneark.

## Funksjoner

- Kartlag: flyfoto (Esri), Kartverkets topografiske kart i farger og gråtone, og høydekurver med stedsnavn lagt over flyfotoet.
- Ny observasjon: trykk «Ny observasjon» og deretter i kartet. Markøren kan dras for å justere posisjonen.
- Felter: art, antall, dato og klokkeslett, vær, vindretning (fra) og snøforhold.
- Vær og vindretning fylles ut automatisk for valgt sted og tidspunkt. Feltene kan overstyres.
  - De siste 90 døgnene og inntil 2 døgn fram: MET Nordic-modellen fra MET Norge (1 km oppløsning), via Open-Meteo.
  - Eldre tidspunkt: ERA5-reanalyse, som er grovere.
- Hver observasjon viser koordinater i UTM 33 (EUREF89) og grader, med lenke til norgeibilder.no.
- Felles lagring: alle som har den felles koden ser de samme observasjonene og stedsnavnene, med navnet på den som la dem inn. Kan filtreres på navn.

## Prototype uten database

`docs/index.html` er en frittstående versjon for å teste utforming og funksjoner. Den publiseres med GitHub Pages på https://magnusrt.github.io/viltobs-linge/

- Design «Kartblad» med trådkors i midten og koordinatlinje i UTM 33.
- Nye observasjoner plasseres med krysset (flytt kartet og trykk «Legg til ved krysset»), eller med «Avstand fra meg»: skriv inn avstanden fra avstandsmåleren, så tegnes en sirkel rundt deg, og et trykk i kartet legger punktet på sirkelen i den retningen.
- Hjort registreres med antall bukk, kolle, kalv og ungdyr. Rådyr registreres med totalt antall.
- Egne stedsnavn: trykk «+ Navn» og lagre et navn ved krysset. Navnene kan endres, flyttes med krysset og slettes, og skjules under kartlag.
- Min posisjon (GPS), med testmodus som simulerer at du står på Linge (N 6 931 658 Ø 98 135). Punktet kan dras.
- Filter per art og periode, og retningen dyret gikk vist som pil på markøren.
- Alder: den hvite ringen rundt en observasjon tømmes med klokka fra ny til 90 dager gammel. Eldre observasjoner har ingen ring. Alderen står også som tekst i observasjonen og listen.
- Statistikk: hjort etter kategori med kalv per kolle og kolle per bukk, observasjoner per måned og per time på døgnet.
- Merkede eksempelobservasjoner som kan fjernes.

Appen kan installeres (manifest og ikoner i `docs/`). En service worker (`docs/sw.js`) gjør at appen åpner uten nett, og kartbilder du har sett lagres på enheten (inntil 4000 bilder).

Uten felles lagring ligger observasjonene bare i nettleseren på enheten. Værdata hentes direkte fra Open-Meteo (MET Nordic), eller via `getWeather` i `Code.gs` når siden kjøres i Apps Script.

Snøforhold fylles ut fra NVEs snøkart (GridTimeSeries-API, temalag `sd` og `sdfsw`). Høyden for punktet hentes fra Kartverkets høyde-API (reserve: Open-Meteo). Ligger rutens snitthøyde mer enn 100 m fra punktets høyde, brukes ruten rundt som ligger nærmest i høyde. Regler: under 1 cm = Ingen, minst 2 cm nysnø siste døgn = Nysnø, under 10 cm = Flekkvis, ellers Dekket.

### Felles lagring og snødata (Apps Script)

Skriptet i `skript/Code.gs` gjør to ting for appen:

- **Felles lagring.** Observasjoner og stedsnavn lagres i Google-regnearket «Linge viltobs – data» (fanene Observasjoner og Stedsnavn), som skriptet lager selv. Appen må oppgi den felles koden. Hver enhet lagrer først lokalt og sender endringene når det er nett. Er samme observasjon endret på to enheter, vinner den siste endringen. Slettede rader blir liggende i arket med tidspunkt i kolonnen «Slettet». Retter du en verdi direkte i arket, vises rettelsen i appen.
- **Snødata.** NVE tillater ikke oppslag direkte fra nettsider, så skriptet henter snødybde, nysnø og terrenghøyde.

Oppsett:

1. Gå til [script.google.com](https://script.google.com), velg **Nytt prosjekt** og kall det «Linge viltobs».
2. Slett innholdet i `Code.gs`, lim inn `skript/Code.gs` og lagre.
3. **Prosjektinnstillinger** (tannhjulet til venstre) → **Skriptegenskaper** → **Legg til skriptegenskap**. Egenskap: `KODE`, verdi: den felles koden. Lagre.
4. Velg funksjonen `oppsett` og trykk **Kjør**. Godkjenn tilgangen (Gå gjennom tillatelser → velg konto → Avansert → Gå til … → Tillat). Loggen viser lenken til regnearket og om NVE svarer.
5. **Implementer → Ny implementering → Nettapp**. Kjør som: **Meg**. Hvem har tilgang: **Alle** (ikke «Alle med Google-konto», da stopper Google appen med innlogging). Kopier nettapp-adressen (slutter på `/exec`).
6. Sett adressen inn i `SKRIPT_URL` øverst i skriptet i `docs/index.html`.

Endrer du skriptet senere: **Implementer → Administrer implementeringer → blyanten → Versjon: Ny versjon**, så beholder du samme adresse. Endrer dere koden, endrer du skriptegenskapen `KODE`, og alle skriver inn den nye koden under «Felles lagring» i appen.

## Filer

| Fil | Innhold |
| --- | --- |
| `Code.gs` | Server: lagring i regnearket og henting av værdata |
| `Index.html` | Kartet, skjemaet og listen (Leaflet) |
| `skript/Code.gs` | Apps Script for appen på GitHub Pages: felles lagring i regneark og snødata fra NVE |
| `docs/` | Prototypen på GitHub Pages |

## Oppsett

1. Lag et nytt Google-regneark, for eksempel «Viltobservasjoner Linge».
2. Velg **Utvidelser → Apps Script**.
3. Erstatt innholdet i `Code.gs` med `Code.gs` fra dette repoet.
4. Trykk **+ → HTML**, gi filen navnet `Index` og lim inn `Index.html`.
5. Velg **Distribuer → Ny distribusjon → Nettapp**.
   - Kjør som: **Meg**
   - Hvem har tilgang: **Alle med en Google-konto**
6. Godkjenn tilgangene. Google varsler at appen ikke er bekreftet. Velg **Avansert → Gå til …**.
7. Del nettapp-lenken. Legg den gjerne på hjemskjermen på mobilen.

Arket «Observasjoner» opprettes automatisk ved første bruk.

## Oppdatere koden

Lim inn de nye filene i Apps Script og lagre. Velg deretter **Distribuer → Administrer distribusjoner**, rediger distribusjonen og velg **Ny versjon**. Lenken forblir den samme.

## Tilpasninger

- Startposisjon og zoom: `START` øverst i skriptet i `Index.html`.
- Forslag til arter: `ARTER` i `Index.html`.
- Valg for vær, vind og snø: `VAER`, `VIND` og `SNO`. Listene finnes i både `Index.html` og `Code.gs` og må være like.

## Datakilder og lisenser

- Topografisk kart: © Kartverket, CC BY 4.0.
- Flyfoto: Esri, Maxar, Earthstar Geographics.
- Værdata: MET Norge (MET Nordic) og ERA5 via Open-Meteo. Open-Meteo er gratis for ikke-kommersiell bruk.
- Norge i bilder kan ikke bygges inn i egne kart. Kartverket stengte de åpne kartflis-tjenestene i 2026. Appen lenker derfor til innsynsløsningen på norgeibilder.no.
