Original prompt: We are going to create a game like geometry dash. It should be written in typescript, and run locally in a browser. We will change the rules a little though, so it won't be an exact clone.
1. Support multiple levels, starting with a single level.
2. Fun and futuristic cyber music.
3. Each level lasts around 2 minutes.
4. Each level has 4 checkpoints.
5. 4 lives per level: hitting an obstacle returns to the last passed checkpoint; running out of lives resets to the start of the level with all 4 lives restored.
6. Welcome screen with audio mute toggle and level selector for completed levels plus the current level.
7. Progress bar along the top showing level progress, plus `m` key to mute/unmute music.
8. Save progress to local browser storage upon completing a level so player can resume after refresh.

## Progress Log
- Built full TypeScript + Vite project in `/home/user/workspace/cyber-dash`.
- Implemented procedural 128 BPM futuristic cyber-synth sequencer & SFX engine (`src/audio.ts`) with 5 musical zones, beat-locked visual pulse, checkpoint re-sync, and `M` mute toggle.
- Implemented Level 1 ("01 // NEON CIRCUIT", 64 bars = 2:00, 4 checkpoints, 5 zones) and extensible multi-level registry (`src/levels/index.ts`, `src/levels/builder.ts`).
- Implemented fixed-timestep 120Hz physics (`src/game.ts`), pooled neon particles (`src/particles.ts`), HiDPI parallax cyber renderer (`src/renderer.ts`), and safe `localStorage` persistence (`src/storage.ts`).
- Refined stepping blocks to 4-tile widths and aligned pad/skybridge/orb-gap parabolic trajectories after playtesting.
- Moved Launch CTA inside level panel for above-the-fold mobile fit and added inline SVG favicon (zero 404s / zero console errors).
- Verified end-to-end in Playwright: desktop & mobile layout, welcome mute + `M` key round-trip, pause freeze, CP1 activation, hit-after-CP1 rewind to CP1, 0-lives full reset with 4 lives restored, full 2-minute 0-death playthrough to Victory Screen, and `localStorage` persistence across `page.reload()`.

## Next Steps / Ideas for Future Iterations
- Add Level 2, Level 3, etc. under `src/levels/` and register them in `src/levels/index.ts`.
- Optional: add custom cube colour/icon skins or ship/wave mode portals in future levels.
