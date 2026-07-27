const cheerio = require('cheerio');

class Parser {
  parse(html) {
    return cheerio.load(html);
  }

  extractLinks($, baseUrl) {
    const links = [];
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;

      let absoluteUrl;
      try {
        absoluteUrl = new URL(href, baseUrl).href;
      } catch {
        return;
      }

      const text = $(el).text().trim();
      links.push({ url: absoluteUrl, text });
    });
    return links;
  }

  extractMetadata($) {
    return {
      title: $('title').text().trim() || '',
      description: $('meta[name="description"]').attr('content') || '',
      ogTitle: $('meta[property="og:title"]').attr('content') || '',
      ogDescription: $('meta[property="og:description"]').attr('content') || '',
      ogImage: $('meta[property="og:image"]').attr('content') || '',
    };
  }
}

module.exports = Parser;
