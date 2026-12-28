# The clay crossing

[Measurements and reproduction steps](../../BENCHMARKS.md#clay-crossing) · [Capture script](../../tests/water.js)

The close-ups and paired views are direct canvas captures from the first Arcade lap in Chromium with SwiftShader. The comparisons follow the same driver at the same preset and course markers on `b74cde3` and `2ac7653`. The new water resistance changes the speed, steering and traffic, so the two cameras can differ. The separate layout screenshots include the HTML controls.

## Crossing at 1280 × 720

| Entry at 998.79 m | Middle at 1,018.18 m | Exit at 1,050.48 m |
|---|---|---|
| [![Fans form on entry](close-ups/entry-full.jpg)](close-ups/entry-full.jpg) | [![Two jets trail the car](close-ups/middle.jpg)](close-ups/middle.jpg) | [![Spray at the bank](close-ups/exit.jpg)](close-ups/exit.jpg) |

[Front tires](close-ups/bow.jpg) · [View across the bank](close-ups/exit-side.jpg) · [Wet clay](close-ups/clay.jpg) · [Camera positions](close-ups/bank.json)

![The bow wave at the front tires and the rear spray on Medium](close-ups/bow.jpg)

The front view shows the wave ahead of the tires, clay on the door and the spray trailing behind. During the first pass, large opaque drops obscured the number from the side. The [revised side view](close-ups/bow-side.jpg) shows smaller, tapered drops and a smoother transition at the edges of the mirror.

The close-ups use Medium with the same automatic driver as the timed run. The two extra views in the middle use the inspection poses in the camera log. The exit is the first 60 Hz replay sample with a dry car centre on the far bank. Compare it with the fixed 1,053 m marker below. The rear wheels leave the water last.

## Touch and desktop layouts

The [visual test](../../tests/visual.js) ran the same route at two window sizes. Playwright emulated touch in Linux WebKit. Physical phone performance and Safari remain unverified.

| WebKit 26.0 · Medium · 844 × 390 | Chromium 156 · High · 1280 × 720 |
|---|---|
| ![Touch layout in the ford](after/touch.jpg) | ![Keyboard layout in the ford](after/desktop.jpg) |
| ![Touch layout after the crossing](after/touch-exit.jpg) | ![Keyboard layout after the crossing](after/desktop-exit.jpg) |

## Medium

| At the ford | [Before](before/1.json) · b74cde3 | [Water](after/1.json) |
|---|---|---|
| Entry | ![Medium entry before](before/1-entry.jpg) | ![Medium entry after](after/1-entry.jpg) |
| Middle | ![Medium middle before](before/1-middle.jpg) | ![Medium middle after](after/1-middle.jpg) |
| Exit | ![Medium exit before](before/1-exit.jpg) | ![Medium exit after](after/1-exit.jpg) |

## Ultra

| At the ford | [Before](before/3.json) · b74cde3 | [Water](after/3.json) |
|---|---|---|
| Entry | ![Ultra entry before](before/3-entry.jpg) | ![Ultra entry after](after/3-entry.jpg) |
| Middle | ![Ultra middle before](before/3-middle.jpg) | ![Ultra middle after](after/3-middle.jpg) |
| Side view | ![Ultra side before](before/3-side.jpg) | ![Ultra side after](after/3-side.jpg) |
| Exit | ![Ultra exit before](before/3-exit.jpg) | ![Ultra exit after](after/3-exit.jpg) |
| On dry clay | ![Ultra paint before](before/3-clay.jpg) | ![Ultra paint after](after/3-clay.jpg) |

## Low

| Scene | [Before](before/0.json) · b74cde3 | [Water](after/0.json) |
|---|---|---|
| Grid shadows | ![Low grid before](before/0-grid.jpg) | ![Low grid after](after/0-grid.jpg) |
| Entry | ![Low entry before](before/0-entry.jpg) | ![Low entry after](after/0-entry.jpg) |
| Middle | ![Low middle before](before/0-middle.jpg) | ![Low middle after](after/0-middle.jpg) |
| Exit | ![Low exit before](before/0-exit.jpg) | ![Low exit after](after/0-exit.jpg) |
