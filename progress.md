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
- Scaffolded TypeScript + Vite project in `/home/user/workspace/cyber-dash`.
- Generated title-hero.png and victory-hero.png.
- Next: install dependencies, build core engine modules, level 1 (120s, 4 checkpoints), procedural cyber synth music, HUD/UI, and run Playwright QA.
