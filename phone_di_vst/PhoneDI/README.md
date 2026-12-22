# Phone DI – puhelin langattomana mikrofonina DAW-ympäristöön

**Phone DI** on oppimisprojekti, jossa älypuhelinta käytetään langattomana mikrofonina tai DI-boksina musiikkituotannossa. Puhelimen sovellus äänittää ja lähettää tallenteen verkon yli tietokoneella toimivalle VST3-liitännäiselle.

Käyttötapauksena ovat kitaristit ja äänisuunnittelijat, jotka haluavat hyödyntää puhelimen mikrofonia äänitysketjussa.

## Tila ja rajaukset

Keskeneräinen oppimisprojekti. Alkuperäinen tavoite oli matalan latenssin UDP-suoratoisto, mutta se ei toiminut tavoitellusti. Nykyinen versio toimii siksi tallenna-ja-lähetä-periaatteella: puhelin äänittää ensin ja lähettää valmiin WAV-tiedoston TCP:llä.

- Ei reaaliaikaista suoratoistoa: ääni siirtyy vasta äänityksen päätyttyä.
- Liitännäinen ei prosessoi ääntä, vaan päästää sen läpi gain-säädöllä. Tekoälyprosessointi on vasta suunnitelma.
- Liitännäinen tallentaa saapuvan tiedoston levylle. Tiedoston tuominen DAW:iin tehdään erikseen.
- Palvelimen IP-osoite (puhelimen sovellus) ja tallennuspolut (liitännäinen, `C:/temp`) on kovakoodattu.
- Yhteys ei ole autentikoitu eikä salattu, eikä vastaanotettavan datan kokoa rajata. Sitä ei pidä käyttää luotettamattomassa verkossa.

---

## Järjestelmän arkkitehtuuri

| Komponentti | Teknologia | Tehtävä |
| :--- | :--- | :--- |
| **Mobiilisovellus** | React Native (TypeScript), Android-natiivimoduulit (`AudioCapture`, `WifiLock`) | Äänitys, klikkiraita, WAV-tiedoston rakentaminen ja lähetys TCP:llä. |
| **VST3-liitännäinen** | Rust (NIH-plug) | Mono-läpäisy gain-säädöllä sekä TCP-vastaanotin taustasäikeessä, joka tallentaa saapuvan WAV-tiedoston levylle. |

---

## Toimintaperiaate

1. Käyttäjä valitsee puhelimen sovelluksessa näytetaajuuden (8–48 kHz) ja Android-äänilähteen sekä halutessaan klikkiraidan tempon (20–300 BPM).
2. REC käynnistää äänityksen. Äänityksen ajan sovellus pitää Wi-Fi-yhteyden aktiivisena (`WifiLock`). Klikkiraita (`react-native-sound`) ajastetaan absoluuttisiin lyöntiaikoihin, jotta ajastusvirhe ei kumuloidu.
3. STOP lopettaa äänityksen. Sovellus lisää tallenteen alkuun 50 ms:n 1 kHz:n synkronointiäänen, rakentaa PCM-datasta WAV-tiedoston (mono, 16 bit) ja lähettää sen TCP:llä 64 KiB:n paloissa vastapaine huomioiden.
4. Kun DAW alustaa liitännäisen, se käynnistää taustasäikeen (vain kerran) ja alkaa kuunnella TCP-porttia 9998. Säie lukee viestin, tarkistaa tunnisteen ja WAV-otsikon, tallentaa tiedoston levylle ja kuittaa vastaanoton. Puhelimen sovellus näyttää lähetyksen tilan.

---

## Protokolla

| Suunta | Sisältö |
| :--- | :--- |
| Puhelin → liitännäinen (TCP, portti 9998) | Tunniste `0xD1 0x01` + WAV-tiedosto (mono, 16-bit PCM, 44 tavun otsikko). Liitännäinen hyväksyy sekä raakadatan että Base64-koodatun datan. |
| Liitännäinen → puhelin | Kuittaus `0xD1 0xAC 0x4B`, kun tiedosto on tallennettu. |

Liitännäinen validoi tunnisteen ja otsikon pituuden, lukee WAV-otsikosta näytetaajuuden ja datan koon (little-endian) ja kirjaa tapahtumat lokiin. Tallennetun tiedoston viereen kirjoitetaan aikaleima, jota voi käyttää duplikaattien tunnistamiseen.

---

## Teknologiapino

- **Mobiili:** React Native, TypeScript, `react-native-tcp-socket`, `react-native-sound`, Android-natiivimoduulit
- **Liitännäinen:** Rust, `nih_plug`, `base64`

---

## Mitä opin

- **Protokollan suunnittelu:** yksinkertainen binääriprotokolla (tunniste ja kuittaus), little-endian-kenttien lukeminen ja datan validointi.
- **VST3-liitännäisen rakenne NIH-plug-kirjastolla:** parametrit (gain desibeleinä, pehmennetty), `initialize` ja `process`.
- **Taustasäie Rustissa:** säikeen kertakäynnistys `OnceLock`illa ja TCP-yhteyksien käsittely.
- **WAV-muoto:** otsikon rakentaminen ja jäsentäminen käsin.
- **React Nativen natiivirajapinnat:** Android-äänitys ja luvat sekä TCP-lähetys paloissa vastapaine huomioiden.
- **Suunnittelun kompromissit:** kun UDP-suoratoisto ei toiminut tavoitellusti, siirryin tallenna-ja-lähetä-malliin, jossa TCP takaa perillemenon mutta reaaliaikaisuudesta luovutaan.

---

## Mahdollisia jatkokehityksiä

- Suoratoiston uusi yritys (puskurointi ja pakettihäviöiden käsittely).
- Tiedoston automaattinen tuonti DAW:iin.
- Konfiguroitava IP-osoite ja tallennuspolku sekä yhteyden autentikointi ja koonrajoitus.
- Liitännäisen ääniprosessointi (esim. koneoppimismalli).
