/** Other ways to say the same step, best first. The signer keeps far more of one joined sentence than of several short ones,
 *  and "take the corner and fold it" survives where "fold the corner" gets lost. Only the order changes, never the facts. */
const DOING = "fold|cut|bend|chop|slice|peel|roll|press|push|pull|slide|move|tie|glue|tape|loosen|tighten|lift|remove|wash|dry|wrap";
const THING = new RegExp(`^(${DOING}) ((?:the|your|a|an|one|two|three|four|five|six|seven|eight|nine|ten|both|\\d+) [\\w -]+?)((?:,? (?:and|then|up|down|over|to|into|in|on|onto|under|around|across|with|until|for|from|off|out|away|at|along|through|toward|towards)\\b.*)?)$`, "i");
const small = (s: string) => /^(I|[A-Z]{2,})\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const big = (s: string) => s[0].toUpperCase() + s.slice(1);

function takeFirst(part: string): string {
  const m = part.match(THING); if (!m) return part;
  const [, verb, thing, rest] = m, many = /^(two|three|four|five|six|seven|eight|nine|ten|both|\d+) /i.test(thing) || /[^s]s$/i.test(thing);
  const after = rest.replace(/^,? (?:and then|and|then) /, ", then ").replace(/^ to the top\b/, " up to the top");
  return `take ${small(thing)} and ${verb.toLowerCase()} ${many ? "them" : "it"}${after}`;
}

export function phrasings(text: string): string[] {
  const said = text.trim(); if (/\?$/.test(said)) return [said];
  const parts = said.split(/[.!;]+(?:\s+|$)/).map(s => s.trim().replace(/^(?:and then|and|then|now|next)[, ]+/i, "")).filter(Boolean); if (!parts.length) return [said];
  const join = (p: string[]) => big(p.map(small).join(", then ")) + ".", all = [join(parts.map(takeFirst)), join(parts), said];
  const key = (s: string) => s.toLowerCase().replace(/[^\w]+/g, " ").trim();
  return all.filter((s, i) => s.length <= 200 && all.findIndex(x => key(x) === key(s) && (x.match(/[.!]/g)?.length === s.match(/[.!]/g)?.length)) === i);
}
