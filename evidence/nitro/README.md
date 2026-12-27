# Nitro on dry clay

These are 1280 × 720 game canvas captures from [the nitro replay](../../tests/nitro.js), saved as JPEGs at quality 94. The browser ran Realistic in QA mode, with 1.65 seconds of acceleration before a 250 ms boost. Each column follows the same input sequence. Time is simulation time. The HUD is outside the canvas.

| Event | Low | Ultra |
|---|---|---|
| Before ignition | [Off](0-before.jpg) | [Off](3-before.jpg) |
| First 60 Hz frame, +17 ms | [Ignition](0-press-017.jpg) | [Ignition](3-press-017.jpg) |
| +150 ms | [Full thrust](0-press-150.jpg) | [Full thrust](3-press-150.jpg) |
| +250 ms | [Close view](0-press-250.jpg) | [Close view](3-press-250.jpg) |
| Same tick | [Chase camera](0-chase.jpg) | [Chase camera](3-chase.jpg) |
| Release +33 ms | [Fading](0-release-033.jpg) | [Fading](3-release-033.jpg) |
| Release +83 ms | [Extinguished](0-release-083.jpg) | [Extinguished](3-release-083.jpg) |
| Release +167 ms | [Smoke](0-release-167.jpg) | [Smoke](3-release-167.jpg) |
| Rivals accelerating | [Pack](0-pack.jpg) | [Pack](3-pack.jpg) |

![Rivals boosting while the player's pipes are cold](3-pack.jpg)

[Listen to the V8 with nitro](nitro.wav). The 48 kHz stereo example holds 3,500 rpm at full throttle. Ignition occurs at 1 s and release at 2.5 s. This isolates the worklet mix before browser mastering, road noise and wind. It can be regenerated with `npm run audio`.

[Raw timing and race data](measurements.json) · [Test conditions and reproduction](../../BENCHMARKS.md#nitro-and-exhaust)
