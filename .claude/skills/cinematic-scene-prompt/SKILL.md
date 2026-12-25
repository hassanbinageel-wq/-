---
name: cinematic-scene-prompt
description: Turn a scene idea, in any words or dialect, into one finished, shot-by-shot video-generation prompt that looks like real cinema shot on film — motivated light, shadow-side camera, human acting, fixed geometry, live sound, explicit bans. Use whenever the user sends a scene idea and wants a prompt, says "برومبت", "برومت", "عطني برومبت لهالمشهد", "سوّ لي مشهد", "مشهد سينمائي", "حوّل الفكرة لبرومبت", "نفس ستايل البرومبتات", or sends a character, outfit or product photo with a scene to film, or asks to fix a cinematic prompt whose result disappointed. Writes text only; it does not generate the video.
---

# Cinematic scene prompt

Input: an idea, from one line to a page, with or without photos.
Output: one prompt in English, ready to paste, plus a short note in the user's language.

The method comes from a frame-by-frame review of a 191-clip night film and its 64 prompts: what they kept, what they rewrote and
why. **The method is fixed. The world is new every time.** Neon, Tokyo, 1997, rain, black butterflies and the shadowed model belong
to that film; use one only if this idea calls for it. A majlis at noon must be lit like a majlis at noon.

## Steps

1. **Read the idea and the photos.** List what the user fixed: people, clothes, place, time, action, words, length, aspect ratio, tool.
   None of it may be changed. Everything missing is yours to decide; state the main choices in the note.
   Ask only when two readings give two different films, and then ask one question. Otherwise write.
2. **Find the human centre.** One sentence each: what causes the feeling, how the person hides it, the moment control slips.
   Even a product or fashion scene needs this: it is what stops the result looking like an advert.
3. **Choose the look** in `references/looks.md`: the light that would really exist in this place at this hour, then colour, lens, film.
4. **Fix the space.** Decide where the main light is, where each person stands, and which side of frame each one looks to.
   Keep it identical in every shot.
5. **Cut the shots** with the table below. One action per shot, one new piece of information per shot.
6. **Write it** in the order below, taking the paragraphs you need from `references/blocks.md` and rewriting them for this scene.
7. **Check it:** save the prompt to a scratch file and run `python3 scripts/check.py <file> --duration <seconds>`.
   Fix every ERROR, read each WARN and decide. Then go through "Before sending".

## Order of the prompt

1. Headline: length, number of shots, hard cuts or one take, what film this is from, place and hour, the event in one sentence.
2. References: what each `@image` is and exactly what to take from it.
3. Look and realism: what it must look like, what it must never look like.
4. Light, camera side, colour.
5. Camera, lens, film, speed.
6. Who may be in frame and where eyes go.
7. Acting: cause, how it is hidden, the moment it shifts, where it shows in the body.
8. Each person: age, face, hair, clothes piece by piece.
9. Place, and the geometry that stays the same.
10. Shots with exact times.
11. Rules: sound, language, text, period, bans.

Leave out a part only when the scene has nothing for it.

## Shots

| Length | Shots | Use |
|---|---|---|
| 5-8 s | 1-4 | one action |
| 10-12 s | 3-5 | a small scene |
| 15 s | 5 of 3 s each; up to 7 for action | default when no length is given |
| 18 s | 6-8 | dialogue or an accident |
| any | 1 continuous take | split it into timed stages, with the distance to the person at each stage |

- Vary size and height: a wide that explains the space, a close face, a detail (hand, foot, object), a turn, an ending that holds.
- Each shot says, in this order: size and camera height, where the person is in frame, what they do, what the light does, where the eyes go.
- A spoken line needs 2.5-5 s and its own close-up. Two lines in 15 s is comfortable, four is too many.
- Put the important garment, product or face in at least two shots where light really reaches it.
- Something physical must happen in every shot: a breath held, a shoe in water, a sleeve caught. Never "she looks beautiful".

## What makes it look real

- **Name the lamp.** Every light has a source you could point at. "Cinematic lighting" says nothing.
- **Shoot from the shadow side**, with the main light reaching the face from the side the person looks toward. A light only *behind* the
  person hides both face and clothes: this was the weakest result in the reviewed film.
- **Give the eyes a target** in every shot, by frame side ("off to frame right, on the door"). "Do not look at the camera" alone fails.
- **Texture:** pores, freckles, creased cloth, scuffed floors, breath, dust. Imperfect framing, a small constant shake.
- **Ban by name** what would ruin this scene, in the Rules. Ban only likely mistakes.
- **Describe a look, never a living director, actor or film title.**
- State adult ages in numbers or words. Never describe anyone who may be a minor in a sexualised way.

## Before sending

- Read only the shots, eyes closed: can you draw the room and point at the lamp?
- No contradiction between the general paragraphs and a single shot (speed, gaze, light side, clothes, hair).
- Shot times start at 0, touch each other and end at the full length.
- Clothing in the text matches the photo, piece by piece. No leftover from another scene.
- Dialogue is in the language and dialect the user wants, in quotation marks, with the speaker named.

## Reply

1. One line in the user's language: what the scene became.
2. The full prompt in one `text` code block.
3. At most four short points: choices you made for them, which file is `@image1`, `@image2`…, the aspect ratio (21:9 for film, 9:16 for
   phone, unless they said), and the one shot most likely to need a retry.

Say that the prompt is untested unless you have seen its result. Suggest 3 generations and picking the best shots of each: that is how
the reviewed film was made. Give a second version only if asked. If they name a tool with a short prompt limit, cut in this order:
bans, film texture, acting; never the shots, light or identity.

When the user returns with a result, open `references/fixes.md`, change only the paragraph that caused the fault and say which.

`references/example.md` shows a complete idea → prompt. Copy its level of detail, not its content.
