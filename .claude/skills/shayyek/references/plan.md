# plan.json

```json
{"brand": {"grad": ["#warm", "#hot", "#cool"], "ink": "#dark", "accent": "#punch", "logo": "logo.png"},
 "fgEnd": 18.4, "musicEnd": 18.6,
 "items": [ {"type": "word", "a": 1.0, "b": 3.3, "s": "النص", "x": 330, "y": 455, "size": 160} ]}
```
Times are seconds in the prepared clip. `a` = start, `b` = gone (left out: to the end). Pixels in 1080×1920; `x` is the centre, `y` of text is the baseline.
`fgEnd`: when the speaker leaves the frame (dissolve, end card); the cut-out stops there. `musicEnd`: when the bed fades (default: just before `end`).
Order in the list is the drawing order. `"front": true/false` overrides the layer.

| type | layer | fields |
|---|---|---|
| `curve` | behind | `keys` [[time, share 0–1], …] may go down as well as up; `d` own SVG path; `area`, `grid` false to hide; `base` y of the area's floor; `width` |
| `point` | behind | a labelled dot on the curve: `u` share, `s`, `dx`, `dy`, `size`; sits on the curve listed before it |
| `ribbon` | behind | thin line through a passage; `d`, `width` |
| `word` | behind | `s`, `x` 540, `y`, `size` 160, `w` 300/500/700, `col` ink/accent/white/#hex, `pop`, `max` width; on the shirt: `front: true`, `col: "white"` |
| `chip` | behind | `s`, `x`, `y`, `rot`, `size` 38, `i` 0–2 colour, `mark` "؟" or an icon name |
| `flyer` | behind | `out` [t0,t1] slips away, `back` [t0,t1] pulled back (leave out: it is gone), `icon` default person, `d` |
| `brand` | behind | `s` name, logo beside it, underline; `size` 210, `y` 296 |
| `counter` | behind | `to`, `from`, `dur`, `prefix`, `suffix` + the `word` fields. Real numbers only |
| `tick` | front | `s`, `icon` default check, `x` 575, `y` 1345, `size` 190 |
| `field` | front | typed and sent: `s`, `placeholder`, `typeAt`, `sendAt`, `y` 1370 |
| `reply` | front | gradient answer card: `s`, `icon` default link, `y` 1545 |
| `steps` | front | list, a row per spoken point: `rows` [{`s`, `at`, `icon`}], `y` 1300; at most 3 rows |
| `end` | front | `s` name, `line` one sentence, underline; `y` 1385 |

Icons: link check clock phone cart heart bolt plus x up bell star send person. Add more to `IC` (strokes within ±34).

Layout check (`--qa`) reads settled text only: outside the safe area, text over text, text on the face, words mostly hidden behind the head. Hands, set objects and chips against the shoulder are for the eye.
