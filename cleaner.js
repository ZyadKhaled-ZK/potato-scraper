class Cleaner {
  cleanText(text) {
    if (typeof text !== 'string') return '';
    return text
      .replace(/[\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[^\S]+/g, ' ')
      .trim();
  }

  cleanPrice(text) {
    if (typeof text !== 'string') return null;
    const match = text.match(/[\d]+[.,]\d{2}/);
    return match ? parseFloat(match[0].replace(',', '.')) : null;
  }

  cleanNumber(text) {
    if (typeof text !== 'string') return null;
    const cleaned = text.replace(/[^\d.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }

  cleanRating(text) {
    if (typeof text !== 'string') return null;
    const wordMap = {
      'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
    };
    const lower = text.toLowerCase().trim();
    if (wordMap[lower] !== undefined) return wordMap[lower];
    const num = parseInt(lower);
    return isNaN(num) ? null : Math.min(5, Math.max(1, num));
  }

  cleanUrl(url, baseUrl) {
    if (!url) return null;
    try {
      return new URL(url, baseUrl).href;
    } catch {
      return null;
    }
  }

  cleanAvailability(text) {
    if (typeof text !== 'string') return null;
    const lower = text.toLowerCase().trim();
    if (lower.includes('in stock')) return 'in_stock';
    if (lower.includes('out of stock')) return 'out_of_stock';
    if (lower.includes('available')) return 'available';
    return text.trim();
  }

  cleanCategory(text) {
    return this.cleanText(text).toLowerCase().replace(/\s+/g, '-');
  }

  deduplicate(records, key) {
    const seen = new Set();
    return records.filter(r => {
      const val = r[key];
      if (seen.has(val)) return false;
      seen.add(val);
      return true;
    });
  }
}

module.exports = Cleaner;
