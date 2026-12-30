# Dust Rush · Bright basin

[Open the comparison](index.html) after serving this directory over HTTP. [Driving sequence](motion.mp4) · [Full mix before](before/mix.wav) · [Full mix after](after/mix.wav) · [Frame intervals](timing.md) · [Longer repeats](extended.md) · [Reproduction](../../BENCHMARKS.md#bright-basin).

## Camera pairs

The first pair is High. The second is Ultra. Each pair uses a fresh production page, a 640 × 360 canvas, the Arcade driver, fixed 120 Hz physics and a 60 Hz camera. Both runs compare the 32 camera and projection matrix elements and distance with the first run. HTML controls are outside the canvas. The shots are independent of timing readbacks. Baseline 161085cc963f21fc7ec82a8fc277b7ce151881bc, matching graphics and timing from 8c99090. The final V8 tuning, full mix and extended replay use 6d946df.

| Scene | High | Ultra |
|---|---|---|
| Grid | [Before](before/2/grid.jpg) · [After](after/2/grid.jpg) | [Before](before/3/grid.jpg) · [After](after/3/grid.jpg) |
| Dust | [Before](before/2/dust.jpg) · [After](after/2/dust.jpg) | [Before](before/3/dust.jpg) · [After](after/3/dust.jpg) |
| Jump | [Before](before/2/jump.jpg) · [After](after/2/jump.jpg) | [Before](before/3/jump.jpg) · [After](after/3/jump.jpg) |
| Approach | [Before](before/2/arch.jpg) · [After](after/2/arch.jpg) | [Before](before/3/arch.jpg) · [After](after/3/arch.jpg) |
| Under arch | [Before](before/2/under.jpg) · [After](after/2/under.jpg) | [Before](before/3/under.jpg) · [After](after/3/under.jpg) |
| Water entry | [Before](before/2/entry.jpg) · [After](after/2/entry.jpg) | [Before](before/3/entry.jpg) · [After](after/3/entry.jpg) |
| Mid-ford | [Before](before/2/middle.jpg) · [After](after/2/middle.jpg) | [Before](before/3/middle.jpg) · [After](after/3/middle.jpg) |
| Exit | [Before](before/2/exit.jpg) · [After](after/2/exit.jpg) | [Before](before/3/exit.jpg) · [After](after/3/exit.jpg) |
| Nitro | [Before](before/2/nitro.jpg) · [After](after/2/nitro.jpg) | [Before](before/3/nitro.jpg) · [After](after/3/nitro.jpg) |

The sky and the upper rock silhouettes changed on purpose. The front-lit orange seams are easier to distinguish against the darker ledges. Ultra's road below the arch now shows the plate boundaries and a warm fill under the chassis. The wheels still throw dense clay out of the ford and the next gate remains visible. Chrome strips can break up at subpixel sizes in motion. The change to single-sample rendering trades some of that stability for a large reduction in software resolve cost.

[Driver](details/ultra-cabin.jpg) · [Body](details/ultra-turnout.jpg) · [Suspension](details/ultra-suspension.jpg) · [Reflection](details/ultra-mirror.jpg) · [Wet clay](details/ultra-mud.jpg) · [Low ford](details/0-middle.jpg)

## Cactus

[Approach](cacti/before.jpg) · [Snap](cacti/break.jpg) · [Pass](cacti/pass.jpg) · [Same spot](cacti/repeat.jpg) · [Ultra](cacti/ultra.jpg) · [Back to High](cacti/high.jpg) · [Restart](cacti/restart.jpg). The QA hook aims at an actual stem near (15, −21). The paired Node test compares the entire player object every tick. Normal drag and sand resistance are present in both trials. The 15 ms request is tested through a mock. At 25 m/s compare the [solid plant](before/stem.jsonl), [empty shoulder](after/empty.jsonl) and [breakable](after/stem.jsonl) in the separate CLI run.

## Listening comparison

The browser renders the actual worklet through the high-pass, trim and waveshaper using OfflineAudioContext. The 15-second files cover the grid pull, a nearby pack, nitro, jump, arch and ford. At 4.8 s the new mix adds a single breakable in the scripted line. At 8 s and 11 s the replay fast-forwards to markers at 385 m and 958 m. The two cuts are intentional. The driver runs without decorative hard obstacle placements. The frames in the 9.3 s silent montage come from a different sequence.

Both WAVs are stereo 48 kHz PCM at −18.0 LUFS integrated. The new comparison file has a fixed −0.6 dB gain. JSON metrics are from the untrimmed samples. For headphones compare the pack and echo tails. For mono listen for the torque cut, tire noise at the waterline and the last impacts in the arches. Digital checks do not establish subjective quality. No external sound recordings or music were added.

## Device run

1. Serve the production build at the Pages subpath over HTTPS. Record OS, browser, model, GPU, refresh setting, battery state, display scale, viewport and orientation. Use a fresh browser profile for the cold start. Keep the tab visible. Use separate runs for battery saver and normal power.
2. Run `?benchmark=medium`, then High and Ultra as supported. Export each JSON with **Save JSON**. Repeat three times, keeping the pixel dimensions fixed within each comparison. Record missing GPU and heap fields as unavailable. Keep a second log for Auto with the performance display on. Note every preset and resolution change, frame drops and steering delay.
3. On the first straight, drive toward the tall cactus on the right, just beyond the grid near the striped marker. Approach from its right to avoid the pole. Release the gas briefly and brush the stem. Expect a fibrous snap, a short optional pulse, a falling top and continuous coasting. Reverse through the same spot. Try recovery, a High → Ultra → High switch, and another lap. The plant returns only on a fresh race. Repeat with Vibration off and while boosting. Compare a solid rock separately.
4. Hold throttle, steer, drift and press nitro together. Rotate between landscape and portrait. Test release, screen lock, background, pause, recovery, mute/unmute and restart. In both handling modes drive three laps, including the teal shortcuts, jump, arch and crowded ford. Stop in the water, reverse, accelerate and listen for axle order. Try the phone speaker, mono accessibility setting and stereo headphones. Report real tactile feedback separately from API support.
5. After 20 minutes in the same conditions, repeat the measurements and compare sustained intervals, temperature, memory use, power and input latency. Report failures and browser interruptions alongside successful trials.
