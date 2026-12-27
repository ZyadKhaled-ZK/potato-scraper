const { URL } = require('url');

class RobotsParser {
  constructor() {
    this.rules = new Map();
    this.cache = new Map();
  }

  async fetch(url, userAgent) {
    const parsed = new URL(url);
    const robotsUrl = `${parsed.protocol}//${parsed.host}/robots.txt`;

    // Rules are cached per origin: every lookup (fetch, isAllowed, getCrawlDelay)
    // uses parsed.origin as the key.
    if (this.cache.has(parsed.origin)) {
      return this.cache.get(parsed.origin);
    }

    try {
      const res = await fetch(robotsUrl, {
        headers: { 'User-Agent': userAgent },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        this.cache.set(parsed.origin, null);
        return null;
      }
      const text = await res.text();
      const rules = this.parse(text, userAgent);
      this.cache.set(parsed.origin, rules);
      return rules;
    } catch (err) {
      console.warn(`  [robots] Failed to fetch ${robotsUrl}: ${err.message}`);
      this.cache.set(parsed.origin, null);
      return null;
    }
  }

  parse(text, userAgent) {
    const lines = text.split('\n').map(l => l.trim());
    const agentSections = [];
    let current = null;

    for (const line of lines) {
      if (line.startsWith('#') || !line) continue;

      const colonIndex = line.indexOf(':');
      if (colonIndex === -1) continue;

      const key = line.slice(0, colonIndex).trim().toLowerCase();
      const value = line.slice(colonIndex + 1).trim();

      if (key === 'user-agent') {
        current = { agents: [value], disallow: [], allow: [], crawlDelay: null };
        agentSections.push(current);
      } else if (current) {
        if (key === 'disallow' && value) current.disallow.push(value);
        else if (key === 'allow' && value) current.allow.push(value);
        else if (key === 'crawl-delay') current.crawlDelay = parseFloat(value);
      }
    }

    let matched = null;
    for (const section of agentSections) {
      const matches = section.agents.some(a =>
        a === '*' || userAgent.toLowerCase().includes(a.toLowerCase())
      );
      if (matches) {
        if (!matched || section.agents.some(a => a !== '*')) {
          matched = section;
        }
      }
    }

    return matched;
  }

  isAllowed(url, userAgent) {
    const parsed = new URL(url);
    const rules = this.cache.get(parsed.origin);

    if (!rules) return true;

    const path = parsed.pathname + parsed.search;

    for (const allow of rules.allow) {
      if (path.startsWith(allow)) return true;
    }
    for (const disallow of rules.disallow) {
      if (path.startsWith(disallow)) return false;
    }

    return true;
  }

  getCrawlDelay(url, userAgent, defaultDelay) {
    const parsed = new URL(url);
    const rules = this.cache.get(parsed.origin);
    if (rules && rules.crawlDelay) {
      return rules.crawlDelay * 1000;
    }
    return defaultDelay;
  }
}

module.exports = RobotsParser;
