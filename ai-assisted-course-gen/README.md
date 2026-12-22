# AI-avusteinen kurssigeneraattori

> Projekti on toteutettu osana opinnäytetyötä, jossa tutkitaan agenttipohjaisten generatiivisten AI-järjestelmien hyödyntämistä kurssimateriaalien tuotanto-, iterointi- ja julkaisuprosessissa. Työssä yhdistetään LangGraph-agenttiorkestrointi, Git-pohjainen versionhallinta ja automatisoitu CI/CD-julkaisu.

Agenttipohjainen prototyyppi, joka tukee kurssimateriaalin luomista, iterointia ja julkaisua. Projekti käyttää **LangGraphia** koordinoimaan useita erikoistuneita agentteja, jotka hoitavat kurssin suunnittelun, sisällöntuotannon, katselmoinnin ja versionhallinnan.

## Tila ja rajaukset

- **Opinnäytetyö:** [AI-avusteinen kurssimateriaalin generointi- ja julkaisuprosessi](https://urn.fi/URN:NBN:fi:amk-2026081826314). Tarkempi kuvaus toteutuksesta, tuloksista ja pohdinnasta.
- **Tila:** Opinnäytetyön prototyyppi. Järjestelmää on käytetty vain omassa kehitysympäristössäni, eikä se ole tuotantokäytössä.
- **Oma osuuteni:** Suunnittelin ja toteutin järjestelmän itse osana opinnäytetyötä: käyttöliittymän, palvelinpuolen, agenttikerroksen ja CI/CD-julkaisun.
- **Keskeinen tulos:** Tekninen prosessi (versionhallinta, julkaisu) toimi luotettavasti, mutta materiaalin substanssi jäi ohueksi ja sisällön laatu jäi ihmisen varaan. Integroidun järjestelmän lisäarvo suhteessa yleiskäyttöisiin chat-työkaluihin jäi epäselväksi (opinnäytetyön luvut 8.1.1–8.1.3).
- **Vaikeinta:** Agenttien luotettavuus ja kontekstin hallinta. Pitkissä sessioissa agentit menettivät aiemman kontekstin ja saattoivat ylikirjoittaa tai poistaa sisältöä laajoissa tiedostoissa. Kerran agentti raportoi muokanneensa yhdeksää tiedostoa, vaikka muutoksia ei ollut tehty lainkaan. Ratkaisuna kuvasin materiaalin rakenteen eksplisiittisesti ja syötin sen agentille uudelleen sekä tarkistin jokaisen muokkauksen tuloksen itse, mikä lisäsi työmäärää (luku 7.3).
- **Laadun arviointi:** Laatua arvioitiin laadullisesti: tilaajien edustajat arvioivat tuotettua materiaalia lopputuotteena, ja lisäksi tein omia havaintoja tapaustutkimuksen aikana. Systemaattista määrällistä mittausta ei tehty. Validointi perustui pääosin tekoälyn omaan arviointiin ja omaan tarkasteluuni ilman RAG-pohjaista tiedonhakua, joten kaikkia virheitä ei voida sulkea pois (luvut 7.3.3 ja 8.1.2).
- **LLM-malli:** Käytössä oli OpenAI GPT-4.1-mini. GPT-5-mini kokeiltiin, mutta mallin vaihtaminen vaati system promptien jatkuvaa mukauttamista ja tuotti pidempiä ja kalliimpia vastauksia, joten materiaalintuotannossa pysyttiin yhdessä mallissa. Muiden mallien (esim. Claude) lisääminen on huomioitu arkkitehtuurissa, mutta sitä ei ole toteutettu.
- **Muut rajaukset:** Agentit toimivat pääosin käyttäjän erikseen ohjaamina, eikä agenttien välistä autonomista yhteistyötä juuri hyödynnetty. Versionhallinta on käyttäjävetoista: tallennus käynnistetään käsin, eikä järjestelmä varoita tallentamattomista muutoksista.

## Yleiskatsaus

**AI-avusteinen kurssigeneraattori** on full-stack-prototyyppi, joka muuntaa lyhyen kurssi-idean rakenteelliseksi kurssimateriaaliksi. Se ei pelkästään generoi tekstiä, vaan kattaa koko prosessin suunnittelusta julkaisuun:

1. **Suunnittelu**: Tekoälyagentit laativat kurssisuunnitelmia ja kuvauksia käytettyjen pohjien mukaisesti.
2. **Iterointi**: Lohkopohjainen muokkausjärjestelmä mahdollistaa kurssin yksittäisten osioiden tarkentamisen luonnollisella kielellä.
3. **Julkaisu**: Integraatio **GitLab CI/CD:n** ja **GitLab Pagesin** kanssa automatisoi julkaisun.

## Keskeiset ominaisuudet

* **Agenttipohjainen työnkulku (LangGraph)**: Käyttää tilakonepohjaista lähestymistapaa erikoistuneiden agenttien (Designer, Docs Manager, Reviewer, ja myös Pedagogiikka, Didaktiikka jne.) koordinointiin.
* **Interaktiivinen esikatselu**: Kurssimateriaalien reaaliaikainen renderöinti **MkDocsin** avulla, jolloin muokkaaja näkee materiaalin julkaistussa muodossa.
* **Git-keskeinen arkkitehtuuri**: Jokainen kurssi on Git-repositorio. Järjestelmä hallitsee toiminnallisuudet automaattisesti GitLab API:n kautta.

## Arkkitehtuuri

Järjestelmä koostuu neljästä osasta:

* **Frontend**: React-pohjainen hallintapaneeli, jossa on chat-käyttöliittymä ja MkDocs-esikatselu.
* **Backend**: Node.js (TypeScript) -pohjainen Express-palvelin, joka toimii orkestroijana.
* **AI-kerros**: LangGraph-pohjainen "Agent Farm", joka suorittaa monivaiheista päättelyä ja tiedosto-operaatioita.
* **Tallennus ja versionhallinta**: GitLab versionhallintaa ja hostingia varten sekä paikallinen työtilanhallinta reaaliaikaista muokkausta varten.

### Järjestelmän toimintavirta

```mermaid
flowchart LR
    User[Käyttäjä] --> FE[React Frontend]
    FE -->|Chat| BE[Express Backend]
    BE --> AG[LangGraph Agent Farm]
    AG -->|Luku/Kirjoitus| WS[Workspace Git Repo]
    WS -->|Commit/Push| GL[GitLab]
    GL -->|Deploy| GP[GitLab Pages]
```

## Teknologiapino

| Kategoria                  | Teknologiat                               |
| :------------------------- | :---------------------------------------- |
| **Kielet**                 | TypeScript, JavaScript, Markdown, YAML    |
| **Frontend**               | React, Tailwind CSS                       |
| **Backend**                | Node.js, Express, Axios                   |
| **AI-orkestrointi**        | LangGraph, LangChain                      |
| **Tekoälymallit**          | OpenAI GPT-4.1-mini                       |
| **Dokumentaatio**          | MkDocs                                    |
| **DevOps/versionhallinta** | GitLab API, Docker, Webhookit             |
