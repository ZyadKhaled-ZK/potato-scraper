const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('cheerio');

const Cleaner = require('../cleaner');
const Parser = require('../parser');
const RobotsParser = require('../robots');
const BookScraper = require('../scrape');

test('Cleaner.cleanPrice reads the first decimal number', () => {
  const c = new Cleaner();
  assert.equal(c.cleanPrice('\u00A351.77'), 51.77);
  assert.equal(c.cleanPrice('12,50 EUR'), 12.5);
  assert.equal(c.cleanPrice('free'), null);
  assert.equal(c.cleanPrice(null), null);
});

test('Cleaner.cleanRating maps star words and numbers to 1..5', () => {
  const c = new Cleaner();
  assert.equal(c.cleanRating('Three'), 3);
  assert.equal(c.cleanRating('five'), 5);
  assert.equal(c.cleanRating('0'), 1);
  assert.equal(c.cleanRating('9'), 5);
  assert.equal(c.cleanRating('unrated'), null);
});

test('Cleaner.cleanAvailability normalises stock text', () => {
  const c = new Cleaner();
  assert.equal(c.cleanAvailability('In stock'), 'in_stock');
  assert.equal(c.cleanAvailability('Out of stock'), 'out_of_stock');
});

test('Cleaner.cleanUrl resolves relative links against the page url', () => {
  const c = new Cleaner();
  assert.equal(
    c.cleanUrl('../media/cache/a.jpg', 'http://books.toscrape.com/catalogue/page-2.html'),
    'http://books.toscrape.com/media/cache/a.jpg'
  );
  assert.equal(c.cleanUrl('', 'http://books.toscrape.com/'), null);
});

test('Cleaner.deduplicate keeps the first record for a key', () => {
  const c = new Cleaner();
  const rows = [{ title: 'A', price: 1 }, { title: 'B', price: 2 }, { title: 'A', price: 3 }];
  assert.deepEqual(c.deduplicate(rows, 'title'), [{ title: 'A', price: 1 }, { title: 'B', price: 2 }]);
});

test('Parser extracts metadata and absolute links', () => {
  const $ = cheerio.load(`
    <html><head><title>Books</title>
    <meta name="description" content="A catalogue">
    <meta property="og:title" content="OG Books">
    </head><body>
    <a href="catalogue/page-2.html">next</a>
    <a href="http://example.com/x">external</a>
    </body></html>`);
  const parser = new Parser();
  const meta = parser.extractMetadata($);
  assert.equal(meta.title, 'Books');
  assert.equal(meta.description, 'A catalogue');
  assert.equal(meta.ogTitle, 'OG Books');

  const links = parser.extractLinks($, 'http://books.toscrape.com/index.html');
  assert.equal(links[0].url, 'http://books.toscrape.com/catalogue/page-2.html');
  assert.equal(links[1].url, 'http://example.com/x');
});

test('RobotsParser resolves rules by origin, allows and blocks paths', () => {
  const robots = new RobotsParser();
  const rules = robots.parse(
    ['User-agent: *', 'Disallow: /private/', 'Allow: /private/open', 'Crawl-delay: 3'].join('\n'),
    'PotatoBot/1.0'
  );
  assert.equal(rules.crawlDelay, 3);
  assert.equal(rules.disallow.length, 1);

  robots.cache.set('http://example.com', rules);
  assert.equal(robots.isAllowed('http://example.com/books', 'PotatoBot/1.0'), true);
  assert.equal(robots.isAllowed('http://example.com/private/secret', 'PotatoBot/1.0'), false);
  assert.equal(robots.isAllowed('http://example.com/private/open/page', 'PotatoBot/1.0'), true);
  assert.equal(robots.getCrawlDelay('http://example.com/books', 'PotatoBot/1.0', 1500), 3000);
});

test('RobotsParser prefers a specific user-agent group over *', () => {
  const robots = new RobotsParser();
  const text = [
    'User-agent: *', 'Disallow: /',
    'User-agent: PotatoBot', 'Disallow: /tmp/',
  ].join('\n');
  const rules = robots.parse(text, 'PotatoBot/1.0');
  assert.deepEqual(rules.disallow, ['/tmp/']);
});

test('BookScraper.extractAllBooks cleans a real product_pod fragment', () => {
  const scraper = new BookScraper();
  const $ = cheerio.load(`
    <article class="product_pod">
      <div class="image_container"><a href="catalogue/a-light-in-the-attic_1000/index.html">
        <img src="media/cache/2c/da/2cda.jpg" alt="A Light in the Attic"></a></div>
      <p class="star-rating Three"><i class="icon-star"></i></p>
      <h3><a href="catalogue/a-light-in-the-attic_1000/index.html" title="A Light in the Attic">A Light in the ...</a></h3>
      <p class="price_color">\u00A351.77</p>
      <p class="instock availability"><i class="icon-ok"></i> In stock</p>
    </article>`);

  const books = scraper.extractAllBooks($, 'http://books.toscrape.com/');
  assert.equal(books.length, 1);
  const book = books[0];
  assert.equal(book.title, 'A Light in the Attic');
  assert.equal(book.price, 51.77);
  assert.equal(book.price_currency, '\u00A3');
  assert.equal(book.rating, 3);
  assert.equal(book.rating_word, 'Three');
  assert.equal(book.availability, 'in_stock');
  assert.equal(book.image_url, 'http://books.toscrape.com/media/cache/2c/da/2cda.jpg');
  assert.equal(book.page_url, 'http://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html');
  assert.match(book.scraped_at, /^\d{4}-\d{2}-\d{2}T/);
});
