import type { Lesson, Sample } from "./lesson.ts"; import { file } from "./preview.ts";
type Cut = [text: string, from: number, to: number];
const lesson = (dir: string, title: string, cuts: Cut[], sample: Sample): Lesson => { const at = file(`lessons/${dir}/`); return { title, video: at + "demo.mp4", sample, steps: cuts.map(([text, from, to], i) => ({ text, from, to, sign: `${at}s${i + 1}.mp4` })) }; };

export const cup = lesson("paper-cup", "Make a paper cup", [
  ["Fold the bottom corner to the top. It looks like a triangle.", 0, 2.8],
  ["Take the right corner. Fold it to the left side.", 2.95, 5.55],
  ["Take the left corner. Fold it to the right side.", 5.7, 8.3],
  ["Fold the front flap down.", 8.45, 10.95],
  ["Turn the paper over. Then fold the back flap down.", 11.1, 15.1],
  ["Your paper cup is finished. Open it.", 15.25, 18.8],
], { need: "Get one square piece of paper.", needSign: "signs/start.mp4", made: "You made a paper cup", madeSigned: "You made a paper cup!", madeSign: "signs/done.mp4",
  asks: [["open", "How do I open the cup?", "How do I open a can?"], ["again", "Can you show me that again?", "Can you show me again?"], ["left", "What do I do with the left corner?", "What do I do with the left hand?"]] });

export const bean = lesson("bean", "Plant a bean", [
  ["Put dirt in the flower pot. Fill it.", 0, 4.15],
  ["Make a hole in the dirt with your finger.", 4.25, 7.75],
  ["Put the bean in the hole.", 7.85, 10.85],
  ["Cover the bean with dirt.", 10.95, 14.65],
  ["Pour a little water on the soil.", 14.75, 18.65],
  ["Put the flower pot near a window.", 18.75, 24],
], { need: "Get a flower pot, dirt, a bean, and water.", needSign: "signs/bean-start.mp4", made: "You planted a bean", madeSigned: "You did it! Now wait for the plant to grow.", madeSign: "signs/bean-done.mp4",
  asks: [["water", "How much water do I give it?", "How much water should I give him?"], ["days", "How many days does it take to grow?", "How many days does it take her to grow?"], ["again", "Can you show me that again?", "Can you show me again?"]] });
