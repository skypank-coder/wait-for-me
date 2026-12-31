import { useEffect, useRef } from "react";
import { PACES, savedPace } from "../core/pace.ts";
/** A short signed clip that plays once and can be replayed. */
export function Clip({ src, label, className = "", still, loop }: { src: string; label: string; className?: string; /** wait for a press instead of playing at once */ still?: boolean; /** sign it again after a rest */ loop?: boolean }) {
  const v = useRef<HTMLVideoElement>(null), play = () => { if (v.current) { v.current.currentTime = 0; v.current.playbackRate = PACES[savedPace()].sign; v.current.play().catch(() => {}); } };
  useEffect(() => { if (still) return; const t = setTimeout(play, 900); return () => clearTimeout(t); }, [src, still]);
  useEffect(() => {
    const el = v.current; if (!loop || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setTimeout>; const ended = () => { t = setTimeout(play, 3500); }; el.addEventListener("ended", ended); return () => { clearTimeout(t); el.removeEventListener("ended", ended); };
  }, [src, loop]);
  return <button type="button" className={"clip " + className} onClick={play} aria-label={label + (still ? " Play." : " Play again.")}><video ref={v} src={src} muted playsInline preload="auto" /></button>;
}
