import { useRef, useState, type PointerEvent } from "react";

/** Small freehand surface for the one independent-writing action in a review queue. */
export function ReviewWritingCanvas({ character, clearLabel, doneLabel, writeLabel, onComplete }: { character: string; clearLabel: string; doneLabel: string; writeLabel: string; onComplete: () => void }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const drawing = useRef(false);
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const element = canvas.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const context = element.getContext("2d");
    if (!context) return;
    const x = (event.clientX - rect.left) * element.width / rect.width;
    const y = (event.clientY - rect.top) * element.height / rect.height;
    if (event.type === "pointerdown") { drawing.current = true; context.beginPath(); context.moveTo(x, y); element.setPointerCapture(event.pointerId); return; }
    if (event.type === "pointerup" || event.type === "pointercancel") { drawing.current = false; return; }
    if (!drawing.current) return;
    context.lineWidth = 12; context.lineCap = "round"; context.strokeStyle = "#1e3a8a"; context.lineTo(x, y); context.stroke(); setHasInk(true);
  };
  const clear = () => { canvas.current?.getContext("2d")?.clearRect(0, 0, 310, 310); setHasInk(false); };
  return <div className="writing-canvas-viewport"><div className="touch-tianzi-canvas-mega">
    <div className="tianzi-grid-lines"><div className="grid-center-h" /><div className="grid-center-v" /><div className="grid-diag-1" /><div className="grid-diag-2" /></div>
    <span className="info-char-glyph kaiti-standard" aria-hidden="true">{character}</span>
    <canvas ref={canvas} className="child-authentic-ink-canvas" width={310} height={310} style={{ touchAction: "none" }} onPointerDown={point} onPointerMove={point} onPointerUp={point} onPointerCancel={point} aria-label={`${writeLabel}: ${character}`} />
  </div><div className="writing-action-left"><button type="button" className="tool-circle-btn" onClick={clear}>{clearLabel}</button><button type="button" className="nav-step-btn next-btn" disabled={!hasInk} onClick={onComplete}>{doneLabel}</button></div></div>;
}
