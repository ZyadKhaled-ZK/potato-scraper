class RateLimiter {
  constructor(delayMs = 1000) {
    this.delayMs = delayMs;
    this.lastRequest = 0;
    this.queue = [];
    this.running = false;
  }

  async throttle() {
    const now = Date.now();
    const elapsed = now - this.lastRequest;
    if (elapsed < this.delayMs) {
      await new Promise(resolve => setTimeout(resolve, this.delayMs - elapsed));
    }
    this.lastRequest = Date.now();
  }

  setDelay(ms) {
    this.delayMs = ms;
  }
}

module.exports = RateLimiter;
