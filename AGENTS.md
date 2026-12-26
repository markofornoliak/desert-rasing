# Dust Rush development

Keep the game playable at the repository’s GitHub Pages subpath with modern Safari, WebGL 2, landscape touch and keyboard controls. The visual reference is the supplied sketch IMG_8039.webp. Preserve the low rear view of the turquoise fastback, orange pennant, horizontal louvers, chrome, oversized tires, five distinct rivals, drifting dust and warm cracked salt flat between layered cliffs. Use the in-game captures in `evidence/` as baselines.

For each significant change, establish the baseline, build and run the game, inspect actual rendered frames, critique the weakest aspect, improve it and repeat. Profile both the old and new builds under matched conditions. Compare frame intervals, CPU submission, GPU timings where supported, memory and draw counts. Keep visible detail and working gameplay when optimizing. Distinguish estimates, software rasterization, simulations and actual hardware observations.

Run `npm test`, `npm run bench` and `npm run build`. Follow the browser and device procedures in `BENCHMARKS.md`. Cover the grid, jump, arch, crossing, alternate lines, all three laps, pause, recovery, restart, touch steering and nitro. Check small landscape, portrait, tablet and desktop layouts. Fix any regressions you uncover.

Update `BENCHMARKS.md`, `CHANGELOG.md`, `KNOWN_ISSUES.md` and `IMPROVEMENTS.md` before ending the session. Record measured evidence and prioritize the next improvements. The 9.5/10 visual and handling goals are aspirations. Never claim a score, device test or performance result without evidence.
