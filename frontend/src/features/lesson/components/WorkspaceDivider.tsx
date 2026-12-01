"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  pane: "modes" | "chat";
  neighbor: "board" | "chat";
  onResize: (width: number) => void;
};

function measure(pane: Props["pane"], neighbor: Props["neighbor"]) {
  const width = document.getElementById(`workspace-${pane}`)?.getBoundingClientRect().width ?? 0;
  const adjacentWidth = document.getElementById(`workspace-${neighbor}`)?.getBoundingClientRect().width ?? 0;
  const min = pane === "modes" ? 150 : 245;
  const adjacentMin = neighbor === "board" ? 260 : 245;
  const cap = pane === "modes" ? Math.min(380, innerWidth * .34) : 720;
  return { width: Math.round(width), min, max: Math.max(min, Math.floor(Math.min(cap, width + adjacentWidth - adjacentMin))) };
}

export function WorkspaceDivider({ pane, neighbor, onResize }: Props) {
  const [range, setRange] = useState({ width: 0, min: 0, max: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; x: number; range: typeof range } | null>(null);
  const direction = pane === "modes" ? 1 : -1;

  useEffect(() => {
    const observer = new ResizeObserver(() => setRange(measure(pane, neighbor)));
    for (const id of [pane, neighbor]) {
      const element = document.getElementById(`workspace-${id}`);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [pane, neighbor]);

  function resize(width: number, bounds: typeof range) {
    onResize(Math.min(bounds.max, Math.max(bounds.min, width)));
  }

  return <div className="workspace-divider" data-divider={pane} data-dragging={dragging || undefined}
    role="separator" tabIndex={0} aria-orientation="vertical"
    aria-label={pane === "modes" ? "Rejimlar panelining eni" : "Suhbat panelining eni"}
    aria-controls={`workspace-${pane}`} aria-valuemin={range.min} aria-valuemax={Math.max(range.max, range.width)}
    aria-valuenow={Math.max(range.min, range.width)}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return;
      drag.current = { pointer: event.pointerId, x: event.clientX, range: measure(pane, neighbor) };
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      event.preventDefault();
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (start?.pointer === event.pointerId) resize(start.range.width + (event.clientX - start.x) * direction, start.range);
    }}
    onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
    onKeyDown={event => {
      const bounds = measure(pane, neighbor);
      const step = event.shiftKey ? 40 : 12;
      const width = event.key === "Home" ? bounds.min : event.key === "End" ? bounds.max :
        event.key === "ArrowLeft" ? bounds.width - direction * step : event.key === "ArrowRight" ? bounds.width + direction * step : null;
      if (width === null) return;
      event.preventDefault();
      resize(width, bounds);
    }}
  />;
}
