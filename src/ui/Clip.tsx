import { useEffect, useRef } from "react";
/** A short signed clip that plays once and can be replayed. */
export function Clip({ src, label, className = "" }: { src: string; label: string; className?: string }) {
  const v = useRef<HTMLVideoElement>(null), play = () => { if (v.current) { v.current.currentTime = 0; v.current.play().catch(() => {}); } };
  useEffect(() => { const t = setTimeout(play, 350); return () => clearTimeout(t); }, [src]);
  return <button type="button" className={"clip " + className} onClick={play} aria-label={label + " Play again."}><video ref={v} src={src} muted playsInline preload="auto" /></button>;
}
