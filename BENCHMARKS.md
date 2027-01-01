# Measured results

[Published game](https://markofornoliak.github.io/desert-rasing/)

## Hero #07 detailization — main-character-detailization

Approved base `52dbff22f5dd455711ff57b0307cfbef863e8b16` (includes the published Ultra running gear). Node 24.24.0, Chromium 143.0.7499.0, Linux ANGLE SwiftShader. Only turquoise model #07 is refined: bounded adaptive section tessellation and angle/area-weighted panel normals; formed louvers, grille, rolled bumper and sill, layered optical rings, wheel/hub hardware, articulated lower-tier suspension and instrumentation. Preserve the existing roof/glazing junction and use one formed roof seal rather than overlapping rails. High/Medium and compact #07 body variants use actual projected pixels with hysteresis; macro silhouette, lights, hubs and running gear remain at small size. No renderer resolution, terrain, simulation, contact, camera or control changes. Existing scan assets only; derivative micro-normal on Ultra, geometric normals and material roughness in lower tiers.

Three alternating isolated pairs, same seed 315, fixed 640 × 360 buffer, five warm-up and 20 fenced draws per scene; pack at camera [5.4,5.9,10.5,1,51,-6] and jump/chase t=7.22 s. Medians of the three run-level p50/p95/p99:

| Preset / scene | p50 ms | p95 ms | p99 ms | CPU ms | Calls | Submitted triangles | CPU geometry MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low pack | 133.6 → 129.1 | 154.4 → 142.7 | 154.4 → 151.8 | 2.0 → 2.1 | 101 → 104 | 255654 → 259822 | 22.9 → 24.4 |
| Low chase | 130.7 → 128.2 | 149.0 → 135.8 | 184.3 → 137.5 | 1.7 → 1.6 | 81 → 84 | 210402 → 214570 | 22.9 → 24.4 |
| Medium pack | 156.5 → 152.8 | 179.2 → 167.8 | 182.0 → 171.8 | 2.2 → 2.2 | 107 → 110 | 301056 → 305224 | 22.9 → 24.4 |
| Medium chase | 161.2 → 167.8 | 181.3 → 197.5 | 222.6 → 211.6 | 2.1 → 2.1 | 94 → 97 | 327460 → 336676 | 22.9 → 24.4 |
| High pack | 166.1 → 167.6 | 206.4 → 185.8 | 206.6 → 195.7 | 2.3 → 2.3 | 108 → 111 | 342430 → 336962 | 25.9 → 27.9 |
| High chase | 190.4 → 183.9 | 202.7 → 197.4 | 243.5 → 205.8 | 2.2 → 2.2 | 103 → 106 | 469292 → 453924 | 26.7 → 28.7 |
| Ultra pack | 391.4 → 395.0 | 447.3 → 425.4 | 451.5 → 434.5 | 3.5 → 3.5 | 173 → 173 | 907565 → 913297 | 64.3 → 66.0 |
| Ultra chase | 394.3 → 388.0 | 431.6 → 417.2 | 446.0 → 448.1 | 3.0 → 3.1 | 160 → 160 | 1148634 → 1160178 | 66.4 → 68.1 |

The earlier full series showed a repeatable Medium pack p95 +13.5%, High chase p95 +11.1%. Optimization compacted invisible lower wheel internals, preserved physical articulated mounts, deferred microscopic differential normals to Ultra, cached parked gear matrices, drew hidden gear after body/tire depth, and used a prebuilt compact 07 mesh for small projected footprints. The final matched High pack/chase images retain visible identity, wheel hardware, optical shape and the whole environment; the compact variant only omits close-up construction. Do not equate fewer submitted triangles in High with reduced buffer size or hidden scenery. The final Medium chase frozen p95 is +8.9%; an independent dynamic sequence advancing the same actual simulation on every draw instead gives p50/p95 156.1/191.9 → 151.4/172.5 ms. Dynamic Low 128.6/157.9 → 122.5/140.6, High 178.0/194.0 → 180.4/188.9. Ultra short dynamic (16 samples, so p95/p99 are maxima) 396.9/447.2 → 391.1/529.1 with long outliers. Longer isolated Ultra recheck (10 warm-up, 32 dynamic draws, 3 pairs) p50/p95/p99 398.7/474.4/477.0 → 407.1/477.1/509.4 ms. Same-build Ultra A/A control p50/p95/p99 398.5/450.3/497.7 → 416.5/506.3/510.8. Hence no sustained substantial tail regression was established across matched static and actual-motion series, although individual tails vary and no native-device FPS claim is made. Full raw samples and iteration tables accompany the release evidence; CPU typed arrays and heap are not VRAM, fenced software draws are not display intervals. No valid GPU timer samples in the paired fenced loops.

Forty matched 960×540 hero frames (four presets × menu/rear/front/side/cabin/jump/underbody/arch/ford/clay), 12 detail pairs, eight 640×360 pack/chase pairs: all six telemetry vectors, camera matrices and actual buffer sizes agree exactly. Five other models' base/high/Ultra mesh, tire, spring, optical and articulated geometry digests match the base; 20 rival menu canvas PNGs are byte-identical across all tiers. Three quality cycles restore High exactly; CPU objects/geometries/bytes stabilize at Low/Medium 277/252/25585328, High 277/254/27376328, Ultra 547/499/69180180. Low/Medium GL geometry count warms from 178 to 179 and levels off; High 181/18, Ultra 405/37 GL geometries/textures. Full populated three-lap replay in Arcade and Realistic: exact same results, six finishers, gate 37, zero recoveries. QA does not overwrite real records.

Reproduce with Node 24: `npm test`, `npm run bench`, `npm run build`. Serve immutable builds at /desert-rasing/ (PRIOR base, URL candidate). Run `PART=paired N=20 REPEATS=3 node tests/hero-review.js`; `PART=dynamic N=16 REPEATS=3 node tests/hero-review.js`; `LEVELS=3 PART=dynamic WARMUP=10 N=32 REPEATS=3 node tests/hero-review.js` (for A/A set URL=PRIOR). `PART=shots`, `PART=detail`, `PART=pack`, `PART=rivals` with separate OUTPUT for before/after, REFERENCE points to baseline results.json (rivals asserts actual PNG bytes); `PART=restore` compares High before/after and verifies races. Chromium production checks: `CHECK_ONLY=1 ART_REVIEW=1 node tests/ultra.js`, `PARTS=lifecycle,scenes,lower node tests/vehicle-selector.js`, `LEVELS=0,3 node tests/water.js`, `LEVEL=3 node tests/nitro.js`, `node tests/fallback.js`, `node tests/live.js`. 124/124 Node tests (123 before the context-lifecycle regression test), bench three successful completions, build with existing large-chunk warning. Independent Linux WPE WebKit 26.0 passes the same palette/High restoration, all six lifecycle/jump/arch/ford/clay tests, Low and Ultra water, and real-loop start/pause/resume with no errors; not a native Safari or device performance claim. The first published CI run 53205565755 detected seven WebKit INVALID_OPERATION deletions after context restore. Reproduced locally (eight errors, GL 1282) by High-rich → Medium → lose/restore → Low: a retained high body owned old renderer disposal listeners. Release transient high bodies during webglcontextlost, before Three initializes the new GL state. Focused tests/hero-context.js passes in Chromium and WPE (zero console errors, GL 0); both full controls.js runs complete three laps, context recovery and record guards, and WPE visual.js and tour.js pass. This fix changes only context-loss lifecycle, not normal drawing or geometry.

## Ultra 3D models — ultra-3d-models

Approved base `20c9a393ad2984a0d0890a0d7a831763aa71f09d`, Node 24.24.0, Chromium 143.0.7499.0, Linux ANGLE SwiftShader. Only the Ultra installation generates/refines new geometry: formed six-car exterior/cabin details, layered boulders and rock erosion, cactus areoles, forked shrubs, articulated palm leaflets and structural prop fittings. Preserve the earlier Ultra wheels, optics, exhaust tips, suspension, local coat shaders, scene lighting, camera, course and collider data. No new texture downloads. The base builder records static locations without changing its random calls or geometry.

The first two iterations added visible detail but had excessive canyon tail cost. The final iteration uses closed layered stone rings and lower-complexity branch cross-sections, preserves near/far stone profiles, and partitions exact static prop/cliff triangles into spatial cells with native per-pass frustum culling. Triangle attributes, original placement, draw distance and density are preserved; the depth/mirror passes see the same geometry. The cost is additional draw submissions and retained geometry buffers. No resolution, lighting, driving surface, collision or physics changes.

Three alternating isolated pairs, same seed 315, fixed 640 × 360 buffer, 5 warm-up frames and 16 readback-fenced draws for each scene. Pack = inspection [5.4,5.9,10.5,1,51,-6] at the starting grid; rocks = chase camera after 11.5 s of deterministic auto replay. Every pair's camera matrices, all six telemetry vectors and buffer size agree exactly. Use the median of each run's p50/p95 across three runs. These are elapsed completed draws in a software renderer, not hardware display FPS or input latency. The readback fence forces GPU completion; no valid disjoint-query samples in this loop.

| Scene | p50 ms | p95 ms | CPU submission ms | Calls (all passes) | Submitted triangles | Geometry CPU MiB | GL geometries / textures | Median JS heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pack | 396.1 → 373.9 | 435.1 → 407.9 | 3.0 → 3.7 | 120 → 169 | 962,262 → 868,269 | 49.06 → 63.38 | 185/34 → 343/34 | 151.70 → 151.95 |
| Rocks | 440.7 → 432.1 | 514.9 → 481.1 | 2.6 → 3.1 | 101 → 118 | 944,012 → 918,741 | 50.75 → 65.32 | 189/34 → 347/34 | 139.13 → 158.20 |

| Repeat | Pack base p50/p95 | Pack final p50/p95 | Rocks base p50/p95 | Rocks final p50/p95 |
| --- | ---: | ---: | ---: | ---: |
| 1 | 390.2 / 460.6 | 354.0 / 379.8 | 440.7 / 514.9 | 427.0 / 461.3 |
| 2 | 399.3 / 435.1 | 373.9 / 407.9 | 444.2 / 490.7 | 442.5 / 481.1 |
| 3 | 396.1 / 428.0 | 376.9 / 422.4 | 431.6 / 551.2 | 432.1 / 507.5 |

Pair 3 rock p50 is 0.5 ms slower; the tail improves in all three pairs. No sustained regression above the base spread in the measured scenes. The original, unpaired rough iterations' rock medians were 457.5 and 468.9 ms versus the first baseline's 429.4 ms, motivating redistribution. Geometry bytes are CPU typed arrays and instance buffers, not measured VRAM. More draw calls may be material on native GPUs; measure them there.

Thirty-two matched 960 × 540 frame pairs (six cars × menu/grid/chase, seven normal course checkpoints, seven extra inspection checkpoints) have exactly identical camera matrices, all six driver telemetry vectors and buffer dimensions. Compare the original renders and annotated evidence. The additional merged opaque triangle counts are #07 4,968, Vega 5,808, Rook 3,808, Jett 3,636, Bishop 6,000, Flint 6,004. These figures are local body mesh additions, not additional per-frame draws. The original lower-resolution LOD hysteresis remains; large close and far stone shapes use the same section profile rather than unrelated silhouettes. No new fading or crossfade shader.

Three High → Ultra → High round trips: 273 / 250 scene objects/geometries, 27,171,960 CPU geometry bytes, GL 173 geometries / 18 textures on every restored High. Installed Ultra settles at 535 / 495, 69,585,308 bytes, GL 398/37 on each cycle, including hidden base resources. Restored High PNG is byte-identical across both builds and all tested exits; Low/Medium/High grid hashes match and no Ultra assets are requested while in the lower presets. No progressive scene/resource growth was observed in three cycles.

The populated course completes in both modes with six finishers, three laps, gate 37 and zero recoveries; every baseline/final result is exactly equal. The 10 s silent motion evidence is 120 actual QA-rendered 640 × 360 frames at 12 fps playback, not realtime display measurements. The player passes Bishop at race t=14.533 s, distance 420.047 m, 128.77 km/h, and 25 sampled frames report wet contact. The road remains readable in the sampled start, tower, arch, passing and ford scenes. The raw images, all frame times, telemetry, hashes and logs are delivered privately.

Reproduce with Node 24: `npm test`, `npm run bench`, `npm run build`, then serve both immutable production builds under /desert-rasing/. Run `PRIOR=http://127.0.0.1:4173/desert-rasing/ URL=http://127.0.0.1:4176/desert-rasing/ PART=paired OUTPUT=qa-output/ultra3d-paired node tests/ultra3d-review.js`. For visual A/B run `PART=shots` and `PART=details` on each build; optional `REFERENCE` points to the baseline JSON and enforces exact matching. `PART=restore` asserts return-to-High pixels and bounded resources; `PART=motion` verifies a real pass and wet samples. The production scripts used `CHECK_ONLY=1 node tests/ultra.js`, `PARTS=lifecycle,scenes node tests/vehicle-selector.js`, `LEVELS=3 node tests/water.js`, `node tests/cacti.js`, `LEVEL=3 node tests/nitro.js`, `node tests/fallback.js`, and `node tests/live.js`. Chromium passed all listed production checks, and Linux WPE WebKit 26.0 separately passed the Ultra water render, race-time quality lifecycle and real-loop start/pause/resume. Node unit suite: 118/118; bench three successful completions; production build passed with the existing engine-size warning. Actual hardware display, VRAM and thermals are not available in this Linux environment.

## Gear cut and axle timing — audio-axle-gear

Approved base b1ab2945b6e310de5d5a1ff9111e18d0a0d82282; Node 24.24.0, Chromium 143.0.7499.0, Linux WPE WebKit 26.0. Record the original 15 s full browser mix (tools/mix.js) and matched 23 s comparison (tools/audio-compare.js) at both 44.1/48 kHz before edits. The latter uses actual Motor, AudioWorklet, filters and limiter in OfflineAudioContext at 120 Hz physics and nominal 30 Hz delivery, an intentionally delayed delivery, controlled equal-RPM load/reverse fixtures and deterministic course excerpts. No subjective listening or speaker/phone timing claimed; no samples or music added.

The manual launch shifts at race time 1.300 s. Delivery at 1.500 s saw cut=0, shifts=1 and throttle=1, losing the torque cut. A local 140 ms voice envelope now restores the missed cut (observed physical cuts retain their remaining duration); other engines are no longer attenuated by the player's clutch. In the level-matched traffic mix at 5.575–5.630 s mono RMS was -17.805 → -27.309 dBFS at 44.1 kHz, -19.185 → -28.504 dBFS at 48 kHz; 5.780–5.850 s recovers within 0.1 dB. Controlled two-engine plus road test mono RMS ratio 0.370, without changing rival/road frames. Starting/rejoining a voice accepts its current shift counter instead of replaying past clacks.

The real diagonal ford produces player axle 0,0,1,1 at physics 32.100, 32.192, 32.208, 32.308 s within one delivery (comparison t=16.433 s). Differential samples from the same Engines mixer, with and without each added event, locate the first changed sample:

| Rate | Original onset offsets (samples) | Fixed offsets (samples) | Fixed relative ms |
| --- | --- | --- | --- |
| 44.1 kHz | 0 / 4042 / 4410 / 4410 | 0 / 4042 / 4777 / 9187 | 0 / 91.66 / 108.32 / 208.32 |
| 48 kHz | 0 / 4400 / 4800 / 4800 | 0 / 4400 / 5200 / 10000 | 0 / 91.67 / 108.33 / 208.33 |

The original 100 ms delay cap collapsed distinct rear strikes. Keep physical offsets, preserve pending order between deliveries, and discard stale manual-advance events outside a quarter second. The 24-event queue and 16-voice bank are bounded; prefer the human axle pair when crowded. Real reverse-entry control (negative initial velocity outside the actual ford, then unchanged Race) emits rear/front at 34.783 / 35.075 s Arcade and 39.908 / 40.233 s Realistic. Stationary continuous road/water input is zero; droplet tails decay independently of that input. Cactus, stone, metal and suspension transients retain their distinct synthesis. These are sample-relative timing measurements, not absolute acoustic latency.

| Comparison | Rate | Integrated LUFS before → after | True peak before → after | Matched LUFS | Matched true peak before → after |
| --- | --- | --- | --- | --- | --- |
| Standard 15 s full mix | 44.1 | -17.3 → -17.2 | -2.2 → -2.2 dBTP | raw | raw |
| Standard 15 s full mix | 48 | -17.4 → -17.3 | -2.2 → -2.2 dBTP | raw | raw |
| 23 s scene comparison | 44.1 | -18.8 → -18.9 | -3.0 → -3.0 dBTP | -18.0 | -2.2 → -2.1 dBTP |
| 23 s scene comparison | 48 | -18.8 → -18.8 | -2.9 → -2.9 dBTP | -18.0 | -2.1 → -2.1 dBTP |

A/B WAV files use constant gain only (+0.8 / +0.9 dB at 44.1 kHz, +0.8 / +0.8 dB at 48 kHz). FFmpeg EBU R128 integrated loudness/true peak; raw PCM and scene RMS/mono levels accompany the private evidence. The physics step and delivery traces match exactly across A/B. Chromium and WPE real-time sound checks (normal AudioWorklet and forced ScriptProcessor fallback, three mute/blur/background-path/resume/restart cycles) passed on both versions: 1 AudioContext, 1 master, 5 connected game nodes and 5 connections throughout, excluding destination and test analyser; mute level below 0.0001. No listener or physical device review.

Node 128-frame stereo mixer at 48 kHz, 4,000 quanta: one voice median/p95 0.0111/0.0116 → 0.0108/0.0110 ms; six voices 0.0353/0.0600 → 0.0345/0.0524 ms (host-dependent, not a hardware gain). Separate matched Medium Chromium SwiftShader replay, actual 640×360, sound off, seed 315, 3×12 fenced frames: median run p50 226.8 → 226.7 ms, p95 377.9 → 325.8 ms, 128 calls, 544,838 triangles, 174 GL geometries, 18 textures identical. Grid and dust JPEGs byte-identical; camera, buffer, distance equal in all three repeats. This is a rendering guard, not measured display FPS or proof of audio-device throughput.

Production preview under /desert-rasing/ passed sound, live, controls, water, cactus, nitro, matched replay; WPE sound/live passed. The two populated-course results are exact before/after, all six finishers, three laps, gate 37, no recoveries in both modes. All three CPU bench finish/lap vectors match. Final Node unit suite and build pass. Reproduce with node --test tests/audio.test.js, npm test, npm run bench, npm run build, URL=http://127.0.0.1:4173/desert-rasing/ node tests/sound.js, RATE=44100,48000 OUTPUT=qa-output/mix node tools/mix.js, RATE=44100,48000 OUTPUT=qa-output/audio-compare node tools/audio-compare.js, node tests/mixer-bench.js, npm run audio (isolated engine only). Raw results, sample offsets and timecodes are in the private A/B evidence. No publication.

## Cosmetic vehicle selector — car-selector

Approved base 2c1320e883b7b1e67d1db865d224d9d47b7f1c7c; Node 24.24.0, Chromium 143 ANGLE SwiftShader on Linux. Fixed seed 315, actual 640 × 360 buffer, #07, same menu or six-car grid/dust sequence. Initial 3 × 12 fenced draws per preset, then three alternating baseline/final pairs × 24 draws with five warm-ups. All 24 paired canvas PNGs are byte-identical across the two builds; camera matrices, buffer sizes, draw calls and triangles match within each pair. The table uses medians of the three run-level statistics. FPS is the reciprocal of the median fenced interval, not native display FPS.

| Preset / scene | p50 ms | p95 ms | p99 ms | median FPS | CPU ms | GL query ms | Calls (both) | Triangles (both) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low / menu | 110.3 → 119.5 | 128.1 → 131.4 | 137.6 → 155.7 | 9.1 → 8.4 | 1.2 → 1.1 | 105.8 → 118.7 | 26 | 134,792 |
| Low / grid | 165.6 → 158.3 | 214.4 → 197.3 | 224.7 → 208.8 | 6.0 → 6.3 | 1.8 → 1.8 | 140.7 → 143.9 | 101 | 244,656 |
| Medium / menu | 121.6 → 122.2 | 139.5 → 137.3 | 141.4 → 140.4 | 8.2 → 8.2 | 1.2 → 1.2 | 117.5 → 114.0 | 27 | 134,794 |
| Medium / grid | 182.6 → 179.0 | 247.4 → 237.7 | 250.3 → 245.2 | 5.5 → 5.6 | 2.3 → 2.1 | 177.0 → 159.9 | 114 | 350,776 |
| High / menu | 139.3 → 137.1 | 154.2 → 159.1 | 155.4 → 184.5 | 7.2 → 7.3 | 1.2 → 1.2 | 138.9 → 130.4 | 27 | 144,430 |
| High / grid | 238.3 → 208.7 | 293.9 → 268.3 | 342.6 → 320.2 | 4.2 → 4.8 | 2.5 → 2.3 | 212.5 → 198.5 | 120 | 486,442 |
| Ultra / menu | 263.0 → 251.5 | 286.6 → 285.9 | 295.0 → 300.8 | 3.8 → 4.0 | 1.5 → 1.6 | 248.8 → 242.3 | 39 | 314,406 |
| Ultra / grid | 428.2 → 422.7 | 484.1 → 484.0 | 507.4 → 504.3 | 2.3 → 2.4 | 2.8 → 3.0 | 402.4 → 404.1 | 137 | 1,341,144 |

The initial Low reading was slower; alternating pairs kept the six-car grid p50/p95 at or below baseline in every preset. The paired Low menu p50 remained +8.3%; the same-build three-pair diagnostic retaining all GPU work, layout and resolution but toggling only selector visibility measured p50 110.7 ms visible vs 110.2 hidden and p95 127.9 vs 127.1. The High menu tail varied by run. No causal renderer regression was confirmed; do not lower resolution or geometry on this evidence. Shader/GL timings are from software rendering, not GPU hardware. tests/ultra.js also matched Low/Medium/High grid hashes and restored High exactly after Ultra. Visible real-time Auto did not request Ultra assets.

T0–T8 High resource stress, actual 960 × 540 buffer, 12 fenced samples at major stages after garbage collection; selected model/camera can differ by stage, so use the paired table for matched performance. T2 includes all six cached High bodies; T6 denotes ten High/Ultra round trips and T7 ten menu/race/menu cycles. T3/T4/T5 are additional 50/100/500 automated clicks, with one render per 50 or final burst. The same functional stress passed a second time without timing. One renderer and canvas throughout.

| Stage | Selected | Scene objects | CPU geometries | CPU geo MB | Programs | GL geometries/textures | JS heap MB | p50 ms | p95 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T0 | turquoise-07 | 273 | 248 | 25.38 | 19 | 39/14 | 37.14 | 256.7 | 311.5 |
| T1 | turquoise-07 | 273 | 248 | 25.38 | 19 | 39/14 | 37.48 | 276.8 | 308.5 |
| T2 | flint | 273 | 253 | 30.61 | 21 | 54/14 | 43.07 | 233.8 | 297.0 |
| T3 | jett | 273 | 253 | 30.61 | 21 | 54/14 | 43.09 | 210.4 | 234.1 |
| T4 | vega | 273 | 253 | 30.61 | 21 | 54/14 | 43.60 | 212.5 | 225.7 |
| T5 | jett | 273 | 253 | 30.61 | 21 | 54/14 | 43.61 | 200.8 | 240.4 |
| T6-10 | flint | 273 | 253 | 30.61 | 25 | 55/14 | 61.16 | 212.6 | 266.8 |
| T7-10 | jett | 273 | 253 | 30.61 | 29 | 177/18 | 62.12 | 218.4 | 363.0 |
| T8 | turquoise-07 | 273 | 253 | 30.61 | 29 | 177/18 | 62.23 | 262.1 | 295.0 |

The five additional lazy High meshes account for 5.23 MB of CPU geometry after cycling all choices. Scene objects, CPU geometries, materials and texture count then stay bounded; GL buffers are populated by the first six-car races and stabilize at 177 geometries/18 textures. The loaded Ultra module and warmed caches account for the higher retained JS heap after quality cycling; heap is not VRAM. T6 program count reaches 25 and T7 reaches 29, then stays stable.

All 36 ordered assignments, 24 High/Ultra × Arcade/Realistic configurations, 12 three-lap player replays, full six-finisher course simulation in both modes, all six models at Low/Medium, 9 viewport sizes, DPR 2/3 with simulated insets/reduced motion, swipe/cancel/blur/rotation/keyboard/storage failures, live Jett start and restart, jump/arch/ford/clay for all six, and three race-time High/Ultra round trips passed. Chromium 143 and WPE WebKit 26.0 Linux passed selector gestures/lifecycle/live and original control/context-restoration checks. Records are never overwritten by QA. Original Race slots, tick rate, course, controls, audio and effects are unchanged. Reproduce with npm test, npm run bench, npm run build, then npm run check:browser -- vehicle-selector (select subsets using PARTS=matrix,stress,layouts,gestures,lifecycle,live,lower,scenes; TIMED_STRESS=1 PARTS=stress for fenced stress). Raw runs, exact matched frames, screenshots and scripts are in the private evidence package. Physical phones, Catalina/Windows GPUs, native safe-area values, long-term thermal behavior, GPU memory bytes, and hardware display latency are not measured.

## Advanced Ultra vehicle refinement — cars-detailed

Approved base `489165a` (full `489165a7d25499e94cec81cf0c97464f12c81cb0`). Node 24.24.0; Chromium 143 Linux ANGLE SwiftShader. Actual 640 × 360 buffer, seed 315, fixed wide grid camera [5.4,5.9,10.5,1,51,-6], all six cars visible; 3 × 16 measured frames per preset after 3 warm-ups, alternating order, matched camera/state/buffer. These are forced QA RAF intervals, not a physical display-rate measurement. GPU queries are software renderer timings, heap is not VRAM.

| Preset | p50 ms | p95 ms | median FPS¹ | CPU ms | GPU ms² | GPU samples | Calls | Triangles | Geometries / textures | JS heap MiB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low | 119.5 → 120.8 | 295.6 → 313.0 | 8.37 → 8.28 | 2.6 → 1.7 | 137.27 → 120.82 | 3.0 → 3.0 | 102 → 102 | 256748 → 256748 | 114 / 15 → 114 / 15 | 43.57 → 43.73 |
| Medium | 149.4 → 161.6 | 356.1 → 342.3 | 6.69 → 6.19 | 2.5 → 2.9 | 153.21 → 160.41 | 5.0 → 4.0 | 114 → 114 | 368378 → 368378 | 156 / 18 → 156 / 18 | 43.71 → 43.70 |
| High | 163.1 → 176.1 | 335.8 → 413.4 | 6.13 → 5.68 | 2.6 → 2.3 | 172.28 → 180.39 | 5.0 → 5.0 | 121 → 121 | 443124 → 497228 | 157 / 18 → 158 / 18 | 44.24 → 47.61 |
| Ultra | 360.1 → 393.6 | 810.0 → 903.9 | 2.78 → 2.54 | 2.9 → 3.3 | 391.17 → 396.06 | 5.0 → 5.0 | 123 → 137 | 1052788 → 1338548 | 156 / 37 → 166 / 37 | 145.92 → 140.05 |

The 60-frame Ultra sustained pair: p50 399.0 → 431.4 ms; p95 1071.5 → 1272.3 ms; GPU 378.11 → 439.43 ms (8 valid samples each). Ultra added 27.1% submitted triangles in wide pack; no resolution/scene changes. Low/Medium grid captures byte-identical. Additional High paired 3 × 30 explicit readPixels fence: p50 189.5 → 190.6 ms; p95 260.2 → 245.5 ms. The high unfenced tail did not persist with the explicit fence. More Ultra geometry costs time in software; native device performance not verified.

Matched primary chase (readback fence, 3×12 per preset):

| Preset | p50 ms | p95 ms | mean completed frames/s¹ | GPU ms² |
| --- | --- | --- | --- | --- |
| Low | 173.10 → 164.00 | 218.30 → 217.80 | 5.56 → 5.67 | 155.63 → 149.52 |
| Medium | 204.00 → 194.40 | 255.80 → 246.20 | 4.64 → 4.71 | 188.14 → 183.54 |
| High | 226.50 → 234.10 | 279.20 → 289.60 | 4.23 → 4.22 | 209.31 → 214.02 |
| Ultra | 434.30 → 474.30 | 497.90 → 587.20 | 2.24 → 2.04 | 423.81 → 454.88 |

Car CPU typed-array bytes in isolated scene/resource restoration: Low/Medium 4,451,828 both, High 4,451,828 → 7,582,892, Ultra 4,566,380 → 11,760,052, no new textures. Return to Low/High restores exact vehicle geometry/byte counts. Raw before/after shots, motion, all timings, validation logs and reproduction scripts delivered in the private evidence archive. 95 unit tests passed; bench and full populated course both modes preserve all six finish times, three laps and gate 37, no recoveries. Production checks: high-fenced PASS, race-compare PASS, driving-scenes PASS, weather-visual PASS, chase-fenced-0 PASS, chase-fenced-1 PASS, chase-fenced-2 PASS, chase-fenced-3 PASS, ultra-restore PASS, fallback PASS, nitro PASS, nitro-camera PASS, water PASS, controls PASS, startup PASS, live-chromium PASS, auto-before PASS, auto-after PASS, webkit-water PASS, webkit-live PASS, webkit-controls PASS, visual-phone PASS, visual-portrait PASS. No native iPhone/macOS/Windows GPU or actual VRAM measured. No CI run because branch is local.

## Six exterior models

Approved base `8e97fcc`, Node 24.24.0, Chromium 143.0.7499.0 (ANGLE SwiftShader, Linux). Matched production builds at the actual 640 × 360 buffer, a seeded Arcade grid followed by three simulated seconds, three warm-up draws and 12 timed draws per repeat; three isolated repeats per preset. QA camera/state/buffer matched exactly in all 12 pairs. GPU query and heap are browser-provided, not physical GPU memory. Intervals include a one-pixel fence and QA step; do not interpret as display FPS. The table uses the median of each run's recorded statistic.

| Preset | p50 ms | p95 ms | CPU ms | GPU query ms | Calls | Triangles | Heap MiB | Geometries / textures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Low | 167.7 → 174.8 | 215.1 → 209.4 | 1.9 → 2.1 | 149.82 → 152.27 | 104 → 105 | 263840 → 264420 | 39.9 → 46.8 | 135 → 135 / 15 → 15 |
| Medium | 186.8 → 191.9 | 241.5 → 253.9 | 2.5 → 2.5 | 180.8 → 184.1 | 115 → 116 | 364378 → 369866 | 37.58 → 39.56 | 174 → 174 / 18 → 18 |
| High | 214.1 → 222.2 | 275.8 → 272.3 | 2.4 → 2.5 | 204.58 → 208.75 | 126 → 127 | 503784 → 509196 | 38.32 → 40.96 | 172 → 172 / 18 → 18 |
| Ultra | 433.9 → 442.8 | 472.1 → 564 | 3.5 → 4.4 | 418.65 → 422.11 | 125 → 126 | 1146632 → 1152044 | 128.33 → 127.3 | 171 → 171 / 37 → 37 |

High, pre-bumper iteration, 20 timed frames:

| Pair (order) | p50 ms base → new | p95 ms base → new | CPU ms base → new | GPU query ms base → new |
|---|---:|---:|---:|---:|
| 1 (A→B) | 235.6 → 211.8 | 397.3 → 330.1 | 2.7 → 3 | 227.99 → 196.68 |
| 2 (B→A) | 213.2 → 223.3 | 350.4 → 312 | 2.8 → 3.1 | 202.29 → 214.15 |
| 3 (A→B) | 225.9 → 214.1 | 316.6 → 338.9 | 2.5 → 2.7 | 213.43 → 206.02 |

Ultra, exact final geometry, 20 timed frames:

| Pair (order) | p50 ms base → release | p95 ms base → release | CPU ms base → release | GPU query ms base → release |
|---|---:|---:|---:|---:|
| 1 (A→B) | 434.6 → 441.4 | 499.4 → 552.9 | 3.3 → 3.1 | 419.47 → 430.19 |
| 2 (B→A) | 423 → 447.2 | 493.9 → 570.4 | 3.5 → 3.5 | 407.2 → 426.73 |
| 3 (A→B) | 450.1 → 462.7 | 541.9 → 506.4 | 3.2 → 3.2 | 425.62 → 421.43 |

The High p95 tail rose in the pre-bumper iteration (275.8 → 304.3 ms including one 425.2 ms sample). Repeated High with alternating order (three independent 20-frame pairs) had p95 350.4 → 330.1 ms; final High was 275.8 → 272.3 ms. Ultra's final 12-frame p95 increased 472.1 → 564 ms. The alternating 20-frame Ultra retest showed a median p95 of 499.4 → 552.9 ms (+10.7%, two slower pairs and one faster), p50 434.6 → 447.2 ms (+2.9%) and GPU-query median 419.47 → 426.73 ms (+1.7%). The software-rendered tail is a remaining cost/risk, not an established hardware regression or a speedup. Maximum matched-frame increase across the four presets was 0.97% calls and 1.51% triangles; geometry/texture counts were unchanged, and JS heap variation was not a VRAM measurement. Static CPU geometry and instance-matrix buffers for all six cars were 4,157,044 → 4,452,668 bytes (+295,624), with 28 geometries and 22 materials both sides. The new Jett dampers share the hero's spring geometry; #07's four tire meshes decreased from 34,752 to 30,464 triangles while retaining all tread blocks.

Six 960 × 540 pairs use identical diagnostic camera targets in temporary copies of the game; production sources do not contain those hooks. All 96 production motion captures (sun, dust, jump, arch, ford, boost) have identical cameras and states. Low 480 × 270 paired images (including 16 in moving dust), actual brake input under the arch, and four additional Jett views retained the number and lamps, showed the dampers and exposed the two pipe bores after lowering the previously obstructing bumper. At fixed individual wheel masks 1/2/4/8 and left/right masks 5/10, the other wheels remain dry; six seconds after exposure the wet film is zero and affected clay remains 0.60. `tests/car-exterior.test.js` additionally derives the one-side masks from the actual bank samples in both modes for all six cars and verifies tire matrices, damper endpoints, open shared exhaust tips and LODs. Both full-course simulations are exactly equal to the base: six finishers, three laps, gate 37, zero recoveries, in both modes.

`npm test`: 92/92; `npm run bench`: unchanged simulated results; `npm run build`: pass. Chromium production checks: `tests/nitro.js`, `tests/water.js` (Medium and Ultra), `tests/controls.js`, `tests/nitro-camera.js`. Linux WPE WebKit 26.0 production checks: `tests/water.js` (Low, Medium and Ultra) and `tests/live.js`. All passed again after the Jett bumper correction. No native iPhone, Mac or Windows GPU measurement. Raw captures, scripts, exact repeats, full CSV and a paired motion clip accompany the local release archive.

## Opt-in tilt steering

Node 24.24.0, Linux Chromium 143.0.7499.0 and WPE WebKit 26.0. Mocked DeviceOrientationEvent stream and permission responses; real browser pointer/keyboard, Chromium CDP touch; simulated iPhone-size 932×430. Both Arcade and Realistic in both engines pass, including the opposite landscape axes, legacy -90 versus conflicting modern angle, centered dead zone, fast sensor command, stale/invalid/absent/denied/insecure fallback, blocked storage, trusted permission only, pause Center, background, both pedal positions and release while sliding. A forward brake swipe produces physical drift when tilt is applied; a reverse swipe gives no drift or reverse command, returning restores brake. Gas swipe enables boost and keeps gas; stale fallback retains the independent gas hold and clears Nitro. At 60 simulated seconds, finite manual inputs remain live. Not a real phone test.

`npm test`: 89/89. `npm run bench`: three matched deterministic repeats, all unchanged. `npm run build`: pass. `npm run check:browser -- tilt touch-wheel steering-arrows controls frame-input reliability` (Chromium; REALISTIC=1 for focused tests), `npm run check:browser -- --browser webkit tilt touch-wheel steering-webkit controls live` pass. Matched old/new arrow traces 42/mode and wheel traces 33/mode, including geometry, raw and actual steering/velocity/progress, are exactly equal. All six finishers and three laps both modes unchanged; no recovery.

Three isolated AB/BA/AB fixed Medium 640×360 replay pairs: grid/dust JPEGs byte-identical in all six captures; camera and draw geometry match. Readback interval median-of-p50 205.9 → 197.9 ms, p95 248.0 → 232.7 ms; CPU 2.7 → 2.5 ms, GPU 185.77 → 188.08 ms (9 samples/run), missed 60-Hz refreshes median 125 → 126. Each sampled draw submits 116 calls/364584 triangles; 174 geometries/18 textures. Individual timing deltas vary in sign; no normal display FPS or new performance gain asserted. Hardware check pending: one-minute iPhone 15 Pro Max HTTPS protocol in evidence.

## One-thumb touch wheel

Node 24.24.0, Linux Chromium 143.0.7499.0 (CDP touch, mouse and keyboard) and WPE WebKit 26.0 (mouse + keyboard), software-rendered. Default arrows remain geometrically and numerically identical: 42 matched trace samples per mode, including aliases, midpoint, near-miss and unrelated gas. A wheel and keyboard full-lock input over 0.2 s give identical steer (0.8007131416), speed, progress, RPM and gear in each mode.

Clockwise 179° → −179° gives +0.0190474 normalized in Chromium; WebKit's whole-pixel pointer coordinates give +0.0118082. Both hold the command across the hub and reanchor on exit. At right lock, reversing 5° gives 1 → 0.952381 raw in Chromium; settled physical steer 0.999762 → 0.973532 after 0.1 s. The left case mirrors it. WebKit raw +0.951409 / −0.951400 after reversal. Multitouch capture, extra finger isolation, cancellation, quick re-grab, blur, rotation, paused settings, blocked storage and mirrored phone/tablet layouts pass. No layout reads per move.

`npm test`: 84/84; `npm run bench`: three matched deterministic repeats; `npm run build`: pass. `npm run check:browser -- touch-wheel steering-arrows controls frame-input reliability` (Chromium; use REALISTIC=1 for the focused wheel/arrow checks) and `npm run check:browser -- --browser webkit touch-wheel steering-webkit controls live` pass. All six finishers and three laps in each mode unchanged, no recovery. No physical iPhone test.

Three isolated AB/BA/AB fixed 640×360 Medium replay pairs (12 readback/fence samples per run) preserve grid and dust JPEGs byte for byte, camera and geometry. Median of interval p50: 217.4 → 200.3 ms; p95: 261.8 → 250.6 ms, CPU 2.5 → 2.5 ms, valid GPU median 189.23 → 188.17 ms (9 samples/run), missed refreshes median 131 → 131. Each sampled draw submits 116 calls/364584 triangles; 174 geometries/18 textures. The individual timings vary; no normal display FPS or performance gain claimed from a software readback test.

## Faster development checks

Node 24.24.0, Linux, isolated copies of approved base `4230f7c`; normal clean installs and production builds passed. This is a tooling speedup, not a racing FPS measurement. Three alternating AB/BA/AB pairs, seconds:

| Operation | Original (three runs) | Cached (three runs) | Median reduction |
|---|---|---|---|
| Surface generation/check | 4.741, 3.987, 3.347 | 0.066, 0.057, 0.053 | 70.6× |
| Full repeated production build | 6.875, 6.249, 5.326 | 1.612, 1.655, 1.688 | 3.8× |

Fresh full builds were 5.656 s and 8.689 s respectively (host variability; no cold improvement claimed). All 36 production files, including both JPEGs, matched SHA-256. Node tests 79/79; three matched physics benchmark repeats and all six simulated finishers in both modes unchanged.

`node tests/surfaces-cache.js` verifies clean, three hits, missing/corrupt maps, input/generator/dependency changes, forced regeneration, interrupted publication and recovery. A simulated second-map write failure left the manifest pending. `node tests/check-browser-runner.js` verifies the runner with two existing Chromium tests, a separate sentinel server, unknown/incompatible names and a simulated browser-launch failure. All passed.

Use `npm run check:browser -- --list` to see supported tests, `npm run check:browser -- controls frame-input` (Chromium), or `npm run check:browser -- --browser webkit controls live`. Both selected production runs passed in software-rendered Linux browser engines under `/desert-rasing/`. To bypass the cache, `npm run surfaces -- --force`. Keep one build/generation per worktree. No physical device or new frame pacing result.

## Frame pacing: particle lighting

Base approved main 807a645 (same tree as verified local desktop-startup release). Node 24.24.0, Debian 13, Chromium 143.0.7499.0 with SwiftShader and Linux WPE WebKit 26.0 software. Three repeats of tests/passes.js LEVEL=1 N=9 isolated a repeatable dust cost: average bracketing full minus particles omitted 48.4/53.9/74.6 ms before versus 0.9/22.3/25.5 ms after. Only one draw and 550 triangles disappear in that diagnostic omission; the actual fix omits nothing. Rocks also cost substantial work, but omission hides scenery. The mirror refreshed on 8/32 moving ford samples, normally costing about 30–50 ms more by group medians; unchanged.

The particle centre is identical for all billboard vertices. Desert air is affine in lit radiance; move its offset and gain, and Ultra's constant plume cliff-light value, to the vertex stage. Per-fragment density, alpha and color remain unchanged. No resolution, geometry, culling, quality, race loop or audio changes.

### Fixed replay and alternating comparison

tests/frame-pacing.js, seed 315, Medium, 640 x 360, 32 synchronized readback draws per scene, 6 warm-up draws and first cold draw separate. Grid/dust/ford 3 repeats each. Dust p50 before 236.5/234.3/241.7 -> 223.5/206.9/191.8 ms, p95 331.7/280.4/313.9 -> 320.3/262.5/252.0 ms, p99 333.9/288.5/356.7 -> 324.3/340.4/254.9 ms. One p99 is higher; no claim that every tail is fixed. Valid GPU medians 231.62/213.45/228.01 -> 196.56/195.72/181.18 (10 samples per run); CPU submit 2.4/2.4/2.5 -> 2.6/2.3/2.3 ms. Grid/Ford varied; no stable regression or separate gain claimed.

Independent tests/replay.js QUICK=1 LEVEL=1 N=24 AB/BA/AB, identical camera, input, 113 calls and 347304 triangles at last sample. Readback p50 (even-sample median) 220.05 -> 203.10, 213.30 -> 198.70, 209.80 -> 194.50 ms; p95 260.4 -> 253.5, 273.9 -> 254.0, 257.3 -> 233.8; p99 269.2 -> 261.4, 277.2 -> 270.8, 287.3 -> 254.0. Late software repeat more than 20 minutes after initial pass measurements 268.1 -> 209.8 ms, p95 306.4 -> 248.2, p99 353.1 -> 251.3; fresh software contexts, not a continuous hardware thermal test. These fenced draws do not establish normal display FPS.

Reviewer: 384 matched numeric samples (camera, race state, input, buffer, preset, calls, triangles, resources); all 12 Chromium PNG pairs on Low/Medium/High/Ultra identical RGB, and all alternating Chromium JPEG pairs identical. WPE produced two reflection variants on both the unchanged base and candidate; paired raw base/base camera/state match but chrome can darken (51796 grid and 36990 dust pixels differ). Among six WPE paired repeats, three visually exact pairs yielded 45->49, 55.5->42.5 and 47->43 ms medians; mismatched images not included in timing claim. GPU/heap query unavailable. Strict WPE cross-build Ultra hash check failed intermittently from different reflection variants (identical hash triples exchanged between base/new); base/base strict control passed and within-build High restoration passed. Chromium strict Ultra comparison passed. WPE strict retry remained mismatched; no assertion weakened.

### Normal Auto, input and regression

tests/auto.js 3 x 22 s, visible document callbacks with sound, no manual stepping/readback; all sessions ended Low at 384 x 216, no scan requests. Race callback rate 6.04/6.48/6.22 -> 7.17/7.02/6.48; last six seconds 7.99/8.64/7.33 -> 10.20/9.24/6.85, not matched-state GPU performance. tests/frame-input.js same raw gas/turn and same next two 120 Hz tick result (v=0.166776841 and steer=0.125775), simulation advance 16.6667 ms; synthetic event/CPU state response, not display latency. Six-cycle accelerated soak, same 238 geometry/20 texture/236 DOM nodes/78 listeners, used JS heap at cycle six 11607264 -> 11621608 bytes. All 79 Node tests, deterministic bench, final build byte comparison, Chromium/WebKit controls, live, fallback, steering, reliability, WPE visual and tour passed. Both modes retain all six lap/finish results and records. Raw data and match evidence in the task's delivered archive. Physical Catalina, Windows 11, iPhone, display latency, hardware GPU and sustained thermal repeat unavailable.

## Desktop startup diagnosis

Base: approved and published main 4c34278. Node 24.24.0, Debian 13 x86-64, software Chromium 143.0.7499.0, Chrome for Testing Headless Shell 128.0.6613.137, WPE WebKit 26.0 and Firefox 146.0.1. The published HTML, entry JS and CSS exactly matched the base build under /desert-rasing/. The actual published Chromium 128 started, reached 35 km/h, unlocked audio (running), with no errors; Chromium 143 passed the normal live race. The browser requests used Node's managed HTTPS transport. Vite explicitly targets Safari 15.4; re-normalizing all emitted JS for Safari 15/15.4/15.6, Chrome 128 and Firefox 115 did not alter the normalized output. This is syntax evidence only, not a hardware/API certification.

[Startup regression](tests/startup.js): rejection of only the preferred high-performance context previously produced four rejected requests and zero default requests. Now the next browser-default request succeeds in Chromium 143/128 and WPE, with 17 linked programs and 51 draw calls at 960 x 540. With all requests denied, separate module abort/syntax/evaluation failures, a blocked strata.jpg, truly invalid injected GLSL, or a first-draw exception, the new screen identifies the first failing stage and offers Retry. Removing the simulated module, asset or context fault and clicking Retry loads correctly. A missing float target capability caps the saved Ultra request to Medium. Missing AudioContext, missing AudioWorklet and a thrown resume call leave racing possible. Without AudioWorklet the existing ScriptProcessorNode runs. The formerly thrown resume prevented Start; now the QA throttle reaches 5.289680098 m/s after 0.5 s, the same as the working audio path.

The actual Firefox 146 Linux headless runtime reached HTML/modules but rejected both preferred and browser-default WebGL 2; no renderer, first frame or audio available. The new context message and Retry were visible. No physical Windows 11, Catalina or iPhone was available. Apple GPU is a masked WPE renderer string on Linux, not a Mac. Physical codes with QWERTY and AZERTY labels, arrows, both Shift keys, N, Space, R, P, Escape, blur and context restoration were exercised with simulated input. All 79 Node tests, bench, build, 14 Chromium startup cases (13 + separate first draw), 8 WPE cases, 5 Chromium 128 cases, controls/live/fallback on both engines, reliability, Arcade/Realistic CDP arrows, WPE pointer, visual drive and WebKit tour passed. Both production course simulations have the same six finishers and three laps as base, no recoveries, identical times, 120 Hz physics and unchanged records.

Isolated Medium 640 x 360 synchronous readback (N=7, two ABBA sequences, same camera and input; software timings, not device FPS). First sequence p50 before/after in ms: menu 165.5/161.7 vs 155.8/141.7; grid 184.7/212.5 vs 202.8/204.0; dust 236.5/264.0 vs 289.2/252.4. The tighter repeat again alternated base/final/final/base: menu 145.1/145.1 vs 148.1/161.8, grid 193.0/188.5 vs 186.2/221.3, dust 238.7/230.9 vs 223.1/230.5. Initial slower dust result did not repeat. All eight runs have identical draw calls/triangles (27/139210 menu, 124/328590 grid, 118/374954 dust), geometry/texture counts and buffer size; GPU software time dominates and varies. No reproducible render regression established; native GPU verification remains open.

## Touch arrow sliding

Base: clean main `6793ebb` (the previously verified and published contact tree). Node 24.24.0, Chromium 143.0.7499.0 with CDP multi-touch and SwiftShader, Linux WebKit 26.0 software renderer. Production builds were served under `/desert-rasing/`; the measurements below are simulated, not a physical phone test.

### Input and wheel response

Matched 844 × 390 CSS-pixel viewport, steering assist disabled so the reported `qa.state.input.turn` is the raw command before 120 Hz smoothing. Gas stays held throughout each path. The before/after [isolated touch regression](tests/steering-arrows.js) gives 19 intended failures on the old build in each mode and zero failures in each updated test (42 observations each).

| Offset from midpoint, CSS px | Raw before | Raw after | Gas before / after | Steer before / after, after 0.1 s at each point |
|---|---:|---:|---:|---:|
| +40 | +1 | +1 | 1 / 1 | +0.553584 / +0.553584 |
| +2 | +1 | +1 | 1 / 1 | +0.800713 / +0.800713 |
| 0 | +1 | +1 | 1 / 1 | +0.911035 / +0.911035 |
| −2 | +1 | −1 | 1 / 1 | +0.960285 / −0.146884 |
| −40 | +1 | −1 | 1 / 1 | +0.982270 / −0.619156 |

Mirroring the path, the raw command goes −1, −1, −1, +1, +1. The initial centered touch stays neutral until movement; both 8 px near misses now register, the 25 px distant tap does not. Opposite simultaneous steering fingers cancel, two fingers on the same side preserve that command if the other capture is lost. Cancellation, pause, blur and rotation clear held pointers. Independent keyboard aliases remain held until their own keyup. All 16 pointer moves in the measured forward and mirrored paths made zero button-rectangle reads. Visible button/pedal rectangles are identical before/after in landscape and portrait. The same 0.2 s keyboard/touch command yields identical steer 0.800713, position and velocity in Arcade and Realistic (2.129835 and 1.888631 m/s respectively).

The first implementation exposed a delayed lost-capture event: a move could change a released pointer. The final guard checks actual capture ownership before acting. WebKit's integer mouse coordinate at center 109.422 was reported as CSS pixel 109; its nearest representable midpoint now retains the prior command, with the exact geometric midpoint still used for fractional coordinates. The [WebKit pointer test](tests/steering-webkit.js) passes all 19 observations with an independent keyboard throttle, but does not emulate two physical touch fingers. The wheel mesh uses the unchanged `-steer*0.421` rad; at −2 px after 0.1 s the calculated front-wheel rotation changes from −23.16° (old, still right) to +3.54° (corrected, left), not a change to the steering model. The short comparison video includes actual app frames and raw input/wheel state.

### Regression and timing

Full Node suite 79/79 before and after. `npm run bench` three deterministic Arcade races: identical 12,092 two-tick samples, six times, lap times and peak 168.95 km/h. p50 0.0353–0.0375 → 0.0364–0.0388 ms, p95 0.0992–0.1198 → 0.0613–0.0655 ms; no physics speedup claim. Final Chromium and WebKit controls, reliability, visual, live and benchmark tour passed, with identical base course times in both modes, 6/6 drivers, three laps, 36 gates, no recoveries and unchanged saved race records. Final race times match the preceding release:

| Car | Arcade s | Realistic s |
|---|---:|---:|
| You | 185.283 | 215.325 |
| Vega | 176.950 | 212.042 |
| Rook | 176.625 | 211.050 |
| Jett | 174.125 | 212.608 |
| Bishop | 201.525 | 222.317 |
| Flint | 183.633 | 209.742 |

Serial Medium 640×360 profiles, ABBA, two warm-ups and ten measured readbacks per view (pairs shown in run order):

| Scene | Complete median before ms | After ms | Complete p95 before | After | Draw calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|
| Menu | 38/29 | 35/33 | 51/54 | 49/41 | 27/27 → 27/27 | 139210/139210 → 139210/139210 |
| Grid | 39/38 | 39/39 | 108/69 | 43/44 | 124/124 → 124/124 | 328590/328590 → 328590/328590 |
| Dust | 45/43 | 45/46 | 88/50 | 50/57 | 116/116 → 116/116 | 376772/376772 → 376772/376772 |

All geometry/texture counts match, as do calls and triangles for all three views. Short software-rendered timings fluctuate; no stable regression was observed in this isolated comparison, and no FPS or GPU claim is made for native Safari/iPhone. WebKit masks its renderer string as Apple GPU; GPU timings and JS heap unavailable. Final `npm test`, `npm run bench`, `npm run build` and every listed functional/profile/tour check passed; the existing Vite chunk-size warning remains. No wheel/tilt mode or physics changes.

## Inelastic contact response

Baseline: clean main `d05d9d28`. Node 24.24.0, x64 cloud CPU; Chromium 143.0.7499.0 (SwiftShader) and Linux WebKit 26.0 (software rendering, masked "Apple GPU" string is not hardware evidence). All production runs used `/desert-rasing/`. These are simulated measurements, not physical-device tests.

| Isolated 120 Hz contact | Baseline | Updated |
|---|---:|---:|
| Direct wall, Arcade 25 m/s | −7.995 m/s | 0 m/s |
| Direct wall, Realistic 25 m/s | −7.998 m/s | 0 m/s |
| Glance, lateral normal 6 m/s | −1.92 m/s | 0 m/s |
| Glance tangent (both modes) | 19.989 / 19.996 m/s | unchanged |
| Rear pair 28 / 16 m/s, equal masses | 21.04 / 22.96 | 22 / 22 |
| Perpendicular world velocities (x,z) | (3,−15.82), (19.18,−16) | (3,−22), (7,−22) |
| Three-car compression 28 / 22 / 10 | 24.52 / 16.50 / 18.98 | 20 / 20 / 20 |

The [contact tests](tests/contact.test.js) run reverse, separating overlap, nitro, one second after impact, cosmetic-only dents and the original manual grid start. Of 21 cases, 18 fail against baseline and all 21 pass after. Full Node suite: 57 → 79 passing. The old rebound assertions now require a near-zero normal and no chassis-camera signal; the adjacent cactus/stone test compares complete player state for 120 subsequent ticks. An experimental wider rotated overlap geometry reduced the scripted launch from 19.3265 to 12.2693 m/s, so it was discarded. With the original envelope, the launch is again 19.3265 m/s and the unchanged browser control test passes.

### All six cars (seconds, populated course, three laps)

| Car | Arcade before | Arcade after | Realistic before | Realistic after |
|---|---:|---:|---:|---:|
| You | 184.592 | 185.283 | 212.525 | 215.325 |
| Vega | 174.433 | 176.950 | 214.108 | 212.042 |
| Rook | 176.383 | 176.625 | 211.125 | 211.050 |
| Jett | 172.658 | 174.125 | 207.867 | 212.608 |
| Bishop | 201.683 | 201.525 | 221.883 | 222.317 |
| Flint | 183.533 | 183.633 | 209.792 | 209.742 |

Both browsers give the same six results, 36 gates, no recoveries. Minimum consecutive shift reversal: 0.525 → 0.525 s (Arcade), 1.125 → 1.025 s (Realistic). Seeded records, context restoration, multitouch (Chromium), pause, restart, nitro, crossing, alternate lines and layout checks passed. Candidate `npm test`, `npm run bench`, `npm run build`, controls in both browsers, Chromium reliability/live, WebKit cactus/visual/tour all completed successfully. The existing engine chunk-size warning remains.

### Isolated frame and CPU measurements

Three `npm run bench` races: two ticks per sample, Arcade p50 0.0553–0.0634 → 0.0535–0.0600 ms; p95 0.1798–0.2410 → 0.2497–0.4213 ms. Peak speed 168.37 → 168.95 km/h. A separate ABBA CPU comparison, two races per mode per invocation (four samples per build/mode):

| Mode | p50 before ms | p95 before ms | CPU before ms | p50 after ms | p95 after ms | CPU after ms |
|---|---:|---:|---:|---:|---:|---:|
| Arcade | 0.0533–0.0672 | 0.1604–0.4739 | 1007.7–2806.3 | 0.0538–0.0600 | 0.2307–0.3116 | 1285.3–2852.3 |
| Realistic | 0.0727–0.0813 | 0.2654–0.3626 | 1669.9–2893.2 | 0.0702–0.0826 | 0.2708–0.6109 | 1436.1–4048.0 |

For browser cost, serial Medium 640×360 profiles use two warm-ups and ten measured readbacks. Baseline once, candidate twice at identical inputs:

| Scene | Complete median before ms | After ms (2 runs) | Complete p95 before | After (2 runs) | Draw calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|
| Menu | 182 | 134/130 | 294 | 264/180 | 27 → 27/27 | 139210 → 139210/139210 |
| Grid | 167 | 154/116 | 287 | 507/188 | 124 → 124/124 | 328590 → 328590/328590 |
| Dust | 164 | 281/222 | 211 | 403/584 | 115 → 116/116 | 359980 → 376772/376772 |

Menu and grid have identical counters and no new retained geometry or texture. Dust inputs match but car motion/camera after contact diverge (one extra call, 4.7% more visible triangles). Its short software-rendered samples were slower in both candidate runs; there is no verified fixed-scene or physical-device FPS regression/improvement claim from these samples. CPU-only p50 ranges overlap, tail timings are variable, and no GPU query or JS heap measurement was available in WebKit. All physical-device performance remains unverified. The unchanged torque and chassis-state checks establish no persistent **car-handling** penalty.

The [replay harness](tests/contact-replay.js) captures the actual game with a test-only cylinder for the glancing shot, the arch stone for the direct shot and two cars on the start straight. It instruments dev QA only, captures 120 Hz simulation at 12 fps and is not shipped in the production bundle. The three comparative silent MP4s, raw traces, commands and full measurements are supplied with the local patch; no deployment took place.

## Local reliability

The baseline was clean `main` at `f33c4c2` with the agent profiles. The old quick-start branch and `429a6da` were unavailable. Both production builds ran under `/desert-rasing/`. These results use Node 24.22.3, Playwright 1.58.2, Chromium 156 (SwiftShader) and Linux WebKit 26.0 with software rendering. Keyboard and browser inputs were scripted. Storage faults, the unavailable texture and the clock boundary were simulated.

| Case and controlled input | Baseline | Updated |
|---|---|---|
| 100 ms frame starting 50 ms before green | HUD 99 ms | HUD 49 ms, 6 physics ticks (50 ms) |
| Frame ending at green | HUD 49 ms | 0 ms |
| Next full 100 ms after a crossing | +100 ms | +100 ms |
| A and Left, release A, then drive 100 ms | Steering relaxed from −0.554 to −0.247 | Steering increased leftward from −0.554 to −0.801, command −1 |
| Hold both Shift keys with throttle, release left Shift | Boost off | Boost on until right Shift released |
| Normal page with controlled animation timestamps, compare both holds against the remaining keys alone | 23 vs 35 km/h | 33 vs 33 km/h, matching map position, orientation and nitro |
| Performance display, keyboard activation, Chromium 512 × 288 | Focus moved to driving mode, scroll 162 → 0 px | Focus stayed on the setting, scroll 162 → 162 px |
| Invalid manual level 17 and string `"false"` for Realistic | No selected level, 0 × 0 buffer, Realistic | High, 512 × 288, Arcade |
| Blocked storage getter, normal page | Default Auto, loaded and started | Default Auto, loaded and started |
| Accelerated QA finish, Arcade / Realistic, seeded 575 / 615 s | 184.592 / 212.525 s written | 575 / 615 s retained |
| Three-scene Low benchmark, same seeds | 575 / 615 s retained | 575 / 615 s retained |
| Two unchanged resize notifications, then width 512 → 496 | 8 canvas dimension writes, then 496 px | 0 writes, then 496 px |
| Failed manual Ultra request for `mud-color.jpg` | High renderer, Ultra selected and stored | High renderer, High selected and stored |
| Reload after failure | Ultra selected, 16 Ultra requests | High selected, 0 Ultra requests |
| Explicit retry after lifting the failure | Ultra | Ultra |

The clock in the HUD truncates fractional milliseconds. The updated QA state also reports the simulation time directly. On the normal page the comparison used the HUD only. [Live play](tests/live.js) separately exercised the normal browser clock without QA hooks. [Controls](tests/controls.js) passed in both browsers, including two handling modes, all six drivers, three laps, pause, recovery, restart, nitro, screen rotation and context restoration. Chromium also used two and three simultaneous touch contacts. Node passed 54/54 → 57/57 tests. All three [bench](tests/bench.js) runs per build matched on every finish, lap, peak speed and maximum airtime. Vite retained the existing 500 kB chunk warning.

### Matched software rendering

[Replay](tests/replay.js) used seed 315, the same driver, 640 × 360 pixels and a one-pixel fence. The nine High and nine Ultra JPEGs matched byte for byte, including the grid, jump, arch, crossing and nitro. All shared player state, distances, camera matrices and draw counts matched. Timings below are milliseconds, baseline → updated. Each pair ran in isolation. The first run used 12 measured draws, followed by two 32-draw repeats in opposite orders.

| WebKit preset | Intervals | First build | Median | p95 | CPU submission median |
|---|---:|---|---:|---:|---:|
| High | 11 | Baseline | 386 → 359 | 684 → 1106 | 300 → 294 |
| High | 31 | Updated | 443 → 508 | 757 → 1037 | 346 → 411 |
| High | 31 | Baseline | 327 → 341 | 478 → 451 | 225 → 270 |
| Ultra | 11 | Baseline | 339 → 690 | 422 → 878 | 271 → 474 |
| Ultra | 31 | Updated | 601 → 563 | 872 → 1019 | 522 → 445 |
| Ultra | 31 | Baseline | 445 → 499 | 611 → 796 | 351 → 410 |

The Ultra p95 was higher in all three moving sweeps above. [Alternating two builds](tests/budget.js) at nine fixed distances gave identical draw calls and triangles for all 36 frame pairs per pass. Across these draws the median / p95 completion times were 534 / 840 → 464 / 1362 ms. Reversing the URL order gave 649 / 1136 → 498 / 1360 ms. The longest updated frame moved from the water to the dust scene. These samples include a readback. The higher tail times remain unexplained. The counters and captured frames show no increase in scene complexity.

A separate Ultra repeat with the same two CPUs and `LP_NUM_THREADS=1` for both builds (`taskset -c 0,1`, `QUICK=1 N=40 RUNS=1`, updated first) gave 916 → 852 ms median, 1581 → 1547 ms p95 and 778 → 737 ms CPU submission over 39 intervals. Both versions ended on 117 calls and 1,029,206 triangles.

Both 31-interval pairs at each preset ended with 117 calls. High had 173 geometries and 18 textures, Ultra 172 and 37. The timings varied with the run. The short run's p95 is its maximum. WebKit reported no GPU queries or JS heap.

The [Chromium profile](tests/profile.js) measured five draws per scene at High. In the dust segment the four frame intervals gave a median of 2205.2 → 2441.5 ms and p95 of 2623.9 → 3333.1 ms. Median CPU submission was 37.2 → 17.5 ms and four SwiftShader queries gave 2134.88 → 2417.72 ms. The final heap sample was 40.05 → 37.49 MB without forced collection. Both builds reported 127 calls, 500,148 triangles, 172 geometries and 18 textures. The spreads and short samples limit interpretation. These software timings cannot predict physical device performance.

### Reproduce the local checks

Use Node 24, an installed Playwright browser or `CHROMIUM` pointing to Chromium, and two independent production output directories. With an existing dependency installation, run `npm test`, `npm run bench` and `npm run build`. Serve the updated build with `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /desert-rasing/`. Serve the baseline on port 4174 under the same prefix. Run one browser job at a time.

```sh
export PRIOR=http://127.0.0.1:4174/desert-rasing/
export URL=http://127.0.0.1:4173/desert-rasing/
node tests/reliability.js
node tests/controls.js
for test in reliability controls fallback live tour; do
  WEBKIT=1 node "tests/$test.js" || exit 1
done
for level in 2 3; do
  WEBKIT=1 URL=$PRIOR LEVEL=$level RUNS=1 N=12 OUTPUT=qa-output/before/$level node tests/replay.js
  WEBKIT=1 LEVEL=$level RUNS=1 N=12 OUTPUT=qa-output/after/$level REFERENCE=qa-output/before/$level node tests/replay.js
done
WEBKIT=1 N=4 LEVEL=3 node tests/budget.js
for site in "$PRIOR" "$URL"; do
  URL=$site LEVEL=2 N=5 node tests/profile.js
done
```

For longer runs, set `QUICK=1 N=32 RUNS=1` on [the replay](tests/replay.js), use a separate output directory per run and keep the original reference. Repeat [the Ultra budget check](tests/budget.js) with the two addresses swapped in a separate output directory. The [storage tests](tests/preferences.test.js) also simulate read and write failures separately.

## Bright basin

[Matched views and audio](evidence/basin/README.md) · [Full timing table](evidence/basin/timing.md) · [Extended repeats](evidence/basin/extended.md) · [Device procedure](evidence/basin/README.md#device-run)

The starting branch was clean at `161085cc963f21fc7ec82a8fc277b7ce151881bc`. The branch `dust-rush/basin-update` keeps the Pages path, six cars, three laps and 120 Hz physics. The original drawing was unavailable in the checkout. The early grid, arch, dust, jump and Ultra High images informed the palette. The older evidence directories and their measurements remain intact. The baseline below is a fresh production build.

### Matched runs

Linux x64, AMD EPYC 9V74, two CPU quota, 8 GiB container limit, Node 24.22.3 and Playwright 1.58.2. Both engines used **software rendering**. There is no physical display or GPU counter here. In particular, WebKit 26.0's masked “Apple GPU” string does not describe the host. Chromium 156.0.8078.79 reported ANGLE SwiftShader. All frame times below are milliseconds.

The first two runs used WebKit with fresh pages at 640 × 360, touch emulation and audio off. The Arcade test uses the same driver, seed 315, fixed scene seeds, grid reset, 60 Hz camera and two physics steps per draw. Each replay checks all 32 camera and projection matrix entries, distance and render dimensions against the reference at nine poses. Screenshots exclude the HTML HUD. Two warm-ups precede 12 measured draws at the dusty pack, with a one-pixel readback to include completion. The table uses 11 start-to-start intervals per run. At this sample size both p95 and p99 are the maximum. Use the longer repeats to assess the spread.

| WebKit run | FPS before → after | p50 before → after | p95 before → after | Submission before → after | Last calls | Last triangles before → after |
|---|---:|---:|---:|---:|---:|---:|
| High 1 | 6.50 → 5.84 | 157 → 180 | 181 → 247 | 113 → 146 | 124 | 489,884 → 489,870 |
| High 2 | 6.44 → 7.29 | 158 → 129 | 194 → 167 | 122 → 109 | 124 | 489,884 → 489,870 |
| Ultra 1 | 1.02 → 4.39 | 997 → 225 | 1,084 → 273 | 970 → 190 | 124 | 1,140,066 → 1,140,000 |
| Ultra 2 | 0.97 → 4.34 | 1,011 → 235 | 1,312 → 268 | 974 → 190 | 124 | 1,140,066 → 1,140,000 |

[All runs](evidence/basin/timing.md) include p99, estimated missed 60 Hz slots, CPU, final draw counters and cold times. Misses sum max(0, round(interval × 0.06) − 1). FPS is the interval count divided by elapsed seconds. The inline monitor in the original logs can differ from the manual start timestamps by 1 ms. The tables consistently use the saved timestamps. Submission includes stalls in the graphics driver. GPU time and JS heap were unavailable in WebKit. High ended with 172 geometries and 17 → 18 textures, Ultra with 171 and 36 → 37. The extra texture supplies world-space density. Cold columns separate navigation to readiness, preset selection and the first grid draw including JPEG capture. First grid work includes shader compilation and uploads. The measurements do not separate the compiler cost.

The [normal Auto run](tests/auto.js) holds W for 22 seconds from the start click with sound, including the countdown. It counts visible race callbacks and submitted draws without QA, manual stepping or a readback. Its CPU column measures the whole callback. Positions may diverge. Auto gave 11.53 / 10.76 → 13.56 / 14.80 FPS across the two races. Over the final six seconds this was 14.13 / 12.68 → 15.32 / 16.68. The final image was smaller, 457 × 257 → 384 × 216. No Ultra pack was requested. The independent [Medium tour](evidence/basin/profiles/wk-tour.txt) at 720 × 360 averaged 5.92, 8.36 and 8.35 FPS at the dry lake, jump and ford.

The [extended trials](evidence/basin/extended.md) repeat the same test with 60 draws, 59 intervals per run. High ran in the order before, after, after, before. Its medians were 156 / 153 → 142 / 133 ms and p95 was 188 / 192 → 215 / 191 ms. The two shorter trials above disagree on the direction of the median change. Ultra gave 1,133 → 207 ms median and 2,059 → 319 ms p95. The final tracked counts were 175 geometries and 17 → 18 textures on High, 172 and 36 → 37 on Ultra. Each pair ends at a later point along the track than the 12-draw runs.

A separate 60-second Auto session per build yielded 14.42 → 15.06 FPS during the race, with p95 113 → 100 ms and p99 157 → 128 ms. In its final six seconds the rates were nearly equal at 16.09 → 16.02 FPS. The lower resolution and different visible objects (68 → 109 final calls) matter. This does not isolate a rendering speedup.

The controller samples 16 visible animation intervals at startup and after visibility restoration. Short isolated intervals are rejected via a percentile. It uses WebGL capabilities to cap Auto at Low, Medium or High, and a coarse pointer to seed it. After warm-up, two overloaded windows reduce cost. Good windows must survive a hold and nine consecutive samples to restore a step. GPU queries are optional. Manual presets remain fixed, with a separate 0.5–1.0 resolution range for Ultra. The 60/90/120/144 Hz and hidden-page tests use simulated interval traces. The clocks, input and rendering still need tests on physical displays.

### Separating costs

[Chromium High before](evidence/basin/profiles/before-high.json) · [After](evidence/basin/profiles/after-high.json) · [Medium ford before](evidence/basin/profiles/before-water.json) · [After](evidence/basin/profiles/after-water.json). Five draws follow two warm-ups. CPU submission and disjoint timer queries on SwiftShader can overlap. They cannot be added to estimate frame duration. Heap is JS only.

| View | Median interval | p95 | CPU | GL timer | Calls | Triangles | Heap MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| High grid | 1,249.5 → 847.1 | 1,302.5 → 870.2 | 7.8 → 3.8 | 1,196.45 → 840.08 | 125 → 125 | 345,288 → 345,288 | 72.1 → 64.2 |
| High dust | 1,341.2 → 1,009.3 | 1,403.7 → 1,135.2 | 8.0 → 8.3 | 1,330.48 → 994.69 | 127 → 127 | 500,142 → 500,148 | 44.3 → 46.3 |
| Medium ford | 698.3 → 602.9 | 872.4 → 788.8 | 5.6 → 7.1 | 683.45 → 593.57 | 100 → 100 | 308,756 → 309,184 | 45.4 → 43.7 |

The [pass test](evidence/basin/profiles/passes.json) freezes the Ultra view for five samples per option. WebKit dust medians were 209 and 180 at the two ends of the run. Omitting sun shadows gave 195, particle plumes 183, the cliff group 172 and the final post pass 213. The cliff measurement includes geometry. Differences smaller than the repeat spread are inconclusive. Reducing the buffer to 480 × 270 gave 160. Enabling multisampling gave 798. That result motivated retaining the edge filter and dropping the normal multisample resolve. Fine chrome can shimmer at small sizes. At the ford the full view took 275 / 285, versus 188 when skipping the mirror update, with 203 → 114 calls. The game keeps near reflections and staggers distant updates.

Five 2048² normal textures now use RG8 instead of RGBA8 when canvas decoding succeeds. Assuming full mip chains, 15 maps use about 266.7 MiB versus 320 MiB, excluding HDR, scene targets, driver padding and transient copies. The [packed](evidence/basin/profiles/packed.json) and [RGBA](evidence/basin/profiles/rgba.json) runs produced identical JPEG bytes in nine views. The tradeoff includes CPU readback and packing. In the two short pairs Ultra selection took 1,486–1,503 versus 1,197–1,230 ms. The [resource trace](evidence/basin/profiles/captures.json) counted 41,211,213 additional bytes including the lazy chunk. High fetched none of those resources. A forced missing asset fell back to High, then a retry and context restoration succeeded.

### Gameplay and sound

- Clean installs passed 40/40 → 54/54 Node tests, the three-race benchmark, build and five engine WAV renders. The existing Three.js chunk still triggers the 500 kB Vite warning. Median time per two ticks across Node races was 0.0491–0.0558 → 0.0480–0.0543 ms. The p95 ranges were 0.0932–0.1504 → 0.0763–0.1176. This excludes placed scenery, effects, sound and the renderer.
- At 25 m/s on approach, the [old stem contact](evidence/basin/before/stem.jsonl) produced a 32.98 impulse and −7.995 m/s. The [breakable](evidence/basin/after/stem.jsonl) and [empty line](evidence/basin/after/empty.jsonl) both yielded 24.984 m/s on contact and 21.474 m/s one second later, with matching positions. The new [paired test](tests/cacti.test.js) compares the whole player object on every tick for 150 ticks, including pre-existing damage, in both modes at 25, −9 and 74 m/s. Two stems break within the first 30 ticks. Tests cover a coincident stone, AI, overflight, lateral brush, recovery, new races and pool exhaustion. The [browser test](tests/cacti.js) follows a real plant through a second pass, High → Ultra → High and restart. A mock recorded one 15 ms request. Separate assertions check the 120 ms guard, nitro, disabled feedback, missing API and denial.
- Both [Chromium](evidence/basin/profiles/ch-controls.txt) and [WebKit](evidence/basin/profiles/wk-controls.txt) completed accelerated three-lap trials. All six cars cleared 36 gates without recovery in each mode. The player took 184.592 s in Arcade and 212.525 s in Realistic. Keyboard, emulated touch, pause, recovery, orientation changes, tablet layout, nitro and context restoration passed. Chromium additionally exercised simultaneous touch points. Node tests cover alternative lines and collisions. The [six-cycle soak](evidence/basin/profiles/soak.jsonl) is accelerated. After GC, cycles 2 → 6 had 11,456,104 → 11,585,048 JS bytes, 238 geometries, 20 textures, 74 event listeners and 15 counted native AudioParams throughout the two censuses.
- The game uses local synthesis. A verified multi-speed real V8 set for both load states was unavailable. The two short [Generic V8 Engine Sound](https://opengameart.org/content/generic-v8-engine-sound) loops by DerMeehdrescher / Meehdrescher Studios, CC BY-SA 4.0, served only as an external reference. Recording provenance was unverified. No sample data ships. The comparison measures normalized Hann-window energy up to 300 Hz over the last half-second. At 5,581 rpm on lift the [first synth](evidence/basin/profiles/v8-first.jsonl) gave 21.75%, the [revised synth](evidence/basin/profiles/v8-comparison.jsonl) 56.54% and the reference 54.11%. Under load at 5,570 rpm the revised synth gave 26.12% versus 19.29%. At 3,500 rpm the Node tests measured a 14.54–15.34 dB level change on lift.
- The [full browser mix](evidence/basin/README.md#listening-comparison) has a 15 s stereo render per build. Both comparison files measure −18.0 LUFS integrated, with true peaks −3.5 and −3.3 dBTP. Untrimmed new stereo / mono RMS was 0.0974 / 0.0970 at 48 kHz and 0.0991 / 0.0987 at 44.1 kHz. Peaks were 0.731 and 0.758. No 50 ms window fell below 0.022 RMS. Real-time analysers in [Chromium](evidence/basin/profiles/ch-sound.txt) and [WebKit](evidence/basin/profiles/wk-sound.txt) tested tap, mute, pause, resume and three restarts, including forced ScriptProcessor fallback and a single destination connection. The [Node mixer benchmark](evidence/basin/profiles/mixer.jsonl) measured 0.0161 / 0.0505 ms median and 0.0169 / 0.0918 ms p95 for one / six stereo voices at 128 frames, 48 kHz. Browser scheduling and speaker DSP are outside that measurement.
- There was no physical listening test, phone vibration check, hardware GPU, thermal run or input-latency probe on a device. Software measurements cannot establish sustained 60, 90 or 120 FPS.

### Reproduce the comparison

Use Node 24 and run the test tools from the updated branch against both builds. A detached worktree keeps the original unmodified. Install the Playwright browsers and their OS dependencies, or set `CHROMIUM` to an installed Chromium executable. Run the two preview commands in separate terminals. The trailing slash on each URL matters.

```sh
git worktree add --detach ../original 161085cc963f21fc7ec82a8fc277b7ce151881bc
for folder in ../original .; do
  (cd "$folder" && npm ci && npm test && npm run bench && npm run build && npm run audio) || exit 1
done
npx playwright install chromium webkit
(cd ../original && npm run preview -- --host 127.0.0.1 --port 4174 --strictPort --base /desert-rasing/)
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /desert-rasing/
```

With the servers running, the commands below recreate the comparison without writing to tracked evidence.

```sh
export URL=http://127.0.0.1:4173/desert-rasing/
export PRIOR=http://127.0.0.1:4174/desert-rasing/
for level in 2 3; do
  WEBKIT=1 URL=$PRIOR LEVEL=$level OUTPUT=qa-output/before/$level node tests/replay.js
  WEBKIT=1 LEVEL=$level OUTPUT=qa-output/after/$level REFERENCE=qa-output/before/$level node tests/replay.js
done
WEBKIT=1 URL=$PRIOR OUTPUT=qa-output/before/auto node tests/auto.js
WEBKIT=1 OUTPUT=qa-output/after/auto node tests/auto.js
node tools/results.js qa-output > qa-output/timing.md
WEBKIT=1 ART_REVIEW=1 node tests/ultra.js
WEBKIT=1 RGBA=1 LEVEL=3 RUNS=1 OUTPUT=qa-output/rgba node tests/replay.js
WEBKIT=1 N=5 node tests/passes.js
for browser in 1 ''; do
  WEBKIT=$browser node tests/controls.js
  WEBKIT=$browser node tests/cacti.js
  WEBKIT=$browser node tests/sound.js
done
WEBKIT=1 node tests/fallback.js
WEBKIT=1 node tests/live.js
WEBKIT=1 node tests/tour.js
WEBKIT=1 LEVELS=0,1,3 N=5 node tests/water.js
for build in "$PRIOR" "$URL"; do
  URL=$build LEVEL=2 N=5 node tests/profile.js
  URL=$build LEVELS=1 N=5 node tests/water.js
done
node tests/nitro-camera.js
node tests/nitro.js
N=6 CENSUS=2,6 node tests/soak.js
WEBKIT=1 node tests/motion.js
ffmpeg -framerate 20 -i qa-output/motion/%03d.jpg -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart qa-output/motion.mp4
ROOT=../original OUTPUT=qa-output/before/mix node tools/mix.js
OUTPUT=qa-output/after/mix node tools/mix.js
node tests/mixer-bench.js
ROOT=../original node tools/stem.js --legacy
node tools/stem.js --empty
node tools/stem.js
ffmpeg -i qa-output/after/mix/48000.wav -af volume=-0.6dB -c:a pcm_s16le qa-output/after/mix.wav
ffmpeg -i qa-output/after/mix.wav -af ebur128=peak=true -f null -
```

For the extended table, use `N=60` on both sides of the High replay and `N=60 RUNS=1` for Ultra. Use `SECONDS_RUN=60 RUNS=1` for Auto in fresh output directories. Reproduce the archived tables with `node tools/results.js` and `node tools/results.js evidence/basin/extended`. For the optional external reference, extract the two original WAVs into a local directory and run `node tools/compare-v8.js /path/to/loops`. The gain in the example matches these particular renders. Recheck integrated levels when using other browsers.

The [Ultra check](tests/ultra.js) still requires exact prior grid hashes by default. The explicit `ART_REVIEW=1` comparison allows the changed lighting across builds. It guards turquoise coverage above 72% of the previous image, amber above 80%, mean luma change below 23 on an 8-bit scale and nearly white pixels below 2.5% on Low, Medium and High. The [old and new hashes](evidence/basin/profiles/wk-ultra.txt) are retained. The PNG after returning from Ultra to High must still match the initial High PNG exactly. Ten additional High / Ultra camera pairs at 1280 × 720 check camera equality, water status, dimensions and GL errors.

## Clay crossing

[Frames, raw measurements and camera positions](evidence/water/README.md) · [Replay](tests/water.js)

### Frame cost over water

Both production builds used Node 24.22.3, Playwright 1.58.2 and Chromium 156.0.8078.79 on Linux. Chromium used **SwiftShader software rendering** on a two-CPU quota. The viewport was 640 × 360 with touch emulation and audio off. The Arcade driver starts on the grid and reaches the same course markers on each build. The new drag changes how fast the driver reaches them and which cars are visible.

Starting at 1,016 m, the test advances 1/60 s per draw. Two warm-ups precede seven timed draws. Complete time includes the simulation, rendering and a one-pixel readback. The in-game monitor separately measures six intervals, CPU submission within the draw and WebGL queries on the software backend. Times are medians. Draw calls, triangles, JS heap and tracked resources come from the last sample. The heap excludes native and GPU allocations. The short sample includes mirror refreshes and scheduling noise.

Columns compare `b74cde3` → `2ac7653`. With six intervals, the displayed p95 is the maximum.

| Preset | Complete ms | Interval ms | Interval p95 ms | CPU ms | Timer ms | Calls | Triangles | JS heap MiB | Geometries / textures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Low | 612.8 → 614.5 | 614.4 → 651.7 | 680.1 → 810.1 | 6.5 → 10.3 | 589.22 → 608.84 | 98 → 96 | 250,008 → 250,632 | 46.3 → 38.0 | 204/15 → 206/16 |
| Medium | 733.4 → 791.8 | 735.8 → 794.0 | 1051.4 → 1019.1 | 6.8 → 8.3 | 713.64 → 779.48 | 144 → 141 | 551,436 → 541,472 | 42.9 → 46.6 | 175/18 → 172/19 |
| Ultra | 5576.3 → 6154.6 | 5622.6 → 6260.1 | 5887.6 → 6616.9 | 9.0 → 15.5 | 5507.09 → 6105.7 | 200 → 201 | 1,453,426 → 1,534,772 | 75.8 → 80.4 | 178/37 → 180/38 |

In this run median intervals increased by 6.1% on Low, 7.9% on Medium and 11.3% on Ultra. Median time inside the simulation step rose from 0.3 ms to 0.8 ms on Low and Medium and to 1.6 ms on Ultra. The [Ultra sample](evidence/water/after/3.json) includes a single 89.8 ms simulation step. All samples were retained.

For a second Medium comparison, the [baseline](evidence/water/before/medium-repeat.json) and [water](evidence/water/after/medium-repeat.json) builds ran back to back with 15 draws each. Across 14 intervals the median went from 844.6 to 806.5 ms and p95 from 1,104.8 to 917.9 ms. Complete time went from 841.7 to 805.6 ms. CPU submission was 6.0 → 5.8 ms and the WebGL timer was 799.26 → 705.23 ms. The median simulation step went from 0.2 to 0.8 ms. The two comparisons of frame interval moved in opposite directions. The short, software-rendered samples cannot establish a consistent change in Medium frame time. At the end of the longer run the cars were at 1,023.17 and 1,024.89 m respectively.

The separate Node benchmark drove three Arcade races per build. It measures two race ticks per sample and excludes wave simulation, spray and rendering. Median times were 0.047–0.050 ms [before](evidence/water/before/bench.txt) and 0.050–0.057 ms [after](evidence/water/after/bench.txt). The p95 ranges were 0.086–0.127 and 0.206–0.268 ms respectively.

### Driving through water

Each [handling trial](tests/physics.test.js) starts at 25 m/s in third gear at 5,050 rpm. It samples a flat patch at each of 240 physics ticks to isolate resistance from route length, slope and banking. The gearbox, throttle, acceleration and lateral motion continue through the two seconds. Full throttle is held without nitro or drift. A second pair of runs uses a constant steering input of 0.16.

| Mode | Clay (m/s) | Water (m/s) | Speed loss | Peak lateral speed on water, straight / turning (m/s) |
|---|---:|---:|---:|---:|
| Arcade | 37.098 | 34.255 | 7.66% | 0 / 0.641 |
| Realistic | 37.984 | 34.903 | 8.11% | 0 / 0.111 |

The handling test checks the 5–10% range in each mode. The steering case limits lateral speed to 0.75 m/s and to within 0.08 m/s above the dry result. The grip and speed tests compare clay against sand and clay against water independently. A drying test follows the wetness for 1,800 dry ticks until the gloss and wet clay fade. The last submerged tire starts the drying clock when it leaves the water. A single stationary tire can keep the car wet. The longitudinal model still selects resistance at the centre of the car when it has ground contact.

### Wave and spray checks

The [wave test](tests/waves.test.js) releases a Gaussian ridge on a flat bed at each depth. It measures the time between the crest reaching two probes 4 m apart. The grid has 288 × 180 cells with 1/3 m spacing. A wave step takes four 1/120 s race ticks. The maximum Courant number is 0.144 at the centre, below the 0.7 limit. The solver uses a five-point Laplacian and a damping coefficient of 0.61 s⁻¹.

| Depth (m) | √(gH) (m/s) | Measured (m/s) | Error |
|---|---:|---:|---:|
| 0.06 | 0.767 | 0.719 | −6.3% |
| 0.12 | 1.085 | 1.034 | −4.7% |
| 0.21 | 1.435 | 1.379 | −3.9% |

Each moving tire contributes a trough and displaced water to the same field. Above the local wave speed the source normals use a half-angle of asin(c/v). A single tire traverses a constant-depth bed. The test locates the outer crest on each side at 5 and 21 m behind the wheel, then measures the angle from the change in lateral distance. At 5 m/s in 0.12 m of water the measured angle was 12.33° against 12.53° expected. At 20 m/s in 0.21 m it was 3.80° against 4.12° expected. Depth changes, overlapping wakes and grid resolution affect the crest seen on screen. The foam test checks that a trail survives three seconds and disappears by 4.1 s after the source stops.

The [spray checks](tests/spray.test.js) count 24 distinct sources with six moving cars in water, then exclude a stationary car, an airborne car and a dry axle. At fixed immersion doubling speed from 12 to 24 m/s gives four times the particle output within sampling tolerance. The integration test checks vertical acceleration of −9.81 m/s² without drag and additional deceleration when drag is enabled.

### Races, controls and layouts

- [All 40 tests passed](evidence/water/after/tests.txt), including the driving, wave, spray, alternate line and recovery cases. The production build succeeded. Vite still warns about the 510.76 kB shared engine chunk.
- In the [three-lap checks](evidence/water/after/races.json), all six cars passed 36 gates without recovery in each mode in both browsers. Simulated times ranged from 172.66 to 201.68 s in Arcade and 207.87 to 221.88 s in Realistic.
- The [controls suite](tests/controls.js) passed in Chromium 156 and Playwright WebKit 26.0 on Linux at the local `/desert-rasing/` subpath. It covered keyboard input, touch controls, pause, recovery, restart, nitro depletion and reactivation, preset changes and WebGL context restoration. Chromium checked two and three simultaneous touch contacts.
- The [visual drive](evidence/water/README.md#touch-and-desktop-layouts) covered the grid, jump, arch, crossing and far bank at 844 × 390 with touch in WebKit and 1280 × 720 in Chromium. The controls suite also captured portrait and tablet menus at 390 × 844 and 1024 × 768. WebKit exercised the normal animation loop at 720 × 360. Its separate [Medium tour](evidence/water/after/webkit-tour.json) recorded median intervals of 164, 148 and 127 ms for Dry lake, Jump and Oasis. The WebGL timer was unavailable. The tour uses animation timestamps, different track positions and no synchronous pixel readback.
- These checks used software rendering and simulated viewports. Sustained Medium performance, real Safari, hardware GPU cost, battery use and thermal behavior on a phone remain unverified.

### Reproduce the crossing

Serve separate production builds of `b74cde3` and `water` on localhost ports 4174 and 4173 respectively. The commands below assume both servers mount the game under `/desert-rasing/`. For a Vite preview mounted at the root, remove that path from both URLs. Run the new replay script from the water checkout against both servers. Set `CHROMIUM` to a system executable if needed.

```sh
npm ci
npm test
npm run bench
npm run build
# Start the static servers in separate terminals.
BASE=http://127.0.0.1:4174/desert-rasing/
export URL=http://127.0.0.1:4173/desert-rasing/
URL="$BASE" OUTPUT=qa-output/before node tests/water.js
OUTPUT=qa-output/after node tests/water.js
URL="$BASE" LEVELS=1 N=15 OUTPUT=qa-output/repeat-before node tests/water.js
LEVELS=1 N=15 OUTPUT=qa-output/repeat-after node tests/water.js
node tests/controls.js
WEBKIT=1 node tests/controls.js
WEBKIT=1 DRIVE=1 TOUCH=1 W=844 H=390 OUTPUT=qa-output/touch/ node tests/visual.js
DRIVE=1 W=1280 H=720 OUTPUT=qa-output/desktop/ node tests/visual.js
WEBKIT=1 node tests/live.js
WEBKIT=1 node tests/tour.js
```

## Nitro and exhaust

Compared main at `238593b` with `nitro-exhaust` at `fd4e433`. The tests ran on Linux with Node 24.22.3, Playwright 1.58.2 and Chromium 156.0.8078.79. All WebGL times in this section come from **SwiftShader software rendering** on a two-CPU quota. The machine had no physical GPU. [Frames and audio](evidence/nitro/README.md) · [Raw measurements](evidence/nitro/measurements.json).

### Frame cost during boost

The [replay](tests/nitro.js) uses the Arcade chase camera, 640 × 360, sound off, 1.65 seconds on the gas and 250 ms on nitro before warm-up. Both production builds reached the same speed, steering and track position. The new camera shows a wider area. The comparison includes that change and the extra visible geometry.

Each preset used three warm-up frames and seven timed draws. Complete time covers a 60 Hz simulation step, rendering and one pixel of synchronous readback. The other timings are medians from the in-game monitor, which records six intervals after reset. CPU measures submission. Timer is the WebGL elapsed query on the software backend. Draw and memory counts are from the last frame. Heap excludes native and GPU allocations. Each cell gives main → branch.

| Preset | Complete ms | Interval ms | CPU ms | Timer ms | Calls | Triangles | Heap MiB | Geometries / textures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Low | 757.8 → 848.6 | 758.9 → 846.4 | 5.3 → 4.3 | 684.5 → 778.8 | 124 → 128 | 351,916 → 367,860 | 61.6 → 65.1 | 132/14 → 135/14 |
| Medium | 926.8 → 983.0 | 999.7 → 999.4 | 4.4 → 6.0 | 910.7 → 908.4 | 129 → 133 | 408,234 → 425,420 | 45.6 → 45.3 | 171/17 → 173/17 |
| High | 1033.7 → 1154.5 | 1069.4 → 1174.6 | 5.0 → 6.0 | 1010.6 → 1082.7 | 136 → 140 | 496,454 → 512,482 | 63.0 → 65.1 | 171/17 → 173/17 |
| Ultra | 4451.5 → 4467.2 | 4566.4 → 4483.9 | 5.9 → 9.0 | 4412.6 → 4476.4 | 137 → 141 | 1,252,394 → 1,317,180 | 75.6 → 88.6 | 170/36 → 172/36 |

The exhaust volumes share one instanced draw. Frame cost also includes local lighting, the change in culling and the post-processing distortion on Medium through Ultra. These short runs include software scheduling noise and cannot predict hardware FPS or sustained performance.

### Physics, camera and controls

- On dry clay the Realistic jet added **4.000 m/s²** at every integer speed from 10 through 40 m/s after 18 ticks. The test compares two 1/120 s steps from identical state, including cases with a shift cut. A separate limited-contact trial checks the tire cap. Arcade still adds 17 m/s² immediately under normal dry, straight, engaged conditions.
- The six-car test measures all 16 emitter origins with pitch, yaw, roll and squat. At 240 samples per second each full burn stayed between 0.15 and 0.35 m and cycled 20–30 times. One smoke puff per outlet followed extinction. These are simulation samples. See the [rendered sequence](evidence/nitro/README.md) for what the camera resolves.
- The [camera test](tests/nitro-camera.js) isolates the added arm length and vertical FOV using the camera matrices and a separate full-throttle drive. At 400 ms the offsets reached 0.4999 m and 9.998°. With shake enabled, the additional 200 ms impulse subsided to ordinary road vibration. With shake off, the camera retained its extra distance and field of view.
- On the populated track all six drivers passed all 36 gates in both modes without recovery. Finish times ranged from 174.85 to 203.22 s in Arcade and 211.78 to 226.07 s in Realistic. The separate Node physics benchmark ran three Arcade races. Median time per two ticks was 0.048–0.051 ms, p95 0.084–0.130 ms.
- The controls suite passed in Chromium and Linux Playwright WebKit 26.0. It covered pause, recovery, restart, nitro depletion and reactivation, three laps, preset changes, portrait, landscape, tablet and context restoration. Chromium simulated multitouch and intercepted two 30 ms vibration requests, one per press. The desktop visual run also covered the grid, jump, arch and crossing. Node tests cover the alternate lines and the V8 mixer with ignition, sustained roar and release.
- Physical phone vibration, speaker output, real Safari, hardware GPU frame pacing, memory pressure, battery drain and thermal throttling remain unverified.

### Reproduce the nitro checks

Serve the current production build on localhost port 4173 and main on 4174. Set `CHROMIUM` to a local executable if needed. The capture mode uses Realistic and writes PNGs.

```sh
npm ci
npm test
npm run bench
npm run build
npm run audio
# Start the two static servers in separate terminals.
URL=http://127.0.0.1:4174/ node tests/nitro.js
node tests/nitro.js
LEVEL=0 CAPTURE=qa-output/nitro node tests/nitro.js
LEVEL=3 CAPTURE=qa-output/nitro node tests/nitro.js
node tests/nitro-camera.js
node tests/controls.js
WEBKIT=1 node tests/nitro-camera.js
WEBKIT=1 node tests/controls.js
```

## Ultra sunset

Compared `116384d` on main with the Ultra renderer in `77bfb59`. Linux x86-64, Node 24.22.3, Chromium 156.0.8078.79, Playwright 1.58.2 and ANGLE Vulkan SwiftShader. The container has two CPUs worth of quota. All times below are **software rasterization**. These runs give no evidence of real GPU throughput or thermal stability.

[High and Ultra camera pairs](evidence/ultra/README.md) · [Raw profiles](evidence/ultra/profile.json) · [Matrices and downloads](evidence/ultra/captures.json) · [Asset sources and license](ULTRA.md)

### Frame cost

The production builds used the same `tests/profile.js` scene sequence, 640 × 360, two warm-up draws and five timed draws per scene. Each timed draw ends with a one-pixel readback. The dust scene also advances one 60 Hz replay step. Frame time here means the median elapsed time to submit and finish a draw. The in-game monitor separately recorded CPU submission, animation intervals, WebGL timer queries, JS heap and renderer counts. The Timer column measures elapsed WebGL work on the software backend. Five draws are a short diagnostic sample. The raw p95 here is the maximum of five.

| Preset and scene | Main ms | Branch ms | Branch p95 ms | Interval ms | CPU ms | Timer ms | Calls | Triangles | JS heap MiB | Geometries / textures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| High menu | 1094.1 | 791.6 | 920.4 | 812.1 | 2.5 | 788.2 | 27 | 139,210 | 42.11 | 39 / 13 |
| High grid | 1164.3 | 1097.6 | 1366.7 | 1113.1 | 6.5 | 1096 | 125 | 344,296 | 47.28 | 172 / 17 |
| High dust | 2101.7 | 1594.4 | 1777.8 | 1595.1 | 6.8 | 1582.16 | 127 | 498,734 | 44.76 | 172 / 17 |
| Ultra menu | 2028.8 | 2802.5 | 3319.3 | 2900 | 6.1 | 2885.69 | 36 | 269,574 | 79.93 | 51 / 32 |
| Ultra grid | 2383.8 | 5453.6 | 6112 | 5512.9 | 8.2 | 5496.87 | 122 | 922,742 | 90.81 | 181 / 36 |
| Ultra dust | 2901.6 | 5860.6 | 6367.6 | 6122.6 | 10.4 | 6001.42 | 126 | 1,148,642 | 82.65 | 181 / 36 |

The moving dust scene submitted 1,148,642 triangles on Ultra, up from 505,896 on main. Its median frame time doubled. High submitted exactly the previous triangle and draw counts in these scenes. Its timing differences illustrate the variability of these short software runs. None of these frame rates is playable here.

The separate `npm run bench` physics test completed three races. The median wall time per pair of 120 Hz ticks ranged from 0.060 to 0.063 ms, with p95 between 0.117 and 0.181 ms.

### Network and memory

On a local static server without content compression the new material library and panorama occupy **41,178,377 bytes**. The production Ultra chunk adds **32,906 bytes**. The extra browser transfer was **41,211,283 bytes** in response bodies, excluding headers. All files in the static build total **43,145,132 bytes**, including unused font formats and the optional benchmark. Vite warned about the 510.69 kB shared engine chunk, which was 505.12 kB on main. The screenshots in this repository stay outside the deployed game. The test recorded zero Ultra requests on Low, Medium or High before selecting Ultra.

The DevTools heap value excludes native decoded images and GPU allocations. See [memory caveats](KNOWN_ISSUES.md#ultra-sunset). No hardware VRAM or sustained FPS numbers were measured.

### What was verified

- Matched start-grid canvas hashes for Low, Medium and High against main at 512 × 288. After rendering Ultra the High hash matched again. The ten larger pairs compare camera matrices, course distance, wet state and canvas size. They are direct canvas captures. The HTML HUD is excluded. The High images were retained across a final Ultra-only horizon fix.
- One Ultra title frame at 3840 × 2160 with a successful canvas readback on SwiftShader. Resized to 480 × 270, simulated context loss, restored Ultra and rendered without a WebGL error. This was a render-size and recovery check on the initial camera build. It did not test sustained 4K motion. Node tests cover the automatic scaling thresholds.
- All 27 Node tests, the physics benchmark and the production build passed. The isolated Chromium controls run covered steering and nitro by simulated touch, keyboard drift, pause, recovery, restart, three laps in both modes, the crossing, preset swaps, portrait, landscape, tablet layouts and context restoration. The separate populated-course simulations completed with zero recoveries for all six cars in both modes. The Node suite covers both alternate lines. A prior concurrent screenshot run timed out on a settings tap. The unmodified controls test passed when run alone.
- Physical GPUs, touch devices, real Safari, hardware 4K frame pacing and sustained heat or battery behavior remain unverified. The Playwright WebKit runtime lacked required system libraries on this host.

### Reproduce

Serve the production builds from the project directory on local ports 4173 (current) and 4174 (main). With a Playwright Chromium install, omit the executable override.

```sh
npm ci
npm test
npm run bench
npm run build
# Start npm run preview in a separate terminal.
export CHROMIUM=/usr/bin/chromium
PRIOR=http://127.0.0.1:4174/ node tests/ultra.js
node tests/controls.js
N=5 LEVEL=3 node tests/profile.js
N=5 LEVEL=2 node tests/profile.js
URL=http://127.0.0.1:4174/ N=5 LEVEL=3 node tests/profile.js
URL=http://127.0.0.1:4174/ N=5 LEVEL=2 node tests/profile.js
```

The remaining sections report measurements on older versions.

## V8 and race update

Compared with `2c63f63` on Linux, Node 24.22.3, Chromium 156 and Playwright WebKit 26.0. The sections below this update describe older builds. [Raw runs](evidence/v8/measurements.json) include the race results, graphics counts and profiles.

### Engine signal

`npm test` renders the player alone in open terrain using the same `Engines` code as the worklet. It holds 3,500 rpm for one second at full throttle, then for one second with the pedal released. Each measurement uses the last 250 ms of its interval so that the throttle transition and any short pop have settled. The level change is 20 log10 of the RMS ratio. The spectral check uses a Hann window and Parseval's identity, subtracting DC and all paired bins through 300 Hz from total energy. This is a digital signal test. It excludes rivals, wind, the master chain and speaker response.

| Sample rate | RMS drop on lift | Full-load energy above 300 Hz |
|---|---:|---:|
| 44.1 kHz | 15.98 dB | 63.43% |
| 48 kHz | 15.94 dB | 63.31% |
| Required | ≥6 dB | ≥40% |

An independent browser check loaded the built worklet under a local `/desert-rasing/` path. Separate full-load and closed-throttle 48 kHz OfflineAudioContext renders in both browsers gave 15.91 dB of separation and 63.04% above 300 Hz. The offline clock was suspended at 50 ms to give the message port time to deliver controls. A running AudioContext with an analyser also produced nonzero output on both browsers.

`npm run audio` renders stereo 48 kHz, 16-bit PCM directly from the engine mixer without normalization. [Idle](evidence/v8/idle.wav) lasts 5 s. [Full pull](evidence/v8/full-pull.wav) runs the Realistic drivetrain and tire solver on flat ground for 16 s through five upshifts. [Lift-off](evidence/v8/lift-off.wav) closes the throttle at 2 s and holds 3,500 rpm for comparison. [Rival passing](evidence/v8/rival-passing.wav) isolates a car moving at 38 m/s, 3.6 m to the right of a stationary listener. The largest sample magnitude across the four files was 0.725 on a full scale of 1.

### Transmission and pace

Both modes use a 120 Hz clock. The six-speed transmission shifts up at 14, 24, 34, 44 and 54 m/s, and down across the same boundaries at 10, 19, 28, 37 and 46 m/s. A change cuts driven torque for 18 ticks (150 ms) and locks out another shift for 0.52 s. Braking remains available.

The populated course includes the scenery colliders. Each run drove all six cars for three laps. The new build finished all 36 gates per driver without a recovery. Across 406 changes there were **zero direction reversals within 0.5 s**. Each car's shift direction and time were compared with its own previous change.

| Mode | Automated player before → after | Six-car mean before → after | Shifts | Shortest reversal |
|---|---:|---:|---:|---:|
| Arcade | 186.46 → 186.48 s | 184.81 → 184.15 s | 215 | 0.525 s |
| Realistic | 271.73 → 220.68 s | 268.51 → 217.85 s | 191 | 0.933 s |

The six-car mean gap fell from 45.3% to 18.3%. Realistic keeps tire load, grip sharing, 0.7 g dry braking and 9.81 m/s² airborne gravity. The faster times come from thrust, surface grip, corner entry speeds and lining up for the jumps. They do not measure human preferences.

The Node runs omit scenery colliders. The automated player finished at 186.475 and 218.283 s with shortest reversals across the field of 0.525 and 0.892 s respectively. `npm run bench` repeated the Arcade race three times. Median CPU wall time for two physics ticks was 0.0466–0.0476 ms and p95 was 0.0694–0.0969 ms.

### Rendering budget

The comparison uses production builds at 640 × 360 in WebKit. It alternates test order and advances each driver to the same course distance because the new speeds differ. The nine positions cover the grid, [dust](evidence/v8/dust.jpg), jump, arch, canyon, approach, [water](evidence/v8/ford.jpg), ford and exit. Each side takes two warm-up draws and four measured draws per position, including a full mirror cycle. This samples 144 frames per build. The budget applies to submitted work. It does not bound every camera angle, pass or device.

| Preset | Mean calls before → after | Mean triangles before → after | Largest call increase | Largest triangle increase |
|---|---:|---:|---:|---:|
| Low | 101.7 → 100.4 | 256,098 → 241,653 | 7.3% | 6.8% |
| Medium | 115.3 → 113.5 | 362,979 → 344,875 | 5.2% | 0.4% |
| High | 126.6 → 124.9 | 453,598 → 436,917 | 5.7% | 5.0% |
| Ultra | 138.9 → 135.0 | 541,220 → 504,130 | 5.6% | 6.0% |

An initial Low run exceeded the triangle target at the canyon with an extra detailed rival nearby. Low now switches rivals to their existing distant meshes at 19 m instead of 21 m. Panel damage uses the existing body draw. Debris shares the 410-particle pool. Low uses a car and sky mirror. Medium through Ultra retain the more detailed reflection pass.

For the comparison, serve the unmodified production build on 4174 and this build on 4173. Set `PRIOR` or `URL` to override those roots. Run the following in a shell with Playwright WebKit installed.

```sh
for level in 0 1 2 3; do WEBKIT=1 LEVEL=$level node tests/budget.js; done
```

### Browser and performance checks

The keyboard and touch suite exercised the countdown, worklet loading, steering, drift, nitro, pause, recovery, restart, all three laps, context loss and restoration, presets and layout changes. Chromium exercised simultaneous touch contacts. Node covered both alternate lines. WebKit also ran the normal animation loop from the production build at the local Pages subpath. The tests used simulated viewports and software rendering. No physical phone, iOS Safari session, thermal run or listening panel was available.

Chromium's Medium profile ran ten timed draws per scene with a pixel readback on SwiftShader at 640 × 360. The entries are medians in milliseconds. Heap readings are single samples in decimal MB. The grid retained 172 geometries and 17 textures on both builds. The dust scene retained 174 and 17. These runs include a graphics stall for measurement. Host scheduling, garbage collection and shader caching vary.

| Scene | Frame interval before → after | CPU submission | GL query | Heap MB |
|---|---:|---:|---:|---:|
| Menu | 518.4 → 489.5 | 2.1 → 2.4 | 510.17 → 481.38 | 58.4 → 69.5 |
| Grid | 716.1 → 661.3 | 4.3 → 4.6 | 671.84 → 653.33 | 45.9 → 47.4 |
| Dust | 898.2 → 783.9 | 4.9 → 3.3 | 888.94 → 774.29 | 47.7 → 36.6 |

The separate WebKit Medium tour ran at 720 × 360 and returned 3.9, 7.9 and 7.9 FPS for the dry lake, jump and oasis on the shared software renderer. This misses the device frame-rate goals. The timing samples are too short and host-dependent to infer a hardware speedup.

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
