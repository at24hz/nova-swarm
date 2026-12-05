# Nova Swarm

An original arcade-style fixed shooter, built as an installable PWA (works offline).
Plain HTML5 Canvas + native ES Modules JavaScript, no build step, no dependencies.

**Play:** https://at24hz.github.io/nova-swarm/

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | ← → / A D | Drag in the control pad below your ship |
| Fire | Space / Z | Hold anywhere (auto-fire) |
| Pause | P / Esc | Pause icon (top right) |
| Sound | M | Speaker icon (top right) |
| Music | B | Pause menu |

On touch screens the ship sits above a control pad, so your finger never covers
the playfield. The pad works like a touchpad: drag distance × sensitivity moves
the ship. Sensitivity (1.0×–3.0×) is in the pause menu.

All in-game text (menus, messages, results) is in Korean. When the browser
offers installation, the title screen shows an "앱으로 설치" (install) button.

The game fills the screen: the playfield is 360 units wide and its height
follows the device's aspect ratio. Everything is drawn with vector shapes and
glow effects at the screen's native resolution.

## Sound

All audio is synthesized with Web Audio with positional stereo panning and a
synthetic arcade-hall reverb bus. Two sound styles, switchable in the pause menu:

- **Modern** (default): layered spatial effects, metallic armor impacts,
  pentatonic combo chimes, and step-sequenced background music (separate tracks
  for normal, bonus, and boss stages), which can be turned off on its own.
- **Retro**: imitates 80s arcade sound hardware: 32-step 4-bit wavetables,
  1-bit LFSR noise, pitch and volume stepped at 60 Hz. No background music
  during play, short fanfares between stages.

## Gameplay

- Enemy waves fly in on curved paths and form up, then dive at you.
- Wardens (purple) take two hits and can fire a capture beam. Shoot a warden
  carrying your captured fighter while it dives to get it back as a dual fighter.
- Every 4th stage starting at stage 3 (3, 7, 11…) is a challenging stage: no
  enemy fire, 40 targets.
- Every 4th stage starting at stage 4 (4, 8, 12…) is a **Boss Stage** against
  the multi-part **NOVA DREADNOUGHT** with destructible wing turrets, phase
  shifts, telegraphed plasma beams, and escort fighters.
- Chain rapid kills to build a **Combo** multiplier (up to 2.0×) and collect
  occasional powerup capsules (**Shield**, **Overcharge**, **Nova Wave**).
- Destroy all 8 ships of an incoming wave before they settle into formation (or,
  in a challenging stage, before they fly off) for a group bonus: 1,000 points,
  rising to 1,500 / 2,000 / 3,000 every two challenging stages.
- Bonus ships at 20,000 and 70,000 points, then every 70,000.

## Run locally

```
node serve.js . 8123
```

Open http://localhost:8123. The service worker needs `http://localhost` or HTTPS.

## Files

- `index.html` – page shell, install button, service worker registration
- `src/` – native ES Modules (`main.js`, `game.js`, `boss.js`, `audio.js`, `render.js`, `sprites.js`, `paths.js`, `layout.js`, `utils.js`)
- `sw.js` – offline cache (network first with timeout, cache fallback). Bump `VERSION` on release.
- `manifest.webmanifest`, `icons/` – PWA metadata
- `serve.js` – tiny static server for local testing
