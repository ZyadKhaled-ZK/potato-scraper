const Scraper = require('./scraper');

class BookScraper extends Scraper {
  constructor(config = {}) {
    super({
      baseUrl: 'http://books.toscrape.com/',
      delay: 1500,
      maxPages: 20,
      outputDir: './output',
      ...config,
    });
  }

  extractAllBooks($, url) {
    const books = [];
    $('article.product_pod').each((_, el) => {
      const $book = $(el);

      const title = $book.find('h3 a').attr('title') || $book.find('h3 a').text().trim();
      if (!title) return;

      const priceText = $book.find('.price_color').text().trim();
      const price = this.cleaner.cleanPrice(priceText);

      const ratingWord = $book.find('p.star-rating').attr('class')?.replace('star-rating', '').trim() || '';
      const rating = this.cleaner.cleanRating(ratingWord);

      const availabilityText = $book.find('.availability').text().trim();
      const availability = this.cleaner.cleanAvailability(availabilityText);

      const imageRelative = $book.find('img').attr('src') || '';
      const image_url = this.cleaner.cleanUrl(imageRelative, url);

      const linkRelative = $book.find('h3 a').attr('href') || '';
      const page_url = this.cleaner.cleanUrl(linkRelative, url);

      books.push({
        title: this.cleaner.cleanText(title),
        price,
        price_currency: '\u00A3',
        rating,
        rating_word: ratingWord,
        availability,
        image_url,
        page_url,
        scraped_at: new Date().toISOString(),
      });
    });
    return books;
  }

  async scrape(startUrl) {
    await this.init();
    console.log('[*] Starting book scrape...\n');

    let currentUrl = startUrl || this.baseUrl;
    let page = 1;

    while (currentUrl && this.visited.size < this.maxPages) {
      console.log(`\n--- Page ${page} ---`);
      const result = await this.scrapePage(currentUrl);

      if (result && result.$) {
        const books = this.extractAllBooks(result.$, currentUrl);
        console.log(`    extracted ${books.length} books from this page`);
        this.records.push(...books);

        const nextHref = result.$('li.next a').attr('href');
        if (nextHref) {
          try {
            currentUrl = new URL(nextHref, currentUrl).href;
          } catch {
            currentUrl = null;
          }
        } else {
          currentUrl = null;
        }
        page++;
      } else {
        currentUrl = null;
      }
    }

    const deduplicated = this.cleaner.deduplicate(this.records, 'title');
    console.log(`\n[i] Deduplication: ${this.records.length} -> ${deduplicated.length} unique records`);
    this.records = deduplicated;

    const file = this.save();
    this.printStats();
    return { records: this.records, file };
  }
}

function parseArgs(argv) {
  const options = {};
  for (const arg of argv) {
    if (arg === '--all') options.maxPages = 50;
    const pages = arg.match(/^--pages=(\d+)$/);
    if (pages) options.maxPages = Math.max(1, parseInt(pages[1], 10));
    const delay = arg.match(/^--delay=(\d+)$/);
    if (delay) options.delay = Math.max(0, parseInt(delay[1], 10));
    const out = arg.match(/^--out=(.+)$/);
    if (out) options.outputDir = out[1];
  }
  return options;
}

if (require.main === module) {
  const scraper = new BookScraper(parseArgs(process.argv.slice(2)));
  scraper.scrape().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}

module.exports = BookScraper;
