# Dust Rush · Redrock Basin

**[Play in your browser](https://markofornoliak.github.io/desert-rasing/)** · [Source ZIP](https://github.com/markofornoliak/desert-rasing/archive/refs/heads/main.zip) · [Device benchmark](https://markofornoliak.github.io/desert-rasing/?benchmark=medium)

![The turquoise fastback at sunset, captured in the game](evidence/menu.jpg)

Take car 07 through three laps of a 2.007 km desert circuit. Race five rivals from the cracked lake bed, over two jumps, below a sandstone arch and through a shallow oasis. Teal posts mark two narrower lines inside bends. All six cars use the same fixed-step simulation. Fastest race time and settings stay in your browser.

[Compare the desert, cactus and full mixes](evidence/basin/README.md) · [Run the new checks](BENCHMARKS.md#bright-basin)

## Drive

Open the play link in a WebGL 2 browser. Turn a phone sideways and tap **Start Race** to activate sound. Hold the orange pedal through the countdown. Steer between the flags, ease off before a sharp bend and use Drift with steering to slide and replenish nitro. The water slows the car, so save a boost for the exit. When nitro runs dry, release the button and let the gauge refill before pressing again.

| Action | Touch | Keyboard |
|---|---|---|
| Accelerate | Tall orange pedal | W or ↑ |
| Brake or reverse | Short pedal | S or ↓ |
| Steer | Left and right arrows | A and D or ← and → |
| Drift | Drift and steer | Space and steer |
| Boost | Hold Nitro, which includes throttle | Shift or N with throttle |
| Recover on course | Circular arrow | R |
| Pause or resume | Pause and Resume | Escape or P |

![Touch layout at the starting line](evidence/grid.jpg)

The gear icon opens steering assist, audio, shake, performance and graphics controls. Auto starts at Medium for a coarse pointer and High for a fine pointer. It samples the display cadence during loading, then adjusts resolution and detail across Low, Medium and High using visible frame times. Selecting Low, Medium, High or Ultra fixes the preset. The performance display shows recent frame timing. A dash means that GPU timing is unavailable.

Brush a cactus on either shoulder to snap it. It stays down for this race, including after recovery. Rocks and poles still damage the car. Settings → Vibration controls both nitro and the short cactus pulse on supported devices.

### Ultra at sunset

[Compare the same ten cameras on High and Ultra](evidence/ultra/README.md) · [Assets and licenses](ULTRA.md)

Ultra downloads an additional 41.2 MB on first selection. It uses scanned materials, a painted sky, HDR reflections, eroded rock meshes and a depth-aware camera pass. Ultra starts at native resolution up to 4K. It adapts resolution to frame time even when Auto is off. Low, Medium and High do not fetch the scan pack.

## Hear the V8

Hold the pedal on the grid to rev against the launch limiter. Listen for the short torque cut as each gear engages, the rise in revs when the wheels leave the ground and the occasional exhaust pop when you lift. The transmission blips the throttle on downshifts. Approaching cars change pitch and pan as they pass. The arch and canyon return short echoes.

[Idle](evidence/v8/idle.wav) · [Full pull through six gears](evidence/v8/full-pull.wav) · [Lift at 3,500 rpm](evidence/v8/lift-off.wav) · [Rival passing](evidence/v8/rival-passing.wav)

The engine is synthesized. The recording search found individual revs and differently licensed packs, but no verified CC0 recording set with matching on-load and off-load V8 loops at four or more speeds. An AudioWorklet combines pulses from the two banks in firing order 1-8-4-3-6-5-7-2. The mean rate is rpm/15. Pulse spacing and pressure vary, especially at idle. Fixed exhaust and intake resonances, throttle-dependent harmonics, DC filtering and a soft output ceiling keep the mix audible across a range of speakers. Use HTTPS or localhost for the worklet. A plain HTTP LAN preview uses the same mixer through ScriptProcessor where available.

## Race the pack

The default Arcade handling favors quick turns. **Settings → Driving mode → Realistic** adds tire grip limits, weight transfer and longer jumps. Brake before turning. Rivals hold a passing line, cover the inside and occasionally carry too much speed past an apex. Keep some room at the ramp and through the ford. Contact can leave [scratches and dents](evidence/v8/damage.jpg) and throw [fragments](evidence/v8/impact.jpg). Recovery preserves panel damage until the next race.

![The fastback throws two fans of clay water on Medium](evidence/water/after/1-middle.jpg)

Each moving wheel in the ford throws spray and leaves a short brown wake. Look for ripples from rivals ahead of you. Clay collects behind the wheels, and the paint dries over 15 seconds after the crossing. [Compare the entry, middle and exit on Low, Medium and Ultra](evidence/water/README.md).

## Measure this device

Choose [Low](https://markofornoliak.github.io/desert-rasing/?benchmark=low), [Medium](https://markofornoliak.github.io/desert-rasing/?benchmark=medium), [High](https://markofornoliak.github.io/desert-rasing/?benchmark=high) or [Ultra](https://markofornoliak.github.io/desert-rasing/?benchmark=ultra). Keep the tab visible and the device in one orientation. The test drives through the dry lake, jump and oasis using the selected preset and the normal pixel budget. It displays average frame rate and p95 frame time. **Save JSON** exports the local measurements. The test sends no telemetry and leaves your race record and preferences alone.

## Develop

Use Node.js 24 and npm in a working copy. Players only need a browser.

```sh
npm ci
npm test
npm run dev
```

Run `npm run audio` to render the five example WAVs into `qa-output/audio/`. The examples isolate the stereo engine mix before the browser master gain, tire noise and wind. After installing Playwright Chromium, run `node tools/mix.js` for the whole Web Audio mix at 44.1 and 48 kHz. Files go to `qa-output/mix/`. See [measurements](BENCHMARKS.md#v8-and-race-update) for the signal and draw-budget tests.

For a production build and local preview, run the following in the project directory.

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

The Vite build targets modern Safari and uses relative asset paths. The two base material maps are generated before dev and build. The optional scan pack is checked in under `public/ultra/`. Vehicle decals, lighting map, signs and the type mask ship as pre-baked PNG data in `src/decals.json`. To regenerate that file after art changes, run `npx playwright install --with-deps webkit` and `npm run art`. The standard build needs no browser installation. `dist/` contains the complete static site. Serve it over HTTP or HTTPS. Directly opening the source HTML as a file will skip the build and module server.

| Source | Purpose |
|---|---|
| `src/course.js`, `src/race.js`, `src/drivetrain.js`, `src/traction.js` | Course geometry, gates, shortcuts, vehicle dynamics, AI, recovery and standings |
| `src/cars.js`, `src/mesh.js` | Procedural car bodies, wheels, fittings, material layers and batching |
| `src/desert.js`, `src/effects.js`, `src/*.vert`, `src/*.frag` | Terrain, sky, scenery, water rendering, trails, dust and color processing |
| `src/spray.js`, `src/waves.js` | Tire immersion, spray trajectories, shallow-water waves and foam |
| `src/ultra/`, `tools/ultra.py` | On-demand Ultra scene, material shaders, lighting, camera and optional asset rebake |
| `src/main.js`, `src/measure.js`, `src/tour.js` | State, camera, fixed simulation clock, graphics settings, frame monitor and benchmark |
| `src/ui.js`, `src/style.css` | HUD, touch and keyboard input, menus |
| `src/cacti.js`, `src/breakage.js` | Breakable spatial grid, per-race state, vibration and pooled fragments |
| `src/contacts.js`, `src/audio.js`, `src/v8-worklet.js`, `tools/engine-wav.js` | Web Audio graph, spatial sound, V8 synthesis and offline renders |
| `tools/bake-art.js`, `src/decals.json` | Artwork generator and its bundled images |
| `tools/surfaces.js` | Seeded noise, cracked clay, packed normal and height textures |
| `tests/`, `evidence/` | Checks, benchmarks, screenshots and recorded measurements |

Three.js, simplex-noise, Anton, Barlow and Barlow Condensed are bundled from locked npm packages. Geometry, decals, the base sky and sounds are generated in code. Ultra also uses CC0 scans. The running game uses no CDN, remote game engine or backend.

## Deploy

The live project uses [GitHub Pages](https://markofornoliak.github.io/desert-rasing/). The [Pages workflow](.github/workflows/pages.yml) installs locked packages, runs the Node tests, builds with Vite and deploys only `dist/` on a push to `main`. To redeploy the same branch, select **Run workflow** in [Actions](https://github.com/markofornoliak/desert-rasing/actions/workflows/pages.yml). A fork needs **Settings → Pages → Build and deployment → Source → GitHub Actions**. The build also works under a different repository subdirectory.

The [browser checks](.github/workflows/browser.yml) and [macOS Safari check](.github/workflows/safari.yml) run independently of deployment on relevant code changes. The [iOS Simulator workflow](.github/workflows/ios.yml) can be started from Actions and runs when that test changes. See [measurements and reproduction steps](BENCHMARKS.md), [known limitations](KNOWN_ISSUES.md), [priorities](IMPROVEMENTS.md) and [change log](CHANGELOG.md).
