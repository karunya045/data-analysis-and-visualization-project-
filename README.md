# Telangana Tourism Data Analysis and Interactive Dashboard

B.Tech Data Analysis and Visualization project. A working website that analyses Telangana tourism data
(2024 and 2025, 12 districts, 24 months, 288 data rows), compares domestic and foreign visits, ranks districts,
shows trends, and lets people explore 43 tourist places on a Geoapify map.

No packages to install. It needs only **Node.js 18 or newer** (https://nodejs.org).

## Run it in VS Code

1. Unzip the project and choose **File > Open Folder** in VS Code, then select the `telangana-tourism` folder.
2. Open the terminal: **Terminal > New Terminal**.
3. Start the server:

   ```bash
   npm start
   ```
4. Open **http://localhost:3000** in your browser.

You can also press **F5** (Run and Debug) or **Terminal > Run Build Task** to start it.
While editing, `npm run dev` restarts the server whenever a file changes.
Press **Ctrl+C** in the terminal to stop.

## Turn on the Geoapify map (free)

The site works without a key, but the map shows only markers on a grid. To get real map tiles and road routes:

1. Create a free account at https://myprojects.geoapify.com and create a project.
2. Copy the project's **API key**.
3. In the project folder, copy `.env.example` to a new file called `.env` and paste the key:

   ```
   GEOAPIFY_API_KEY=paste_your_key_here
   ```
4. Stop the server (Ctrl+C) and run `npm start` again.

The key is read by the server and given to the browser, so it is visible in the page. On the Geoapify
dashboard, restrict the key to your own domain or `localhost` if you publish the site.

## Pages

| Page | Address | What it shows |
|---|---|---|
| Dashboard Overview | `#/dashboard` | KPI cards, monthly footfall, domestic vs foreign, top districts, mini map, featured place, findings |
| Tourism Analytics | `#/analytics` | Four tabs: visitors, revenue, districts (heatmap and table), hotels and demand |
| Interactive Tourism Map | `#/map` | Search and filter 43 places, place panel, district bubbles, road routes (needs key) |
| District Explorer | `#/districts` | Ranked cards or table; each district has its own page |
| Tourist Destinations | `#/destinations` | Searchable gallery with history and directions |
| Trends and Insights | `#/trends` | Timeline, seasonality, year-on-year change, district growth, written findings |
| Reports | `#/reports` | Summary, tables, data-quality checks, CSV downloads, print or save as PDF |
| About the Project | `#/about` | Problem, users, method, data, limits |

The year and region filters at the top apply to every page.

## Project layout

```
server.js                  Node server: static files and the /api routes
backend/analytics.js       Every number on the site is computed here
backend/data/raw/          Your cleaned CSV files (inputs)
backend/data/*.json        Built data: records, districts, trends, quality, places
scripts/build-data.js      Rebuilds the JSON from the CSV files
scripts/check-data.js      npm test: data and API checks
scripts/list-missing-images.js   npm run images
public/index.html          Page shell
public/css/styles.css      All styling
public/js/main.js          Sidebar, filters and router
public/js/charts.js        D3 charts (line, bar, donut, heatmap, scatter)
public/js/map.js           Geoapify tile map engine
public/js/pages/*.js       One file per page
public/images/places/      Put place photos here
```

## Commands

| Command | What it does |
|---|---|
| `npm start` | Run the site on port 3000 |
| `npm run dev` | Same, restarting when files change |
| `npm run build-data` | Rebuild the JSON from `backend/data/raw/*.csv` |
| `npm test` | Check the data and run every analytics function for every filter |
| `npm run images` | List place photos that are still missing |
| `npm run photos` | Download place photos from Wikipedia (needs internet) |

## Add photos

The quick way: with internet on, run `npm run photos`. It downloads a lead photo for each place from Wikipedia into
`public/images/places/` and writes `CREDITS.md` with a link to each photo's licence and author. Check the licences and
credit the photographers in your report. Run it again to retry places that failed; existing photos are never overwritten.

Or add your own:

Save a photo as `public/images/places/<place-id>.jpg` (for example `charminar.jpg`, `golconda-fort.jpg`).
Run `npm run images` for the full list of 43 names. Places without a photo show an illustrated card.
Use photos you took or that carry a licence allowing reuse, and credit them in your report.

## Update the data

Replace the CSV files in `backend/data/raw/` with new cleaned files that have the same columns, then run
`npm run build-data` and `npm test`. The district-by-month file (`telangana_tourism_2024_2025.csv`) is the
source of truth; the build stops with a message if a row does not add up.

## API

All routes are GET and accept `?year=all|2024|2025&region=all|central|eastern|southern|northern`.

`/api/summary` `/api/trends` `/api/districts` `/api/districts/<slug>` `/api/themes` `/api/regions`
`/api/categories` `/api/heatmap` `/api/scatter` `/api/insights` `/api/report` `/api/places` `/api/meta`
`/api/quality` `/api/config` `/api/export/monthly.csv` `/api/export/districts.csv` `/api/export/records.csv`

## Notes on the data

- Visit figures are per district, not per site.
- Revenue is the dataset's estimate in lakhs of rupees (100 lakhs = 1 crore).
- `web_app_place_comparisons.csv` uses a scale about 1.9 times the district file. The district ranking is the
  same. The site uses the district file because it adds up exactly to the monthly file.
- Place coordinates are approximate (landmarks within about 1 km, others within a few km).
- Map data: © OpenStreetMap contributors, tiles by Geoapify.
