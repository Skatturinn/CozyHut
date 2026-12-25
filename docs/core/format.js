// Number formatting shared by the HUD, popups and panels. No DOM, no Phaser.
globalThis.Cozy = globalThis.Cozy || {};
{
  const UNITS = [[1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'], [1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  // Exact up to 999, then K / M / B / T / Qa. Truncates, so it never shows more than you have.
  Cozy.short = n => {
    n = Math.floor(n);
    for (const [size, tag] of UNITS) if (n >= size) {
      const v = n / size, d = v >= 100 ? 0 : v >= 10 ? 1 : 2, p = 10 ** d;
      return String(Math.floor(v * p) / p) + tag;
    }
    return String(n);
  };
  Cozy.full = n => Math.floor(n).toLocaleString('en-US');
}
