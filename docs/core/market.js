// Supply and demand. The river town only wants so many of each fish: the first ones sell at full price, then each
// one sold brings the price down for the next. It climbs back while you play, and while you're away.
{
  // FULL: how many sell before the price starts to slip. SPREAD: how gently it falls after that. HALF: minutes
  // until half of what was sold has been eaten. LOW: what a flooded market still pays, as a part of full price.
  const FULL = 50, SPREAD = 300, HALF = 25, LOW = .01;
  const fish = id => Cozy.FISH.find(f => f.id === id), sold = (s, id) => s.market[id] || 0;
  const factor = (s, id) => LOW + (1 - LOW) * Math.exp(-Math.max(0, sold(s, id) - FULL) / SPREAD);
  // What n fish bring in, with the price slipping as they're counted out.
  const value = (s, id, n) => {
    const a = sold(s, id), b = a + n, flat = Math.max(0, Math.min(b, FULL) - a), x = Math.max(0, a - FULL), y = Math.max(0, b - FULL);
    return Math.round(fish(id).sell * (flat + LOW * (y - x) + (1 - LOW) * SPREAD * (Math.exp(-x / SPREAD) - Math.exp(-y / SPREAD))));
  };
  const add = (s, id, n) => { s.market[id] = Math.min(FULL + SPREAD * 12, sold(s, id) + n); };
  const recover = (s, ms) => { const k = .5 ** (ms / 60000 / HALF); for (const id in s.market) if ((s.market[id] *= k) < .5) delete s.market[id]; };
  // 'none', 'some' or 'lots' of this fish already on the market.
  const glut = (s, id) => { const f = factor(s, id); return f > .9 ? 'none' : f > .4 ? 'some' : 'lots'; };
  Cozy.market = { value, factor, add, recover, glut };
}
