# ADR 12: Clouds are raymarched into a panorama, a strip per frame

**Context.** Realistic clouds need raymarching, which is far too slow to do for the whole screen every frame on a laptop or phone.

**Decision.** The WebGPU version raymarches clouds into a panorama texture, one thin strip per frame. The last two finished panoramas are cross-faded, so clouds still drift and change shape. Sun and sky colour are applied when the sky is drawn, so light changes show at once.

**Rejected.** Full-screen volumetrics (cost), painted sprites (look like cartoons), photo skies (cannot follow our sun, weather or four times of day).

**Cost.** Clouds cannot be flown through and take a few seconds to respond to new weather. Neither matters from the ground.
