# Dust Rush changes

## Hero #07 detailization

- Refine the original turquoise fastback only: adaptive bounded body sections with weighted normals, formed louvers/grille and rolled chrome bumper/sill, concentric optical layers, open machined lower-tier rims, visible brake hardware and articulated suspension/halfshafts in every tier. Preserve the actual tire/contact envelope, exhaust origins, number, orange pennant and bright desert.
- Add the existing cockpit's instrument pod, steering spokes, gear lever, harness/driver fittings; retain the earlier Ultra model's detailed assemblies and add recessed hex lug hardware. Consolidate the roof seal and rocker to remove overlapping trim.
- Generate a compact same-silhouette #07 body once, choose small/near detail by actual projected buffer pixels with hysteresis, and preserve High/Ultra geometry at visible close inspection; cache parked base-gear matrices and share materials. Ultra alone applies microscopic differential normals; lower tiers retain geometry and fine roughness. No changes to the other five model geometries, scene, camera, inputs, audio, physics, records or resolution. Add hero geometry/attachment/LOD tests and matched browser review harness.
- Release retained transient rich bodies while WebGL is lost, avoiding stale GL deletion listeners after restoration. Add direct High→Medium→context restoration→Low browser and unit regressions; no change to ordinary rendering.

## Ultra 3D models

- Add Ultra-only formed wheel-arch returns, layered rear grille/optics surrounds, louver supports, pressed rear panels, frame gussets, radiator fins, roof-rack/door/spare fasteners, cargo-bed seams and visible seat fittings for the existing six vehicles. The existing detailed wheels, brakes, optics, suspension, exhaust openings and asymmetric wetness remain unchanged.
- Improve near sandstone bedding, closed fractured stone shelves, cactus rib relief and areoles, forked solid shrub branches, individual curved palm leaflets and segmented trunks, tower flanges/gussets and sign/gantry mounts. Preserve the course, plant and prop placements, original obstacle footprint and driving surface.
- Partition static scenery into exact indexed spatial patches for native per-pass frustum culling; retain every triangle and existing view radius. Preserve matched lower-tier pixels, no extra textures, and release the Ultra geometry and cells on exit. Add construction geometry and production comparison checks.

## Gear cut and axle sound timing

- Preserve physical wheel-entry timestamps through slow display deliveries, rather than clamping the later slaps onto the same sample. Maintain pending chronological offsets across deliveries, bound stale QA events and prioritize the human axle pair under the existing event/voice budgets. Discrete droplet tails play even without a continuous road target and reset cancels pending strikes.
- Keep the player's gear cut local to that engine. Recover a missed 140 ms audio cut from the persistent shift count, preserve observed cuts and avoid replaying old clacks on voice re-entry. No ducking of the rival engines by the player's clutch. No physics, asset, control, track, geometry or master-gain changes.
- Add sample-offset, mono traffic, reverse actual-course, crowded queue and reset tests; measure the production audio graph through repeated mute/blur/restart cycles and provide the full browser A/B harness at two rates.

## Cosmetic vehicle selector

- Choose any existing car directly in the live menu with circular arrows, a horizontal 32 CSS-pixel swipe or keyboard arrows. Start is still one tap and #07 is the first-visit default. Store only a validated model ID; storage failure leaves current selection usable. Keep the existing scene, renderer, controls and Ultra resources.
- Bind model identities to immutable canonical driver slots on start: the selected model occupies the existing human slot, and #07 occupies its canonical rival slot. Physics, AI, starting grid, records, audio and timings do not change. Use the actual model's attachments and player-role near/shadow/Ultra priority. Bishop has a minimal render-only chase-camera height adjustment.
- Keep the latest selection, cancel a gesture on a second pointer, blur, cancellation or rotation, and honor reduced motion. Provide compact 44-pixel arrows, accessible model text and responsive portrait/landscape layout. Add selector assignment, storage, deterministic replay, production browser, resource stress and quality restoration tests.

## Advanced Ultra exterior precision

- Preserve all six designs, contact dimensions and existing cabin/camera/physics. The previous base remains Low/Medium. High uses lazy simplified geometric refinements; Ultra uses merged precision bodies, layered reflective lamp cavities and separate convex lenses that follow the existing visual dents.
- Rebuild shared Ultra wheel geometry: rounded carcasses, chamfered directional tread, bead seats, open machined rims, rotor, lug heads, molded sidewall indices, stationary steerable calipers. Add dynamic wishbone links, tie rods and refined coilovers attached to the original hub travel and chassis. Keep shared tailpipe tips unobstructed; use clamps, mounts, seals, fasteners, and formed panel trim.
- Refine #07 louvers and optical housings; Vega glass surround and segmented lamps; Rook continuous curved trim and fascia; Jett frame nodes and supported lights; Bishop open roof rack, baggage fittings and door/spare mount; Flint stamped tailgate, cargo bed/spare and front fascia. Ultra-only resources disposed on tier exit; close/distant hysteresis, shared resources and conservative frustum culling.
- Retain asymmetric per-wheel clay/water inputs; gloss on affected body/metal/seals fades before clay. Use restrained roughness variation from existing maps, no extra downloads. New geometry, pipe and tier lifecycle tests plus local mirrored-water, articulation, camera and pack validation.

## Six exterior models

- Keep #07's orange flag, plate, horizontal louvers and turquoise paint. Set the brake lenses behind rolled chrome bezels and seals, deepen the arch trim and use open, dark-bored exhaust tips at the unchanged shared jet origins.
- Give Vega a silver tapered roof and sloped tinted rear pane, split lamps and rear lip; Rook a rounded valance with glazed chrome surrounds and integrated lamps; Jett joined cage tubes, hub-to-chassis dampers and a bumper below the unchanged pipe mouths. Bishop has split rear doors, hinges, spare mount and strapped luggage; Flint has separate cab/bed, visible bed floor and sidewall thickness, inset tailgate, hinges and handle.
- Use the existing four contact bits and immersion values for render-only individual wheel film and clay, with a low spray distribution behind the respective wheels, faster loss of wet gloss, slower mud fade and readable lights. Keep the existing damage, tires, controls, tracks, audio and physics. No downloaded meshes or new textures.

## Opt-in tilt steering

- Add explicit Arrows / Wheel / Tilt choices, with arrows remaining the default and either pedal side preserved. Active Tilt leaves two pedals, pause/recovery and the existing HUD; pending or unavailable motion uses working arrows.
- Project gravity into the screen-right axis, prefer documented signed iOS orientation when present, calibrate a steady neutral pose, apply a 2.5° dead zone and reach full travel at ±28°. Center is available while paused. The short 35 ms sensor-only filter does not change Race steering.
- Permission is requested only during a trusted gesture on a secure origin; denied, invalid, missing or stale motion clears the signal. Remove listeners/watchdog when paused, on background, deselection, or pagehide; a late permission result cannot revive an earlier session. Persist choices, not samples.
- Upward pedal slides use 24 CSS px to engage and 10 px to release. Gas retains acceleration and engages Nitro; brake selects Drift only above forward drift speed, never reverse while slid. Return restores the original action; loss/release clears it. Add focused `tilt` browser and pure math checks.

## One-thumb touch wheel

- Add Touch steering (Arrows / Wheel) and Pedals (Right / Left) settings, defaulting to the previous arrows and right-side pedals. Validate the choices in the existing safe preferences store; retain independent keyboard aliases.
- The stationary circular steering region captures one pointer, rotates only the three-spoke SVG rim, uses wrapped incremental angles and ±105° limits, and clears on release, cancellation, capture loss, pause, background and rotation. A hub crossing reanchors without adding rotation; reversing from either lock immediately changes the input.
- Keep the existing arrow geometry and all vehicle physics. Add pure angle/preference tests and the focused `touch-wheel` production browser check.

## Faster development checks

- Reuse the two generated surface maps only when the generator, inputs, runtime/dependency fingerprint and both output hashes agree. Write a pending manifest before changing maps; publish ready only after both are verified. The cache stays outside tracked assets.
- Added a targeted production-browser runner: one build, an available loopback port, explicit browser compatibility, selected checks in series and cleanup of its own preview only. Unknown names and test failures return nonzero.
- New isolated tooling integration tests; all 36 shipped files are byte-identical to the approved base. No gameplay, CI or dependency-lock changes.

## Frame pacing: particle lighting

- Evaluate the affine aerial-perspective transfer and Ultra's per-plume cliff light at the billboard vertices instead of every transparent pixel. Preserve particle positions, density, alpha, color, count, scenery, quality and resolution. No physics or Auto controller changes.
- Added fixed-input [frame pacing](tests/frame-pacing.js) and [input response](tests/frame-input.js) measurements; retain cold first draw separately from warmed repeats.

## Desktop startup diagnosis

- Added a classic HTML boot guard with actionable Retry for module download, parse and evaluation failures, and distinguish context, required resource, shader and first-frame errors before enabling Start.
- Try browser-default WebGL 2 after rejection of the preferred high-performance request. Keep bounded context retries and limit optional effects to reported capabilities. Preserve the graphics stack and existing Ultra asset fallback.
- Sound creation, resume, tones and updates cannot block a race when an audio API fails; preserve the existing AudioWorklet/ScriptProcessor paths.
- Added the isolated [startup test](tests/startup.js): real browser engines, independent simulated faults, QWERTY/AZERTY physical codes and unchanged mobile controls.

## Touch arrow sliding

- Keep the existing arrow artwork and button positions. The steering zone includes the gap and 12 CSS pixels of forgiving outer padding; touches farther away are not captured.
- Capture each steering pointer independently. Direction follows the midpoint between the actual button centers, retaining the previous direction at the midpoint (or remaining neutral on an initial centered press). Whole-pixel pointer coordinates use the nearest representable midpoint. No layout read on pointer moves.
- Clear touch holds on cancel, lost capture, pause, blur and rotation. Preserve independent pedals, keyboard aliases, steering assist and the unchanged physics smoothing. Added focused [CDP touch](tests/steering-arrows.js) and [WebKit pointer](tests/steering-webkit.js) checks.

## Inelastic contact response

- Preserve the existing car contact envelope, track limits and three scenery discs. Resolve penetration separately from normal velocity, use world axes for both cars and zero restitution. Equal-mass closing cars share the normal velocity; separating overlaps get no impulse. Bound the position and velocity sweeps for a compressed pack.
- Solid contact leaves a capped cosmetic crease and the existing short stone/metal sound, not a landing/camera-shake signal. Replace flying chassis shards with a small stone dust puff. Cactus breakage, water, grime and propulsion remain independent.
- Add matched Node contact regressions, including a manual grid launch guard, and a test-only [replay harness](tests/contact-replay.js). The early experimental wider rotated contact geometry was rejected after it changed the manual launch.

## Local reliability

- Split the start frame at green. Only the remaining time advances the race in 1/120 s steps.
- Track each keyboard code and touch contact separately. Changing a setting keeps the current button and scroll position.
- Validate the existing `dr.*` values. Save faster times separately for Arcade and Realistic in normal play. QA and benchmark runs leave both records alone.
- Skip redundant drawing buffer changes. If a manual Ultra load fails, show and save High so the next load waits for an explicit Ultra retry.

## Bright basin

- Split breakable saguaros from the AI, camera and chassis barrier query. All six cars sweep the plant grid at 120 Hz. Race-local removal lasts across laps, recovery and graphics changes. Added pooled falling pieces and a Vibration setting.
- Layered bank pressure, induction, valves and gear mesh. Replaced shared looping noise with continuous road, wind, slip and water sources and bounded one-shots. Buffered wheel entries, landings, plant snaps and stone/metal contact between draws.
- Restored the painted sky, red strata, golden distance and visible salt plates to Ultra. Added world-space haze density, varied upper rock profiles, dry wheel bursts, wider ford reflection coverage and secondary droplets.
- Adapted Auto to visible display intervals and sustained CPU/GPU pressure. Preserved fixed presets and Ultra's independent scale. Batched scenery culling by patch, packed tangent normals into RG8 and switched Ultra to edge filtering.
- Added [matched captures and audio](evidence/basin/README.md), pass diagnostics, failure/recovery tests and normal-loop Auto measurements. No deployment or change to the race format.

## Clay crossing

- Replaced the circular player wake with waves, four seconds of brown foam and spray from the moving, submerged tires of all six cars. The front tires raise a bow wave, both axles throw sideways fans and the rear pair leaves two jets. [Compare the in-game frames](evidence/water/README.md).
- Changed the blue-green ford to suspended clay on every preset. Water depth reaches 0.21 m. The shaders use Schlick reflection with F₀ = 0.02 and an absorption coefficient of 20 m⁻¹. Removed the caustic light pattern and the extra mirror boost.
- Added wet highlights and clay on the cars, with a 15-second drying period. Reduced water drag and restored most of the lateral grip in Arcade and Realistic. [Driving and wave tests](BENCHMARKS.md#clay-crossing).
- Filtered Low shadows and refreshed the planar reflection on sudden camera turns. Ultra also displaces the surface geometry. Lower presets retain the waves in the shading and reduce the spray count.
- Added the worker, reviewer and tester roles in `.codex/agents/` and a replay for measuring the crossing at fixed course markers.

## Nitro and exhaust

- Added 16 individual jets across six vehicles. The hot gas lights the body and ground, distorts the image behind the flame on Medium through Ultra and leaves a brief smoke puff. [Frame sequences and audio](evidence/nitro/README.md).
- Realistic adds 4 m/s² outside the tire budget after a 150 ms ramp. Arcade keeps its existing boost force, timing and shift cuts.
- Added rear suspension compression, 0.5 m of extra camera travel, 10° of field of view, a 200 ms shake pulse controlled by Camera shake and one optional 30 ms vibration on ignition.
- Mixed ignition and turbulent exhaust into each spatial V8 voice. Added physics, geometry, audio, input and camera checks.

## Ultra sunset

- Added [five CC0 scan sets and a sunset HDR panorama](ULTRA.md), loaded only on selection of Ultra. Kept the other presets, collision shapes and physics unchanged.
- Aligned direct sun and environment light, added contact-hardening shadows and moved terrain occlusion into indirect light. Added shared-edge cliff erosion, layered sandstone, talus fans, ribbed cacti and scrub.
- Separated paint varnish, glazing, metal and rubber response. Added panel seams, cabin details, lens ribs and surface buildup tied to each car’s simulated dirt and water exposure.
- Added scattering through sunlit air, settling plumes and a dark wet bed under a Fresnel-weighted ford. Added depth-based shimmer and camera blur, bloom and adaptive native resolution up to UHD.
- Added [matched captures](evidence/ultra/README.md) and checks for lower-preset pixel equivalence, asset isolation, resolution adaptation and the download budget.

## V8 and race update

- Replaced the pitched engine loops with six independently synthesized cross-plane V8s. Added throttle response, gear sounds, lift-off pops, uneven idle, free revving, distance filtering, Doppler and reflections from the canyon walls.
- Added separate upshift and downshift thresholds, a 150 ms torque cut, rev matching and engine braking to both modes. Retuned Realistic propulsion, surface grip, corner speeds and jump approaches.
- Gave rivals individual braking margins, longer passing attempts, defensive lines and occasional missed apexes.
- Reduced [nearby dust](evidence/v8/dust.jpg) and haze, adjusted the camera at the ford and strengthened car reflections on all presets. Vibration now follows wheel travel, contact and surface. The shake setting still controls it.
- Added impact-localized creases, scuffs and pooled flying fragments. Changes to paint and bodywork persist through recovery.
- Added four [WAV examples](evidence/v8/), automated audio and gearbox checks, browser worklet checks and a matched-distance [render budget test](tests/budget.js).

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
- Fixed a boost exploit that fired on alternate ticks when the gauge was empty. The car now requires a fresh press after recharging. Checked acceleration against a throttle-only control and repeated the digital steering trials.

### Rendering and verification passes

- Replaced broad scenery submission with distance and view filtering of instances. Reduced redundant shadow work and off-screen flags, kept the detailed close cars, and batched four rotating wheels per car. Stitched different terrain grid resolutions along shared edges.
- Preserved shared vertices in geometry batches. Added a comparison of indexed and expanded geometry to verify positions and normals.
- Added resource-count and heap checks across restarts. Extended the check to 60 races and grouped the heap data to distinguish V8 code growth from retained scene objects. Added frame, CPU submission and optional GPU timers. A reset discards outstanding queries so that an earlier scene cannot contaminate the next measurement.
- Compared countdown renders after a start-grid timing regression. Reused the shadow texture while parked and verified that full moving geometry returns after launch. See [the comparison](BENCHMARKS.md#parked-shadow-follow-up).
- Removed off-screen reflection work after the water crossing. Tested and discarded additional terrain checks after mixed timings. See [the visibility tests](BENCHMARKS.md#visibility-and-water-reflections).
- Added a [device benchmark](https://markofornoliak.github.io/desert-rasing/?benchmark=medium) covering three parts of the race and an optional JSON export.
- Published a relative-path Vite build on GitHub Pages. Added separate workflows for Linux browsers, macOS Safari and iOS Simulator. Added direct WebGL capture and control hit tests after the hosted Safari viewport capture returned a flat background.
- Added an in-page Safari simulator test after WebDriver failed to connect. Start Safari before opening the test page and retry a timed-out launch while the local HTTP server continues to serve requests.

### Safari artwork

- Found missing decals, a black flag and a dark reflection map in hosted Safari captures. Baked the vehicle, gate, shadow, reflection and title artwork into local PNG data. Added a Mac screenshot check for the orange pennant and a vector minimap that updates six markers.
- Added a retry when Safari returns a WebGL context without valid attributes during rapid page changes. Release graphics resources on permanent navigation away from the page.

See [benchmarks](BENCHMARKS.md) for results, [limitations](KNOWN_ISSUES.md) for open issues and [next work](IMPROVEMENTS.md) for the next iteration.
