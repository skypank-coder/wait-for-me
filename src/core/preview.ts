/** The shareable preview runs where cameras and live video are blocked, so it says so and uses recorded readings. */
export const PREVIEW = import.meta.env.MODE === "artifact";
export const file = (path: string) => import.meta.env.BASE_URL + path;
/** What IRIS 5 really returned for these sample questions in live tests on 30 December 2026. */
export const RECORDED: Record<string, string> = { open: "How do I open a can?", again: "Can you show me again?", left: "What do I do with the left hand?" };
