<div align="center">
  <img src="docs/assets/banner.webp" alt="potato-scraper — a kraft-paper receipt banner: a dark terminal ticket showing a real 3-page run log next to the title potato-scraper, a short description and four feature chips" width="100%">
</div>

<h1 align="center">potato-scraper</h1>

<p align="center">
  <b>A small, polite web scraper in Node.js: it reads robots.txt, waits between requests, retries failed fetches and writes clean JSON. The bundled demo collects book records from <a href="http://books.toscrape.com/">books.toscrape.com</a>, a site built for scraping practice.</b>
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%E2%89%A518-3c873a?style=flat-square&logo=node.js&logoColor=white">
  <img alt="Cheerio" src="https://img.shields.io/badge/HTML%20parsing-Cheerio-b64e17?style=flat-square">
  <img alt="Tests" src="https://img.shields.io/badge/tests-9%20passing-4f6b2a?style=flat-square">
  <a href="https://github.com/ZyadKhaled-ZK/potato-scraper/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ZyadKhaled-ZK/potato-scraper/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="No API keys" src="https://img.shields.io/badge/API%20keys-none-2a1c12?style=flat-square">
  <img alt="Educational use" src="https://img.shields.io/badge/use-educational%20%C2%B7%20sandbox%20sites-9a4415?style=flat-square">
</p>

---

```console
$ node scrape.js --pages=3 --delay=300
[ PotatoBot/1.0 Web Scraper ]
   Target:     http://books.toscrape.com/
   Max pages:  3

--- Page 1 ---
    [1/3] fetching http://books.toscrape.com/
    extracted 20 books from this page
--- Page 2 ---
    [2/3] fetching http://books.toscrape.com/catalogue/page-2.html
    extracted 20 books from this page
--- Page 3 ---
    [3/3] fetching http://books.toscrape.com/catalogue/page-3.html
    extracted 20 books from this page

[i] Deduplication: 60 -> 60 unique records
[saved] 60 records -> output\scraped-1798400333000.json

[stats]
   fetched:          3
   errors:           0
   robots blocked:   0
   records kept:     60
```

## Table of Contents

- [Screens](#screens)
- [What it does](#what-it-does)
- [How it is built](#how-it-is-built)
- [Quick Start](#quick-start)
- [CLI options](#cli-options)
- [Output format](#output-format)
- [Testing & Verification](#testing--verification)
- [Honest Limits](#honest-limits)
- [Roadmap](#roadmap)
- [Author](#author)

## Screens

The images below were rendered from **real output of this repository**: the console transcript from `node scrape.js --pages=3 --delay=300 --out=./output` on Windows with Node 24, and a table and JSON excerpt built from the resulting `output/scraped-*.json` file. They are HTML panels around the actual text, not mock-ups of a fake run.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/run-console.webp"><img src="docs/screenshots/run-console.webp" alt="Console transcript of a 3-page run: 3 pages fetched, 60 records, 0 errors, next to the first record of the real JSON output"></a><br>
      <sub><b>Run console + first JSON record</b> — 3 pages, 20 books per page, 0 errors.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/records-table.webp"><img src="docs/screenshots/records-table.webp" alt="Ledger table with the first 12 scraped books: title, GBP price, star rating, in_stock availability and page path"></a><br>
      <sub><b>Records 01–12</b> — titles, prices, ratings, stock and page paths from the JSON file.</sub>
    </td>
  </tr>
</table>

## What it does

- **robots.txt first** — before fetching a page the crawler loads the site's `robots.txt`, matches the group for its User-Agent (falling back to `*`), and checks `Allow` / `Disallow` rules. Blocked paths are skipped and counted under `robotsBlocked`.
- **Crawl-delay aware** — a `Crawl-delay` directive for the matched group overrides the configured delay. Requests are throttled through one `RateLimiter` so they are spaced at least `delay` ms apart.
- **Identifies itself** — every request carries `User-Agent: PotatoBot/1.0 (+https://github.com/ZyadKhaled-ZK; educational scraper)`.
- **Retries with backoff** — `Fetcher` retries failed requests twice with 1 s / 2 s waits and a 10 s timeout per attempt.
- **Tolerant extraction** — prices are parsed from text (`£51.77` → `51.77`), star ratings from CSS class words (`Three` → `3`), availability normalised (`In stock` → `in_stock`), relative links resolved against the current page URL, whitespace collapsed, and duplicate titles dropped.
- **Structured output** — one JSON file per run with a `metadata` header (source, timestamp, record count, user agent, stats) and a `records` array.
- **Pagination** — the demo follows the `li.next a` link until there is no next page or `--pages` / `--all` limit is reached.

## How it is built

```text
potato-scraper/
├── scrape.js          demo: BookScraper (selectors, pagination, CLI flags)
├── scraper.js         generic Scraper: init, robots check, throttle, fetch, save, stats
├── robots.js          robots.txt parser + per-origin rule cache
├── rate-limiter.js    minimum spacing between requests
├── fetcher.js         fetch() wrapper with User-Agent, timeout, retries
├── parser.js          Cheerio loader, link and metadata helpers
├── cleaner.js         text, price, rating, availability, URL and dedupe helpers
├── tests/unit.test.js node:test suite (9 tests, no network)
├── docs/              banner.webp and screenshots used in this README
└── .github/workflows/ci.yml   npm ci && npm test on push / PR
```

Request flow for one page:

```text
scrapePage(url)
  ├─ visited? / max pages reached?  ──► stop this branch
  ├─ robots.isAllowed(url, ua)?     ──► false: count as robotsBlocked, skip
  ├─ rateLimiter.throttle()         ──► honours Crawl-delay if present
  ├─ fetcher.fetch(url)             ──► retries, User-Agent, 10 s timeout
  ├─ parser.parse(html)             ──► Cheerio $
  └─ extractRecord / extractAllBooks ──► records[]  ──► dedupe ──► save() JSON
```

To scrape another list-style site, subclass `Scraper`, pass `baseUrl` / `delay` / `maxPages` and implement your own `extractAllBooks($, url)` + pagination loop, the same way `BookScraper` does in `scrape.js`.

## Quick Start

Requires **Node.js 18 or newer** (uses the built-in `fetch` and `AbortSignal.timeout`).

```bash
git clone https://github.com/ZyadKhaled-ZK/potato-scraper.git
cd potato-scraper
npm install
node scrape.js --pages=3 --delay=300
```

Or via npm scripts:

```bash
npm run scrape        # default: up to 20 pages, 1500 ms delay
npm run scrape:all    # --all: up to 50 pages
npm test
```

The run prints progress and stats and writes `output/scraped-<timestamp>.json`. `output/` and `node_modules/` are git-ignored.

## CLI options

| Flag | Default | Meaning |
|------|---------|---------|
| `--pages=N` | `20` | Stop after N pages (minimum 1). |
| `--all` | off | Raise the limit to 50 pages (the whole demo catalogue). |
| `--delay=MS` | `1500` | Minimum milliseconds between requests. A `Crawl-delay` from robots.txt overrides it. |
| `--out=DIR` | `./output` | Folder where the JSON file is written. |

## Output format

```json
{
  "metadata": {
    "source": "http://books.toscrape.com/",
    "scrapedAt": "2026-12-27T19:38:53.000Z",
    "totalRecords": 60,
    "userAgent": "PotatoBot/1.0 (+https://github.com/ZyadKhaled-ZK; educational scraper)",
    "stats": { "fetched": 3, "skipped": 0, "errors": 0, "robotsBlocked": 0 }
  },
  "records": [
    {
      "title": "A Light in the Attic",
      "price": 51.77,
      "price_currency": "£",
      "rating": 3,
      "rating_word": "Three",
      "availability": "in_stock",
      "image_url": "http://books.toscrape.com/media/cache/2c/da/2cdad67c44b002e7ead0cc35693c0e8b.jpg",
      "page_url": "http://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html",
      "scraped_at": "2026-12-27T19:38:52.220Z"
    }
  ]
}
```

## Testing & Verification

**Automated:** `npm test` runs 9 `node:test` tests against a local Cheerio fixture and the `Cleaner` / `Parser` / `RobotsParser` classes — no network access required. They cover price and rating parsing, availability normalisation, relative URL resolution, deduplication, metadata and link extraction, robots rule matching (including `Allow` over `Disallow` and User-Agent group priority) and a full `extractAllBooks` pass on a saved `product_pod` fragment. The same command runs in GitHub Actions (`ci.yml`) on Node 20.

**Live run (recorded for the screenshots):**

```text
node scrape.js --pages=3 --delay=300 --out=./output
→ fetched 3 pages, extracted 20 books each, 60 unique records, 0 errors
→ availability: 60/60 in_stock · ratings 1–5 all present · prices 12.84–57.31
```

**Not covered:** the real network path (`robots.fetch` + `fetcher.fetch`) is exercised only by manual runs like the one above; there is no HTTP-mocked integration test and no linter.

## Honest Limits

- **Demo site only** — the selectors target `books.toscrape.com`'s markup. Other sites need their own extraction subclass; there is no config-driven selector schema.
- **Books-only schema** — `BookScraper` outputs book fields; the generic `Scraper` only provides the fetch/robots/rate-limit/save plumbing.
- **robots.txt support is simple** — it handles `User-agent`, `Disallow`, `Allow` and `Crawl-delay` with prefix matching (`path.startsWith(rule)`), checks `Allow` before `Disallow`, and does not implement wildcards (`*`, `$`) or longest-match precedence. It also does not honour `Sitemap`.
- **No robots.txt means allowed** — if `robots.txt` is missing (HTTP error) or cannot be fetched, the crawler proceeds with default delay instead of refusing; that is a deliberate convenience for sandbox sites, not strict policy.
- **No `Retry-After` handling** — 429/503 responses are retried with fixed backoff, not the server's suggested delay.
- **In-memory buffer** — records accumulate in memory and are written once at the end; a crash mid-run loses that run's records (there is no checkpoint/resume).
- **No concurrency** — pages are fetched strictly one at a time; correct for politeness, slow for large sites.
- **`robots.js` was fixed in this revision** — earlier commits cached rules under the `robots.txt` URL while lookups used the origin, so cached rules were silently never applied. The cache key is now the origin everywhere and the unit test covers the lookup.
- **Rate limit / legal use** — respect each site's terms and `robots.txt`; the default target is a site explicitly provided for scraping practice.

## Roadmap

- [ ] Add mocked-HTTP integration tests for `Fetcher` retries and `robots.fetch`.
- [ ] Support `*` / `$` wildcards and longest-match in robots rules.
- [ ] CSV export alongside JSON.
- [ ] Checkpoint/resume for longer runs.
- [ ] Optional `--max-records` guard.
- [ ] Config-driven selector mode so new list sites do not need a subclass.

## Author

**Zyad Khaled** — [@ZyadKhaled-ZK](https://github.com/ZyadKhaled-ZK) · [LinkedIn](https://linkedin.com/in/zyadkhaled) · [zyadxtmore@gmail.com](mailto:zyadxtmore@gmail.com)

A small Node.js exercise in polite crawling: check the rules, wait your turn, retry gracefully, and leave clean data behind.
