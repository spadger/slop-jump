# PULSE VECTOR

A Geometry Dash-inspired futuristic cyber rhythm runner built in TypeScript + HTML5 Canvas + Web Audio API.

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173`).

## Controls & Rules

- **Jump:** `Space`, `Up Arrow`, `W`, Left-Click, or Tap (hold to auto-jump on landing)
- **Mute / Unmute Audio:** `M`
- **Pause / Menu:** `Esc` or `P`
- **Fullscreen:** `F`
- **4 Checkpoints & 4 Lives:** Hitting an obstacle returns you to the last checkpoint you passed. Running out of lives resets you to the start of the level with all 4 lives restored.
- **Saved Progress:** Completed levels, best progress, and mute state persist in browser `localStorage`.

## Adding More Levels

Create a new level file under `src/levels/` using `LevelBuilder` and add it to the `LEVELS` array in `src/levels/index.ts`.
