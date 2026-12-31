<p align="center"><a href="https://wait-for-me-peach.vercel.app"><img src="docs/banner.webp" alt="Wait for Me. How-to videos in ASL that wait for your hands. A signer on blue, a paper fold on dark, and the words Your turn on yellow." width="100%"></a></p>

<h3 align="center">
<a href="https://wait-for-me-peach.vercel.app">Try the live app</a> &nbsp;|&nbsp;
<a href="https://youtu.be/xLCAvyjPfaY">Watch the demo (1:56)</a> &nbsp;|&nbsp;
<a href="#how-it-uses-sign-speak">How it uses Sign-Speak</a> &nbsp;|&nbsp;
<a href="#run-it">Run it</a>
</h3>

A hearing person can listen to a how-to while looking at their hands. A Deaf person who uses ASL can't watch a signer, watch the demonstration and fold the paper at the same time. All three need the same pair of eyes. Captions don't fix this, because captions need your eyes too.

**Wait for Me gives each one its own turn, and waits while you work.**

<p align="center"><img src="docs/demo.webp" alt="One step of the paper cup lesson. The signer explains it on blue, the fold plays on dark, then the screen turns yellow for your turn." width="100%"></p>
<p align="center"><sub>One step of the real app. The first two parts are sped up here.</sub></p>

## One step, three turns

| Blue: watch the signer | Dark: see it done | Yellow: your hands |
|---|---|---|
| <img src="docs/sign.webp" alt="Blue screen with a signer and the caption: Take the right corner. Fold it to the left side."> | <img src="docs/show.webp" alt="Dark screen with only the paper and an arrow that shows the fold."> | <img src="docs/yours.webp" alt="Yellow screen that says Your turn, with the fold repeating beside it."> |
| A signer explains one step. Nothing else moves. | The signer leaves, and the video shows only that step. | The whole screen changes colour, so you notice it while looking down. It waits as long as you need. |

While it waits, the action repeats slowly, so you can check it and copy it. Keep looking up for about five seconds and the next step begins. **You never touch the screen**, which helps when your hands are covered in flour or glue.

The first time, you look down once for practice, so the app learns how far you look down. If you look away while the signer is signing, it stops and starts that step again when you are back. No camera? Use the Done button instead.

## Stuck? Ask in ASL

<p align="center"><a href="https://wait-for-me-peach.vercel.app/#cup"><img src="docs/ask.webp" alt="Pink screen. The app read the signed question How do I open a cup, and found step 6, Open it." width="100%"></a></p>

Sign your question. IRIS 5 reads it live and notices when you stop signing, so there is no button to press. The video then goes to the step that answers it.

The answer is always a moment in the video. No language model writes answers. If two steps fit, it asks which one you mean. If none fits, it says so.

Don't sign? Open [the paper cup lesson](https://wait-for-me-peach.vercel.app/#cup), press **Ask in ASL**, and let our sample signer ask for you.

## Turn your own video into a lesson

<p align="center"><a href="https://wait-for-me-peach.vercel.app/#make"><img src="docs/make.webp" alt="The lesson maker. Each step has its words, its signed clip, and a note that says if it reads back right." width="100%"></a></p>

Add any how-to of up to 2 minutes: cooking, crafts, repairs. If someone explains it aloud in English, the app finds the steps. If there is no speech, you play it and mark where each step starts, then write what the signer should say.

The finished lesson is kept in your browser with its signed clips, so it still works after a reload. To give it to someone, save it as a file and send it. They open it on their own home page.

You can [try it with our spoken paper cup video](https://wait-for-me-peach.vercel.app/#make). It takes one to two minutes.

## It checks its own signing

<p align="center"><img src="docs/leon.webp" alt="We asked the signer for: Loosen the bolts. Then lift the bike. IRIS 5 read it back as: Leon Bools then raised his bicycle." width="100%"></p>

Computer signing can go wrong, and a hearing person who makes a lesson would never know. So IRIS 5 reads every new clip back.

```mermaid
flowchart LR
  A[Words of a step] --> B[Sign it]
  B --> C[IRIS 5 reads it back]
  C --> D{Any words lost?}
  D -- No --> E[Keep the clip]
  D -- Yes --> F[Ask a second reader]
  F --> G{Still lost?}
  G -- No --> E
  G -- Yes --> H[Sign it in other wordings]
  H --> I[Keep the best clip]
  I --> J[If a word is still lost, tell the learner to read the step]
```

## How it uses Sign-Speak

| Where | What it does | Code |
|---|---|---|
| Real time, IRIS 5 View with Sign Activity Detection | Reads a question signed to the camera, and notices when you stop signing | [`api/live.ts`](api/live.ts), [`src/core/live.ts`](src/core/live.ts) |
| `POST /sign/generations` | Signs each step, on a background that matches the page | [`api/job.ts`](api/job.ts) |
| `POST /sign/translations`, IRIS 5 View and Gaze | Reads every generated step back. If words got lost, the step is signed again in another wording and the best clip is kept | [`src/core/make.ts`](src/core/make.ts), [`src/core/phrase.ts`](src/core/phrase.ts) |
| `POST /audio/transcriptions` | Hears the steps in your own video | [`src/core/make.ts`](src/core/make.ts), [`src/core/split.ts`](src/core/split.ts) |

```mermaid
flowchart TB
  subgraph device [On your device]
    cam[Camera] --> face[MediaPipe eye check]
    face --> player[Turn-taking player]
    store[(Saved lessons)] <--> player
    maker[Lesson maker] --> store
  end
  subgraph server [Vercel functions, which hold the API key]
    live[api/live]
    job[api/job]
  end
  player -- "sets up a question" --> live
  maker -- "sound and words" --> job
  live --> iris[Sign-Speak IRIS 5]
  job --> iris
  cam -. "only while you ask" .-> iris
```

## On a phone too

<p align="center"><img src="docs/phones.webp" alt="Four phone screens: the home page, the signer, the fold and Your turn." width="100%"></p>

Lessons play slower than real time at first: the signer at half speed, the action at three quarters. The Speed button changes that and remembers your choice. Captions, Pause and See it again are always on the screen. The space bar pauses too, and the screen stays awake while your hands are busy.

We checked nine screens with axe at laptop and phone widths and it found no problems. These phone pictures come from a phone-sized browser. We have not tried a real phone yet.

## What we measured

- We asked the avatar to sign short lines and had IRIS 5 read them back. Most kept their meaning. Some changed it completely, with a confidence near 1.00: "five hundred dollars" came back as "$400", "triangle" came back as "square", and "You planted a bean!" came back as "Do you know how to drive a car?". That is why the app compares the words and does not trust the score.
- Wording matters. As two sentences, "Loosen the bolts. Then lift the bike." came back as "Leon Bools then raised his bicycle." As one sentence, it came back right in two of three tries. "Take the bottom corner and fold it up to the top" survived where "Fold the bottom corner to the top" came back as "Pancakes are top-notch." So the app tries these wordings by itself (`src/core/phrase.ts`).
- On our spoken paper cup video, that took the steps that read back right from 3 of 6 to 4 of 6. The other two each miss one word. The learner sees a note on those steps to read the words.
- In live tests, "What do I do with the left corner?" was read in several ways, such as "left hand" and "leftover". The app then offered steps to choose from.
- We ran the eye check on a looped stock clip of one real person. It stayed steady for 20 seconds while he looked at the screen, talked and laughed, noticed when he looked down, and went on after he looked back up. One face is a small test.
- The signing tests used Sign-Speak avatars. No Deaf signer has tested the app yet.

## Privacy

Where you look is worked out on your device with MediaPipe. Those frames are never sent or kept. While you ask a question, your camera video goes to Sign-Speak, whose terms let it use that video to improve its AI. From your own how-to video, only the sound and the words of your steps are sent.

## Limits

The signer is a computer-made avatar, and signing and reading can both be wrong. Use it for crafts, cooking and repairs, not for medical, legal or dangerous work. ASL and English only.

Testing with Deaf signers comes next.

## Run it

You need Node 22 or newer and a [Sign-Speak API key](https://client.sign-speak.com).

```
git clone https://github.com/skypank-coder/wait-for-me.git
cd wait-for-me
npm install
echo SIGN_SPEAK_API_KEY=your_key > .env
npm run dev
```

Open http://localhost:5180. `npm test` runs the 47 logic tests, and `npm run build` checks the types and builds the site.

| Folder | What is in it |
|---|---|
| [`src/ui`](src/ui) | The screens: home, player, asking, lesson maker |
| [`src/core`](src/core) | The logic: eye check, finding answers, splitting steps, reading back, saving lessons |
| [`api`](api) | Two server functions that keep the API key off the page |
| [`public`](public) | The sample lessons and signed clips |
| [`tools`](tools) | The code that draws the two sample animations |

## Links

- Live app: https://wait-for-me-peach.vercel.app
- Lessons: [Make a paper cup](https://wait-for-me-peach.vercel.app/#cup), [Plant a bean](https://wait-for-me-peach.vercel.app/#bean), [Use your own video](https://wait-for-me-peach.vercel.app/#make)
- Demo video:

<p align="center"><a href="https://youtu.be/xLCAvyjPfaY"><img src="docs/video.webp" alt="Play the demo video on YouTube" width="70%"></a></p>

Built for the [IRIS 5 Hackathon](https://www.sign-speak.com/hackathon) with the [Sign-Speak API](https://www.sign-speak.com), [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), [React](https://react.dev) and [Vite](https://vite.dev). The two sample videos are animations we made in code. The hands in the video picture are stock footage from [Pexels](https://www.pexels.com).
