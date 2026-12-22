# Phone DI – puhelin langattomana mikrofonina DAW-ympäristöön

**Phone DI** on oppimisprojekti, jossa älypuhelinta käytetään langattomana mikrofonina tai DI-boksina musiikkituotannossa. Puhelimen sovellus äänittää ja lähettää tallenteen verkon yli tietokoneella toimivalle VST3-liitännäiselle, ja DAW:n Lua-skripti tuo tallenteen automaattisesti DAW:iin.

Käyttötapauksena ovat kitaristit ja äänisuunnittelijat, jotka haluavat hyödyntää puhelimen mikrofonia äänitysketjussa.

## Tila ja rajaukset

Keskeneräinen oppimisprojekti. Alkuperäinen tavoite oli matalan latenssin UDP-suoratoisto, mutta se ei toiminut tavoitellusti. Nykyinen versio toimii siksi tallenna-ja-lähetä-periaatteella: puhelin äänittää ensin ja lähettää valmiin WAV-tiedoston TCP:llä.

- Ei reaaliaikaista suoratoistoa: ääni siirtyy vasta äänityksen päätyttyä.
- Liitännäinen ei prosessoi ääntä, vaan päästää sen läpi gain-säädöllä. Koneoppimisosio (`ml/`) on erillinen tutkimusosio, jota ei ole vielä liitetty liitännäiseen.
- Palvelimen IP-osoite (puhelimen sovellus) ja tallennuspolut (liitännäinen, `C:/temp`) on kovakoodattu.
- Yhteys ei ole autentikoitu eikä salattu, eikä vastaanotettavan datan kokoa rajata. Sitä ei pidä käyttää luotettamattomassa verkossa.

---

## Järjestelmän arkkitehtuuri

Projekti koostuu neljästä osasta:

| Komponentti | Teknologia | Tehtävä |
| :--- | :--- | :--- |
| **Mobiilisovellus** | React Native (TypeScript), Android-natiivimoduulit (Kotlin) | Äänitys, klikkiraita, WAV-tiedoston rakentaminen ja lähetys TCP:llä. |
| **VST3-liitännäinen** | Rust (NIH-plug) | Mono-läpäisy gain-säädöllä sekä TCP-vastaanotin taustasäikeessä, joka tallentaa saapuvan WAV-tiedoston levylle. |
| **DAW-skripti** | Lua | Tuo liitännäisen tallentaman WAV-tiedoston DAW:iin automaattisesti. |
| **R&D (ML)** | Python (PyTorch) | Tutkimusvaiheessa oleva koneoppimismalli, jonka tavoitteena on muuntaa puhelimen mikrofonin ääni DI-signaalin kaltaiseksi. |

---

## Toimintaperiaate

1. Käyttäjä valitsee puhelimen sovelluksessa näytetaajuuden (8–48 kHz) ja Android-äänilähteen sekä halutessaan klikkiraidan tempon (20–300 BPM).
2. REC käynnistää äänityksen. Äänityksen ajan sovellus pitää Wi-Fi-yhteyden aktiivisena (`WifiLock`). Klikkiraita (`react-native-sound`) ajastetaan absoluuttisiin lyöntiaikoihin, jotta ajastusvirhe ei kumuloidu.
3. STOP lopettaa äänityksen. Sovellus lisää tallenteen alkuun 50 ms:n 1 kHz:n synkronointiäänen, rakentaa PCM-datasta WAV-tiedoston (mono, 16 bit) ja lähettää sen TCP:llä 64 KiB:n paloissa vastapaine huomioiden.
4. Kun DAW alustaa liitännäisen, se käynnistää taustasäikeen (vain kerran) ja alkaa kuunnella TCP-porttia 9998. Säie lukee viestin, tarkistaa tunnisteen ja WAV-otsikon, tallentaa tiedoston levylle ja kuittaa vastaanoton. Puhelimen sovellus näyttää lähetyksen tilan.
5. DAW:n Lua-skripti tuo tallennetun WAV-tiedoston DAW:iin automaattisesti.

---

## Protokolla

| Suunta | Sisältö |
| :--- | :--- |
| Puhelin → liitännäinen (TCP, portti 9998) | Tunniste `0xD1 0x01` + WAV-tiedosto (mono, 16-bit PCM, 44 tavun otsikko). Liitännäinen hyväksyy sekä raakadatan että Base64-koodatun datan. |
| Liitännäinen → puhelin | Kuittaus `0xD1 0xAC 0x4B`, kun tiedosto on tallennettu. |

Liitännäinen validoi tunnisteen ja otsikon pituuden, lukee WAV-otsikosta näytetaajuuden ja datan koon (little-endian) ja kirjaa tapahtumat lokiin. Tallennetun tiedoston viereen kirjoitetaan aikaleima, jota voi käyttää duplikaattien tunnistamiseen.

---

## Koneoppimisen tutkimusosio (`ml/`)

Tutkimusosiossa kehitetään PyTorch-pohjaista mallia, jonka tavoitteena on käyttää neuroverkkoja poistamaan puhelimen mikrofonin aiheuttamaa värittymää ja muuntamaan signaali vastaamaan perinteistä DI-boksia. Osio on tutkimusvaiheessa, eikä sitä ole vielä liitetty liitännäiseen.

---

## Teknologiapino

- **Mobiili:** React Native, TypeScript, `react-native-tcp-socket`, `react-native-sound`, Android-natiivimoduulit (Kotlin)
- **Liitännäinen:** Rust, `nih_plug`, `base64`
- **DAW-skripti:** Lua
- **Data ja ML:** Python, PyTorch, Jupyter Notebooks
---

## Mitä opin

- **Protokollan suunnittelu:** yksinkertainen binääriprotokolla (tunniste ja kuittaus), little-endian-kenttien lukeminen ja datan validointi.
- **VST3-liitännäisen rakenne NIH-plug-kirjastolla:** parametrit (gain desibeleinä, pehmennetty), `initialize` ja `process`.
- **Taustasäie Rustissa:** säikeen kertakäynnistys `OnceLock`illa ja TCP-yhteyksien käsittely.
- **WAV-muoto:** otsikon rakentaminen ja jäsentäminen käsin.
- **React Nativen natiivirajapinnat:** Android-natiivimoduulit Kotlinilla, äänitys ja luvat sekä TCP-lähetys paloissa vastapaine huomioiden.
- **DAW-automaatio:** tallenteen automaattinen tuonti Lua-skriptillä.
- **Suunnittelun kompromissit:** kun UDP-suoratoisto ei toiminut tavoitellusti, siirryin tallenna-ja-lähetä-malliin, jossa TCP takaa perillemenon mutta reaaliaikaisuudesta luovutaan.

---

## Mahdollisia jatkokehityksiä

- Suoratoiston uusi yritys (puskurointi ja pakettihäviöiden käsittely).
- Konfiguroitava IP-osoite ja tallennuspolku sekä yhteyden autentikointi ja koonrajoitus.
- Koneoppimismallin liittäminen liitännäisen ääniprosessointiin.