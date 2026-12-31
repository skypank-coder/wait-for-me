import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { classify, FIRST_LINE, lean, lineFor, median, type FacePose, type Look } from "./look.ts";

const MODEL = import.meta.env.BASE_URL + "face_landmarker.task";
let loading: Promise<FaceLandmarker> | null = null;
const load = () => loading ??= FilesetResolver.forVisionTasks(import.meta.env.BASE_URL + "mediapipe").then(f => FaceLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: MODEL, delegate: "GPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true })).catch(e => { loading = null; throw e; });

/** Watches where the learner is looking. Runs on this device; no frame is kept or sent. */
export async function watchEyes(video: HTMLVideoElement, onLook: (look: Look, now: number) => void, onReady: () => void) {
  const face = await load(); let stop = false, frame = -1, base: FacePose | null = null, first: FacePose[] = [], lastSeen = 0, line = FIRST_LINE, leans: number[] = [];
  const tick = () => {
    if (stop) return;
    if (video.readyState >= 2 && video.currentTime !== frame) {
      frame = video.currentTime; const now = performance.now(), r = face.detectForVideo(video, now), m = r.faceLandmarks[0];
      let pose: FacePose | null = null;
      if (m) {
        const b = Object.fromEntries(r.faceBlendshapes[0].categories.map(c => [c.categoryName, c.score]));
        pose = { eyesDown: (b.eyeLookDownLeft + b.eyeLookDownRight) / 2, nose: (m[1].y - m[10].y) / Math.max(.01, m[152].y - m[10].y) };
        lastSeen = now;
      }
      if (!base) { if (pose) first.push(pose); if (first.length >= 18) { base = median(first); onReady(); } }
      else { const l = !pose && now - lastSeen < 250 ? "screen" : classify(pose, base, line); if (pose && l === "hands" && leans.length < 200) leans.push(lean(pose, base)); onLook(l, now); }
    }
    // A timer, because animation frames stop when the tab is covered.
    setTimeout(tick, 40);
  };
  tick();
  return { stop: () => { stop = true; }, recentre: () => { base = null; first = []; }, /** fits the line to how far this person just looked down */ learn: () => { line = lineFor(leans); leans = []; } };
}
