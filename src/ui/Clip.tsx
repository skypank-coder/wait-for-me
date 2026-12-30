import { useEffect, useRef } from "react";
/** A short signed clip that plays once and can be replayed. */
export function Clip({ src, label, className = "", still }: { src: string; label: string; className?: string; /** wait for a press instead of playing at once */ still?: boolean }) {
  const v = useRef<HTMLVideoElement>(null), play = () => { if (v.current) { v.current.currentTime = 0; v.current.play().catch(() => {}); } };
  useEffect(() => { if (still) return; const t = setTimeout(play, 350); return () => clearTimeout(t); }, [src, still]);
  return <button type="button" className={"clip " + className} onClick={play} aria-label={label + (still ? " Play." : " Play again.")}><video ref={v} src={src} muted playsInline preload="auto" /></button>;
}
