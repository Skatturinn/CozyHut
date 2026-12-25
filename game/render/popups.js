// Floating "+1 River Trout" text over the world: one queue, spaced 120 ms apart, from a small pool.
{
  Cozy.Popups = class {
    constructor() { this.queue = []; this.wait = 0; this.lane = 0; const box = document.getElementById('pops'); this.pool = Array.from({ length: 18 }, () => box.appendChild(document.createElement('b'))); }
    // Big catches split into a few counted pieces so the stream reads as a stream.
    catch(e) {
      const parts = Math.min(4, e.qty); let left = e.qty;
      for (let i = 0; i < parts; i++) { const n = i === parts - 1 ? left : Math.floor(e.qty / parts); left -= n; this.push(`+${Cozy.short(n)} ${e.fish.name}`, e.fish.secret ? '#c8fff2' : e.bonus ? '#ffd45e' : '#fff'); }
      this.push(`+${Cozy.short(e.xp)} XP`, '#b9f7a4');
    }
    // A tiny word right where something happened, off the queue.
    note(text, x, y) { const t = this.pool.find(p => !p.busy); if (!t) return; t.busy = true; t.textContent = text; t.style.color = '#e6f7ff'; t.style.fontSize = '17px'; const at = (k, s) => `translate(${x}px,${y - k}px) translate(-50%,-50%) scale(${s})`; t.animate([{ transform: at(8, .6), opacity: 0 }, { transform: at(20, 1), opacity: 1, offset: .2 }, { transform: at(30, 1), opacity: 1, offset: .65 }, { transform: at(38, 1), opacity: 0 }], { duration: 750, easing: 'ease-out' }).onfinish = () => { t.busy = false; }; }
    push(text, color, big) { if (this.queue.length > 14) this.queue.splice(0, 6); this.queue.push({ text, color, big }); }
    update(ms, x, y) {
      this.wait -= ms; if (this.wait > 0 || !this.queue.length) return;
      const t = this.pool.find(p => !p.busy); if (!t) return;
      const m = this.queue.shift(); this.wait = 120; this.lane = (this.lane + 1) % 3; t.busy = true;
      t.textContent = m.text; t.style.color = m.color; t.style.fontSize = m.big ? '30px' : '19px';
      const px = Math.max(90, Math.min(innerWidth - 90, x + (m.big ? 0 : [-34, 34, 0][this.lane]))), rise = Cozy.coverBottom > 220 ? 60 : 120, top = y - (m.big ? 40 : 0), at = (k, s) => `translate(${px}px,${top - k}px) translate(-50%,-50%) scale(${s})`;
      t.animate([{ transform: at(0, .5), opacity: 0 }, { transform: at(rise * .2, 1.1), opacity: 1, offset: .14 }, { transform: at(rise * .75, 1), opacity: 1, offset: .7 }, { transform: at(rise, 1), opacity: 0 }], { duration: m.big ? 1900 : 1400, easing: 'ease-out' }).onfinish = () => { t.busy = false; };
    }
  };
}
