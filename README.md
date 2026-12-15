# Mockly · School mock examination analysis

Mockly is a school-based mock examination app with a React dashboard, student register, score master sheet, performance analysis, printable report cards, and school settings. Student and score data are stored in SQLite at `data/mockly.sqlite`.

## Run locally

```sh
npm install
npm run dev
```

The web app is served by Vite at `http://localhost:5173`, with the API on port `3001`. To use another database file, set `DATABASE_PATH`; to change the API port, set `PORT`.

The score sheet covers English, Math, Science, Social Studies, Dangme, RME, Career Tech, French, Computing, and Creative Arts and Design. Grades follow the WAEC 1–9 score bands (80–100 = 1 through 0–39 = 9). The aggregate sums the grades for English, Math, Science, and Social Studies plus the two lowest grade numbers among the remaining subjects. A report aggregate is shown once all six required marks are entered.

## Production build

```sh
npm run build
NODE_ENV=production npm start
```

Run the grading and aggregate checks with `npm test`.

Open a student report card and select **Print / save PDF** to print it or save it as a PDF from the browser.