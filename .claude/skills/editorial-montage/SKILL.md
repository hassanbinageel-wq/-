---
name: editorial-montage
description: Turn a talking-head or podcast clip into a vertical 9:16 Arabic editorial motion edit in the user's reference style ("ستايل المونتاج" / the red-black-paper look) — B&W cut-out speaker, cream paper and black stage scenes, one red accent, every word landing on its syllable, growing kashida, whip-pan / zoom / portal camera, one visual metaphor per idea, synthesised sound. Use when the user asks for this look: "الستايل الأحمر", "أبيض وأسود", "ستايل الورق", "ستايل المونتاج", "editorial-montage", or points to that reference. For a talking video with no style named, use rising-curve-reel.
---

# Editorial montage

Input: a clip of one person talking. Output: a finished 1080×1920 MP4, 30 fps, −14 LUFS.
The look was measured frame by frame on the user's reference: read `references/style.md` before planning a film.
Only the edit itself is wanted: never add the reference's monitor, chat window, timeline or "before/after" panel.

Paths below are relative to this folder. `P` is a project folder outside the repo (scratchpad).

## What is fixed and what is new in every film
**Fixed, the style:** palette, type, words on their syllables, kashida, camera feel, rhythm, one red accent, cut-out speaker, sound logic.
**New every time, the content:** objects, sets, metaphors, scene order, and which transition goes where. They come from what *this* speaker says.
The door, coffee pot, rug, tree ring, coins, chain, seal and dunes belong to the reference's story (an old man from Zulfi, a word of honour).
Never reuse one because it is already built; use it only if this script calls for it. A film about money, health or code should share
none of them. `example/plan.json` shows the format and the pacing: do not copy its scenes.

Before writing the plan, list for each idea: the spoken line → what the idea does → the object or action that shows it → how the camera
gets there. Build the missing objects (step 5). The transition grows from the content too: a door only if someone enters a place;
otherwise go through whatever the scene offers (a screen, an eye, a letter, a page turning), or use a plain whip, zoom or dip.

## Steps
1. **Setup** (once per container): `pip install sherpa-onnx opencv-python-headless scipy onnxruntime pillow`. All models (about 1 GB,
   first run only) come from github.com releases, so no API key and no extra network permission is needed.
2. **Pick the moment.** Clip longer than about 60 s → transcribe first (`prep.py VIDEO P --no-matte`), choose the strongest
   25–60 s passage (a hook in the first line, one idea, a landing), confirm it with the user only if several are equally good.
3. **Prepare**: `python3 scripts/prep.py VIDEO P --start S --end E` → `voice.wav`, `words.json`, `person/`.
   Matting takes about 0.3–0.5 s a frame on 4 cores: run it in the background.
   Look at 4 cut-outs over red before going on. Correct obvious mishearings in `words.json` from context, list them for the user (you cannot hear), and **never change what was said**.
4. **Plan**: write `P/plan.json` (format: `references/plan.md`; a full worked film: `example/plan.json`).
5. **Props**: `python3 scripts/props3d.py P/img NAME` for a built-in one the script really calls for. Normally most objects are new: add an SDF scene to that script
   (20 lines), or use a photo the user has rights to, made monochrome with one red object. Generated images need the user's credits: ask first.
6. **Check**: `node scripts/render.js P --qa` must print `layout ok`; then `--sheet sheet.png` and look at every scene.
7. **Sound**: `python3 scripts/sound.py P --out P/mix.wav`. Source already has music → add `--no-music --raw-voice --sfx-db -19`.
8. **Render**: `node scripts/render.js P --audio P/mix.wav --out P/film.mp4` (background). Then look at a 2 fps contact sheet of the
   finished file and at every cut at 15 fps. Fix, re-render, deliver, and say plainly what was not checked by ear.

## Rules that make it this style
- **Average scene 1.7 s** (0.7–3.3). A new scene starts when the *idea* changes, never on a timer.
- **The word is the clock.** Each word's `at` is its spoken start. A scene's `at` is the camera's peak speed: put it in the breath
  before the first word of the scene, 0–0.1 s ahead of it.
- **One hero word per scene**, the word that carries meaning. A thin line leads in, the hero is 2–3× its size. Bold the key noun in thin lines.
- **Kashida**: put `ـ` in the hero word where it stretches naturally (قاعـدة، الدحـش، ولـدي). It grows for 0.7 s after the word lands.
  Not on اللّه, not after ا د ذ ر ز و, at most one a word.
- **One red thing** per frame. Red = the point: the key word, the object that matters, the disc behind the head.
- **Alternate** paper → black → paper; full red at most once a film. No more than two scenes running in the same theme and layout.
- **Speaker in 40–50% of the time**, at a different size and place each time. Objects carry the rest.
- **Metaphor, not illustration**. In the reference: relationship = a chain with one red link; 114 years = a tree ring counting up; generations = a network
  from one red node; a word of honour = a wax seal. Ask "what does this idea *do*?" and animate that.
- **Join scenes by something from this film's content** at two or three key moments: a shape that fills the frame and becomes the next
  background, an opening you pass through, a light that stays. Plain whips carry the rest.
- **Return**: the closing scene repeats the opening layout with the final line. Hold it 1.2–1.6 s.
- **Religious words and figures**: dignified, still, centred; no strikes, jokes or objects over them.

## Better than the reference (keep these)
Text stays inside the app-safe area (the reference's header and footer sit under the app's buttons); overlap is checked by code; objects are
real 3D with one light; the sub-bass drops out on the key question (`sound.drop`); camera blur follows real speed.

## Fonts
IBM Plex Sans Arabic only (bundled, OFL). Weights 300 and 700.
