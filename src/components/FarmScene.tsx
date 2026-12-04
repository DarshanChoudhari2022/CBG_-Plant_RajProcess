"use client";

import { lazy } from "react";
import { SceneViewport } from "./SceneViewport";
import { InspectionToggle } from "./InspectionToggle";
import { useSceneVisibility } from "@/lib/useSceneVisibility";
import { useEffect, useRef, useState } from "react";
import { clamp } from "@/lib/sceneMath";
import { animateHudPop } from "@/lib/anime3d";
import { useSmoothScroll } from "./SmoothScrollProvider";
import { CUTS, dayAt } from "./farmTimeline";
import { TractorInspector } from "./TractorInspector";

const loadWorld = () => import("./FarmWorld");
const FarmWorld = lazy(() => loadWorld().then(module => ({ default: module.FarmWorld })));

const FB = [0, 0.2, 0.3, 0.56, 0.85, 1];
const FUNITS = [
  "Land preparation",
  "Paired-row planting",
  "First cut · day 90",
  "Ratoon cuts · every 60 days",
  "To the CBG plant",
];
export function FarmScene() {
  const secRef = useRef<HTMLElement>(null);
  const { visible, visited } = useSceneVisibility(secRef);
  const [inspecting, setInspecting] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);
  const fdayRef = useRef<HTMLSpanElement>(null);
  const fcutRef = useRef<HTMLSpanElement>(null);
  const fhudSRef = useRef<HTMLElement>(null);
  const fhudURef = useRef<HTMLSpanElement>(null);
  const ovDayRef = useRef<HTMLElement>(null);
  const ovDotsRef = useRef<HTMLElement>(null);

  const [curF, setCurF] = useState(0);
  const curFRef = useRef(-1);
  const pFRef = useRef(0);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const sec = secRef.current;
    if (!sec || !visible) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const bounds = sec.getBoundingClientRect();
    pFRef.current = clamp(-bounds.top / Math.max(1, bounds.height - window.innerHeight));
    let lastNow = performance.now();
    let rafId = 0;
    let lastRenderedProgress = -1;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const r = sec.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
      pFRef.current += (target - pFRef.current) * (reduce ? 1 : Math.min(1, dt * 4));
      if (Math.abs(target - pFRef.current) < 0.000001) pFRef.current = target;
      const pF = pFRef.current;
      if (pF === lastRenderedProgress) return;
      lastRenderedProgress = pF;

      let fs = FB.findIndex((b, i) => i < 5 && pF < FB[i + 1]);
      if (fs < 0) fs = 4;
      if (fs !== curFRef.current) {
        curFRef.current = fs;
        setCurF(fs);
        if (fhudSRef.current) fhudSRef.current.textContent = String(fs + 1);
        if (fhudURef.current) {
          fhudURef.current.textContent = FUNITS[fs];
          animateHudPop(fhudURef.current);
        }
      }

      if (railRef.current) {
        [...railRef.current.children].forEach((el, i) => {
          const b = el.querySelector("b");
          if (b) {
            (b as HTMLElement).style.transform = `scaleX(${clamp(
              (pF - FB[i]) / (FB[i + 1] - FB[i])
            )})`;
          }
        });
      }

      const d = Math.round(dayAt(pF));
      if (fdayRef.current) fdayRef.current.textContent = "Day " + d;
      if (ovDayRef.current) ovDayRef.current.textContent = String(d);
      if (ovDotsRef.current) {
        [...ovDotsRef.current.children].forEach((e, i) =>
          e.classList.toggle("on", d >= [90, 150, 210, 270, 330][i] - 0.5)
        );
      }
      if (fcutRef.current) {
        let nc = 1;
        for (const c of CUTS) if (pF >= c.ps) nc = c.n;
        fcutRef.current.textContent =
          "Cut " + nc + " · day " + [0, 90, 150, 210][nc];
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  const jumpTo = (i: number) => {
    setInspecting(false);
    const sec = secRef.current;
    if (!sec) return;
    const frac =
      i === FB.length - 2 ? 0.97 : FB[i] + (FB[i + 1] - FB[i]) * 0.55;
    const top =
      sec.getBoundingClientRect().top +
      window.scrollY +
      (sec.offsetHeight - window.innerHeight) * frac;
    scrollTo(top, { duration: 1.35, immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  };

  return (
    <>
      <div className="wrap partHead">
        <div className="no">01</div>
        <div>
          <h2>Grow the feedstock: Napier at Raj Farm</h2>
          <p>
            Napier is one of many feedstocks a Raj Process CBG plant runs on.
            Grown as a dedicated energy crop, it gives the plant a supply it
            controls. Scroll to follow one plot from bare soil to the feed
            yard.
          </p>
          <TractorInspector />
        </div>
      </div>

      <section
        ref={secRef}
        className="scene"
        id="farm"
        aria-label="Napier energy crop from land preparation to harvest"
      >
        <div className="stage">
          <div className="copy">
            <div className="panels">
              <article className={`panel${curF === 0 ? " on" : ""}`}>
                <div className="step">
                  <em>01</em>Land preparation
                </div>
                <h2>Five tractor passes before planting.</h2>
                <p>
                  The plot is <b>levelled</b>, broken deep with a{" "}
                  <b>2-tine subsoiler</b>, turned with an <b>MB plough</b>,
                  broken up with a <b>disc harrow</b> and finished with a{" "}
                  <b>rotavator</b> into a fine seedbed.
                </p>
                <div className="readout">
                  <span className="v">5</span>
                  <span className="k">
                    passes: level &middot; subsoil &middot; plough &middot;
                    harrow &middot; rotavate
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 1 ? " on" : ""}`}>
                <div className="step">
                  <em>02</em>Planting
                </div>
                <h2>Paired rows, with lanes for the tractor.</h2>
                <p>
                  A sugarcane-type planter sets <b>Napier stem cuttings (setts)</b>{" "}
                  in paired rows. The two rows of a pair are 18 inches apart,
                  with a <b>4-foot lane</b> on each side. The tractor wheels stay
                  in the lanes and never crush the roots.
                </p>
                <div className="readout">
                  <span className="v">18 in</span>
                  <span className="k">
                    between rows of a pair &middot; 4 ft lane between pairs
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 2 ? " on" : ""}`}>
                <div className="step">
                  <em>03</em>First cut
                </div>
                <h2>First harvest at 90 days.</h2>
                <p>
                  The crop grows for about <b>90 days</b>. Then a tractor with a
                  forage harvester straddles each pair,{" "}
                  <b>one wheel in the 4-ft lane on either side</b>, cuts and
                  chops the stalks and blows them straight into the trailer.
                </p>
                <div className="readout">
                  <span className="v" id="fday" ref={fdayRef}>
                    Day 0
                  </span>
                  <span className="k">
                    days since planting &middot; first cut at day 90
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 3 ? " on" : ""}`}>
                <div className="step">
                  <em>04</em>Ratoon cuts
                </div>
                <h2>Then a fresh cut every 60 days.</h2>
                <p>
                  Napier regrows from the same roots without replanting.
                  Between cuts, <b>liquid organic manure (LFOM)</b> from the
                  plant is sprayed back on the rows. The crop is cut again{" "}
                  <b>every 60 days</b> &mdash; about <b>5 cuts in year 1</b>{" "}
                  and <b>6 cuts a year</b> after that.
                </p>
                <div className="readout">
                  <span className="v" id="fcut" ref={fcutRef}>
                    Cut 1
                  </span>
                  <span className="k">
                    60-day ratoon cycle &middot; no replanting
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 4 ? " on" : ""}`}>
                <div className="step">
                  <em>05</em>To the plant
                </div>
                <h2>Chopped Napier, straight to the digester yard.</h2>
                <p>
                  Trailers haul the chopped Napier straight to the CBG
                  plant&apos;s feed yard, or to silage storage so the digester is
                  fed every day of the year.
                </p>
                <div className="readout">
                  <span className="v">23</span>
                  <span className="k">kg fresh Napier per kg of CBG</span>
                </div>
              </article>
            </div>

            <div className="guideNav">
              <button type="button" disabled={curF === 0} onClick={() => jumpTo(curF - 1)}>← Previous</button>
              <span>{curF + 1} / {FUNITS.length}</span>
              <select className="phoneFarmStep" aria-label="Farm stage" value={curF} onChange={event => jumpTo(Number(event.target.value))}>
                {FUNITS.map((label, i) => <option key={label} value={i}>{i + 1} · {label}</option>)}
              </select>
              <button type="button" disabled={curF === FUNITS.length - 1} onClick={() => jumpTo(curF + 1)}>Next →</button>
            </div>
            <div className="rail r5" id="frail" ref={railRef}>
              {["Prepare", "Plant", "90d cut", "Ratoon", "To plant"].map(
                (label, i) => (
                  <div
                    key={label}
                    className={curF === i ? "cur" : undefined}
                    role="button"
                    tabIndex={0}
                    aria-current={curF === i ? "step" : undefined}
                    title="Jump to this step"
                    onClick={() => jumpTo(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        jumpTo(i);
                      }
                    }}
                  >
                    <i>
                      <b />
                    </i>
                    {label}
                  </div>
                )
              )}
            </div>
          </div>

          <InspectionToggle active={inspecting} onChange={setInspecting} />
          <div className="canvasWrap" data-lenis-prevent={inspecting || undefined}>
            <SceneViewport preview="/images/farm-preview.webp" visited={visited} preload={loadWorld}
              frameloop={visible ? "always" : "demand"}
              shadows
              dpr={[1, 1.5]}
              camera={{ position: [-24, 10, 18], fov: 38, near: 0.3, far: 400 }}
              gl={{ antialias: true, powerPreference: "high-performance" }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            >
              {visited && <FarmWorld inspecting={inspecting} pRef={pFRef} onLabelState={() => {}} />}
            </SceneViewport>

            <div className="f3ov">
              <div className="f3farm">RAJ FARM</div>
              <div className="f3day">
                <span>DAY</span>
                <b ref={ovDayRef}>0</b>
                <i ref={ovDotsRef}>
                  {[90, 150, 210, 270, 330].map((d, i) => (
                    <em key={d} title={`Cut ${i + 1}: day ${d}`}>
                      {i + 1}
                    </em>
                  ))}
                </i>
              </div>
            </div>

            <div className="hud" aria-hidden="true">
              Sheet <b id="fhudS" ref={fhudSRef}>1</b> / 5
              <br />
              <span id="fhudU" ref={fhudURef}>
                Land preparation
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
