# Dust Rush changes

## 26 December 2026

### Redrock Basin release

- Built a 2.007 km closed course with three timed laps, 12 ordered gates per lap, two inside lines, two sand launches and a shallow ford. Added five opponents with different silhouettes, lanes, speed profiles, braking and overtaking behavior.
- Modeled the turquoise number 07 fastback with beveled body panels, a louvered rear window, moving pennant, round lamps, twin pairs of exhaust tips, suspension fittings, clear-coated paint and treaded off-road tires. Built the rivals as a silver coupe, red hot rod, dune buggy, expedition van and pickup.
- Added spring camera motion, boost field of view, drift follow, vibration, terrain clearance, dust, water spray, rubber tracks, engine pulses, tire slip, suspension impacts and wind.
- Added a live car menu, countdown, minimap, position, lap clock, gear and rev display, boost gauge, recovery, pause, restart, race results and local best times. Added safe-area layouts, multitouch, keyboard, four manual presets and adaptive rendering.

### Art and handling passes

| Finding | Change | Evidence |
|---|---|---|
| A cliff filled the opening shot and the wheel shoulders looked hollow | Reframed the sunset through an open canyon, corrected sidewall winding and added tire lettering, weathering and rim details | [Early menu](evidence/menu-before.jpg) and [revised menu](evidence/menu.jpg) |
| The launch area had little depth and a mesa intruded on the landing | Moved the mesa, refined the jump, staged the pack and added equipment to the rivals | [Grid](evidence/grid.jpg) and [jump](evidence/jump.jpg) |
| Wheel sampling let the body sink through sharp crests | Combined the wheel plane with a center height constraint and bounded compression. Tested landing and three-lap completion | [Physics checks](tests/physics.test.js) |
| Holding throttle could win with no manual steering | Limited steering correction, kept intentional slides under driver control and tested both alternate paths. Wrapped assist targets on laps two and three | [Steering and shortcut checks](tests/physics.test.js) |
| Dust hid nearby drivers and the oasis was hard to distinguish | Tapered particles near the camera, added sunlit wakes and water highlights, and adjusted wet sand | [Dust](evidence/dust.jpg) and [oasis](evidence/oasis.jpg) |
| Mobile controls competed for thumb space | Added throttle to the touch Nitro control and separated it from Drift. Removed a WebKit artifact from empty countdown layers | [Touch controls](evidence/arch.jpg) and [browser checks](tests/controls.js) |

### Portrait layout and steering checks

- Moved speed, boost and gear information above the car in portrait mode. Scaled up tablet steering, pedals and start controls. Checked that every driving button can be reached at its center in two portrait viewports.
- Added [nine scripted digital control trials](BENCHMARKS.md#digital-steering) for the player car with and without steering assistance. Each steering interval completed all three laps.

### Rendering and verification passes

- Replaced broad scenery submission with distance and view filtering of instances. Reduced redundant shadow work and off-screen flags, kept the detailed close cars, and batched four rotating wheels per car. Stitched different terrain grid resolutions along shared edges.
- Preserved shared vertices in geometry batches. Added a comparison of indexed and expanded geometry to verify positions and normals.
- Added resource-count and heap checks across restarts. Added frame, CPU submission and optional GPU timers. A reset discards outstanding queries so that an earlier scene cannot contaminate the next measurement.
- Compared countdown renders after a start-grid timing regression. Reused the shadow texture while parked and verified that full moving geometry returns after launch. See [the comparison](BENCHMARKS.md#parked-shadow-follow-up).
- Added a [device benchmark](https://markofornoliak.github.io/desert-rasing/?benchmark=medium) covering three parts of the race and an optional JSON export.
- Published a relative-path Vite build on GitHub Pages. Added separate workflows for Linux browsers, macOS Safari and iOS Simulator. Added direct WebGL capture and control hit tests after the hosted Safari viewport capture returned a flat background.
- Added an in-page Safari simulator test after WebDriver failed to connect. Start Safari before opening the test page and retry a timed-out launch while the local HTTP server continues to serve requests.

See [benchmarks](BENCHMARKS.md) for results, [limitations](KNOWN_ISSUES.md) for open issues and [next work](IMPROVEMENTS.md) for the next iteration.
