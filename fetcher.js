const cheerio = require('cheerio');

const DEFAULT_UA = 'PotatoBot/1.0 (+https://github.com/ZyadKhaled-ZK; educational scraper)';

class Fetcher {
  constructor(options = {}) {
    this.userAgent = options.userAgent || DEFAULT_UA;
    this.timeout = options.timeout || 10000;
    this.retries = options.retries || 2;
  }

  async fetch(url) {
    let lastError;
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent': this.userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
          },
          signal: AbortSignal.timeout(this.timeout),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`);
        }

        const html = await res.text();
        return {
          url,
          status: res.status,
          contentType: res.headers.get('content-type'),
          html,
          fetchedAt: new Date().toISOString(),
        };
      } catch (err) {
        lastError = err;
        console.warn(`  [fetch] Attempt ${attempt + 1} failed for ${url}: ${err.message}`);
        if (attempt < this.retries) {
          await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  }
}

module.exports = Fetcher;
