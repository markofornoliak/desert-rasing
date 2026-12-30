# Redrock Basin · Ultra

Select **Settings → Ultra** to load the scans and lighting. The previous preset stays on screen while the download runs. Auto still chooses only among the three original presets. Leaving Ultra releases its render targets, textures and meshes. A failed download displays a notice and falls back to High. All files are local to the build, including on the GitHub Pages subpath.

[Matched camera review](evidence/ultra/README.md) · [Measurements](BENCHMARKS.md#ultra-sunset) · [Browser check](tests/ultra.js)

## Assets and rights

The six new external assets below are [Poly Haven CC0](https://polyhaven.com/license), under the [CC0 1.0 Universal dedication](https://creativecommons.org/publicdomain/zero/1.0/). Each link identifies the source scan. The files are in `public/ultra/`. No asset account, API key or external request is needed to play.

| Source | Creator credits from Poly Haven | Files |
|---|---|---|
| [Mud Cracked Dry Riverbed 002](https://polyhaven.com/a/mud_cracked_dry_riverbed_002) | Dimitrios Savva and Dario Barresi | earth-color.jpg, earth-normal.jpg, earth-surface.jpg |
| [Red Sand](https://polyhaven.com/a/red_sand) | Rohit Seervi | sand-color.jpg, sand-normal.jpg, sand-surface.jpg |
| [Sandstone Cracks](https://polyhaven.com/a/sandstone_cracks) | Rob Tuytel | rock-color.jpg, rock-normal.jpg, rock-surface.jpg |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Dario Barresi and Rico Cilliers | face-color.jpg, face-normal.jpg, face-surface.jpg |
| [Brown Mud 02](https://polyhaven.com/a/brown_mud_02) | Rob Tuytel | mud-color.jpg, mud-normal.jpg, mud-surface.jpg |
| [Qwantani Sunset PureSky](https://polyhaven.com/a/qwantani_sunset_puresky) | Greg Zaal and Jarod Guest | sunset.hdr |

[tools/ultra.py](tools/ultra.py) optionally regenerates these files with Python 3, Pillow and curl. It checks each source against the Poly Haven API digest. The JPEG sets preserve 2048 × 2048 resolution. Color comes from the sRGB diffuse scan. Normal is tangent-space OpenGL. Surface stores ambient occlusion, roughness and displacement in R, G and B without a color transform. Soil and stone have zero metalness. Height drives the surface blend and a small view-dependent texture offset on the ground. The 2048 × 1024 Radiance panorama ships unmodified. At load time the mirrored lower sky becomes a soil bounce color and the sun core is clamped before prefiltering to avoid counting the direct light twice.

No third-party vehicle, driver, vegetation or cliff model was imported. Those meshes use this project's geometry and procedural additions in [src/ultra](src/ultra/). The existing pennant, numbers, badges, tire lettering, logos, signs and noise maps come from [bake-art.js](tools/bake-art.js) and [surfaces.js](tools/surfaces.js). The base repository specifies no separate license for its own art. Existing libraries are [Three.js](https://github.com/mrdoob/three.js) including HDRLoader and shader chunks, and [simplex-noise](https://github.com/jwagner/simplex-noise.js), both MIT. Existing fonts are [Anton](https://fontsource.org/fonts/anton), [Barlow](https://fontsource.org/fonts/barlow) and [Barlow Condensed](https://fontsource.org/fonts/barlow-condensed), all SIL OFL 1.1.

## Rendering choices

- World-space projections, rotated samples, height blending and variation at different scales break up the road. Fine sandstone sits under coarser fracture detail. Shared-edge subdivision and seeded displacement change the cliff silhouettes. Talus and small plants follow the rendered tile triangles. The additional scenery is visual and leaves the original track, colliders and driving simulation intact.
- The procedural sky and direct sun match the lower presets. The rotated HDR panorama supplies softer indirect diffuse and specular light alongside a warm hemisphere fill. The five normal maps keep their original X and Y channels in RG8 when decoding permits. The canyon depth map attenuates direct sunlight. The near shadow filter estimates blocker separation and widens the penumbra over distance. Scan occlusion and chassis contact attenuate only indirect diffuse and specular light.
- Paint gets a clear varnish layer masked by chips, seams and soil. Wheel finishes distinguish rubber from alloys. The driver, cockpit, axles and springs use the existing simulation, with extra cabin fittings and a thin tinted glass approximation. Dry distance and water contact control the dust and mud masks.
- The ford uses Schlick reflectance with F₀ = 0.02 and an index of refraction of 1.333 for the transmitted path. A premultiplied surface leaves (1 − F) × transmittance of the lit mud in the result. A planar camera reflects the car and surroundings. Refraction estimates path length through shallow water, without tracing rays through submerged geometry.
- The quarter-resolution lighting pass integrates sunlit air along the view ray against the canyon map and extracts bright radiance for bloom. Depth reconstruction drives distant shimmer and camera blur. The final pass applies edge filtering and ACES. All resolutions use the display-space edge filter. The QA cost probe can enable MSAA up to 2.85 megapixels for comparison. Resolution starts at native pixel density up to 3840 × 2160 or the portrait equivalent. Frame history can reduce either dimension to 50% and restore it gradually, keeping all Ultra features enabled. Deterministic QA and fixed benchmark draws do not adapt.
