# plan.json
```json
{"fps":30, "duration":32.95, "person":"person",
 "meta":{"speaker":"الاسم","topic":"الموضوع","source":"المصدر"},
 "sound":{"drop":22.0},
 "scenes":[{"at":0, "theme":"paper", "visual":{"type":"poster"}, "lines":[ … ]}]}
```
Times are seconds from the start of `voice.wav`. `y`, `x`, `w`, `r`, `head` are shares of the frame (y and top: of 1920; the rest: of 1080).

**Scene**: `at` (camera peak), `enter`, `theme` (`paper` `dark` `red`), `visual` (one or a list), `lines`, `strikes`, `ghost` + `ghostY`,
`newPage:false` (same page number as before), `focus:[x,y]` (what a zoom out of this scene aims at).

**enter**: `pushR` (default) `pushL` `pushUp` `pushDown` `zoom` `dip` `portal` (only after a `door`) `cut`.

**Line**: `{"kind":"lead|sub|hero|mega","y":.135,"x":.5,"align":"center|right|left","size":px,"maxw":.88,"words":[…]}`.
`y` is the top of the line. A line shrinks to fit `maxw`. Usual paper stack: lead `.135`, hero `.185`. `overBody:true` silences the head check.
**Word**: `{"t":"قاعـدة","at":1.95,"b":1,"c":"red","out":4.4,"k":.42}`: `b` bold/light, `out` fades it away, `k` kashida length in em.
**Strike**: `{"line":4,"at":6.28}`: a red line across that line. Use it when the speaker negates or cuts the word.

| visual | what | options |
|--|--|--|
| `poster` | speaker over a red disc (paper) | `head` `top` `x` `r` `cy` |
| `speaker` | speaker on black (fades at the bottom) or on red | `head` `top` `x` |
| `ring` | speaker in a circle, ring draws | `red` (time it turns red) `r` `cy` |
| `card` | picture card with a red block behind | `src` `w` `h` `x` `y` `dir` `redAt` `at` `tilt` |
| `image` | transparent PNG standing at `y` | `src` `w` `x` `y` `at` `dimAt` |
| `rays` | light from above, dust, pool | `floor` `pool` `flat` |
| `rug` `smoke` `dunes` | sets | `y` |
| `counter` | tree ring that grows with a number | `to` `at` `dur` `cy` |
| `network` | nodes from one red node; becomes a disc at `at` | `at` `r` `cy` |
| `seal` | wax seal with a word drops at `at` | `text` `at` `cy` `r` |
| `swarm` | coins stamped with a word gather | `text` `r` |
| `keyboard` | 3D keys, a red one goes down, red caret follows the words | `press` (times) `y`; needs `img/keys0..4.png` |
| `multitool` | red body, tools fan out one by one | `tools` `at` (list) `spread` `y`; needs `img/handle.png` |
| `tray` | foam tray, each tool drops into its own recess, one is red | `tools` `at` `red` (index) `y` `h` |
| `develop` | noise resolves into the speaker's portrait, then it becomes a moving film strip | `from` `done` `strip` `y` |
| `filmcam` | film camera; zoom out goes into its lens | `w` `y`; needs `img/camera.png` |
| `stopwatch` | hand and number count to `to` | `to` `at` `dur` `w` `y`; needs `img/watch.png` |
| `dial` | poster whose disc is a dial, hand goes on `from`→`to` | `from` `to` `at` `dur` |
| `door` | mud wall and red door; next scene must `enter: portal` | `open` |

These come from two films, not a menu to pick from: expect to write two to five new visuals for each new film.
New visual: add a function to `VIS` in `engine/visuals.js`; it returns `t => draw`. It must depend only on `t` (frames render out of order).
Built-in pictures (`props3d.py`): `chain` `dallah` `cup` `pot` `table` `phone` `camera` `watch` `keys0`…`keys4` `handle`, tools `nib` `brush` `lens` `pencil` `mic` (`_r` = red).

`person.json` may carry `base`: the lowest usable row of the cut-out (crop away a microphone or a desk in front of the speaker).
`sound.hits`: `[{"t":3.2,"k":"key","g":-3}]`, k = `thump` `boom` `tick` `slash` `key` `drop` `whoosh`. `sound.clicks`: `[{"from":1,"to":1.6,"n":20}]`.
Dead pauses over ~0.6 s in the raw take may be trimmed: cut voice and cut-out frames together, hide the jump under a scene without the speaker.
