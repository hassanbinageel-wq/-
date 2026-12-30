---
name: shayyek
description: '"شيك" (Shayyek style). Add premium Arabic motion graphics to a colour talking-head video in the user''s approved rising-curve style ("شيك", "شيّك", "ستايل شيك", "مهارة شيك", "النموذج الأول", "ستايل المنحنى", "المنحنى الصاعد", "نفس الستايل"). A glowing gradient line climbs behind the speaker, big IBM Plex Sans Arabic words land on their syllables between the background and the person, plus question chips, comment and reply cards, brand reveal, end card and synced sound. The user''s default style - use it whenever they upload a video of someone talking and ask for motion, montage, key words, charts or "the same style" without naming another. For the black-and-white, red and paper look use editorial-montage.'
---

# شيك (Shayyek)

Input: a clip of a person talking. Output: the same clip, same length and frame rate, 1080×1920, with graphics living *behind and around* the speaker.
Read `references/style.md` (look, layout, timing) and `references/plan.md` (all items) before planning.
Paths are relative to this folder. `P` is a project folder outside the repo (scratchpad).

## Fixed and new
**Fixed, the style:** the gradient line as the thread of the film, the type, white cards with soft shadows, depth behind the speaker, rhythm, sound.
**New for every video:** the words, what the line means, chips, icons, what flies away, the call to action, the colours (taken from that video's brand or set).
`example/plan.json` shows format and pacing only. Never carry its sentences, name or comment-for-a-link story into another film.

Before the plan, list per spoken idea: the line → what it does (rises, drops, slips away, is found, is sent) → the item that shows it → the word it lands on.
The curve must follow the speaker's meaning: it can climb, stall, dip and recover, or fall. Draw a new path when the story is different.
If the existing items cannot show an idea, add a piece to `R` in `engine/engine.js` in the same materials.

## Steps
1. **Setup**, once per container: `pip install sherpa-onnx opencv-python-headless onnxruntime`. Models (about 850 MB, first run) come from github.com releases; no API key.
2. **Look first**: length, size, frame rate, cuts, music, and a contact sheet. Note the free space in every shot: above the head, both sides, the chest.
3. **Prepare** in the background (about 4 frames a second on 4 cores): `python3 scripts/prep.py VIDEO P`. If a colourful object of the set should stay in front of the graphics, add `--keep x0,y0,x1,y1 --keep-until S`.
   View 4 cut-outs over a flat colour. Correct mishearings in `words.json` from context and tell the user which; never change what was said.
4. **Brand**: choose `brand.grad` (three colours, warm to cool), `ink` and `accent` from the logo or the set. Logo → transparent PNG in `P`, name it in `brand.logo`.
5. **Plan**: write `P/plan.json`.
6. **Check**: `node scripts/render.js P --qa` must print `layout ok`; then `--sheet P/sheet.png`, look at every scene, and view 3–4 frames large. The code check does not see hands or set objects: check those by eye.
7. **Sound**: `python3 scripts/sound.py P`. Footage that already has music → `--no-music --sfx-db -17`.
8. **Render** in the background: `node scripts/render.js P --audio P/mix.wav --out P/film.mp4`. Then a contact sheet of the finished file, frame count and loudness. Deliver, and say the sound was measured, not heard.

## Rules
- The person is untouched: never alter face, body, voice or speech; graphics only.
- Nothing covers the face, eyes or mouth. Big words sit above the head or beside it, *behind* the speaker; cards sit on the chest, in front.
- Short key words, not subtitles: 1–3 words at a time, the word enters on its spoken start (`a` = `s` from `words.json`, up to 0.05 s earlier).
- One idea on screen at a time. The old word is gone before the next lands (`b` of one ≤ `a` of the next).
- One `pop` per idea, on the word that carries the punch. Everything else rises out of a clean edge.
- The line appears at least three times: opening curve, a ribbon or a flight in the middle, the underline at the end.
- Charts are illustrative: no figures, axes values or percentages unless the speaker says them or the user supplies them.
- Comments and questions shown are examples the user should approve; never present them as real customers.
- Behind-the-speaker graphics leave before a dissolve or an end card (`fgEnd`).
- IBM Plex Sans Arabic only (bundled, OFL).
