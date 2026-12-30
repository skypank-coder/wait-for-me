/** The shareable preview runs where cameras and live video are blocked, so it says so and uses recorded readings. */
export const PREVIEW = import.meta.env.MODE === "artifact";
export const file = (path: string) => import.meta.env.BASE_URL + path;
