// Hidden rules. Only game code grants anything here; villagers never can.
{
  Cozy.spectralReady = (s, e) => e.rain && e.midnight && s.charm.on;
  Cozy.lanternNearDock = s => s.placed.some(p => p.item_id === 'oak_lantern' && Cozy.SPOTS[p.spot].dock);
  Cozy.reelReady = s => !s.reel && (s.caught.spectral_carp || 0) > 0 && s.toldSal && Cozy.lanternNearDock(s);
  // The player tells Sal about the catch. Needs a real catch first.
  Cozy.hearPlayer = (s, who, text) => {
    if (who !== 'sal' || s.toldSal || !s.caught.spectral_carp) return false;
    if (!/\b(spectral|carp|ghost\w*|pale fish|glow\w* fish|strange fish|weird fish)\b/i.test(text)) return false;
    s.toldSal = true; Cozy.pushEvent(s, 'Player told Old Sal about the Spectral Carp.'); return true;
  };
  Cozy.claimReel = s => Cozy.reelReady(s) && (s.reel = true, Cozy.pushEvent(s, "Old Sal gave the player his Angler's Brass Reel."), true);
  Cozy.reelStage = s => s.reel ? 'done' : !s.caught.spectral_carp ? 0 : !s.toldSal ? 1 : !Cozy.lanternNearDock(s) ? 2 : 3;
}
