"use client";

import { lazy } from "react";
import { SceneViewport } from "./SceneViewport";
import { InspectionToggle } from "./InspectionToggle";
import { useSceneVisibility } from "@/lib/useSceneVisibility";
import { useRef, useState } from "react";
import { FEED6 } from "./feedstockData";

const loadWorld = () => import("./FeedsWorld");
const FeedsWorld = lazy(() => loadWorld().then(module => ({ default: module.FeedsWorld })));

export function FeedsSection() {
  const feedRef = useRef<HTMLElement>(null);
  const { visible, visited } = useSceneVisibility(feedRef);
  const [fSel, setFSel] = useState(-1);
  const [inspecting, setInspecting] = useState(false);
  const [fUser, setFUser] = useState(false);

  return (
    <section
      ref={feedRef}
      className="feeds"
      id="feeds"
      aria-label="Feedstocks a Raj Process multi-feedstock CBG plant runs on"
    >
      <div className="wrap feedsHead">
        <h2>Multi-feedstock. One plant.</h2>
        <p>
          Kilograms of each feedstock needed to make <b>1 kg of CBG</b> (Raj
          Process figures). Tap a feedstock to look closer.
        </p>
      </div>
      <div className="feedsStage" id="fstage" data-lenis-prevent={inspecting || undefined}>
        <InspectionToggle active={inspecting} onChange={setInspecting} />
        <div className="feedCanvas">
        <SceneViewport preview="/images/feeds-preview.webp" distantTractor visited={visited} preload={loadWorld}
              frameloop={visible ? "always" : "demand"}
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0, 16, 30], fov: 34, near: 0.3, far: 500 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        >
          {visited && <FeedsWorld
            fSel={fSel}
            fUser={fUser}
            inspecting={inspecting}
            onAutoSelect={(idx) => setFSel(idx)}
          />}
        </SceneViewport>
        </div>
        <label className="phoneFeed">
          <span>Feedstock per 1 kg of CBG</span>
          <select value={fUser ? fSel : -1} onChange={event => {
            setInspecting(false);
            setFUser(true);
            setFSel(Number(event.target.value));
          }}>
            <option value={-1}>All six feedstocks</option>
            {FEED6.map((feed, i) => <option key={feed.k} value={i}>{feed.n} · {feed.r} kg</option>)}
          </select>
          <small>Patented CSTR · central agitator + 4 submersible mixers</small>
        </label>
        <div
          className="fchips"
          id="fchips"
          role="group"
          aria-label="Feedstocks"
        >
          {FEED6.map((f, i) => (
            <button
              key={f.k}
              type="button"
              className="fchip"
              aria-pressed={i === fSel}
              onClick={() => {
                setInspecting(false);
                setFUser(true);
                setFSel((prev) => (prev === i ? -1 : i));
              }}
            >
              <i style={{ background: f.c }} />
              <b>{f.n}</b>
              <span>{f.r} kg</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
