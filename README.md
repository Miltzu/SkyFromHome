# SkyFromHome

Sivun suomenkielinen nimi on Kohdemaapallo.

Näkyykö tuore supernova, nova, komeetta, rakettilaukaisu, tähdenlentoparvi tai auringonpimennys sinun taivaallasi, ja milloin? Realistinen 3D-maapallo, joka päivittyy itsestään kahdesti päivässä.

## Käyttöönotto

1. Luo GitHubiin tyhjä **julkinen** repo: <https://github.com/new?name=SkyFromHome&visibility=public>. Älä lisää siihen README-tiedostoa.
2. Avaa repossa **Settings > Pages** ja valitse kohtaan Source **GitHub Actions**.
3. Työnnä tämän kansion sisältö repoon:

   ```
   git init -b main
   git add .
   git commit -m "Ensimmäinen versio"
   git remote add origin https://github.com/Miltzu/SkyFromHome.git
   git push -u origin main
   ```

4. Ensimmäinen haku ja julkaisu käynnistyvät heti. Sivu on osoitteessa <https://miltzu.github.io/SkyFromHome/>.

Uuden haun saa käyntiin milloin vain: **Actions > Päivitä ilmiöt ja julkaise > Run workflow**.

## Mistä tiedot tulevat

| Tieto | Lähde | Milloin |
| --- | --- | --- |
| Supernovat, novat ja muut purkaukset | [Latest Supernovae](https://www.rochesterastronomy.org/snimages/snactive.html), ohjelmille tarkoitettu lista | 2 krt/vrk |
| Komeettojen kirkkaus | [COBS](https://cobs.si/), harrastajahavaintojen mediaani | 2 krt/vrk |
| Komeettojen paikat | [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) | 2 krt/vrk |
| T CrB:n kirkkaus ja mahdollinen purkaus | [AAVSO](https://www.aavso.org/) | 2 krt/vrk |
| Tulevat laukaisut | [Launch Library 2](https://thespacedevs.com/) | 2 krt/vrk ja sivua avattaessa |
| Starlink-junien ja ISS:n radat | [CelesTrak](https://celestrak.org/) | 2 krt/vrk |
| Tähdenlentoparvet | vuosikalenteri tiedostossa `tools/lahteet.mjs` | vakio |
| Auringonpimennykset 2027–2036 | laskettu [astronomy-enginella](https://github.com/cosinekitty/astronomy), näkyvyys lasketaan selaimessa | vakio |
| Pimennyspaikkojen pilvisyys | [NASA POWER](https://power.larc.nasa.gov/), kuukausikeskiarvot 2001–2025 | vakio |
| Taivaskuvat kohdenäkymään | [CDS hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits), Digitized Sky Survey | kohdetta katsottaessa |
| Paikkahaku | [GeoNames](https://www.geonames.org/), CC BY 4.0: 923 paikkaa Suomesta ja noin 6 000 kaupunkia muualta | vakio |
| Pilvikuva | [Live cloud maps](https://github.com/matteason/live-cloud-maps), contains modified EUMETSAT data | sivua avattaessa |
| Pilviennuste paikallesi | [Open-Meteo](https://open-meteo.com/), CC BY 4.0, vain ei-kaupalliseen käyttöön | sivua avattaessa |

Ajastettu haku yrittää vastaamatta jäänyttä lähdettä uudelleen 2 ja 4 minuutin päästä. Jos jokin lähde ei silti vastaa, sen edelliset tiedot jäävät voimaan ja sivu kertoo siitä. Jos lähde on poissa yli kolme päivää, ajo merkitään epäonnistuneeksi. T CrB on poikkeus: se on yksi tähti, joten AAVSO:n katko näkyy ajossa vain varoituksena.

### T CrB:n varma haku (vapaaehtoinen)

AAVSO:n avoin VSX-haku vastaa GitHubin koneille välillä HTTP 504. Virallinen rajapinta toimii omalla avaimella: kirjaudu AAVSO:n sivulle, hae avain asetuksista kohdasta **API Access** ja lisää se repoon kohdassa **Settings > Secrets and variables > Actions > New repository secret** nimellä `AAVSO_AVAIN`. Avain ei tallennu tiedostoihin eikä lokiin. Ilman avainta haku käyttää VSX:ää kuten ennenkin. Ohje: <https://docs.aavso.org/overview-1>

## Välilehdet ja oma paikka

Sivulla on neljä välilehteä, joilla on omat osoitteensa: `#ilmiot`, `#pimennykset`, `#laukaisut` ja `#paivitykset`. Valitun pimennyksen tai laukaisun paikat avautuvat suoraan listalla pallon vieressä. Pimennykset ja laukaisut näytetään samalla tavalla, oli oma paikka mikä tahansa.

Oman paikan voi hakea nimellä, ottaa laitteen sijainnista tai napauttaa pallolta. Napautus näyttää ensin kuplan, joka kertoo, miltä valittu kohde näyttää siellä. Paikkalistan `site/paikat.js` tekee `tools/paikat.py`.

## Kohdenäkymä ja koordinaatit

Etusivun pieni taivaskuva ja nappi "Avaa kohdenäkymä" avaavat kohteen kolmessa näkymässä: kameran kuvakenttä taivaskuvan päällä, tähtikartta 8 magnitudiin ja taivas omalta paikalta. Polttoväli ja kenno jäävät selaimen muistiin. Kennot ovat tiedoston `site/kohde.js` alussa kohdassa `KENNOT`.

Koordinaatit kopioituvat napista tai C-näppäimellä. Muotoina ovat J2000 (kaksoispisteet, h m s tai asteet) ja JNow. Komeetan paikka lasketaan aikasäätimellä valitulle hetkelle Maan keskipisteestä katsottuna, joten lähellä olevan komeetan paikassa voi olla joitakin kaarisekunteja eroa.

## Auringonpimennykset

Taulukko `site/pimennykset.js` sisältää jokaisesta pimennyksestä Auringon ja Kuun paikat puolen tunnin välein. Sivu laskee niistä varjon, reitin ja sen, mitä valitulla paikalla näkyy. Testit vertaavat tulosta astronomy-engineen kahdeksalla paikkakunnalla ja täydellisen vaiheen kestoa [NASAn taulukkoon](https://eclipse.gsfc.nasa.gov/SEgoogle/SEgoogle2021.html). Parhaat paikat ovat samassa tiedostossa kohdassa `PAIKAT`: mukaan on valittu kaupunkeja reitin eri maista, ja järjestys on täyden vaiheen kesto kertaa selkeän taivaan osuus. Alle 15 asteen korkeudella oleva Aurinko laskee sijaa. Lisää vuosia saa muuttamalla `LOPPU`-päivää tiedostossa `tools/pimennykset.mjs` ja ajamalla sen. Testit muistuttavat, kun taulukkoa on jäljellä alle vuosi.

## Päivitykset-välilehti

Jokainen haku vertaa listaa edelliseen ja kirjaa muutokset tiedostoon `site/muutokset.json`: uudet ja poistuneet kohteet, vähintään 0,3 magnitudin kirkkausmuutokset, siirtyneet lähdöt ja vaihtuneet nimet. Loki pitää kymmenen viime päivän muutokset. Sivun omat uudistukset ovat kohdassa `UUTTA` tiedostossa `site/index.html`.

## Sijainti ja yksityisyys

Repossa ja sivulla ei ole kenenkään omaa sijaintia: oletuspaikka on Helsinki ja valmiit paikat ovat GeoNamesin kuntia, kyliä ja kaupunkeja, samat kaikille. "Käytä sijaintiani" pyöristää sijainnin heti yhden desimaalin tarkkuuteen (noin 10 km), ja se tallentuu vain kävijän omaan selaimeen. Pyöristetyt koordinaatit lähtevät vain Open-Meteolle pilviennustetta varten ja Clear Outsideen, jos kävijä avaa sen linkin.

## Laukaisujen näkyvyys

Raketin rata arvioidaan laukaisupaikasta, kaltevuudesta ja tyypillisestä ratakorkeudesta. Testit tarkistavat, että malli toistaa kaksi oikeasti Euroopassa nähtyä ylilentoa (SAOCOM 1A 2018 ja Landsat 9 2021) 10 minuutin tarkkuudella. Kolmannessa vertailussa (NROL-69, 2025) ero oli noin 20 minuuttia. Jos radan kaltevuutta ei ole julkaistu, sivu ei arvaa ylilentoja.

### Avaruusmeduusa

Avaruusmeduusa (space jellyfish) näkyy, kun raketin suihku on auringonvalossa ja katsojalla on hämärää. `site/lennot.js` laskee tyypillisen Falcon 9 -nousun, suihkun leviämisen ja sen, mistä valaistu osa näkyy riittävän korkealla riittävän tummalla taivaalla. Pallon vaalea alue lasketaan varjostimessa samalla kaavalla. Ohuempi raja on heikon ja paksumpi hyvän näkyvyyden raja.

Mallia verrattiin 13 oikeasti nähtyyn laukaisuun vuosilta 2015–2026. Jokainen sai hyvän arvion. Osa vertailuista on testeissä. Jos lentosuuntaa ei ole julkaistu, sivu laskee kolme suuntaa ja antaa tavallisesta poikkeaville suunnille pienemmän painon.

## Tiedostot

- `site/`: itse sivu. Haku kirjoittaa tänne tiedostot `events.json` ja `muutokset.json`.
- `site/kohde.js`: kohdenäkymä ja koordinaattien kopiointi. `site/tahtikartta.js`: tähdet, galaksit ja tähdistöjen nimet.
- `site/lennot.js`: laukaisujen, avaruusmeduusan ja satelliittien näkyvyyden laskenta.
- `site/paikat.js`: paikkahaun nimet ja kaupungit, ladataan vasta sivun auettua.
- `site/pimennys.js`: auringonpimennysten laskenta valitulle paikalle.
- `site/musiikki.js`: selaimessa syntetisoitu taustamusiikki, ei äänitiedostoja. Oletuksena päällä hiljaisella, mutta selain sallii äänen vasta ensimmäisen napautuksen jälkeen.
- `tools/update.mjs`: haku. Rajat, kuten himmein mukaan otettava kirkkaus, ovat alun kohdassa `RAJA`.
- `tools/lahteet.mjs`: lähteiden muotojen tulkinta.
- `tools/versiot.mjs`: lisää julkaistavan sivun skripteihin versiotunnisteen, jotta selain ei käytä vanhaa tiedostoa uuden sivun kanssa.
- `tools/muutokset.mjs`: listan muutosten vertailu. `tools/pimennykset.mjs`: pimennystaulukon teko. `tools/paikat.py`: paikkalistan teko (Python).
- `tools/test.mjs`: testit ilman verkkoa. Testinäytteet ovat pieniä ja osin käsin täydennettyjä.
- `.github/workflows/paivita.yml`: aikataulu ja julkaisu.

Kokeilu omalla koneella (Node 22 tai uudempi): `node tools/update.mjs` ja sitten `npx serve site`.

## Muiden työtä

Maapallon kuvat: NASA, [three-globe](https://github.com/vasturiano/three-globe)-paketista (MIT). Tähdet ja kuviot: [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD-3-Clause). Kirjasin: Familjen Grotesk (SIL Open Font License, `tools/vendor/familjen-LICENSE.txt`). Tähdistöt: [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT).
