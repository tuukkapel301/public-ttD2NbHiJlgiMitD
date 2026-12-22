# Software Engineering Portfolio

Tämä repositorio kokoaa omia ohjelmistoprojektejani. Ne ovat oppimisprojekteja, joiden tavoitteena on syventää osaamistani agenttipohjaisissa AI-järjestelmissä, full-stack-kehityksessä, reaaliaikaisessa audio-ohjelmoinnissa ja matalan tason ohjelmoinnissa. Mikään projekteista ei ole tuotantokäytössä, ja jokaisen projektin README kertoo sen tilan ja rajaukset.

| Projekti | Tila | Pääteknologiat |
| :--- | :--- | :--- |
| [AI-avusteinen kurssigeneraattori](./ai-course-generator/) | Opinnäytetyön prototyyppi | TypeScript, React, Node.js, LangGraph, OpenAI API, GitLab CI/CD |
| [Phone DI](./phone-di/) | Keskeneräinen oppimisprojekti | Rust, React Native, Kotlin, Lua, Python (PyTorch) |
| [StarMusicApp](./star-music-app/) | Keskeneräinen oppimisprojekti | C++20, Qt 6, FluidSynth |

---

# Projektit

## 🤖 AI-avusteinen kurssigeneraattori
**TypeScript / LangGraph / GitLab CI/CD / AI Agents**

Agenttipohjainen prototyyppi kurssimateriaalien generointiin, iterointiin ja julkaisuun. Projekti on toteutettu osana opinnäytetyötä, jossa tutkitaan generatiivisen AI:n hyödyntämistä pedagogisen sisällön tuotannossa.

### Keskeiset ominaisuudet
- LangGraph-agenttiorkestrointi
- Git-pohjainen kurssinhallinta
- Reaaliaikainen MkDocs-esikatselu
- Automatisoitu GitLab Pages -julkaisu
- Usean agentin työnkulku

### Teknologiat
`TypeScript` `React` `Node.js` `Express` `LangGraph` `OpenAI API` `Docker`

### Mitä opin
- LLM-agenttijärjestelmien suunnittelu
- Työnkulkujen orkestrointi
- CI/CD-automaatiot
- Full-stack-arkkitehtuurin suunnittelu
- Tekoälyjärjestelmän liittäminen CI/CD-julkaisuputkeen
- LLM-agenttien rajoitteet käytännössä: kontekstin hallinta, epäjohdonmukainen toiminta ja tuotosten tarkistamisen tarve
- System promptien ja mallivalinnan vaikutus tuotosten laatuun

[Lue lisää →](./ai-course-generator/) · [Opinnäytetyö](https://urn.fi/URN:NBN:fi:amk-2026081826314)

---

## 📡 Phone DI
**Rust / React Native / Kotlin / Lua / VST3**

Projekti, jossa puhelinta voi käyttää langattomana mikrofonina tai DI-boksina DAW-ympäristössä: puhelimen sovellus äänittää ja lähettää tallenteen verkon yli VST3-liitännäiselle, ja DAW:n Lua-skripti tuo tallenteen automaattisesti DAW:iin. Keskeneräinen oppimisprojekti: alkuperäinen UDP-suoratoisto ei toiminut tavoitellusti, joten nykyinen versio äänittää ensin ja lähettää valmiin tiedoston TCP:llä.

Projekti koostuu:
- React Native -mobiilisovelluksesta (Android-natiivimoduulit Kotlinilla)
- Rust-pohjaisesta VST3-pluginista
- DAW:n Lua-skriptistä
- koneoppimisen tutkimusosiosta (Python, PyTorch), joka on tutkimusvaiheessa eikä vielä liitetty pluginiin

### Keskeiset ominaisuudet
- Äänitys puhelimella (valittava näytetaajuus ja äänilähde) ja BPM-säädettävä klikkiraita
- Oma pieni binääriprotokolla TCP:n päällä (tunniste ja kuittaus)
- VST3-pluginin taustasäie, joka vastaanottaa ja tallentaa saapuvan äänitiedoston
- Tallenteen automaattinen tuonti DAW:iin Lua-skriptillä
- Tutkimusvaiheen ML-malli äänenlaadun parantamiseen

### Teknologiat
`Rust` `NIH-plug` `React Native` `TypeScript` `Kotlin` `Lua` `Python` `PyTorch`

### Mitä opin
- Verkkoprotokollan suunnittelu ja datan validointi
- Audio plugin -kehitys NIH-plug-kirjastolla
- Taustasäie ja TCP-vastaanotto Rustilla
- Android-natiivimoduulit ja React Nativen natiivirajapinnat
- DAW-automaatio Lua-skriptillä
- Suunnittelun kompromissit: miksi UDP-suoratoisto vaihtui tallenna-ja-lähetä-malliin

[Lue lisää →](./phone-di/)

---

## 🎵 StarMusicApp
**C++20 / Qt / FluidSynth / Reaaliaikainen audiosynteesi**

Tähtikarttasovellus, joka muuntaa astronomista dataa musiikiksi reaaliajassa. Projekti yhdistää datavisualisoinnin, audiosynteesin ja C++-arkkitehtuurin. Keskeneräinen oppimisprojekti: kaikki alla kuvatut osat eivät ole vielä valmiita.

### Keskeiset ominaisuudet
- Asynkroninen tähtidatan ruutulataus
- Reaaliaikainen MIDI-synteesi
- Aikajärjestetty MIDI-tapahtumajono ja 16 kanavan kanavapooli
- Useita sonifiointitiloja
- Qt GraphicsView -renderöinti (tavoitteena 60 FPS)
- Modulaarinen audioarkkitehtuuri

### Teknologiat
`C++20` `Qt6` `FluidSynth` `RtMidi` `RtAudio` `CMake`

### Mitä opin
- Säikeistys ja synkronointi: tuottaja–kuluttaja-jono (`std::mutex`, `std::condition_variable`) ja `QReadWriteLock`-suojattu välimuisti
- Asynkroninen datanlataus (`QtConcurrent`)
- Reaaliaikaisen audion rajoitteet: ajastus ja MIDI-kanavien hallinta
- Käyttöliittymän renderöinnin suorituskyky
- Strategy- ja Observer-patternien käyttö käytännössä

[Lue lisää →](./star-music-app/)

---

# Kiinnostuksen kohteet

- AI-agenttiarkkitehtuurit
- Kehittäjätyökalut ja automaatio
- Reaaliaikaiset järjestelmät
- Audio-ohjelmointi ja DSP
- Moderni C++ ja Rust
- Suorituskyvyn mittaaminen ja optimointi

---

# Repo-rakenne

```text
/
├── ai-course-generator/
├── phone-di/
├── star-music-app/
└── README.md
```