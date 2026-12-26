# Measured results

26 December 2026 · Dust Rush on [GitHub Pages](https://markofornoliak.github.io/desert-rasing/)

## What was measured

The release uses a 120 Hz physics clock. A display frame can include several physics steps. Browser frame intervals, CPU submission time, WebGL query time and CPU-only simulation time are separate measurements.

The goals are a stable 30 FPS on lower-powered devices, 45–60 FPS on mid-range devices and 60 FPS or better at the high end. Frame budgets are 33.33 ms at 30 FPS and 16.67 ms at 60 FPS. A short run on a hosted Mac cannot establish sustained performance on a particular phone or tablet.

## Safari

A [hosted macOS run](https://github.com/markofornoliak/desert-rasing/actions/runs/51866532759) used Safari 27.2 on macOS 26.7.3. The WebGL 2 context initialized, Start Race activated the AudioContext, the test car accelerated and the race paused. The test requested 60 draws at High, 1200 × 748, using the manual QA loop. Its 59 intervals had a median of **17 ms** and p95 of **31 ms**. Median submission was 2 ms. GPU query and heap values were unavailable. The final frame reported 129 calls and 473,684 submitted triangles. The driver's original full-window snapshots were blank, so this run provides timing evidence only.

The [subsequent capture run](https://github.com/markofornoliak/desert-rasing/actions/runs/51924994935) hit a lost context between the menu and grid. The game paused and the control assertion correctly failed. The revised capture code reads one buffer per scene and encodes it in Node. Browser timing runs separately from screenshots.


## Browser and gameplay checks

| Test | Result |
|---|---|
| Node regression suite | 13 of 13 passed. Covers water visibility, empty nitro, geometry equivalence, course projection, reverse and throttle, drift grip, boost, recovery, collisions, ordered gates, water, jumps, deterministic results, shortcuts and steering assist. |
| [Linux browser CI](https://github.com/markofornoliak/desert-rasing/actions/runs/51927037734) | Playwright Chromium 145.0.7632.6 and WebKit 26.0 both passed the control and race suite. Forced WebGL context loss and restore passed on both. |
| Local Chromium 143 and WebKit 26.0 | A simulated driver completed all three laps on the generated course, finishing fifth in about 186.5 simulated seconds. Keyboard acceleration, braking logic, drift, recovery, pause, blur, resume, replay, presets and layout changes were covered. Chromium injected two- and three-contact touch sequences. WebKit exercised taps and keyboard input. |
| [WebKit benchmark in Linux CI](evidence/verification.json) | With software rendering at 720 × 360 Medium, the dry lake averaged 13.8 FPS, the jump 14.2 and the oasis 14.5. The corresponding p95 intervals were 83, 78 and 85 ms. This environment missed all frame-rate targets. |
| Public site | All 17 static files matched the corresponding local production files. A separate WebKit smoke test loaded the Pages assets, started from a tap, accelerated past 25 km/h, paused and resumed with no recorded page or HTTP errors. In this container the browser used Node's trusted HTTPS transport for the public URLs. |

The browser race suite manually advances deterministic simulation and draws selected frames. The public smoke test uses the normal animation loop. The [screenshots](evidence/) document exactly the tested views. Controls and frames captured in QA mode use one drawing pixel per CSS pixel. Normal play and the public device benchmark respect the selected resolution cap.

### Portrait controls

I compared frames on [a phone viewport](evidence/phone-portrait.jpg) and [a tablet viewport](evidence/tablet-portrait.jpg) after moving the speed display up to clear the rear lamps. In a Linux WebKit 26.0 preview, the 390 × 745 and 1032 × 1264 views both passed center hit tests on all six driving controls. Steering buttons measured 58 × 58 and 107 × 107 CSS pixels respectively. The smaller view's drift and nitro targets measured 58 × 45. The script played three laps with a simulated driver, checking the dry lake, water crossing, pause and results. These are viewport tests with the touch layout forced on.

## Renderer comparison

The [six matched runs](evidence/paired-runs.json) compare build `1726a73` with `9999a37`. Each ran the same scene sequence in Chromium 143 with ANGLE SwiftShader on Linux, 640 × 360, Medium. Both pages were rebuilt from source. Three pairs were run sequentially, with order reversed for the middle pair. Each scene had two warm-up draws and ten measured draws. Each reported value below is the median of the three run medians.

| Scene | Complete ms before → after | CPU ms before → after | GL timer ms before → after | Draws before → after | Triangles before → after |
|---|---|---|---|---|---|
| Menu | 447.5 → 372.0 | 4.7 → 3.2 | 463.58 → 334.24 | 34 → 27 | 137,168 → 142,792 |
| Grid | 530.7 → 635.6 | 6.9 → 6.1 | 530.77 → 590.03 | 163 → 119 | 384,362 → 389,942 |
| Dust | 720.3 → 446.1 | 5.9 → 4.7 | 654.33 → 398.34 | 154 → 112 | 388,188 → 393,772 |

The change retained more ramp triangles while sharing vertices, instancing wheels, culling flags and reducing redundant draws. Moving dust improved in all three pairs. The starting grid regressed in two. Frame costs varied substantially, including 362.9–835.6 ms on the revised grid. This prompted the parked-shadow follow-up.

### Parked shadow follow-up

After the regression, the game began updating shadows at 10 Hz during the parked countdown. Movement and recovery restore the normal cadence. The earlier and revised production builds ran side by side in separate pages in one Chromium process. The script advances both cameras by 1/60 s per draw and times three groups of 12 draws per build. It alternates test order and discards the first draw of each group. Here are the upper medians of the complete timings in milliseconds.

| Countdown segment | Prior | Shadow reuse |
|---|---:|---:|
| 1 | 696.8 | 374.8 |
| 2 | 486.6 | 544.0 |
| 3 | 735.2 | 389.1 |
| Median of the three segments | 696.8 | 389.1 |

Two segments improved. One slowed down. Median CPU submission across segments fell from 8.3 to 4.2 ms. Reused frames omitted eight draws and 56,996 triangles. Both builds reported 105 calls and 358,290 triangles at the moving checkpoint. The [prior frame](evidence/parked-prior.jpg), [new frame](evidence/parked-current.jpg) and [raw measurements](evidence/parked.json) document this trade-off. To repeat it, serve the prior build on port 4174 and the current build on 4173 and run `node tests/parked.js`.


The complete timing includes a deliberate one-pixel readback and synchronization. It bounds software rendering cost and introduces a stall absent from normal gameplay. CPU time is the JavaScript work up to render submission. GL queries are asynchronous and measure the software graphics path here. They cannot establish utilization on a physical GPU. The profiler selects the upper middle sample for an even count. With ten samples p95 is the maximum. [Raw iterations](evidence/measurements.json) include earlier single runs, whose timing should be interpreted with the same caution.

### Visibility and water reflections

[Replay comparison](tests/visibility.js) uses two isolated builds in one browser process at Medium, 640 × 360. Each pair visits the same fixed simulation time. The order alternates and both sides warm up twice at each camera position. The timed loop waits for one pixel to finish. A separate read compares every RGB pixel after the timing window.

I first tested tighter bounding boxes for all terrain and cliff tiles plus a visibility test for the oval water surface. All 16 images matched in each browser. [WebKit](evidence/webkit-visibility.json) improved slightly, from 80 to 79 ms overall, with eight samples per scene. [SwiftShader](evidence/chromium-visibility.json) went from 302.8 to 352.6 ms overall, with four samples per scene. There were large swings even at points with the same draw count. The additional tile checks usually culled little geometry, so the final build retains only the test for skipping the invisible mirror.

The [revised WebKit run](evidence/webkit-pond.json) again matched every pixel at 16 positions against `94d98c1`. Median complete time across 128 draws stayed at 102 ms. Across the 48 dry-to-wet and exit draws from 31.2 to 37.2 seconds, median time changed from 105 to 102 ms, and total time increased from 5,662 to 5,903 ms. Skipping the off-screen mirror saved 148 draws and 513,424 submitted triangles. The benefit in submitted work is clear. Timing on the shared Linux host remains variable.

To reproduce the last comparison, serve `94d98c1` on port 4174 and this build on port 4173. Run `WEBKIT=1 N=8 node tests/visibility.js`. For six views at the exit run `EXIT=1 N=8 node tests/visibility.js` in Chromium.

## Physics

`npm run bench` on an AMD EPYC 9V74 x64 host using Node v24.24.0 warmed up for 10 simulated seconds, then drove six cars to completion three times. Each timed sample comprises two 1/120 s ticks for all active vehicles. This excludes drawing, audio, browser overhead and obstacles registered by the scenery builder.

| Run | Samples | Median ms | p95 ms | Process CPU ms |
|---|---:|---:|---:|---:|
| 1 | 12,025 | 0.0451 | 0.1049 | 812.2 |
| 2 | 12,025 | 0.0446 | 0.1351 | 820.7 |
| 3 | 12,025 | 0.0447 | 0.0951 | 634.2 |

All three runs returned the same finishing times. The automated player finished at 186.458 s with a peak of 164.93 km/h and maximum continuous airtime of 1.058 s. The last rival finished at 200.417 s. The physics results do not predict rendered FPS.

### Digital steering

Run `node evidence/digital-drive.js` to repeat the [keyboard-style trial](evidence/digital-drive.json). A course-aware script updated left, right, throttle, brake and nitro every 50, 100, 150 or 200 ms. Each interval was tested with steering assist on and off. All eight runs finished first in 164.717–166.650 simulated seconds with zero recoveries. Throttle alone with assist enabled took 194.783 seconds, placed fifth and triggered 12 recoveries. This checks the player input model without generated obstacles, human reaction time or rendering. The `hitIncrements` field counts rises in the impact envelope, including landings.

### Empty nitro regression

The control case starts at 16 m/s on the grid with no charge. Before the fix, holding throttle and boost for 240 ticks produced 120 boost pulses. At the two-second mark it reached 127.077 km/h compared with 92.959 km/h on throttle alone. Each regeneration tick had paid for an entire boost tick. The corrected car matched the throttle-only car at every tick and ended at 92.959 km/h with 3.8% charge. A fresh press above 3% charge works again. The [regression test](tests/physics.test.js) covers both a held button and rapid tapping. The digital steering trial produced identical results after this change.

## Restart and memory test

Chromium at 480 × 270 Medium ran six races, then an independent 18-race pass. Each cycle sampled seven race states and returned to the menu. It forced garbage collection before querying the heap. This accelerates simulated time and leaves most frames undrawn.

| Metric | First race | Race 18 |
|---|---:|---:|
| Tracked geometries | 210 | 210 |
| Tracked textures | 16 | 16 |
| V8 backing storage, bytes | 20,384,004 | 20,384,004 |
| V8 used heap, bytes | 7,978,088 | 8,515,296 |

The 537,208-byte increase motivated a longer retention study. Full samples are in [measurements.json](evidence/measurements.json).

### Sixty-race heap follow-up

A [60-race repeat](evidence/retention.json) on build `94d98c1` added V8 heap snapshots at cycles 2, 18, 40 and 60. The script collects garbage before recording used heap. The snapshot groups objects by type and sums their shallow sizes. It saves only aggregate counts.

| Race | Used heap in bytes | Code in bytes | Audio buffer sources | Audio filters |
|---|---:|---:|---:|---:|
| 2 | 8,104,240 | 3,060,172 | 6 | 6 |
| 18 | 8,503,672 | 3,441,592 | 6 | 6 |
| 40 | 8,645,020 | 3,572,652 | 6 | 6 |
| 60 | 8,660,264 | 3,586,260 | 6 | 6 |

From race 2 to 60, used heap rose by 556,024 bytes. The dominant snapshot change was 526,088 bytes in the V8 code category. The two measurements use different accounting, so this is evidence consistent with engine warm-up. Between races 40 and 60, the net increase was 15,244 bytes. All 60 cycles had 210 tracked geometries, 16 textures, one document, 207 DOM nodes and 73 event listeners. Backing storage at all four snapshots was 20,387,930 bytes. A browser process and its GPU allocations can use additional memory. A continuously rendered physical device test remains open.

## Reproduce

Run the following on a development machine with Node.js 24.

```sh
npm ci
npm test
npm run bench
npm run build
npx playwright install --with-deps chromium webkit
npm run preview -- --host 127.0.0.1
```

With the preview running, use a second terminal in the project directory.

```sh
export URL=http://127.0.0.1:4173/
node tests/controls.js
WEBKIT=1 node tests/controls.js
DRIVE=1 W=1280 H=720 OUTPUT=qa-output/desktop/ node tests/visual.js
WEBKIT=1 DRIVE=1 TOUCH=1 W=844 H=390 OUTPUT=qa-output/phone/ node tests/visual.js
N=10 LEVEL=1 node tests/profile.js
N=60 CENSUS=2,18,40,60 node tests/soak.js
WEBKIT=1 node tests/live.js
WEBKIT=1 node tests/tour.js
```

The optional `CHROMIUM` variable selects a local executable. Profile levels 0 through 3 select Low through Ultra. The simulator workflow uses an isolated Xcode runtime. The Safari workflow uses a fresh macOS runner. Both save artifacts in Actions. The [device benchmark](https://markofornoliak.github.io/desert-rasing/?benchmark=medium) uses the normal animation clock, warms each segment, then samples at least 2.5 seconds and five intervals. Average FPS covers the timed segment. Percentiles use up to the latest 180 intervals. For sustained tests use the in-game performance display as well.
