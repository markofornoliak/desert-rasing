# Dust Rush

A three-lap off-road race through Redrock Basin. The 2.007 km circuit takes a turquoise fastback and five rival vehicles from the dry lake bed over a sand jump, through sandstone cliffs and across a shallow oasis. The game runs entirely in the browser.

[Open the GitHub Pages build once deployed](https://markofornoliak.github.io/desert-rasing/)

## Driving

Use landscape mode on a phone. Choose Start Race to activate audio. Hold the tall orange pedal to accelerate and tap either arrow to steer. Hold the short pedal to brake, then reverse. Use Drift with steering to slide and replenish nitro. Hold Nitro and the accelerator together to boost. Follow the orange flags. Use the circular arrow to recover on the track. Steering assist can be disabled in Settings.

| Action | Keyboard |
|---|---|
| Accelerate and brake or reverse | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Drift | Space |
| Nitro | Shift or N |
| Recover | R |
| Pause or resume | Escape or P |

## Publishing to GitHub Pages

In [Settings → Pages](https://github.com/markofornoliak/desert-rasing/settings/pages), set **Build and deployment → Source** to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` runs tests, builds the game with Vite and deploys only `dist/`. A push to `main` triggers deployment. To publish manually, open [Actions](https://github.com/markofornoliak/desert-rasing/actions/workflows/pages.yml), choose **Run workflow** and select **main**. Check the deployment URL after the deploy job succeeds. The repository and the playable URL are different.

## Local development

Use Node.js 24 and npm. No server, npm packages, accounts or downloads beyond the game assets are needed on the player's device.

```sh
npm ci
npm test
npm run dev
```

- `npm run build` generates the material maps, bundles the game and writes a static site to `dist/`. The base path is relative.
- `npm run preview` serves the production output locally.
- `npm run bench` runs three deterministic CPU races, excluding rendering.
- For render checks, start the dev server, run `npx playwright install chromium`, then `node tests/visual.js` in another shell. Set `URL` to test a different local server. Set `CHROMIUM` to an installed executable if needed. Screenshots go to `qa-output/`.

## Code and assets

The course, racers, environment, decals, particles and engine effects are generated from source. `tools/surfaces.js` bakes packed normal, clay and noise textures from deterministic inputs before development and production builds. Fonts and Three.js are bundled locally. Audio uses Web Audio with no recorded samples. The renderer requires WebGL 2. The optional performance overlay shows frame intervals, CPU submission time, GPU time when available, and render resolution.

See [benchmarks](BENCHMARKS.md), [known issues](KNOWN_ISSUES.md), [development priorities](IMPROVEMENTS.md) and [change log](CHANGELOG.md).
