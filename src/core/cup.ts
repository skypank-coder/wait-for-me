import type { Lesson } from "./lesson.ts"; import { file } from "./preview.ts";
const at = file("lessons/paper-cup/");
const T: [string, number, number][] = [
  ["Fold the bottom corner to the top. It looks like a triangle.", 0, 2.8],
  ["Take the right corner. Fold it to the left side.", 2.95, 5.55],
  ["Take the left corner. Fold it to the right side.", 5.7, 8.3],
  ["Fold the front flap down.", 8.45, 10.95],
  ["Turn the paper over. Then fold the back flap down.", 11.1, 15.1],
  ["Your paper cup is finished. Open it.", 15.25, 18.8],
];
export const cup: Lesson = { title: "Make a paper cup", video: at + "demo.mp4", sample: true, steps: T.map(([text, from, to], i) => ({ text, from, to, sign: `${at}s${i + 1}.mp4` })) };
