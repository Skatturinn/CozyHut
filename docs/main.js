// Boots the 3D scene, the overlay and saving, and routes events between them.
{
  const boot = document.getElementById('boot-text');
  Cozy.keys = {}; Cozy.placing = null; Cozy.session = Cozy.newSession();
  Cozy.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const on = {
    ready() { document.getElementById('boot').remove(); if (Cozy.wasOld) document.getElementById('ask').hidden = false; Cozy.hud.draw(); setInterval(() => Cozy.hud.draw(), 200); },
    catch(e) {
      Cozy.scene.onCatch(e); Cozy.audio.play(e.bonus ? 'bonus' : 'catch'); const s = Cozy.state;
      if (!s.started) s.started = true;
      if (e.first) { Cozy.toast(e.fish.secret ? 'Spectral Carp! Someone ought to hear about this.' : `New catch: ${e.fish.name}`, e.fish.secret ? 5000 : 2600); if (e.fish.secret) Cozy.audio.play('secret'); }
    },
    cast() { Cozy.scene.act('cast'); Cozy.audio.play('cast'); },
    bite(e) { Cozy.scene.act('bite', e.sure); Cozy.audio.play('bite'); },
    miss(e) { Cozy.scene.act('miss'); Cozy.audio.play('miss'); Cozy.state.started = true; },
    ripple() { Cozy.audio.play('ripple'); Cozy.hud.draw(); },
    hot() { Cozy.toast('Hot streak!'); Cozy.audio.play('hot'); },
    fishing() { Cozy.hud.draw(); },
    npc(id) { if (id === 'pond') return on.pool(); if (id === 'bench') Cozy.show('bench'); else Cozy.show('talk', id); },
    pool(p) { if (Cozy.scene.then) return; if (Cozy.panelOpen()) Cozy.show(null); Cozy.scene.fish(p); },
    quiet(e) { Cozy.toast(e.why, 3600); Cozy.hud.draw(); },
    prop(i) { Cozy.turnProp(i); }, turn(d) { Cozy.spinBy(d); },
    steer() { if (Cozy.panelOpen()) Cozy.show(null); },
    spot(i) {
      const s = Cozy.state; if (i < 0) return;
      if (Cozy.placing === 'edit' || Cozy.act.place(s, Cozy.placing, i)) { Cozy.audio.play('bonus'); Cozy.turnProp(i); }
      Cozy.scene.syncProps(); Cozy.save(s);
    },
    chat() { Cozy.hud.draw(); },
    brain() { if (Cozy.panelOpen() === 'talk') Cozy.chat.tick(); },
  };
  Cozy.emit = (type, data) => on[type]?.(data);
  Cozy.tapRippleNow = () => { for (const e of Cozy.tapRipple(Cozy.state, Cozy.session)) Cozy.emit(e.type, e); Cozy.hud.draw(); };

  const KEY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea')) return; if (e.key === 'Escape') return Cozy.show(null);
    if (KEY[e.code]) { Cozy.keys[KEY[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Space' && !e.repeat && !e.target.closest('button')) { e.preventDefault(); if (Cozy.session.ripple) Cozy.tapRippleNow(); else if (!Cozy.session.on && !Cozy.scene.then) Cozy.scene.fish(); }
  });
  addEventListener('keyup', e => { if (KEY[e.code]) Cozy.keys[KEY[e.code]] = false; }); addEventListener('blur', () => { Cozy.keys = {}; });

  let warned = false;
  const keep = () => { if (!Cozy.save(Cozy.state) && !warned) { warned = true; Cozy.toast("This browser isn't saving progress", 4000); } };
  setInterval(keep, 2000); addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); Cozy.audio.sleep(); } });
  addEventListener('pointerdown', () => Cozy.audio.wake());

  const start = async kept => {
    Cozy.wasOld = Cozy.oldSave(); const saved = Cozy.load(), k = kept && kept.xp !== undefined ? Cozy.revive(kept) : null;
    Cozy.state = k && k.xp >= saved.xp ? k : saved;
    globalThis.claude?.hot?.snapshot?.(() => Cozy.state);
    if (!globalThis.THREE) { boot.textContent = "The game engine didn't load. Check your connection and reopen the page."; return; }
    await Promise.race([Promise.all(['600 16px Fredoka', '500 16px Fredoka', '32px "Lilita One"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
    try { Cozy.makeWorld(); } catch (e) { console.error(e); boot.textContent = "This browser couldn't start 3D graphics. Try another browser or restart the app."; return; }
    Cozy.hud.init(); Cozy.emit('ready'); Cozy.ai.check();
  };
  const hot = globalThis.claude?.hot;
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
