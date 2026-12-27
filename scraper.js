const fs = require('fs');
const path = require('path');
const RobotsParser = require('./robots');
const RateLimiter = require('./rate-limiter');
const Fetcher = require('./fetcher');
const Parser = require('./parser');
const Cleaner = require('./cleaner');

class Scraper {
  constructor(config = {}) {
    this.baseUrl = config.baseUrl;
    this.userAgent = config.userAgent || 'PotatoBot/1.0 (+https://github.com/ZyadKhaled-ZK; educational scraper)';
    this.delay = config.delay ?? 1500;
    this.maxPages = config.maxPages || 20;
    this.outputDir = config.outputDir || './output';

    this.robots = new RobotsParser();
    this.rateLimiter = new RateLimiter(this.delay);
    this.fetcher = new Fetcher({ userAgent: this.userAgent });
    this.parser = new Parser();
    this.cleaner = new Cleaner();

    this.visited = new Set();
    this.records = [];
    this.stats = { fetched: 0, skipped: 0, errors: 0, robotsBlocked: 0 };
  }

  async init() {
    console.log('\n[ PotatoBot/1.0 Web Scraper ]');
    console.log(`   Target:     ${this.baseUrl}`);
    console.log(`   User-Agent: ${this.userAgent}`);
    console.log(`   Delay:      ${this.delay}ms between requests`);
    console.log(`   Max pages:  ${this.maxPages}\n`);

    console.log('[*] Checking robots.txt...');
    await this.robots.fetch(this.baseUrl, this.userAgent);
    const rules = this.robots.cache.get(new URL(this.baseUrl).origin);
    if (rules) {
      console.log(`    rules: ${rules.disallow.length} disallow, ${rules.allow.length} allow`);
      if (rules.crawlDelay) console.log(`    crawl-delay: ${rules.crawlDelay}s`);
    } else {
      console.log('    no matching robots.txt rules - proceeding with defaults');
    }

    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  async scrapePage(url) {
    if (this.visited.has(url)) return null;
    if (this.visited.size >= this.maxPages) {
      console.log(`    reached max pages (${this.maxPages})`);
      return null;
    }

    if (!this.robots.isAllowed(url, this.userAgent)) {
      console.log(`    robots.txt blocks: ${url}`);
      this.stats.robotsBlocked++;
      return null;
    }

    const crawlDelay = this.robots.getCrawlDelay(url, this.userAgent, this.delay);
    this.rateLimiter.setDelay(crawlDelay);
    await this.rateLimiter.throttle();

    this.visited.add(url);
    console.log(`    [${this.visited.size}/${this.maxPages}] fetching ${url}`);

    try {
      const response = await this.fetcher.fetch(url);
      this.stats.fetched++;

      const $ = this.parser.parse(response.html);
      const record = this.extractRecord($, url);

      if (record) {
        this.records.push(record);
      }

      const links = this.parser
        .extractLinks($, url)
        .filter(l => l.url.startsWith(new URL(this.baseUrl).origin))
        .filter(l => !this.visited.has(l.url))
        .slice(0, 5);

      return { record, links, $ };
    } catch (err) {
      console.warn(`    error: ${err.message}`);
      this.stats.errors++;
      return null;
    }
  }

  // Optional hook for single-record pages. List-style scrapers (like BookScraper)
  // leave this returning null and collect their records from the parsed page instead.
  extractRecord($, url, metadata) {
    return null;
  }

  async scrape(startUrl) {
    await this.init();

    const queue = [startUrl || this.baseUrl];
    const queued = new Set(queue);

    while (queue.length > 0 && this.visited.size < this.maxPages) {
      const url = queue.shift();

      const result = await this.scrapePage(url);
      if (result && result.links) {
        for (const link of result.links) {
          if (!queued.has(link.url) && !this.visited.has(link.url)) {
            queued.add(link.url);
            queue.push(link.url);
          }
        }
      }
    }

    const file = this.save();
    this.printStats();
    return { records: this.records, file };
  }

  save() {
    const filename = `scraped-${Date.now()}.json`;
    const filepath = path.join(this.outputDir, filename);

    const output = {
      metadata: {
        source: this.baseUrl,
        scrapedAt: new Date().toISOString(),
        totalRecords: this.records.length,
        userAgent: this.userAgent,
        stats: this.stats,
      },
      records: this.records,
    };

    fs.writeFileSync(filepath, JSON.stringify(output, null, 2));
    console.log(`\n[saved] ${this.records.length} records -> ${filepath}`);
    return filepath;
  }

  printStats() {
    console.log('\n[stats]');
    console.log(`   fetched:          ${this.stats.fetched}`);
    console.log(`   skipped:          ${this.stats.skipped}`);
    console.log(`   errors:           ${this.stats.errors}`);
    console.log(`   robots blocked:   ${this.stats.robotsBlocked}`);
    console.log(`   records kept:     ${this.records.length}`);
    console.log(`   pages visited:    ${this.visited.size}`);
  }
}

module.exports = Scraper;
