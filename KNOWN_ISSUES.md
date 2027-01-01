# Known issues and limits

See [measurements](BENCHMARKS.md) for environments and sample sizes.

## Hero #07 detailization

The new #07 body uses small-screen detail selection; the compact variant preserves macro geometry, lights, wheels, silhouette and player identity but omits fine cockpit/fastener surfaces until close; there is no alpha-blended geometric crossfade. It retains one additional compact CPU geometry. Fenced Medium frozen-chase p95 is +8.9%, whereas actual-motion Medium p95 is −10.1%. Ultra short dynamic maxima varied; 32-sample Ultra p95 changes +0.6% and same-build A/A +12.4%, with individual long frames still present in software rendering. No claim of fixed native display cadence. The inspected frames showed no new large intersections after roof/sill correction; subpixel chrome/tread shimmer and chassis occlusion remain possible at low resolution. Physical iPhone 15 Pro Max, Windows, Catalina, actual GPU VRAM, native thermal behavior and display latency remain unmeasured. Existing headless QA camera close-ups are not changes to the playable camera.

## Ultra 3D models

The final isolated Chromium SwiftShader comparison improves median and p95 in the measured pack and rock scenes, with a trade-off: 120 → 169 and 101 → 118 calls, and about 14–15 MiB more CPU geometry buffers in Ultra. These are submitted draw/cull measurements, not real GPU memory or display FPS. The third rock p50 is 0.5 ms slower; the tail improves in every pair. Three quality round trips restore the same lower-tier pixels and resource counts without progressive growth. Existing near/far LOD rules remain (matched layer silhouettes and existing car hysteresis, not a new continuous alpha crossfade). The 120 sampled movement frames and matched images reveal no obvious new large clipping or broken road visibility, but do not prove the absence of high-refresh shimmer on a device. Native Safari on iPhone 15 Pro Max, Catalina, Windows, hardware VRAM and thermal performance are not available here. Linux WPE WebKit is a separate software compatibility check, not Safari. No deployment from this branch.

## Gear cut and axle timing

Timestamp offsets and local torque-cut reconstruction are verified objectively with the common mixer, full browser offline recordings and live analysers. Human listening, mono speaker intelligibility on a physical iPhone, browser/OS audio output latency and sustained native hardware measurements remain unverified. A slow display frame reports events after the fact; preserve their relative spacing, not an impossible retroactive sample. Discard stale events from long manual advances; the fixed 24-event/16-strike budgets can drop low-priority contacts in extreme overload. Linux WPE is not native Safari. No new audio assets or publication.

## Cosmetic vehicle selector

The selector is cosmetic and preserves the six original simulation slots. The 24 matched rendered frames are exact, and the six-car grid comparisons do not show a sustained regression. Software-rendered Low menu timing varied; the visibility diagnostic did not reproduce a selector-specific cost. The bounded High cache grows by five model meshes after browsing all six. Ultra module code remains loaded after returning to High, as before, while Ultra render resources are disposed. Real iPhone 15 Pro Max, Catalina, Windows, native safe-area values, audible/physical feel, long-session thermal behavior and hardware GPU memory or latency are not verified locally. WPE WebKit on Linux is not native Safari. QA replays never set real player records.

## Advanced Ultra exterior precision

The local detailed-car tier deliberately adds visible geometry. At identical 640 × 360 software wide-pack captures Ultra p50 increased 360.1 → 393.6 ms and the separate 60-frame p95 increased 1071.5 → 1272.3 ms. This is not a native mobile FPS claim; graphics cost and thermal behavior need a physical iPhone 15 Pro Max/desktop GPU check. High explicit-fence repeats did not reproduce the larger unfenced tail. Geometry/resource counts and original Low/Medium captures restore; actual GPU allocation/VRAM is not exposed. The low-resolution simulated sequence shows less louver shimmer, not proof of artifact-free physical display. Xcode simulators/native Safari unavailable on Linux; existing WPE software limitations remain. No automatic or manual publication from this branch.

## Car exterior detail

Local body and tire dirt samples the existing per-wheel mask at render time; it is a cosmetic approximation, not a fluid or paint-deposition simulation. The paired photos use identical temporary diagnostic camera targets in the actual game scene, and the moving comparison uses the uninstrumented production build. Linux software-rendered Chromium/WebKit does not establish real iPhone render speed, hardware chrome shimmer, native Safari quality or physical GPU memory. Full-resolution and low-resolution captures are visual checks; they are not display-latency measurements.

## Opt-in tilt steering

Tilt requires a secure context and device orientation data; ordinary HTTP LAN preview falls back to arrows, not a browser-security workaround. Permission denial, missing/invalid data or no fresh sample for 650 ms clears motion input and restores arrows; the selected preference and Center/retry remain available. On a pause, the calibrated angle is only held in memory; Center and rotation require a new steady sample. Actual iPhone 15 Pro Max sensor signs, comfort, jitter and permission UI are not confirmed by Linux Chromium/WPE WebKit simulated events. A one-minute physical-device protocol accompanies the evidence, to run only on a trusted HTTPS build.

## One-thumb touch wheel

The wheel reports a normalized input immediately; the existing vehicle steering smoothing and optional assist still determine physical steering. At the hub the command is retained until a fresh valid angle is available; releasing the pointer returns the wheel command to neutral. The wheel is a single steering pointer, not a two-finger gesture. The branch has no tilt mode. Chromium CDP touch and WebKit pointer/keyboard are simulated checks, not a physical iPhone thumb-comfort or display-latency measurement.

## Faster development checks

The surface cache is local to each worktree; changing Node, generator, inputs or relevant JPEG dependency invalidates it. Run only one generator/build per worktree and use `npm run surfaces -- --force` when needed. A failed generation may leave one newly generated map, but the pending manifest prevents reuse until both regenerate successfully. Browser checks require an installed supported engine; native Safari and hardware rendering are not verified by Linux software-rendered tests. The older local revision `fdd7575` was unavailable.

## Frame pacing

Repeated 640 x 360 software Chromium measurements reduced dense-dust render/fence cost without changing captured pixels or submitted geometry. The Linux WPE backend has an intermittent dark car-reflection variant also reproduced on the unchanged approved base with identical camera, state and buffer. Cross-build strict Ultra image-hash checks can fail if the two pages get different variants; both variants have been observed on both builds, with matched raw captures exactly identical. High restoration within a build passes. No native iPhone, Mac or Windows GPU, physical display latency, temperatures or VRAM verified. Rocks, mirror refresh spikes and cold shader compilation remain separate costs.

## Desktop startup

WebGL 2 remains mandatory. The game reports a failed module, context, required asset, shader or initial frame and offers Retry. The configured Vite target is Safari 15.4, not a guarantee of Catalina graphics support. An actual Linux Firefox 146.0.1 headless context returned null for both preferred and browser-default requests; the new failure screen worked, but no frame or audio was available. Chromium 128/143 and Linux WPE WebKit 26.0 rendered successfully using software backends. Physical Catalina, Windows 11 and iPhone Safari, GPU/driver compatibility, sustained performance and speakers remain unverified. No user-agent substitution or WebGL 1 path is used.

## Touch arrow sliding

A steering hold starts only inside the padded region; normal pointer capture keeps that finger's command while it crosses the buttons. Opposite simultaneous steering holds cancel as before, and the same-direction command survives release of one hold. Fractional device coordinates use the geometric midpoint; integer-valued pointer coordinates use its nearest CSS pixel. Chromium CDP touch and WebKit mouse pointer plus keyboard throttle are simulated tests, not evidence of physical two-thumb comfort or latency on iPhone Safari.

## Inelastic contact response

- The legacy body-axis overlap envelope is intentionally retained to avoid changing collision timing or road width. The normal impulse uses both cars' world velocities but the geometric envelope is still an approximation, not a full rigid-body mesh solver. Cars use equal masses, no angular contact impulse, and bounded overlap/velocity sweeps; complex simultaneous multi-object contact can retain a small residual.
- Cosmetic dents do not reduce torque, grip or top speed. A short existing impact event drives material sound; landing and road shake remain independent. The tests use simulated contacts and software-rendered browsers. Physical iPhone Safari frame pacing, speakers and haptics are not validated.

## Local reliability

When storage access is blocked, settings still work for the current page. Saving a best time or remembering the fallback to High across reloads requires working storage. If the previous record cannot be read, the game leaves it untouched. The [browser checks](BENCHMARKS.md#local-reliability) simulate denied access and a failed Ultra texture request.

## Bright basin

- Both local browsers use software rendering. Linux WebKit can report “Apple GPU” through WebGL. This masked string does not identify hardware. The isolated Ultra improvement cannot predict a phone's frame rate. The new High results fluctuate between runs.
- The display budget is estimated from visible animation callbacks. Compositor throttling, variable refresh, power saving and a display change during play may affect that estimate. Stalls over 250 ms still discard excess elapsed time. The cap bounds catch-up work.
- The projected mirror now has overscan. The last fallback is still a sky approximation. The far mirror can lag between updates. Recheck at high steering speeds and extreme aspect ratios. Edge filtering without multisampling can sparkle on fine chrome or louvers at small render sizes.
- Normal packing has a temporary canvas and readback cost. Browsers without a usable decoding canvas retain the original textures. Estimates exclude the driver's format choices and copies. An initial Ultra switch still includes decoding and shader compilation.
- Cactus contact uses the stem and the three chassis discs. Individual arms and thorns do not have their own collision volumes. The most recent 16 falls can animate together. The sound mixer bounds simultaneous transients and uses procedural material approximations. The [comparison](evidence/basin/README.md) is digital, with two time cuts. Speaker response, tactile strength and subjective realism need device checks.

## Clay crossing

- All cars write into a 1/3 m grid. The solver limits breaking crests to 72% of local depth and clears the residual wave field eight seconds after the last source. Small ripples and the spray shape are approximate. Foam fades in place. The water does not transport sediment downstream.
- Ultra displaces the mesh. The other presets shade the wave slopes on a plane. The planar mirror excludes airborne spray, and shallow-water transmission uses the bed already drawn behind the surface. The Low preset composites directly into the display buffer. The previous blend from mirror to sky could leave a pale band at the [right edge on Ultra](evidence/water/after/3-middle.jpg).
- Drag uses the ground surface beneath the car centre. Each wheel controls its own spray and wake, so the first splash can precede the change in drag at the bank.
- The spray pool limits simultaneous droplets under heavy traffic. The quadratic speed law applies to emission before recycling. The [software measurements](BENCHMARKS.md#clay-crossing) cannot establish sustained Medium performance on a phone.

## Nitro and exhaust

- Low draws directly into the display buffer with four flame samples and no local heat distortion. Other presets use the existing half-float path where EXT_color_buffer_float is available, with an 8-bit fallback. Very bright overlaps can clip on the fallback.
- The 20–30 Hz signal is sampled at display rate. It can alias at low frame rates. Burnout takes 80 ms, so the first completely dark 120 Hz physics sample is at 83.3 ms.
- The test intercepts the browser vibration request. Actual vibration depends on device support and browser policy. Linux software rendering does not establish physical GPU timing, battery life, thermal throttling or speaker response.

## Performance and devices

- There is no sustained physical iPhone or iPad measurement yet. Hosted hardware and virtual displays do not establish thermal behavior, GPU memory limits or the requested 30, 45 and 60 FPS tiers. WebGL 2 is required. A device without it gets a load error.
- A browser may withhold WebGL timer queries or JavaScript heap measurements. The overlay displays a dash for unavailable GPU time. Missing values in the export are null. A timer query is elapsed GPU work, not GPU utilization.
- An accelerated 60-race check found stable geometry, texture, document, audio source and event listener counts. The largest heap change was in V8 code and growth slowed after warm-up. This test draws selected frames and cannot establish sustained memory use on Safari.
- The first race and a change of preset can pause while the driver compiles material variants. Simulation time advances by at most 250 ms per frame to bound catch-up. Severe frame stalls therefore slow the race clock.
- Switching tabs pauses the race. A WebGL context reset can be recovered when the browser restores the context. A full browser process eviction loses the current race. Local bests depend on available browser storage.
- The first hosted macOS WebDriver run reported successful draws but produced flat viewport captures. The updated check samples visible WebGL pixels and checks the target under the center of the start and pause buttons. A canvas image alone excludes the HTML interface.

## Ultra sunset

- The compressed download is much smaller than the working set. The original fifteen decoded 2048² RGBA8 textures with full mip chains alone would take about 320 MiB (about 267 MiB with five RG8 normals), before render targets, the panorama, browser copies or geometry. This is a storage estimate. Test GPU memory and sustained pacing on target devices before recommending Ultra on mobile.
- Compiling the first Ultra frame and building the HDR environment can stall. On slow systems dynamic resolution reduces pixel work but leaves the detailed geometry intact. The optional profile and QA modes deliberately keep resolution fixed.
- The [photo comparison](evidence/ultra/README.md) identifies repeated silhouettes, simplified sky scattering and cleaner ground cover. Local rock reflections on paint are approximated by the rotated sky and ground bounce. Motion blur follows the camera and can miss independently moving opponents.
- The added small rubble is decorative. Reset and collisions follow the same course as the other presets. New wear uses the existing dust and mud levels and does not simulate individual droplets remaining on a panel.

## Original presets

- The look is stylized. Cliffs use procedural strata. Some far ridges, rock clusters and cacti repeat, and distant car detail changes at a distance threshold. The dust uses lit, pooled billboards, so overlapping plumes can look flat or obscure a competitor.
- Height fog, atmospheric color and a small set of screen samples approximate volumetric light. Shadows combine a moving directional map, contact cards and painted shading under the arch. The sun can cause visible aliasing on fine railings and tire lettering.
- Low skips the film pass and uses simple car silhouettes plus sky in a 192-pixel-wide mirror. Higher presets also reflect cliffs and selected props. Nearby, Low and Medium can reuse a reflection for three frames and High for one. Beyond 61 m the mirror can be reused for five frames on Medium, three on High and two on Ultra. Sudden camera turns force a refresh. Fast passes can still reveal the delay. The mirror switches off beyond 58 m from the centre on Low and 123 m on higher presets. The transition can be visible on approach.
- Material maps are packed and JPEG-compressed for delivery. They expand to ordinary textures on the GPU. Native ASTC or KTX2 transcoding is still open. Surface metalness and roughness combine per-vertex attributes with procedurally sampled wear.
- The speed effect is a screen-space approximation. Motion vectors, full volumetric scattering, global illumination and a dedicated subsurface scattering pass are outside the current renderer.

## Driving and presentation

- Four wheel probes feed an arcade suspension model. Grip, roll and torque are approximate. The solver uses car footprints and selected obstacle volumes. Small scenery is decorative and some distant dune displacement is visual only. Large deviations trigger recovery.
- Panel deformation is cosmetic. Each side keeps its strongest crease. Collision shapes and shadow geometry remain intact. Debris uses flat particles and cannot hit another car.
- Opponents vary their braking, defend and attempt passes. Their errors repeat for the same lap, car and traffic conditions. They follow the primary racing line and can bunch up at the water entrance. Rivals still on the course when the player finishes are shown as **Racing**.
- The V8 is synthesized. Spatialization uses stereo gains from 3D positions, distance filtering and radial velocities. Echo zones use track position. Tests measure the engine signal digitally. Physical phone speakers, iOS interruptions, long-session audio dropouts and the subjective mix remain unverified. The HTTP fallback uses a deprecated main-thread callback and is more sensitive to rendering stalls.
- The mobile layout favors landscape. The portrait gauges clear the taillights, but narrow portrait views still show less of the road. Fine steering and extended two-thumb sessions still need evaluation with human drivers.
