![Lanternwell cover: a lantern burning above the wordmark, the lantern bearer standing in its light while moths close in](store/cover-630x500.gif)


# Lanternwell

**A free browser roguelike about going down a well with one lantern.** Your light is
all you have: it shows you the room, the relics and the stair ring, and it wakes the
moths that live in the dark. Hold to dim it and they lose you — but you go blind too,
your reach shrinks to a candle and your steps slow down.

**[Play Lanternwell in your browser](https://moonspiid.github.io/lanternwell/)** —
no download, no install, works on desktop and on a phone.

## Download

Get the desktop and Android versions from the
**[v1.0 release](https://github.com/moonspiid/lanternwell/releases/tag/v1.0)**:

| Platform | File |
| --- | --- |
| Android | [Lanternwell-Android-v1.0.apk](https://github.com/moonspiid/lanternwell/releases/download/v1.0/Lanternwell-Android-v1.0.apk) |
| Windows | [Lanternwell-Windows-x64.zip](https://github.com/moonspiid/lanternwell/releases/download/v1.0/Lanternwell-Windows-x64.zip) |
| Linux | [Lanternwell-Linux-x64.tar.gz](https://github.com/moonspiid/lanternwell/releases/download/v1.0/Lanternwell-Linux-x64.tar.gz) |

![A flare crossing the room while the moths scatter](store/screenshot-1.png)

![Deeper down: more moths, more ways to be found](store/screenshot-2.png)

![The title screen: one bearer, one lantern](store/screenshot-3.png)


## What's new in v1.0

- **Audio settings** — separate Music, Effects and Moths sliders; the mix is saved
  between runs.
- **Continue** — the run autosaves, and the title offers CONTINUE. It restores the
  floor, player position, lantern, relics and score.
- **Daily run** — a date-seeded DAILY mode with its own local best.
- **Floor repair** — relics, the stair ring and the start stay off pillars; older
  saves are repaired when resumed.
- **Safer saves** — stricter validation rejects malformed saves instead of loading
  broken state.
- **Touch controls** — double-tap and synthetic click suppression, plus the D-pad
  and action buttons arranged around DIM.
- **Offline cache** — one service-worker version with `?v=1.0` asset URLs; a new
  build replaces the old cache instead of getting stuck on it.
- **Private browsing** — a `sessionStorage` failure no longer causes a reload loop.
- **State cleanup** — duplicate `stepDist` / `steps` keys removed.

## What it is

A short, dark, atmospheric roguelike you finish in a few minutes and start again
straight away. Every floor is generated fresh — rooms, corridors, pillars — so you
learn the rules, never the map. Three relics open the stair ring, the ring takes you
one floor deeper, and each floor down is bigger, busier and worth more points.

There is no ending. The goal is to get deeper than last time.

## How a run works

- **Bright** — you see the room, and every moth inside the light comes for you.
- **Dim** — hold `Space` and they lose your scent. Your light shrinks to a candle and
  you move slower, so you feel your way along the walls.
- **Flares** — three per floor. A flare is a bright beam that scatters and stuns every
  moth it crosses, and it lights the wall it hits, so you always see where you fired.
- **Three wicks** — a moth that reaches you burns one. Lose all three and the light
  goes out.
- **Score** — 100 a relic, 500 a floor, 25 a moth pushed back. Your best is kept on
  your device.
- **Continue** — the run is autosaved; CONTINUE on the title resumes the last run.
- **Daily** — one date-seeded run per day, with a separate local best.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | `WASD` / arrows | D-pad, or drag anywhere |
| Dim the lantern | hold `Space` | hold `DIM` |
| Fire a flare | click, or `E` toward the cursor | tap where you want it |
| Mute | `V` | `MUTE` |
| Fullscreen | `F` | `FULL` |
| Pause | `Esc` | `PAUSE` |
| Audio settings | — | `SET` in a run, `SETTINGS` on the title |
| Continue a saved run | — | `CONTINUE` on the title |
| Daily run | — | `DAILY` on the title |
| Start / retry | `Enter` | tap |

On a phone the D-pad sits bottom left, and `PAUSE`, `MUTE`, `FULL`, `SET` and the big
`DIM` button bottom right. On a desktop `PAUSE` is a pill in the bottom right corner;
`Esc` does the same thing, and `SETTINGS` is at the top right on the title and end
screens.

## The lantern bearer

A 16x16 pixel sprite in `src/sprite.js` with three frames — idle, left step, right
step — drawn front-facing so it never turns into a blob. The lantern is drawn
separately in vector, hangs from the arm and swings with the walk.

## Install it as an app

The game is a web page, so there is nothing to download. Chrome can still install it:
open the link, then use the install icon in the address bar (or **Menu → Cast, save and
share → Install page as app**, or **Add to Home screen** on Android and iOS). It then
opens in its own window and runs offline.

## Running it locally

No build step, no dependencies. Serve the folder over HTTP so the ES modules load:

```bash
python3 -m http.server 8080
```

Then open http://127.0.0.1:8080/.

## Sound

Everything is synthesised live: the drone of the well, a hiss that rises as a moth gets
close, your own footsteps — and a slow theme in A minor, a bell motif over a filtered
pad. The theme muffles to a low murmur when you dim the lantern and opens back up as you
go deeper. Music, effects and moth sounds have separate volume sliders in SETTINGS
(or SET during a run).

## Under the hood

Canvas and plain JavaScript, no engine and no external asset: the stone, the light and
the sprites are drawn in code, and every sound is synthesised with the Web Audio API —
the drone of the well, the hiss that tells you a moth is close, the scuff of your own
steps.

```
index.html        canvas, touch pad, viewport rules
src/main.js       loop, run state, moths, flares, scoring
src/world.js      floor generation, wall collision
src/render.js     stone, light, tracers, HUD, title and end screens
src/audio.js      synthesised drone, moth hiss, voices and the audio mixer
src/input.js      drag stick and pad buttons
src/sprite.js     16x16 character frames
src/view.js       device-pixel-ratio sizing
sw.js             offline cache and versioned precache
```

## Credits

Game, code, art and sound by **moonspiid** — [@moonspiid on X](https://x.com/moonspiid).

## License

MIT, see [LICENSE](LICENSE). © 2026 moonspiid.
