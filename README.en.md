<a name="top"></a>

<h1 align="center">
  <img src="./assets/images/favicon.svg" width="32" height="32" alt="">
  Foresta
</h1>

<p align="center">
  <strong>Where is timber harvesting planned in Romania in 2026?</strong><br>
  Explore the national map, then zoom in to a single forest plot in 3D.
</p>

<p align="center">
  <a href="https://forestra.vercel.app/"><img src="./assets/readme/demo-en.svg" alt="Live demo on forestra.vercel.app" height="42"></a>
  <a href="./Forestra_Prezentare_ZebraHack.pptx"><img src="./assets/readme/slides.svg" alt="Download the team’s PowerPoint slides in Romanian" height="42"></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#key-figures">Key figures</a> ·
  <a href="#technology">Technology</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#team">Team</a> ·
  <a href="#licence-and-credits">Licence</a>
</p>

A map marker can sit outside a national park while part of the plot extends inside it. **Foresta** shows the plot boundary and how much of its area falls within a national park, a Natura 2000 site, a virgin forest or a UNESCO-listed beech forest.

> **Română** · Aplicația și prezentarea sunt în limba română. [Citește documentația în română →](./README.md)

<p align="center">
  <a href="https://forestra.vercel.app/"><img src="./assets/readme/acasa.jpg" width="800" alt="The Foresta home page with navigation over a misty forest"></a>
</p>

## Features

### 01 · Interactive map

The [map](https://forestra.vercel.app/harta.html) shows **25,573 timber assessment records** (*acte de punere în valoare*, or **APVs**) with precise boundaries. Filter by species, volume or harvest type. Select a marker to see the plot, the number of trees marked and the protected areas it overlaps. Under *Mai multe filtre*, select *Satelit* for satellite imagery.

<p align="center">🔴 Strict protection &nbsp; 🟡 Conditional use &nbsp; ⚪ Outside protected areas</p>

<p align="center">
  <a href="https://forestra.vercel.app/harta.html"><img src="./assets/readme/harta.jpg" width="800" alt="Map of Romania showing 25,573 precisely located APV records and protected-area filters"></a>
</p>

<details>
<summary><strong>What does the percentage on a record mean?</strong></summary>

Under *Zone protejate atinse*, each percentage shows the share of the **plot’s area** inside a protected site. In the diagram, the orange marker falls outside the green area, yet the hatched part of the plot lies inside it.

![A map marker, the plot boundary overlapping a protected area and a 3D terrain model](./assets/readme/traseu.svg)

Copy the page URL to share the selected record with someone else.

</details>

### 02 · Pressure by county

The [county map](https://forestra.vercel.app/sector.html) colours each county by its **pressure score from 0 to 100**. Choose a county to explore the protected sites with the highest marked timber volumes, nearby GPS tracks and depots.

<p align="center">
  <a href="https://forestra.vercel.app/sector.html"><img src="./assets/readme/judete.jpg" width="800" alt="Three pressure levels across Romania’s counties and a ranking of the five highest scores"></a>
</p>

<details>
<summary><strong>How is the score calculated?</strong></summary>

The experimental score is a weighted average of three percentages for each county.

| Weight | Measure |
| ---: | --- |
| **60%** | Share of precisely located timber volume within protected areas |
| **25%** | Share of timber volume offered at auction from lots that overlap protected areas |
| **15%** | Share of GPS tracks starting at a harvest site that cross a protected area |

A missing component leaves the score unknown. The distribution of available scores sets the thresholds for low, medium and high pressure.

[Score calculation](./scripts/analiza.js) · [County classification](./scripts/presiune.js)

</details>

### 03 · Real terrain in 3D

Select a site in a county or choose *Vezi zona și sectorul în 3D* on an APV record. Foresta builds a **12 × 12 km** model from elevation data. In this example from Suceava, the terrain rises from **595 m** to **1,687 m** and 25 tracks from the GPS sample cross the area.

<p align="center">
  <img src="./assets/readme/relief.jpg" width="800" alt="Suceava terrain model with a marker on the selected site and the elevation range">
</p>

<p align="center">
  <a href="https://forestra.vercel.app/sector.html?nivel=bloc&amp;lon=24.9&amp;lat=45.38&amp;judet=Arge%C8%99"><strong>Explore another site in the Făgăraș Mountains →</strong></a>
</p>

### 04 · Forest simulation

The **3,200 m³** marked in the Suceava example would fill **128 truckloads** at 25 m³ each. Select *Intră în sector* and switch between the overview (*Tot sectorul*), the first truck (*Primul camion*) and its destination (*Depozitul 1*).

<p align="center">
  <img src="./assets/readme/sector.jpg" width="800" alt="Four colour-coded trucks on forest roads and counters showing simulated deliveries to depots">
</p>

> [!NOTE]
> The marked volume comes from the data. Nearby GPS tracks help orient the depots when available. Tree felling, truck journeys and deliveries in the scene are **simulated**.

### 05 · Protected areas, signals and statistics

- [**Arii protejate**](https://forestra.vercel.app/arii.html) summarises restrictions and compares timber volumes across types of protected areas.
- [**Semnale**](https://forestra.vercel.app/semnale.html) highlights cases worth checking, including clear-cuts and harvests on slopes of at least **35°**. The table links directly to the map.
- [**Statistici**](https://forestra.vercel.app/statistici.html) breaks down volume by species, county and ownership, and shows when the records were signed.

<p align="center">
  <a href="https://forestra.vercel.app/statistici.html"><img src="./assets/readme/statistici.jpg" width="800" alt="The statistics page with record count, marked timber volume and equivalent truckloads"></a>
</p>

## Key figures

The [analysis presented at ZebraHack](./Forestra_Prezentare_ZebraHack.pptx) covers **161,572 records** and **25.7 million m³** of timber marked for harvesting in 2026.

<p align="center">
  <img src="./assets/readme/figures.svg" width="800" alt="Of 161,572 records, 25,573 have precise boundaries. 54 of these touch strictly protected sites.">
</p>

- **15.8% of records** have precise boundaries. Knowing only the forestry district is insufficient to identify an overlap.
- **42% of precisely located timber volume** falls inside protected areas. This percentage covers only the timber in those 25,573 records.

> [!IMPORTANT]
> The **54 cases** that touch strictly protected sites warrant a closer look. A map overlap does not establish that a harvest took place or that it was unlawful.

## Technology

| Component | Implementation |
| --- | --- |
| Interface | HTML, CSS and JavaScript ES modules across six responsive pages with [shared navigation](./scripts/common.js) and light and dark themes. |
| Mapping | [MapLibre GL JS](https://maplibre.org/) renders [GeoJSON points and boundaries](./scripts/harta.js), vector tiles and satellite imagery. |
| 3D | [Three.js](https://threejs.org/) renders the [terrain](./scripts/sector-bloc.js) and [forest simulation](./scripts/sector-scena.js) in a custom map layer. |
| Analysis | The [data module](./scripts/date.js) caches API responses. The [charts and tables](./scripts/grafice.js) use HTML and CSS. |

## Data sources

- **ZebraHack Data API** supplies pseudonymised SUMAL records, protected area boundaries from Romania’s Ministry of Environment, timber lots offered by Romsilva and a sample of GPS tracks.
- **OpenFreeMap** and **OpenStreetMap** supply the base map. The satellite layer uses **Sentinel-2 cloudless 2020** from [EOX](https://s2maps.eu/).
- **AWS Terrain Tiles** in Terrarium format supply elevation data.
- **Unsplash** supplies the photograph on the application’s home page.

Harvest records, auctions and GPS tracks can be compared by location. These sources cannot trace a specific load from a plot to a depot.

## Run locally

Foresta runs in the browser without a build step or package installation. Use a browser with WebGL and internet access. To load data, set `API_KEY` in `scripts/config.js` to a valid ZebraHack Data API key.

Start a static server with Python 3 from the directory containing `index.html`.

```bash
python3 -m http.server 5501 --bind 127.0.0.1
```

Open [Foresta locally](http://127.0.0.1:5501/). On Windows, you can replace `python3` with `py -3`. With Node.js, run `npx serve .` and open the URL printed in the terminal.

**Before publishing**, confirm that the provider permits exposing the key in the browser.

## Team

We built Foresta for the *Tăieri și zone protejate* challenge at **ZebraHack 4.0**, hosted by the Faculty of Automatic Control and Computer Science, POLITEHNICA Bucharest, on 12 December 2026.

<p align="center">
  <strong>MDS-A</strong><br>
  Alexandru Cujbă · Marius Gugoașă · Darius Andrei Galben
</p>

<p align="center">
  <a href="./Forestra_Prezentare_ZebraHack.pptx">Project slides (PPTX, Romanian)</a> ·
  <a href="https://forestra.vercel.app/">forestra.vercel.app</a>
</p>

## Licence and credits

Foresta’s code is available under the [PolyForm Noncommercial License 1.0.0](./LICENSE). You may use, modify and distribute the code for **noncommercial purposes**. Commercial use requires separate permission from the rights holders.

When redistributing the code, include the licence text or its URL and retain the complete `Required Notice` line from the `LICENSE` file.

The six screenshots come from [Alexandru Cujbă’s Foresta repository](https://github.com/AlexandruCujba19/foresta). See the [attribution notice](./assets/readme/NOTICE.txt). The data, maps and photographs remain subject to their providers’ terms.

Copyright © 2026 Alexandru Cujbă, Marius Gugoașă and Darius Andrei Galben

<p align="center">
  <a href="#top"><img src="./assets/readme/foresta.jpg" width="800" alt="Foresta · Back to the top"></a>
</p>
