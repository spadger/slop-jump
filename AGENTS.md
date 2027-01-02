# AGENTS.md

Working guide for coding agents modifying **Pulse Vector** (`~/git/slopjump`), a TypeScript + HTML5 Canvas + Web Audio Geometry Dash-style cyber rhythm runner.

**Maintenance rule:** Keep this file up to date whenever physics constants, gameplay rules, level mechanics, build commands, or file structure change.

## Commands

- Install dependencies: `npm install`
- Local dev server (HMR on `http://127.0.0.1:5173`): `npm run dev`
- Type-check only: `npm run typecheck` (`tsc --noEmit`)
- Production build (`dist/` with sourcemaps): `npm run build`
- Preview built bundle (`http://127.0.0.1:4173`): `npm run preview`

## Project Layout

- `.github/workflows/ci.yml` — Read-only pull request CI check running `npm ci` and `npm run build` (`tsc --noEmit && vite build`) without deploying.
- `.github/workflows/deploy.yml` — GitHub Pages deployment workflow triggered only on pushes to `main` (and manual dispatches) to build `dist/` (with sourcemaps) and publish.

- `index.html` — Single-canvas shell, top HUD progress bar, welcome screen, pause modal, and level-complete screen.
- `src/base.css` & `src/style.css` — Base reset and cyber-neon design tokens (`Cabinet Grotesk` display + `Satoshi` UI via Fontshare, 4 px spacing scale, fluid `clamp()` type scale).
- `src/types.ts` — Core TypeScript types (`LevelDefinition`, `Obstacle`, `Checkpoint`, `ZoneTheme`, `PlayerState`, `SaveData`).
- `src/game.ts` — Fixed-timestep (`1/120` s) physics engine, collision resolution, checkpoint & 6-lives state machine, HUD/screen bindings, and deterministic test hooks.
- `src/renderer.ts` — HiDPI 2D Canvas renderer (parallax skyline, beat-reactive synthwave floor grid, obstacles, checkpoints, finish portal, cube trail, compact FPS overlay).
- `src/audio.ts` — Procedural Web Audio API 128 BPM cyber-synth sequencer + SFX engine. Musical sections align to the active level's `zoneStartBars`.
- `src/particles.ts` — Object-pooled particle system (600 slots, squares/rings/velocity-sparks/4-point stars, zero GC churn in hot loop).
- `src/storage.ts` — Browser `localStorage` persistence (`pulse_vector_progress_v1`) wrapped in `try/catch` with an automatic in-memory fallback.
- `src/levels/builder.ts` — Beat-based `LevelBuilder` DSL and composite obstacle primitives (runner + flight gates/pillars/islands/tunnels/split routes/spires).
- `src/levels/level1.ts` — Level 1 (`01 // NEON CIRCUIT`, runner mode, 48 bars / 90.0 s at 128 BPM, 4 checkpoints).
- `src/levels/level2.ts` — Level 2 (`02 // SOLAR FORGE`, hold-to-thrust flight mode, 30 bars / 60.0 s at 120 BPM, 0 checkpoints).
- `src/levels/level3.ts` — Level 3 (`03 // CRYO INVERSION`, upside-down flight mode, 51 bars / 90.0 s at 136 BPM, 3 hard-route-gated checkpoints).
- `src/levels/level4.ts` — Level 4 (`04 // PHASE RIFT`, tap-to-flip gravity flight mode, 50 bars / 90.9 s at 132 BPM, 3 checkpoints across 2 hard-vs-easy split routes + midpoint).
- `src/levels/level5.ts` — Level 5 (`05 // POLARITY GRID`, hold-to-thrust flight with 4 alternating-gravity 15 s sectors, 32 bars / 60.0 s at 128 BPM, 3 divider checkpoints at 2 s flip boundaries).
- `src/levels/level6.ts` — Level 6 (`06 // ORBITAL ASCENT`, vertical space-climb mode, 33 bars / 60.0 s at 132 BPM, 3 checkpoints, static lower-atmosphere gates + oscillating/repeating moving orbital gates in the second half).
- `src/levels/level7.ts` — Level 7 (`07 // TRIAD OVERDRIVE`, 2-minute multi-paradigm level, 64 bars / 120.0 s at 128 BPM: 60 s Runner + 30 s Normal Flight w/ moving obstacles + 30 s Inverted Flight w/ moving obstacles, 4 checkpoints).
- `src/levels/level8.ts` — Level 8 (`08 // STELLAR PULL`, 60.0 s deep-space vertical ascent towards a growing star, 33 bars at 132 BPM, lethal corridor walls, 10 s alternating left/right lateral gravity with 2 s pre-switch warning cues, moving obstacles throughout, and a 15 s wide wavy tunnel, 4 checkpoints).
- `src/levels/level9.ts` — Level 9 (`09 // ORB MATRIX`, 2-minute runner course, 64 bars / 120.0 s at 128 BPM, continuing directly from Level 8's blazing star-corona finale: mandatory vs. trap orbs, 3 beat-synced orb ladders, and 6 oscillating runner walls with pass-through holes including 4 orb-decision walls, 4 checkpoints).
- `src/levels/level10.ts` — Level 10 (`10 // EVENT HORIZON`, 2-minute singularity flight finale, 64 bars / 120.0 s at 128 BPM, continuing from Level 9's collapsing stellar core: 5 s supernova-to-black-hole opening video, chasing black hole eating passed blocks, variable Low-G/Heavy-G gravity zones, 3 EMP no-booster glide canyons, 2 rocking camera-tilt zones up to ±40°, 3 extra-life star shards, moving oscillating gates/cores, 5 fuel cells, 4 checkpoints).
- `src/levels/level11.ts` — Level 11 (`11 // RIFT VELOCITY`, 2-minute deep-space runner course, 64 bars / 120.0 s at 128 BPM + 8.0 s black hole escape finale: Level 1 runner physics, deep-space starfield/nebula/ringed-planet sky, chasing black hole behind the player devouring all passed obstacles, 4 escape speed boosts needing at least 3 with progressive spaghettification, 7 paired teleport warp portals bypassing impassable void monoliths & vaults, FAST `1.45×` / SLOW `0.68×` / `1×` speed orbs, 4 checkpoints).
- `src/levels/level12.ts` — Level 12 (`12 // GRAVITY SLAM`, 2-minute deep-space hyper-dense multi-mechanic course, 64 bars / 120.0 s at 128 BPM: 90 s Runner + 30 s Flappy Bird Space Flight, deep-space starfield/nebula/ringed-planet sky, 11 pitch-black downward Slam Orbs (`slam_orb`, `-1520` px/s) + side-spiked walls (`left_spike`), 20 bounce pads, 6 paired teleporters, 3 FAST/SLOW speed-orb sections, Zone 3 Upside-Down Gravity ceiling-runner zone, and Zone 5 exact 30.0 s Flappy Bird flight with moving gates/cores & 5 fuel cells needing 3, 4 checkpoints).
- `src/levels/level13.ts` — Level 13 (`13 // ARACHNID PHASE`, 1 minute 30 seconds / 48 bars at 128 BPM = 90.0 s: 30 s Cyber Spider click-to-teleport mode + 30 s Level 4 tap-to-flip gravity flight + 30 s Flappy Bird with 4 paired gravity-inverting teleport portals and 5 fuel cells needing 3, 4 checkpoints, 6 lives).
- `src/climbMotion.ts` — Single-source-of-truth moving-obstacle segment solver (`getClimbSolidSegments`) shared by collision detection and canvas rendering in vertical climb mode.
- `src/flightMotion.ts` — Single-source-of-truth moving obstacle solver (`getFlightSolidRects`) shared by collision detection and canvas rendering for oscillating vertical flight gates, bobbing barriers, and runner oscillating walls with holes.
- `src/levels/index.ts` — Multi-level registry (`LEVELS = [LEVEL_1, ..., LEVEL_13]`) and unlock helpers (`getLevelAvailability`, `getNextLevel`).
- `public/assets/` — Splash art (`title-hero.png`, `victory-hero.png`).

## Gameplay Rules (Preserve Unless Explicitly Changed)

1. **Multi-level architecture:** Levels register in `LEVELS` (`src/levels/index.ts`). Currently ships with Level 1; adding a new `LevelDefinition` automatically wires it into level select, unlock gating, and saves.
2. **4 checkpoints per level:** Evenly placed across the run (Level 1: Bars 9, 19, 29, 39 out of 48). Each checkpoint keeps clean flat approach and respawn runway.
3. **6 lives per level by default & animated checkpoint rewind:**
   - Hitting an obstacle decrements `lives` by 1 and triggers a 3-phase respawn sequence (`impact` 0.28 s → `rewinding` → `hold` 1.0 s):
     - **Fast scroll-back (`rewinding`):** Smoothly scrolls the cube and camera directly back to the destination (`last passed checkpoint` if `lives > 0`, or `x = 0` if `lives === 0`) without recording journey history, at ~2,800 px/s capped strictly at **4.0 seconds max**, with backwards cyber-synth scrub audio (`audio.startRewindMusic`) and live progress-bar scrubbing. On a 0-lives full reset, passed checkpoints visibly deactivate as the cube scrolls back past them.
     - **Checkpoint hold (`hold`):** Once the sprite reaches the destination checkpoint (or start), backwards audio stops, all 6 lives restore if it was a 0-lives reset, and the player pauses stationary for **1.0 second** with a shrinking ready ring before resuming forward motion and synced music.
4. **Welcome screen & controls:**
   - Shows audio mute toggle and lets the player choose any completed level plus the current unlocked level.
   - Jump: `Space`, `ArrowUp`, `W`, Left-Click, or Touch (holding auto-jumps on landing).
   - Mute / unmute anywhere: `M` key or HUD / welcome / pause mute button.
   - Pause: `Esc` or `P`. Fullscreen toggle: `F`.
   - Debug playtest checkpoint: press `1` during active gameplay (`screen === 'playing'`) — or tap/click the bottom-left FPS meter on mobile and tablet — to place a single distinct amber-gold debug checkpoint (`DBG`, dashed beam + circular reticle + circular gold HUD dot) at the player's current `(x, y)` position, replacing any previous debug checkpoint. Press `2` (during gameplay or respawn/hold) to shift any deployed `DBG` checkpoint back by 0.5 seconds (`speed * 0.5` px, clamped to `x >= 0`). It always takes priority over all normal checkpoints and persists even when all 6 lives are lost (restoring all 6 lives at `DBG` so you can keep playtesting without rerunning from the start).
5. **Top progress bar:** Displays percentage, elapsed / total time, and 4 checkpoint diamond markers that light up when passed.
6. **Progress persistence & 3-act finish spectacle:** Crossing the Finish Portal saves completion immediately and plays a 2.35-second 3-act warp spectacle (full-viewport hyperspace warp star-streaks, accelerating multi-ghost cube spiral into the portal core, 24 rotating volumetric prism light-beams, 5 counter-rotating energy rings, full-screen supernova shockwaves + star/spark firework barrages, and a glowing `WARP COMPLETE` emblem) with a synced riser-to-supernova audio fanfare before opening the Victory screen. Saves `completedLevels`, `currentLevelId`, `bestProgress`, `bestLivesLeft`, and `muted` to `localStorage`.

## Physics & Level-Design Invariants

World coordinate system: origin `(0, 0)` at level start on the ground top surface; `+x` right, `+y` upward above ground (in px).

- `FIXED_DT = 1 / 120` s, `TILE = 44` px, `PLAYER_SIZE = 40` px.
- `SPEED = 420` px/s (`beatPx = 196.875` px, `barPx = 787.5` px at 128 BPM).
- `GRAVITY = 2850` px/s², `JUMP_VY = 820` px/s, `PAD_VY = 1080` px/s, `ORB_VY = 840` px/s.
- Standard flat jump: apex `118` px (`2.68` tiles), flight distance `241.7` px (`245.2` px per step while holding `Space` continuously).
- Pad launch: apex `204.6` px (`4.65` tiles), flat span `318` px.

Composite obstacle primitives in `src/levels/builder.ts` are **atomic units**—never compress or alter their internal spacing when re-timing a level:

- **`holdRamp(bar, beat, steps)`**: Single-tile (`44` px) ledges rising `+44` px every `220` px (`5` tiles). Matches the exact hold-`Space` auto-jump trajectory (`82` px / `195` ms initial alignment window). Requires ~`216` px of clean ground before Step 0 and ~`320` px landing clearance after the final ledge.
- **`skybridge(bar, beat, widthTiles)`**: Pad launch onto a `tileY = 3` platform offset `+0.85` beats (exact parabolic landing).
- **`orbGap(bar, beat)`**: 4-tile launch block, floor spikes, floating orb at `+1.5` beats / `tileY = 2.5`, 5-tile landing block at `+2.5` beats / `tileY = 1`.
- **`padTrap(bar, beat)`** & **`padTrapPair(bar, beat)`**: Ground launch pad(s) directly under downward `ceiling_spike`s at `tileY = 4` (`176–220` px) anchored to a `tileY = 5` ceiling block. Touching a pad launches the player into the spikes; a normal jump (`player top <= 158` px) clears underneath safely.
- **`padTrapSequence(bar, beat, count, spacingPx)`**: 2–4 spaced trap pads under a continuous spiked ceiling. Use `330–340` px (or `380–410` px) spacing—never `350–370` px—so holding `Space` continuously has **0 surviving offsets** and each jump must be timed individually.
- **Standalone 3-spike jumps (Level 1 rule):** Exactly **one** ground-level 3-spike group per section (5 total) with no booster in front (`~146` ms flat jump window).

## Level 1 Current Summary

- **File:** `src/levels/level1.ts` (`01 // NEON CIRCUIT`)
- **Mode / Theme / Track:** `runner` · `neon-circuit` · 128 BPM A-minor cyber-synth
- **Duration:** `90.0` seconds (`48` bars at 128 BPM, `37,800` px)
- **Checkpoints:** Bars `9`, `19`, `29`, `39` (19%, 40%, 60%, 81%)
- **Inventory:** 302 obstacle entities total — including 5 standalone unassisted 3-spike jumps (1 per section), 5 hold-to-climb ramps (3-, 4-, 4-, 5-, and 4-ledge), 1 single trap pad, 2 double-pad trap pairs, and 3 timed multi-pad trap sequences (3-, 4-, and 3-pad).

## Level 2 Current Summary

- **File:** `src/levels/level2.ts` (`02 // SOLAR FORGE`)
- **Mode / Theme / Track:** `flight` (hold-to-thrust) · `solar-forge` (molten amber/copper/obsidian industrial megastructures, rising embers, rotating solar reactor sun, riveted ceiling rail) · 120 BPM D-minor industrial cyber-synth
- **Duration:** `60.0` seconds (`30` bars at 120 BPM, `22,800` px at `380` px/s)
- **Checkpoints:** `0` checkpoints (introductory 1-minute flight level; obstacle hits rewind to `x = 0` using the same max-4 s scroll-back + backwards D-minor music + 1 s hold)
- **Per-level flight config (`level.flightConfig`):** Reusable across future flight levels (`gravity`, `thrustAccel`, `maxVyUp`, `maxVyDown`, `ceilingHeightPx`, `spawnY`, `lethalBounds`).
- **Level 2 physics (`FIXED_DT = 1/120` s):** `gravity = 1050` px/s², `thrustAccel = 2550` px/s² (`+1500` net climb while Space is held), vertical speed clamped to `[-340, +390]` px/s, corridor height `484` px (`11` tiles), mid-air spawn & rewind hover altitude `spawnY = 218` px. `lethalBounds: true` — touching either the molten floor or overhead ceiling costs 1 life (rendered with crimson-orange hazard teeth). Static forge pillars use a `6` px forgiveness inset and cost 1 life on contact.
- **Booster visuals & audio:** Holding Space fires a flickering solar-orange/gold/white plasma flame + ember particles directly underneath the cube's under-mounted thruster nozzle along with a smooth booster jet hum (`audio.setThrusterActive`).
- **Course:** 82 blocks across 46 columns over 30 bars / 60.0 s (no moving obstacles) — 3 s open hover runway, dramatic high/low fluctuating gates (`0.7–6.5` tiles), three closely spaced undulating ribbed block-pair tunnels (`undulatingTunnel`: 7-rib rising arch in Zone 1, 8-rib S-wave conduit in Zone 2, and 9-rib roller-coaster conduit in Zone 3 with `3.55–3.75`-tile gaps spaced `0.62` beats apart), plus staggered floating forge islands.

## Level 3 Current Summary

- **File:** `src/levels/level3.ts` (`03 // CRYO INVERSION`)
- **Mode / Theme / Track:** `flight` (upside-down hold-to-thrust) · `cryo-spire` (glacial midnight sky, flowing aurora ribbons, rising frost motes, diamond prism moon, jagged ice spires, frosted sapphire-violet barriers) · 136 BPM F# minor cyber-trance
- **Duration:** `90.0` seconds (`51` bars at 136 BPM, `36,000` px at `400` px/s)
- **Inverted gravity (`gravityDirection: -1`):** Gravity (`1050` px/s²) pulls **upward** toward the ceiling; holding `Space` fires a **top-mounted** cyan-violet plasma booster (`2550` px/s², `-1500` net) to push **downward** (with upward flame & particles). Floor (`y = 0`) and ceiling (`484` px / `11` tiles) are both lethal (`lethalBounds: true`); spawns mid-air at `y = 222` px.
- **Tight altitude tunnels (`flightTunnel`):** 3 sustained precision tunnels — straight 12-tile tunnel (`2.85` tiles tall), 2-stage stepped cryo conduit (`2.75` tiles tall), and climax 14-tile precision tunnel (`2.6` tiles tall).
- **Dual-route splits with hard-route checkpoints (`splitRoute`):** 3 risk/reward forks (Bars 11, 24.5, 36) splitting into a wide `EASY ROUTE` (~4.75 tiles, no checkpoint) vs a `HARD · CP` weave (3 short staggered interior baffles leaving `3.6`, `3.45`, and `3.3`-tile gaps) with a vertically gated checkpoint (`minY`/`maxY`/`spawnY`) right at the hard-lane exit.
- **Crystalline stalagmites & stalactites (`stalagmite`, `stalactite`):** Large tapered multi-faceted ice spires with triangular collision filling 3 wide open stretches (Bars 8.0/8.6 after Tunnel 1, Bars 26.8/27.4 after CP 2, and Bars 42.65/43.3 after Tunnel 3).

## Level 4 Current Summary

- **File:** `src/levels/level4.ts` (`04 // PHASE RIFT`)
- **Mode / Theme / Track:** `flight` (`controlMode: 'gravity-flip'`) · `void-prism` (ultraviolet cosmos, live polarity-reactive gravity-field filaments, quantum gyroscope prism core, hovering obsidian obelisks, amethyst prism spires & gold-seamed monolith barriers) · 132 BPM E-minor cyber-electro (`phase-rift`)
- **Duration:** `90.9` seconds (`50` bars at 132 BPM, `35,455` px at `390` px/s)
- **Tap-to-Flip Gravity (`controlMode: 'gravity-flip'`):** Each press of `Space` / `ArrowUp` / `W` / Click / Touch inverts `player.gravityDirection` (`1` ↔ `-1`) with `gravity = 1320` px/s², `flipBrakeFactor = 0.55` turnaround braking when reversing momentum, and `maxVy = ±350` px/s. Both floor (`y = 0`) and ceiling (`484` px / `11` tiles) are lethal (`lethalBounds: true`); spawns mid-air at `y = 222` px.
- **Polarity visuals & audio:** Cube frame, trail, directional pull chevron (`▼`/`▲`), and background gravity filaments shift between magenta-gold (pulling down) and electric cyan-mint (pulling up); each gravity flip physically spins the sprite **540° (`3π` rad) over 250 ms** (`easeOutCubic`) to turn smoothly upright ↔ upside-down while emitting a polarity shockwave burst (`emitPolarityFlip`) and synth sweep (`playGravityFlip`).
- **Checkpoints & Dual-Route Splits:** 3 checkpoints across 2 hard-vs-easy split routes plus a midpoint safety net — **Split 1** (Bar 11, ~22%: wide lower `EASY ROUTE` vs upper `HARD · CP 1` weave), **CP 2** (Bar 25, ~50% standard full-height checkpoint), and **Split 2** (Bar 34, ~68%: wide upper `EASY ROUTE` vs lower `HARD · CP 3` weave), interwoven with oscillating prism tunnels, floating islands, and 3 staggered amethyst stalactite/stalagmite pairs.

## Level 5 Current Summary

- **File:** `src/levels/level5.ts` (`05 // POLARITY GRID`)
- **Mode / Theme / Track:** `flight` (`controlMode: 'hold-thrust'` with timed `gravityBoundaries`) · `flux-corridor` (emerald-teal normal sectors ↔ crimson-coral inverted sectors, directional magnetic flux filaments, pulsing reactor ring, coil pylons) · 128 BPM C-minor magnetic synthwave (`flux-corridor`)
- **Duration & Sectors:** Exactly `60.0` seconds (`32` bars at 128 BPM, `24,000` px at `400` px/s) split into **4 × 15.0 s (8-bar) alternating-gravity sectors**: Sector I Normal (`+1`, 0–15 s), Sector II Inverted (`-1`, 15–30 s), Sector III Normal (`+1`, 30–45 s), Sector IV Inverted (`-1`, 45–60 s).
- **2-Second Gravity-Flip Boundaries & Divider Checkpoints:** 3 clear obstacle-free `2.0` s (`800` px) boundary corridors centred on `15.0` s, `30.0` s, and `45.0` s (`14–16` s, `29–31` s, `44–46` s) with hazard-trimmed edges, forward warning chevrons, directional post-flip arrows, a blazing midpoint plasma gate, floating `GRAVITY FLIP` banner, and live 2 s boundary progress bar. Crossing the exact halfway point (`flipX`) **immediately flips gravity**, applies `0.45` vertical braking, plays the **540° / 250 ms sprite spin** (identical to Level 4), and activates the divider checkpoint (`CP 1`, `CP 2`, `CP 3`). Respawning (including nudged `DBG` checkpoints via `2`) always restores the exact polarity for that `x` position (`getExpectedGravityAtX`).

## Level 6 Current Summary

- **File:** `src/levels/level6.ts` (`06 // ORBITAL ASCENT`)
- **Mode / Theme / Track:** `climb` (automatic vertical climb with left/right steering) · `orbital-ascent` (continuous sky-to-pitch-black atmosphere fade from bright sunlit Troposphere through Stratosphere & Karman Line to `#000000` Deep Space with clouds fading out, curved Earth limb receding, and twinkling stars fading in) · 132 BPM G-minor cosmic synthwave (`orbital-ascent`)
- **Duration & Checkpoints:** Exactly `60.0` seconds (`33` bars at 132 BPM, `24,000` px at `400` px/s) with **3 checkpoints** at `15.0` s (Stratosphere), `30.0` s (Karman Line — exact start of moving obstacles), and `45.0` s (Deep Space).
- **Controls:** Craft climbs automatically at `400` px/s inside a centred `560` px vertical launch shaft (auto-scaled on narrow mobile portrait screens). Desktop steers with `ArrowLeft` / `ArrowRight` (or `A` / `D`); mobile and tablet display two dedicated on-screen `◀` / `▶` buttons (`#climb-touch-controls`) positioned cleanly above the bottom-left FPS meter.
- **Moving Obstacles (Second Half, 30–60 s):** Combines oscillating orbital shuttles (`oscillate-block`), swaying full-width gates (`oscillate-gate`), and repeating wrapping conveyor gates (`wrap-gate`, with animated directional chevrons inside the bars). Every `wrap-gate` strictly enforces `cycleWidth <= corridorWidthPx - gapWidth - 10` so a full-width viable gap (`>= 152` px) is mathematically guaranteed to exist inside the corridor at every millisecond.

## Level 7 Current Summary

- **File:** `src/levels/level7.ts` (`07 // TRIAD OVERDRIVE`)
- **Mode / Theme / Track:** Multi-paradigm via `modeSegments` (`runner` → `flight`) + `gravityBoundaries` · `triad-overdrive` (cyber-cyan/violet Runner → solar-gold Flight → hyper-crimson/mint Inverted Flight) · 128 BPM D-minor 3-movement cyber anthem (`triad-overdrive`)
- **Duration & 3 Acts:** Exactly `120.0` seconds (`64` bars at 128 BPM, `50,400` px at `420` px/s, `216` total obstacle entities):
  1. **Act I (`0:00 – 1:00`, Bars 0–32):** Normal ground-jumping Runner mode (`174` entities) featuring spikes, 6 saws, 2 two-step stepping-block combos, 3 hold-to-climb ramps (3-, 4-, and 4-ledge), two standalone 3-spike jumps, 2 `orbGap`s, 2 `skybridge`s, 1 `padTrap`, 2 `padTrapPair`s, and a timed 3-pad `padTrapSequence`.
  2. **Act II (`1:00 – 1:30`, Bars 32–48):** Normal-gravity hold-to-thrust Flight mode (`+1`) entered via a glowing `FLIGHT MODE · HOLD SPACE` portal with automatic upward launch lift and 1.0 s floor-tooth grace, featuring 19 tightly spaced hazards (`16` moving `oscillate-gate` gliding gaps, 3-gate wave trios, staggered `oscillate-block` bobbing cores + 3 static anchors) with dashed guide tracks & motion chevrons.
  3. **Act III (`1:30 – 2:00`, Bars 48–64):** Reverse-gravity hold-to-thrust Flight mode (`-1`) entered via a clear 2.0-second Gravity-Flip Boundary (with immediate midpoint flip + 540° / 250 ms sprite spin), featuring 18 tightly spaced inverted hazards (`16` moving obstacles including a climax 3-gate wave trio and staggered bobbers + 2 static anchors) into the 3-act Finish Portal.
- **Checkpoints:** 4 checkpoints at `0:30` (Act I mid), `1:00` (Flight Mode portal), `1:30` (Gravity-Flip boundary), and `1:45` (Act III mid).

## Level 8 Current Summary

- **File:** `src/levels/level8.ts` (`08 // STELLAR PULL`)
- **Mode / Theme / Track:** `climb` (vertical star ascent with alternating lateral gravity & lethal walls) · `stellar-pull` (pitch-black interstellar space with a target star at top-centre growing larger and hotter as you climb from `150 MK` to `0 MK`) · 132 BPM B-minor cosmic solar synthwave (`stellar-pull`)
- **Duration & Checkpoints:** Exactly `60.0` seconds (`33` bars at 132 BPM, `24,000` px at `400` px/s) with **4 checkpoints** at `10.0` s (`SOLAR WIND`), `25.0` s (`PLASMA TUNNEL` — wavy tunnel entry), `40.0` s (`CORONA SURGE` — wavy tunnel exit), and `50.0` s (`STAR APPROACH`).
- **10-Second Alternating Lateral Gravity & Lethal Walls:** `lethalWalls: true` renders crimson serrated hazard teeth on both corridor rails (touching either wall costs 1 life). `lateralGravityAccel: 760` px/s² switches left (`-1`) ↔ right (`+1`) every **10.0 seconds** (`0–10` L, `10–20` R, `20–30` L, `30–40` R, `40–50` L, `50–60` R). Visual & audio cues include ambient directional gravity-drift filaments, world-space dashed Gravity Switch gates (`◀◀ GRAVITY LEFT` / `▶▶ GRAVITY RIGHT`), a 2.0-second pre-switch countdown banner with pulsing upcoming-wall beacon + sonar double-ping (`playGravityWarning`), and a polarity-flip burst halo (`playGravityFlip`).
- **Moving Obstacles Throughout + 15-Second Wide Wavy Tunnel:** `30` moving obstacles (`oscillate-block`, `oscillate-gate`, and safe-cycle `wrap-gate`) run across the entire 60 s ascent — including 4 compact gently oscillating solar drones inside the **exact 15.0-second (`25–40` s) wide `268` px sculpted wavy tunnel** (smooth 2.5-cycle sinusoidal S-wave canyon with `6.7×` craft width clearance so fighting lateral gravity and the `30.0` s mid-tunnel reversal stays fair).

## Horizontal Flight Fuel Cell Mechanic (Levels 2, 3, 4, 5, 7, 10, 12 & 13)

- **Scope & Tank Burn:** Every horizontally scrolling Flappy-Bird flight level (`LEVEL_2`, `LEVEL_3`, `LEVEL_4`, `LEVEL_5`, Acts II–III of `LEVEL_7`, `LEVEL_10`, Zone 5 of `LEVEL_12`, and Acts II–III of `LEVEL_13`) starts flight with a **100% full fuel tank** (`fuel = 1.0`) and places **5 collectible plasma fuel cells** (`level.fuelCells`, `fuelConfig: { totalBurnTanks: 1.75, cellRefill: 0.34 }`) in obstacle-free flight lanes at varied altitudes. Fuel burns continuously during flight (`1.75` tanks over the full flight course) and each fuel cell restores `+34%` (clamped at `100%`), so collecting **fewer than 3 cells** always runs dry before the Finish Portal while **any 3 of the 5 cells** reaches the finish with fuel to spare. On multi-mode levels (`LEVEL_7`, `LEVEL_12`, `LEVEL_13`), the fuel gauge remains visible at `100%` during Runner/Spider segments and begins draining when Flight Mode engages.
- **HUD, Depletion & Checkpoint Fuel Snapshots:** A dedicated centred fuel bar row (`#hud-fuel-row` / `#hud-fuel`, emerald → amber ≤ 40% → pulsing red ≤ 20% with a low-fuel warning ping at ≤ 22%) sits directly beneath the top progress bar so it stays visible with zero horizontal overflow across desktop, tablet, and mobile viewports. Running out of fuel (`0%`) triggers an engine flame-out (`playFuelEmpty`), costs 1 life, and rewinds just like an obstacle collision. Passing any checkpoint (or placing `DBG` via `1`) snapshots the player's current fuel (`cp.savedFuel`); hitting an obstacle and rewinding to a checkpoint restores that exact fuel level (and respawns any fuel cells ahead of the checkpoint). Losing all lives without a `DBG` checkpoint resets to start with `100%` fuel.

## Level 9 Current Summary

- **File:** `src/levels/level9.ts` (`09 // ORB MATRIX`)
- **Mode / Theme / Track:** `runner` (with `flightMotion` oscillating runner walls) · `orb-matrix` (continues directly from Level 8's blazing golden-crimson star finale: colossal looming star photosphere with rotating coronal flares, tilted dashed Dyson collector ring, rising golden solar embers, and silhouetted Dyson-ring megastructure skyline across 5 zones: `CORONA ENTRY`, `PHOTOSPHERE`, `FLARE DECODER`, `DYSON APERTURE`, `STELLAR CORE`) · 128 BPM F-minor cyber-bounce synthwave (`orb-matrix`)
- **Duration & Checkpoints:** Exactly `120.0` seconds (`64` bars at 128 BPM, `50,400` px at `420` px/s) with **4 checkpoints** at Bars `13`, `26`, `40`, and `52`.
- **Orb Decisions, Orb Ladders & Oscillating Walls (`424` obstacle entities, `47` orbs):**
  - **Mandatory vs. Trap Orbs:** Interleaves wide mandatory orb pits (`mandatoryOrbPit`, `mandatoryOrbLedge`) with decoy trap orbs positioned beneath downward spiked overhangs (`trapOrbCeiling`) and overhead spinning saws (`trapOrbSaw`) where skipping the orb glides safely underneath while tapping Space launches into the trap.
  - **3 Beat-Synced Orb Ladders (`orbLadder`):** 3-rung (Bar 16.8), 4-rung (Bar 33.2), and 5-rung climax (Bar 56.2) vertical-diagonal staircases spaced 1 beat (`196` px, `+80` px) apart over continuous spike beds onto elevated sky-platforms, tracked smoothly by upward `cameraYOffset`.
  - **6 Oscillating Runner Walls with Pass-Through Holes:** Towering `540` px oscillating gates (2 pure jump-timing walls + **4 Decision-Orb Oscillating Walls** with a floating orb `118` px ahead where reading the moving hole dictates hitting the orb for a high opening vs. skipping for a low opening — verified 16/16 arrival phases passable on all 6 walls).

## Level 10 Current Summary

- **File:** `src/levels/level10.ts` (`10 // EVENT HORIZON`)
- **Mode / Theme / Track:** `flight` (hold-to-thrust) · `event-horizon` (picks up from Level 9's collapsing stellar core: opens with a 5.0-second procedural supernova-to-black-hole cinematic, followed by a chasing black hole on the left behind the craft that visibly tears loose, spaghettifies, and devours every obstacle block you pass, alongside lensed stars and shattered Dyson pylons across 5 zones: `COLLAPSE`, `MICRO-GRAVITY`, `TIDAL SHEAR`, `WARP VORTEX`, `EVENT HORIZON`) · 128 BPM C#-minor cosmic synthwave (`event-horizon`)
- **Duration & Checkpoints:** 5.0 s opening supernova cinematic (skippable with `S`, plays only at level start, not on checkpoint rewinds) + `120.0` seconds of gameplay (`64` bars at 128 BPM, `48,000` px at `400` px/s) with **4 checkpoints** at Bars `13`, `26`, `39`, and `52` (each saving exact fuel snapshots).
- **Singularity Mechanics:**
  - **5-Second Supernova-to-Black-Hole Opening & Chasing Singularity:** Starting Level 10 enters `'intro'` (`SUPERNOVA_INTRO_SECONDS = 5.0`) with synced Web Audio supernova-collapse sound design (`playSupernovaIntro`): destabilising fracturing star (`0–1.5` s) → core pinch, blinding supernova blast & shockwave rings (`1.5–2.8` s) → gravitational collapse into a pitch-black accretion-disk singularity (`2.8–4.2` s) → black hole sweeping into chase position behind the craft as cinema bars retract (`4.2–5.0` s). During gameplay, every static and moving obstacle block whose right edge clears behind the player (`obs.x + obs.w < playerX - 4`) rips free, spirals inward, spaghettifies along the tidal pull vector with plasma suction streams and debris shards, and vanishes into the chasing black hole's event horizon (purely visual behind the player — zero hitbox impact).
  - **Variable Gravity Zones (`gravityZones`):** Floaty Low-G sectors (`0.58G` in Zone 2 & `0.60G` in Zone 5) and punchy Heavy-G sectors (`1.38G` in Zone 3 & `1.35G` in Zone 5 finale) with world-space portal gates, drift filaments, and live HUD modifier pills.
  - **3 EMP No-Booster Glide Canyons (`noBoosterZones`):** Violet interference canyons at `1.0G` (`360` px), `1.38G` (`340` px), and `0.60G` (`460` px) with advance `▲ CLIMB · NO BOOSTER ▲` signposts and floor ridges forcing players to gain altitude beforehand and glide cleanly across while the booster is offline.
  - **2 Rocking Camera Tides (`cameraTiltZones`):** Smooth ease-in/ease-out viewport roll rocking **±26°** (Zone 2) and **±40°** (Zone 4) with cockpit horizon degree ticks and overscanned sky backdrop.
  - **3 Extra-Life Star Shards (`lifeShards`) + 5 Fuel Cells (`fuelCells`):** Collecting all 3 golden star shards (`★ 3/3`) awards **+1 Extra Life** (rendered as a golden bonus life pip when above default `6` lives) alongside the 5-cell depleting fuel tank and moving oscillating gates/cores.

## Level 11 Current Summary

- **File:** `src/levels/level11.ts` (`11 // RIFT VELOCITY`)
- **Mode / Theme / Track:** `runner` (same ground-jumping physics as Level 1) · `rift-velocity` (deep-space starfield, drifting nebula clouds, distant ringed exoplanet, floating asteroids, and a chasing black hole behind the player actively spaghettifying and devouring every passed spike, block, and saw) · 128 BPM G#-minor cyber-rift synthwave (`rift-velocity`)
- **Duration & Checkpoints:** `120.0` seconds of gameplay (`64` bars at 128 BPM, `50,400` px at `420` px/s base speed) + **8.0-second Black Hole Escape Finale** (`finishAnimSeconds: 8.0`), with **4 checkpoints** at Bars `13`, `26`, `39`, and `52` (each saving `savedSpeedMultiplier`).
- **Mechanics:**
  - **Paired Teleport Wormhole Portals (`warpPortals`):** 7 linked portals (ground `WARP IN`, elevated `JUMP WARP` over floor spikes, `RIFT BLINK` across a 10-tile spiked chasm, a `BLINK 1` -> sanctuary island -> `BLINK 2` double-blink vault, and `ESCAPE WARP`) with glowing overhead tether arcs warping the player cleanly past towering 8–9 tile impassable monoliths.
  - **FAST (`1.45×`) & SLOW (`0.68×`) Speed Orbs (`speed_fast`, `speed_slow`, `speed_normal`):** Stacked vertical orb choice gates where jumping onto the top orb or running through the bottom orb shifts runner speed immediately (with HUD speed pill & kinetic speed-lines): `FAST` (`609` px/s, `350` px flat jump) is required for 5- and 6-spike long-jump chasms (`NORMAL` and `SLOW` have 0 surviving offsets); `SLOW` (`285.6` px/s, `147` px rising step) is tuned for rising 56 px short-hop precision staircases (`NORMAL` has 0 surviving offsets).
  - **4 Black-Hole Escape Speed Boosts & Progressive Spaghettification (`speedBoosts` + `blackHoleChaseConfig`):** The chasing black hole steadily creeps closer across the run (`totalCreep: 1.85` leads over `lengthPx`), physically closing in toward the cube as `BH LEAD` drops. The closer the black hole gets (`lead < 85%`), the more the player cube and its trail visibly stretch and thin (directional relativistic spaghettification up to `2.45×` long / `0.45×` thin) along the pull vector with tidal plasma strands streaming into the event horizon; reaching `0%` triggers a 0.95 s ingestion sequence where the cube spirals straight into the black hole stretching into a `5.8×` needle before vanishing and rewinding. Four floating cyan-emerald `⚡ BOOST` rings (`y = 104` px at `21.2%`, `45.5%`, `67.6%`, `87.3%`) each restore `+38%` lead, snap the cube back to crisp geometry, and shove the black hole back with an afterburner surge — collecting 0, 1, or any 2 boosts guarantees being eaten before the finish, while collecting any 3 of 4 (or all 4) reaches the Escape Portal safely (checkpoints snapshot `savedBlackHoleLead` and respawn ahead boosts on rewind).
  - **8-Second Black Hole Escape Finale (`playBlackHoleEscapeFinale` & `drawBlackHoleEscapeFinale`):** Crossing the Finish Portal runs a synced 4-act 8.0 s cinematic: Act 1 (`0–2.5` s) black hole violently pulls the cube backward toward the event horizon → Act 2 (`2.5–5.2` s) cyan-emerald warp overdrive fights rightward inch-by-inch toward the Escape Rift Portal → Act 3 (`5.2–6.6` s) blinding breach through the portal → Act 4 (`6.6–8.0` s) calm safe-space horizon as the portal contracts and snaps shut behind us (`RIFT SEALED · ESCAPED`).

## Level 12 Current Summary

- **File:** `src/levels/level12.ts` (`12 // GRAVITY SLAM`)
- **Mode / Theme / Track:** Multi-paradigm via `modeSegments` (`runner` Bars 0–48 / 90.0 s → `flight` Bars 48–64 / exact 30.0 s) · `gravity-slam` (deep-space starfield, drifting nebulae, ringed exoplanet, and floating asteroids across 5 zones: `DROP PROTOCOL`, `VELOCITY CHUTE`, `ANTIGRAV VAULT`, `SLAM GAUNTLET`, `STELLAR FLIGHT`) · 128 BPM Bb-minor cyber-drop electro (`gravity-slam`)
- **Duration & Checkpoints:** Exactly `120.0` seconds (`64` bars at 128 BPM, `50,400` px at `420` px/s) with **4 checkpoints** at Bars `12`, `24`, `36`, and `48` (`FLIGHT MODE` entry) and **6 lives** (`290` total obstacles, `0` overlaps).
- **Mechanics:**
  - **Pitch-Black Slam Orbs (`slam_orb`) & Side-Spiked Walls (`left_spike`):** 11 black downward slam orbs (`#030308` core with high-contrast white/crimson rotating rim and downward `▼` arrow) slamming at `±1520` px/s (`-1520` down in normal gravity, `+1520` up to the ceiling in upside-down gravity) to clear hanging and floor-mounted side-spiked walls across pad launches, step jumps, skybridge drop-offs, and golden Up-Orb -> Black-Slam-Orb vaults.
  - **20 Bounce Pads, 6 Teleporters & 3 Speed-Orb Sections:** Chained double & triple bounce-pad sky-hops, upside-down ceiling bounce pads, 6 paired wormhole portals (ground, jump-in, upside-down ceiling warp, double-blink vault, and flight warp), and 3 stacked `FAST (1.45×)` / `SLOW (0.68×)` + `1×` reset orb sections.
  - **Upside-Down Gravity Zone (`ANTIGRAV VAULT`, Bars 24–36, ~22.5 s):** Runner-mode `gravityBoundaries` + `invertedCeilingPx: 396` flip the player onto a glowing neon ceiling track (`gravityDirection = -1`) with hanging `ceiling_spike` clusters, upside-down ceiling bounce pads, upside-down Black Slam Orbs slamming straight UP past floor side-spiked walls, and a ceiling teleporter before flipping back to normal gravity.
  - **30-Second Flappy Bird Space Flight Zone (`STELLAR FLIGHT`, Bars 48–64, 1:30–2:00):** Exact 30.0-second horizontal hold-to-thrust flight finale with moving oscillating gates, bobbing space cores, lethal floor/ceiling teeth (1.0 s launch grace), and **5 plasma fuel cells** (`totalBurnTanks: 1.75`, `cellRefill: 0.34`, needing at least 3 to reach the Finish Portal).

## Level 13 Current Summary

- **File:** `src/levels/level13.ts` (`13 // ARACHNID PHASE`)
- **Mode / Theme / Track:** Multi-paradigm via `modeSegments` (`spider` Bars 0–16 / 30.0 s → `flight` `gravity-flip` Bars 16–32 / 30.0 s → `flight` `hold-thrust` Bars 32–48 / 30.0 s) · `arachnid-phase` (deep-space starfield, drifting nebulae, ringed exoplanet, glowing Spider ceiling rail, and vertical neon teleport laser beams across 5 zones: `ARACHNID GRID`, `WEB LATTICE`, `PHASE RIFT`, `FLAPPY WARP`, `INVERT FINALE`) · 128 BPM E-minor arachnid synthwave (`arachnid-phase`)
- **Duration & Checkpoints:** Exactly `90.0` seconds (`1:30`, `48` bars at 128 BPM, `36,000` px at `400` px/s, `440` px shared corridor height) with **4 checkpoints** at Bars `8`, `16` (`PHASE RIFT`), `32` (`FLAPPY WARP`), and `40` (`INVERT FINALE`) and **6 lives** (`247` total obstacles, `0` overlaps).
- **3-Act Mechanics:**
  - **Act I (`0:00 – 0:30`, Bars 0–16) — Demon-Grade Cyber Spider Mode (`mode: 'spider'`):** Clicking / `Space` / tapping (with `85` ms input buffer + `85` ms coyote time) instantaneously teleports the articulated 6-legged mechanical spider vertically to the opposite solid surface (floor `y = 0` ↔ ceiling rail `y = 440` px, or the safe top/underside of one-sided spiked mid-air micro-decks via vertical raycast), firing a glowing vertical laser beam (`spiderBeams`) and flipping sprite orientation across `44+` rapid-fire teleports, razor-tight `80–112` px opposing-wall click pockets, `66–68` px low-clearance vertical squeeze tunnels (barely fitting the `40` px spider), spinning saws, tall monolith gates, and twin/triple-tier spiked mid-air staircases (`214` Act I obstacles, verified 100% passable at 120 Hz from start and CP 1).
  - **Act II (`0:30 – 1:00`, Bars 16–32) — Level 4 Tap-to-Flip Gravity (`flightControlMode: 'gravity-flip'`):** Entered through the `PHASE RIFT · TAP TO FLIP` portal (1.0 s launch grace), featuring tap-to-flip gravity with 540° / 250 ms spins through prism gates, floating islands, amethyst spires, moving gates, and bobbing cores.
  - **Act III (`1:00 – 1:30`, Bars 32–48) — Flappy Bird with Gravity Inversions at Teleport Points (`flightControlMode: 'hold-thrust'`):** Entered through the `FLAPPY WARP · HOLD SPACE` portal, featuring **4 paired inversion teleport portals** (`warpPortals` with `exitGravityDirection: -1 | 1`, labelled `WARP · INVERT` / `INVERT ▲` and `WARP · NORMAL` / `NORMAL ▼`) that warp past full-height impassable Void Walls while immediately flipping gravity on exit, plus **5 plasma fuel cells** across Acts II–III (`totalBurnTanks: 1.75`, `cellRefill: 0.34`, needing at least 3 to finish).

## Planned Future Mechanics (Backlog — Do Not Implement Until Asked)

Remember this remaining mechanic for later levels:

1. Winning and deploying ad-hoc player checkpoints (using the `c` key) after clearing hard sections — unlike the permanent debug checkpoint (`1`), these ad-hoc checkpoints disappear once the player loses all of their lives.

## Testing & Verification

- The game exposes deterministic hooks on `window`:
  - `window.render_game_to_text()` — returns a concise JSON snapshot of screen, player state, lives, checkpoints, progress, mute state, save data, and visible obstacles.
  - `window.advanceTime(ms)` — steps fixed-timestep `1/120` s simulation and renders synchronously.
- After any level or physics change:
  1. Run `npm run build` (`tsc --noEmit && vite build`) to verify strict TypeScript compilation.
  2. Verify every modified jump, hold-ramp alignment window, trap-pad sequence (0 hold-`Space` survivors), and a full start-to-finish clear at 120 Hz.
  3. Update `AGENTS.md` if any invariant, rule, duration, or file path changed.
