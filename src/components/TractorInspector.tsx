"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { supportsScene3D } from "@/lib/useSceneAccess";
import { SceneErrorBoundary } from "./SceneErrorBoundary";

const AssemblyView = dynamic(() => import("./r3f/AssemblyView"), {
  ssr: false,
  loading: () => <p role="status">Loading tractor…</p>,
});

export function TractorInspector() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [available, setAvailable] = useState(true);

  function inspect() {
    setAvailable(supportsScene3D());
    setExpanded(false);
    setZoom(1);
    dialog.current?.showModal();
    setOpen(true);
  }

  return <>
    <button type="button" className="inspectLink" onClick={inspect}>Inspect the tractor in 3D ↗</button>
    <dialog ref={dialog} className="assemblyDialog" aria-labelledby="assembly-title" data-lenis-prevent
      onClose={() => setOpen(false)} onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <div className="assemblyShell">
        <header><h2 id="assembly-title">Farm tractor</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close tractor inspection">Close ×</button>
        </header>
        <div className="assemblyStage">{open && (available
          ? <SceneErrorBoundary onFailure={() => setAvailable(false)}><AssemblyView expanded={expanded} zoom={zoom} /></SceneErrorBoundary>
          // eslint-disable-next-line @next/next/no-img-element
          : <img className="tractorStill" src="/images/tour/tractor.webp" alt="Raj farm tractor" />)}</div>
        {available && <div className="assemblyControls">
          <button type="button" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Assemble tractor" : "Separate parts"}
          </button>
          <label>Zoom <input type="range" min="0.7" max="1.6" step="0.05" value={zoom}
            onChange={e => setZoom(Number(e.target.value))} /></label>
          <span>Drag to rotate</span>
        </div>}
      </div>
    </dialog>
  </>;
}
