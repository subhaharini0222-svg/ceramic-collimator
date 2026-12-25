# G1709 Ceramic Collimator

A dependency-free HTML5 Canvas 2D browser game for ceramic collimator calibration training.

## Project structure

```text
G1709-Ceramic-Collimator/
├── index.html
├── README.md
├── css/
│   └── styles.css
├── js/
│   └── game.js
└── assets/
    ├── audio/
    └── images/
        └── g1709-mark.svg
```

## Run locally with VS Code Live Server

1. Open the `G1709-Ceramic-Collimator` folder in VS Code.
2. Install/open the **Live Server** extension.
3. Open `index.html`.
4. Choose **Go Live** (or right-click `index.html` and select **Open with Live Server**).
5. Use the address Live Server provides, normally `http://127.0.0.1:5500/index.html`.

The project has no package-manager or build step. It can also be opened directly in a modern browser, but Live Server is recommended for consistent local-storage and media behavior.

## Controls

- Move the carriage: `WASD` or arrow keys.
- Direct touch/mouse: drag on the canvas.
- Select/adjust nodes: `N`, `1`, `2`, then arrow keys or Shift+arrows for larger steps.
- Direct node adjustment: click-drag a node; double-click also enters node adjustment.
- Interact: `E`.
- Adjust ray direction: `[` / `]` or the settings/ray control.
- Pause/resume: `P`.
- Mobile: use the on-screen D-pad and action buttons.

## Levels

- **Level 1 - Kiln I:** beginner layout.
- **Level 2 - Kiln II:** unlocks after completing Level 1.

Level completion and selection are saved in browser `localStorage`.

## Included systems

The integrated game includes canvas rendering and animation, keyboard/pointer/touch controls, responsive layouts, moving thermal cracks and fog, beam/node alignment, swept ray collisions, targets and obstacles, scoring and timers, mission progress, pause/restart, victory/game-over states, retries, level unlocking, saved progress, and configurable synthesized background/beam/collision/button/victory audio.
