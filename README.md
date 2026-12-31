# Wait for Me

How-to videos in ASL that wait for your hands.

A hearing person can listen to a how-to while looking at their hands. A Deaf person who uses ASL can't watch a signer, watch the demonstration and fold the paper at the same time. All three need the same pair of eyes.

Wait for Me takes turns instead:

1. **Blue.** A signer explains one step. Nothing else moves.
2. **Dark.** The video shows only that step.
3. **Yellow.** Your turn. The whole screen changes colour, so you notice it while looking down. It waits as long as you need.

While it waits, the action repeats slowly, so you can check it and copy it. Keep looking up for about five seconds and the next step begins. You never touch the screen. If you look away while the signer is signing, it stops and starts that step again when you are back.

Lessons play slower than real time at first. The Speed button changes that, your choice is remembered, and Pause or the space bar holds everything still.

## How it uses Sign-Speak

| Where | What it does |
|---|---|
| Real time, IRIS 5 View with Sign Activity Detection | Reads a question signed to the camera, and notices when you stop signing |
| `POST /sign/generations` | Signs each step, on a background that matches the page |
| `POST /sign/translations`, IRIS 5 View | Reads every generated step back, and flags words that got lost |
| `POST /audio/transcriptions` | Hears the steps in your own video |

The answer to a question is always a moment in the video. No language model writes answers. If two steps fit, it asks which one you mean. If none fits, it says so.

## Your own video

Add any how-to of up to 2 minutes: cooking, crafts, repairs. If someone explains it aloud in English, the app finds the steps. If there is no speech, you play it and mark where each step starts, then write what the signer should say. The finished lesson is kept in your browser, with its signed clips, so it still works after a reload.

## What we measured

- We asked the avatar to sign short lines and had IRIS 5 read them back. Most kept their meaning. Some changed it completely, with a confidence near 1.00: "five hundred dollars" came back as "$400", "triangle" came back as "square", and "You planted a bean!" came back as "Do you know how to drive a car?". That is why the app compares the words and does not trust the score.
- In live tests, "What do I do with the left corner?" was read in several ways, such as "left hand" and "leftover". The app then offered steps to choose from.
- These tests used Sign-Speak avatars. No Deaf signer has tested the app yet.

## Privacy

Where you look is worked out on your device with MediaPipe. Those frames are never sent or kept. While you ask a question, your camera video goes to Sign-Speak, whose terms let it use that video to improve its AI. From your own how-to video, only the sound and the words of your steps are sent.

## Limits

The signer is a computer-made avatar, and signing and reading can both be wrong. Use it for crafts, cooking and repairs, not for medical, legal or dangerous work. ASL and English only.

## Run it

Node 22 or newer.

```
npm install
echo SIGN_SPEAK_API_KEY=your_key > .env
npm run dev
```

Open http://localhost:5180. `npm test` runs the logic tests.

The two sample videos are animations we made in code (`tools/paper.html` and `tools/bean.html`).
