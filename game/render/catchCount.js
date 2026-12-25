// The catch counter over the player's head: [icon] current, then "+caught", then the caught amount slides
// into the number and the digits spin round to the new total. One counter, reused; quick catches add up.
{
  const show = n => n < 100000 ? Cozy.full(n) : Cozy.short(n);
  Cozy.CatchCount = class {
    constructor() { this.box = document.getElementById('count'); this.box.innerHTML = `<i></i><b class="num"></b><b class="add"><span></span></b><s>${document.querySelector('nav [data-open=bag] svg').outerHTML}</s>${'<q></q>'.repeat(10)}`; [this.pic, this.num, this.add, this.bag] = this.box.children; [...this.box.querySelectorAll('q')].forEach((q, i) => { const a = i / 10 * 6.28 + .3; q.style.setProperty('--x', Math.cos(a) * (62 + i % 3 * 16) + 'px'); q.style.setProperty('--y', Math.sin(a) * (34 + i % 2 * 14) + 'px'); q.style.setProperty('--c', ['#ffe14a', '#8df23a', '#ffffff'][i % 3]); }); this.on = false; }
    // Digits line up from the right. Each changed digit goes once round the wheel, right-hand ones first.
    digits(from, to) {
      const a = show(from), b = show(to), n = Math.max(a.length, b.length), cells = [];
      for (let i = n - 1; i >= 0; i--) {
        const x = a[a.length - 1 - i] ?? '', y = b[b.length - 1 - i] ?? '', c = document.createElement('span'), num = v => v >= '0' && v <= '9';
        if (x === y || !num(y)) { c.textContent = y; c.className = num(y) ? 'd' : 'p'; if (!y) continue; }
        else { const s = num(x) ? +x : 0, turns = (+y - s + 10) % 10 + 10, w = document.createElement('em'); c.className = 'd'; w.innerHTML = Array.from({ length: turns + 1 }, (_, k) => `<u>${k === 0 && !num(x) ? '&nbsp;' : (s + k) % 10}</u>`).join(''); w.dataset.y = -turns; w.style.transitionDuration = (this.fast ? .35 : .75) + i * (this.fast ? .05 : .16) + 's'; c.append(w); }
        cells.push(c);
      }
      this.num.replaceChildren(...cells);
    }
    start(id, before, qty, fast) {
      this.fast = fast; const same = this.on && this.id === id;
      if (same && !this.spun) { this.qty += qty; this.t = Math.min(this.t, this.T(.55)); }        // still waiting to merge: just raise the "+"
      else { this.from = same ? this.from + this.qty : before; this.qty = qty; this.t = same ? this.T(.4) : 0; this.spun = false; this.box.className = ''; }
      if (this.id !== id) { this.id = id; this.pic.innerHTML = Cozy.icon(id); }
      this.on = true; this.box.hidden = false; this.digits(this.from, this.from); this.add.firstChild.textContent = '+' + show(this.qty); if (!same) { this.right = null; this.at = null; } this.stage = '';
    }
    T(s) { return this.fast ? s * .45 : s; }
    // `place` turns the spot where the fish landed into screen pixels. The sign stays there and never follows the player.
    update(ms, place) {
      if (!this.on) return; this.t += ms / 1000; const t = this.t, T = s => this.T(s), stage = t < T(.45) ? 'now' : t < T(1.15) ? 'plus' : t < T(1.4) ? 'merge' : t < T(this.fast ? 2.5 : 2.35) ? 'spin' : 'done';
      if (stage !== this.stage) {
        this.stage = stage; this.box.className = stage + (this.fast ? ' fast' : '');
        this.add.style.width = stage === 'plus' ? this.add.firstChild.offsetWidth + 'px' : 0; if (stage === 'plus') Cozy.audio.play('count');
        if (stage === 'spin' && !this.spun) { this.spun = true; this.digits(this.from, this.from + this.qty); this.num.offsetWidth; this.num.querySelectorAll('em').forEach(e => { e.style.transform = `translateY(${e.dataset.y * 1.1}em)`; }); Cozy.audio.play('spin'); }
      }
      // The right edge is pinned, so making room for the "+" only ever grows the sign to the left.
      const end = T(3.7), p = this.at ||= place(), x = this.right ??= Math.min(innerWidth - 14, Math.max(this.box.offsetWidth + 60, p.x + this.box.offsetWidth / 2)), y = p.y; this.box.style.opacity = Math.max(0, Math.min(1, (end - t) / .25)); this.box.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-100%,-100%) scale(${Math.min(1, .4 + t * 6).toFixed(2)})`;
      if (t > end) { this.on = false; this.box.hidden = true; }
    }
  };
}
