# StarMusicApp

**StarMusicApp** on C++-sovellus, joka muuntaa taivaankappaledataa musiikiksi. Sovellus yhdistää tähtien astronomiset koordinaatit ja kirkkausluokat musiikillisiin parametreihin samalla, kun käyttäjä navigoi interaktiivisessa tähtikartassa. Projektin tarkoituksena on harjoitella **reaaliaikaista audiosynteesiä**, **suurten aineistojen datavisualisointia** sekä **modernia C++-ohjelmistoarkkitehtuuria**.

## Tila ja rajaukset

Keskeneräinen oppimisprojekti: kaikki alla kuvatut osat eivät ole vielä valmiita.

- Äänimoottori käyttää kovakoodattua DirectSound-ajuria (vain Windows), ja SoundFontin polku on kovakoodattu.
- Sekvensserin kaksi `play`-metodia sisältävät päällekkäistä koodia, ja ne kaipaavat refaktorointia.

---

## Ydintoiminnallisuus

Käyttöliittymä keskittyy interaktiiviseen tähtikarttaan, jossa käyttäjä voi panoroida ja zoomata tähtikenttiä. Sovellus käyttää **asynkronista ruutulatausta**, jonka tarkoitus on estää datan haun keskeyttämästä käyttöliittymää ja ääntä. Kun käyttäjä panoroi ja zoomaa, sovellus päivittää näkyvien tähtien joukon dynaamisesti, minkä jälkeen sonifiointimoottori käsittelee ne.

| Ominaisuus                   | Kuvaus                                                                                                                  |
| :--------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Tähtikartan navigointi**   | `QGraphicsView`-pohjainen käyttöliittymä, jonka tavoitteena on 60 FPS:n vuorovaikutus suurilla tähtiaineistoilla.       |
| **Dynaaminen kartoitus**     | Tähtien sijaintien reaaliaikainen muuntaminen taajuuksiksi, nuoteiksi tai musiikillisiksi asteikoiksi.                   |
| **Monikerroksinen sävellys** | Itsenäiset aika- ja sävelkorkeussegmentit, joilla kullakin voi olla omat instrumentit ja asetukset.                      |
| **Live-synteesi**            | MIDI-toisto FluidSynthillä ja SoundFont-äänipankeilla.                                                                  |

---

## Sonifiointimoottori

Ytimessä on kartoitusjärjestelmä, jossa on kolme toimintatilaa. **Raw Frequency** -tila kartoittaa tähtikoordinaatit suoraan jatkuviksi taajuuksiksi (Hz), mikä tuottaa ambient-tyylisiä tekstuureja. **Note Grid**- ja **Scale Quantization** -tilat sovittavat datan musiikinteorian rakenteisiin, jolloin tähdet laukaisevat nuotteja ennalta määritellyissä asteikoissa, kuten duurissa, pentatonisessa asteikossa tai harmonisessa mollissa.

Kartoituksessa spatiaalinen sijainti määrittää sävelkorkeuden ja ajan, ja tähden kirkkaus määrää nuotin dynaamisen intensiteetin.

Moottori tukee myös ajallista ja tonaalista segmentointia: käyttäjä voi jakaa sävellyksen osioihin ja määrittää jokaiselle omat General MIDI -instrumentit ja rytmiset asetukset. Näin eri taivaan alueet voivat tuottaa erilaisia ääniä samaan sovitukseen.

---

## Äänimoottori ja sekvensseri

**Sequencer** toistaa sävellyksen silmukkana omassa säikeessään. Jokaisella kierroksella se ajastaa kaikki nuotit AudioEnginelle suhteessa kierroksen alkuun ja odottaa kierroksen loppuun `std::condition_variable`:lla, joten `stop()` herättää säikeen välittömästi. Instrumentit asetetaan joko korkeussegmenttien (`PitchSegment`) tai magnitudikaistojen (`MagnitudeBand`) mukaan.

**AudioEngine** soittaa nuotit FluidSynthillä ja GeneralUser GS -SoundFontilla:

- Taajuus muunnetaan lähimmäksi MIDI-nuotiksi ja senttikorjaukseksi (±50 senttiä), jotta taajuuspohjaiset tilat soivat tarkasti.
- 16 MIDI-kanavan kanavapooli varaa nuotille kanavan ajanjaksoksi ja pyrkii käyttämään kanavaa, jolla haluttu instrumentti on jo ladattuna. Pooli pitää kirjaa kunkin kanavan soivista nuoteista ja vapautumishetkestä, jotta kanavia voi käyttää uudelleen.
- Kaiun asetukset (huone, vaimennus, leveys, taso) ovat säädettävissä, ja tähden kirkkaus vaikuttaa kaiun määrään (reverb bias).

---

## Tekninen toteutus

Projekti on rakennettu C++20-standardin pohjalle. Arkkitehtuuri on jaettu moduuleihin siten, että datanhallinta, käyttöliittymä ja äänenkäsittely on erotettu toisistaan.

### Säikeistys ja synkronointi

- **Tuottaja–kuluttaja-malli:** Sequencerin säie ajastaa MIDI-tapahtumat AudioEnginen aikajärjestettyyn jonoon (`std::priority_queue`, jota suojaavat `std::mutex` ja `std::condition_variable`), ja AudioEnginen oma säie lähettää ne FluidSynthille oikeaan aikaan. Näin audioajastus on erillään pääkäyttöliittymäsäikeestä, jotta nykimistä vältetään.
- **Asynkroninen ruutulataus:** `TileManager` lataa tähtiruudut taustalla (`QtConcurrent::run`). Jaettua välimuistia (100 ruutua) ja latauksessa olevien ruutujen joukkoa suojaa `QReadWriteLock`. Tarkistus tehdään kahdesti, ensin lukkolukolla ja sitten uudelleen kirjoituslukon alla, jotta sama ruutu ei lataudu kahdesti.
- **Siisti sammutus:** `stop()` ja destruktorit herättävät odottavat säikeet (`notify_all`) ja odottavat niiden päättymistä (`join`).

### Suunnittelumallit

- **Strategia (Strategy Pattern):** Mahdollistaa kvantisointialgoritmin vaihtamisen reaaliaikaisen toiston aikana.
- **Havainnoijamalli (Observer Pattern):** Pitää käyttöliittymän synkronoituna sekvensserin ja kartoitusmoottorin sisäisen tilan kanssa.

### Teknologiapino

| Kategoria               | Käytetyt teknologiat                      |
| :---------------------- | :---------------------------------------- |
| **Ohjelmointikieli**    | C++20 (`std::chrono`, atomics, threading) |
| **Käyttöliittymäkehys** | Qt 6 (Widgets, Concurrent, GraphicsView)  |
| **Äänimoottori**        | FluidSynth, RtAudio, RtMidi               |
| **Käännösjärjestelmä**  | CMake 3.16+                               |

---

## Projektirakenne

Koodipohja on jaettu moduuleihin ylläpidettävyyden helpottamiseksi:

* **StarMap/**: Hallitsee Qt-pohjaista käyttöliittymää ja asynkronista ruutulatauslogiikkaa.
* **StarMusic/**: Sisältää sonifioinnin ydintoiminnallisuuden, mukaan lukien kartoitusmoottorin ja FluidSynth-integraation.
* **shared/**: Sisältää apuluokkia koordinaattimuunnoksiin ja näkymänhallintaan.

---

## Mahdollisia jatkokehityksiä

- Alustariippumaton äänidriveri ja konfiguroitava SoundFont-polku.
- Sekvensserin `play`-metodien yhdistäminen yhdeksi toteutukseksi.
- Renderöinnin ja äänen suorituskyvyn mittaaminen (60 FPS -tavoite).