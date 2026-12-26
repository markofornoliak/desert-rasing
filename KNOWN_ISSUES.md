# Known issues and limits

Updated 26 December 2026. See [measurements](BENCHMARKS.md) for environments and sample sizes.

## Performance and devices

- There is no sustained physical iPhone or iPad measurement yet. Hosted hardware and virtual displays do not establish thermal behavior, GPU memory limits or the requested 30, 45 and 60 FPS tiers. WebGL 2 is required. A device without it gets a load error.
- A browser may withhold WebGL timer queries or JavaScript heap measurements. The overlay displays a dash for unavailable GPU time. Missing values in the export are null. A timer query is elapsed GPU work, not GPU utilization.
- An accelerated 60-race check found stable geometry, texture, document, audio source and event listener counts. The largest heap change was in V8 code and growth slowed after warm-up. This test draws selected frames and cannot establish sustained memory use on Safari.
- The first race and a change of preset can pause while the driver compiles material variants. Simulation time advances by at most 100 ms per frame to bound catch-up. Severe frame stalls therefore slow the race clock.
- Switching tabs pauses the race. A WebGL context reset can be recovered when the browser restores the context. A full browser process eviction loses the current race. Local bests depend on available browser storage.
- The first hosted macOS WebDriver run reported successful draws but produced flat viewport captures. The updated check samples visible WebGL pixels and checks the target under the center of the start and pause buttons. A canvas image alone excludes the HTML interface.

## Rendering

- The look is stylized. Cliffs use procedural strata. Some far ridges, rock clusters and cacti repeat, and distant car detail changes at a distance threshold. The dust uses lit, pooled billboards, so overlapping plumes can look flat or obscure a competitor.
- Height fog, atmospheric color and a small set of screen samples approximate volumetric light. Shadows combine a moving directional map, contact cards and painted shading under the arch. The sun can cause visible aliasing on fine railings and tire lettering.
- The low preset skips the film pass and live water mirror. The other presets reflect the sky, cliffs and scenery at reduced resolution. Cars and dust are excluded from that render. Refraction samples a modeled lake bed, and only the player generates the circular wake field. Every nearby driver emits spray.
- Material maps are packed and JPEG-compressed for delivery. They expand to ordinary textures on the GPU. Native ASTC or KTX2 transcoding is still open. Surface metalness and roughness combine per-vertex attributes with procedurally sampled wear.
- The speed effect is a screen-space approximation. Motion vectors, full volumetric scattering, global illumination and a dedicated subsurface scattering pass are outside the current renderer.

## Driving and presentation

- Four wheel probes feed an arcade suspension model. Grip, roll and torque are approximate. The solver uses car footprints and selected obstacle volumes. Small scenery is decorative and some distant dune displacement is visual only. Large deviations trigger recovery.
- Opponents adjust their lanes for traffic, look ahead for obstacles and slow for curves. They follow the primary racing line and can bunch up at the water entrance. Rivals still on the course when the player finishes are shown as **Racing**.
- Audio activation and resume are checked through the Web Audio state. Speaker quality, interruption handling on physical iOS hardware and the subjective sound mix still need listening tests. The game has synthesized driving and environmental effects.
- The mobile layout favors landscape. The portrait gauges clear the taillights, but narrow portrait views still show less of the road. Fine steering and extended two-thumb sessions still need evaluation with human drivers.
