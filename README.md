<a name="sus"></a>

<h1 align="center">
  <img src="./assets/images/favicon.svg" width="32" height="32" alt="">
  Foresta
</h1>

<p align="center">
  <strong>Unde se taie pădurea în 2026?</strong><br>
  Explorează tăierile planificate în România, de la harta țării până la o parcelă în 3D.
</p>

<p align="center">
  <a href="https://forestra.vercel.app/"><img src="./assets/readme/demo.svg" alt="Demo live pe forestra.vercel.app" height="42"></a>
  <a href="./Forestra_Prezentare_ZebraHack.pptx"><img src="./assets/readme/prezentare.svg" alt="Prezentarea echipei în format PowerPoint" height="42"></a>
</p>

<p align="center">
  <a href="#ce-face">Ce face</a> ·
  <a href="#cifre-din-date">Cifre</a> ·
  <a href="#tehnologii">Tehnologii</a> ·
  <a href="#pornire-locală">Pornire locală</a> ·
  <a href="#echipa">Echipa</a> ·
  <a href="#licență-și-credite">Licență</a>
</p>

**Foresta** pune pe aceeași hartă tăierile planificate și limitele ariilor protejate. Alege o parcelă și vezi cât din ea intră într-un sit Natura 2000, într-un parc național, într-o pădure virgină sau într-o pădure de fag UNESCO.

> **English** · Foresta maps Romania’s planned timber harvests for 2026. Explore a plot’s overlap with protected areas, compare counties and follow a simulated timber truck through a forest in 3D. [Read in English →](./README.en.md)

<p align="center">
  <a href="https://forestra.vercel.app/"><img src="./assets/readme/acasa.jpg" width="800" alt="Pagina principală Foresta, cu meniul aplicației deasupra unei păduri în ceață"></a>
</p>

## Ce face

### 01 · Hartă interactivă

Cele **25.573 de puncte** de pe [hartă](https://forestra.vercel.app/harta.html) reprezintă acte de punere în valoare (**APV**) cu localizare precisă. Filtrează după specie, volum sau felul tăierii. Apasă pe un punct ca să vezi conturul parcelei, numărul de arbori marcați și ariile intersectate. Din *Mai multe filtre* poți trece la fundalul *Satelit*.

<p align="center">🔴 Regim strict &nbsp; 🟡 Zonă protejată cu condiții &nbsp; ⚪ În afara ariilor protejate</p>

<p align="center">
  <a href="https://forestra.vercel.app/harta.html"><img src="./assets/readme/harta.jpg" width="800" alt="Harta României cu 25.573 de APV-uri localizate și filtrele pentru ariile protejate"></a>
</p>

<details>
<summary><strong>Cum citești procentul din fișa unui APV?</strong></summary>

În *Zone protejate atinse*, procentul indică partea din **suprafața parcelei** aflată în fiecare arie. În schema de mai jos, punctul portocaliu cade în afara ariei verzi, dar porțiunea hașurată intră în ea.

![Exemplu ilustrativ de suprapunere între conturul unei parcele și o arie protejată, urmat de vederea 3D](./assets/readme/traseu.svg)

Ca să distribui fișa, copiază adresa paginii. Linkul păstrează identificatorul APV-ului selectat.

</details>

### 02 · Presiunea pe județe

În [Sector 3D](https://forestra.vercel.app/sector.html), poți compara județele printr-un **scor de presiune de la 0 la 100**. Selectează un județ ca să vezi ariile cu cele mai mari volume de lemn marcat, traseele GPS și depozitele.

<p align="center">
  <a href="https://forestra.vercel.app/sector.html"><img src="./assets/readme/judete.jpg" width="800" alt="Județele României grupate pe trei niveluri de presiune, alături de clasamentul primelor cinci"></a>
</p>

<details>
<summary><strong>Cum calculăm scorul?</strong></summary>

Scorul experimental este media ponderată a trei procente calculate pentru fiecare județ.

| Pondere | Ce măsurăm |
| ---: | --- |
| **60%** | Cât din volumul de lemn localizat se află în arii protejate |
| **25%** | Cât din volumul ofertat provine din partizi care ating arii protejate |
| **15%** | Ce procent dintre traseele GPS cu plecare de la un APV traversează arii protejate |

Dacă lipsește o componentă, scorul rămâne necunoscut. Pragurile pentru presiune mică, medie și mare depind de distribuția scorurilor disponibile.

[Calculul scorului](./scripts/analiza.js) · [Clasificarea județelor](./scripts/presiune.js)

</details>

### 03 · Relief real în 3D

Alege o zonă din județ sau apasă *Vezi zona și sectorul în 3D* în fișa unei parcele. Foresta construiește un model de **12 × 12 km** din date de altitudine. În exemplul din Suceava, terenul urcă de la **595 m** la **1.687 m**, iar prin zonă trec 25 de trasee din eșantionul GPS.

<p align="center">
  <img src="./assets/readme/relief.jpg" width="800" alt="Modelul de relief din Suceava, cu marcajul zonei alese și intervalul de altitudine">
</p>

<p align="center">
  <a href="https://forestra.vercel.app/sector.html?nivel=bloc&amp;lon=24.9&amp;lat=45.38&amp;judet=Arge%C8%99"><strong>Explorează un alt exemplu în Munții Făgăraș →</strong></a>
</p>

### 04 · Sectorul 3D

Cei **3.200 m³** de lemn marcați în exemplul din Suceava ar umple **128 de camioane** de câte 25 m³. Apasă *Intră în sector*, apoi urmărește o livrare din trei perspective. Poți alege *Tot sectorul*, *Primul camion* sau *Depozitul 1*.

<p align="center">
  <img src="./assets/readme/sector.jpg" width="800" alt="Simularea din Suceava cu patru camioane colorate, drumuri forestiere și volumele livrate la depozite">
</p>

> [!NOTE]
> Volumul marcat provine din date. Când sunt disponibile, traseele GPS indică direcția depozitelor. Tăierea arborilor, cursele camioanelor și livrările din scenă sunt **simulate**.

### 05 · Arii protejate, semnale și statistici

- [**Arii protejate**](https://forestra.vercel.app/arii.html) explică regulile orientative și compară volumele de lemn marcat în fiecare tip de arie.
- [**Semnale**](https://forestra.vercel.app/semnale.html) grupează cazurile care merită verificate, inclusiv tăierile rase și cele pe pante de cel puțin **35°**. Din tabel poți reveni direct la parcela de pe hartă.
- [**Statistici**](https://forestra.vercel.app/statistici.html) arată cum se distribuie volumul pe specii, județe și proprietari și în ce luni au fost semnate actele.

<p align="center">
  <a href="https://forestra.vercel.app/statistici.html"><img src="./assets/readme/statistici.jpg" width="800" alt="Pagina Statistici cu numărul de acte, volumul de lemn marcat și echivalentul în camioane"></a>
</p>

## Cifre din date

Cele **161.572 de APV-uri** din [analiza prezentată la ZebraHack](./Forestra_Prezentare_ZebraHack.pptx) însumează **25,7 milioane m³** de lemn marcat pentru 2026.

<p align="center">
  <img src="./assets/readme/cifre.svg" width="800" alt="Din 161.572 de APV-uri, 25.573 au un contur precis. Dintre ele, 54 ating zone cu regim strict.">
</p>

- **15,8% dintre acte** au un contur precis. Când știm doar ocolul silvic, nu putem stabili dacă parcela intră într-o arie protejată.
- **42% din volumul de lemn localizat** se află în arii protejate. Calculul include doar cele 25.573 de acte cu contur.

> [!IMPORTANT]
> Cele **54 de cazuri** care ating zone cu regim strict merită verificate. O suprapunere pe hartă nu dovedește că tăierea a avut loc sau că a fost ilegală.

## Tehnologii

| Componentă | Implementare |
| --- | --- |
| Interfață | HTML, CSS și JavaScript cu module ES. [Navigare comună](./scripts/common.js), temă deschisă sau închisă și interfață adaptată pentru telefon. |
| Cartografie | [MapLibre GL JS](https://maplibre.org/) combină [puncte și contururi GeoJSON](./scripts/harta.js) cu straturi vectoriale și imagini din satelit. |
| Vizualizare 3D | [Three.js](https://threejs.org/) construiește [relieful](./scripts/sector-bloc.js) și [simularea](./scripts/sector-scena.js) într-un strat personalizat al hărții. |
| Analiză | [Modulul de date](./scripts/date.js) reutilizează răspunsurile API. [Graficele și tabelele](./scripts/grafice.js) sunt construite direct în HTML și CSS. |

## Surse de date

- **ZebraHack Data API** furnizează APV-urile pseudonimizate din SUMAL, limitele ariilor protejate de la Ministerul Mediului, partizile oferite de Romsilva și un eșantion de trasee GPS.
- Harta de bază folosește **OpenFreeMap** și **OpenStreetMap**. Pentru fundalul din satelit am folosit **Sentinel-2 cloudless 2020** de la [EOX](https://s2maps.eu/).
- Altitudinile provin din **AWS Terrain Tiles**, în format Terrarium.
- Fotografia de pe pagina principală a aplicației provine de pe **Unsplash**.

Datele despre tăieri, licitații și transporturi se pot compara geografic. Ele nu permit urmărirea aceluiași lot de lemn de la parcelă la depozit.

## Pornire locală

Foresta rulează în browser, fără compilare sau instalare de pachete. Ai nevoie de internet și de un browser cu WebGL. Pentru date, setează `API_KEY` în `scripts/config.js` cu o cheie validă pentru ZebraHack Data API.

Din directorul care conține `index.html`, pornește un server static cu Python 3.

```bash
python3 -m http.server 5501 --bind 127.0.0.1
```

Deschide [Foresta pe calculatorul tău](http://127.0.0.1:5501/). Pe Windows poți înlocui `python3` cu `py -3`. Dacă folosești Node.js, rulează `npx serve .` și deschide adresa afișată în terminal.

**Înainte de publicare**, verifică dacă furnizorul permite expunerea cheii în browser.

## Echipa

Am construit Foresta la **ZebraHack 4.0**, pe 12 decembrie 2026, la Facultatea de Automatică și Calculatoare, POLITEHNICA București, pentru tema *Tăieri și zone protejate*.

<p align="center">
  <strong>MDS-A</strong><br>
  Alexandru Cujbă · Marius Gugoașă · Darius Andrei Galben
</p>

<p align="center">
  <a href="./Forestra_Prezentare_ZebraHack.pptx">Prezentarea proiectului (PPTX)</a> ·
  <a href="https://forestra.vercel.app/">forestra.vercel.app</a>
</p>

## Licență și credite

Codul Foresta este disponibil sub licența [PolyForm Noncommercial 1.0.0](./LICENSE). Poți folosi, modifica și distribui codul în **scopuri necomerciale**. Pentru utilizare comercială ai nevoie de acordul separat al titularilor drepturilor.

La redistribuire, include textul licenței sau adresa ei și păstrează integral mențiunea `Required Notice` din fișierul `LICENSE`.

Cele șase capturi provin din [versiunea Foresta publicată de Alexandru Cujbă](https://github.com/AlexandruCujba19/foresta) și sunt însoțite de [nota de atribuire](./assets/readme/NOTICE.txt). Pentru date, hărți și fotografii se aplică termenii furnizorilor.

Copyright © 2026 Alexandru Cujbă, Marius Gugoașă și Darius Andrei Galben

<p align="center">
  <a href="#sus"><img src="./assets/readme/foresta.jpg" width="800" alt="Foresta · Înapoi la început"></a>
</p>
