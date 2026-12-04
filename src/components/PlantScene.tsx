"use client";

import { lazy, useEffect, useRef, useState } from "react";
import { SceneViewport } from "./SceneViewport";
import { InspectionToggle } from "./InspectionToggle";
import { useSceneVisibility } from "@/lib/useSceneVisibility";
import { clamp, isLiteDevice, lerp, ss } from "@/lib/sceneMath";
import { animateHudPop } from "@/lib/anime3d";
import { useSmoothScroll } from "./SmoothScrollProvider";
import { B } from "./plantTimeline";

const loadWorld = () => import("./PlantWorld");
const PlantWorld = lazy(() => loadWorld().then(module => ({ default: module.PlantWorld })));

const GUIDE = [
  ["How do three feeds enter one plant?", "Each feed is prepared separately. Follow the three mixing tanks to the single feeding tank.", "Feedstock → slurry"],
  ["Where does the gas come from?", "Microbes break down the slurry inside the sealed digester. Gas collects above the liquid.", "Slurry → raw biogas"],
  ["How does raw gas become fuel?", "The plant removes impurities and checks the methane content before sending gas to the compressor.", "Raw biogas → clean gas"],
  ["How does the fuel fit on a truck?", "The compressor raises the pressure so the truck’s cylinders can carry more gas.", "Clean gas → compressed gas"],
  ["How does the fuel reach vehicles?", "Follow the filled cylinders to the station, where a dispenser supplies the fuel to vehicles.", "Compressed gas → station"],
  ["What stays behind in the digester?", "Return to the tank. Its remaining slurry flows to a separator that produces solid and liquid manure.", "Digestate → solid and liquid manure"],
  ["Where does the manure go?", "Solid manure goes onto the soil. Liquid manure feeds the crop that will supply the plant again.", "Manure → field"],
  ["What does the whole plant deliver?", "Trace both routes from the digester. One carries fuel to vehicles. The other returns nutrients to the land.", "Feedstock → fuel and fertiliser"],
];
const UNITS = [
  "Feed lines · mixing and feeding tanks",
  "Digester · agitator and mixers",
  "Gas cleaning · quality check",
  "Compressor · cascades on truck",
  "Truck to Raj Refueling Station",
  "Manure separator",
  "Field use · FOM / LFOM",
  "Full process flow",
];

const STAGE_NAMES = ["Feed preparation", "Digestion", "Gas upgrading", "Compression", "Dispatch", "Manure separation", "Field use", "Plant overview"];
const STAGE_EQUIPMENT = [
  ["loader", "pmfeed", "grinder", "straw", "mixtank", "feedtank"], ["pd"],
  ["abs", "scrub", "gc", "xv", "scada"], ["comp", "gauge", "casc"], ["casc", "station"],
  ["sep", "fom", "lfom"], ["field", "lfom", "fom"], ["pd", "casc", "field"],
];
const EQUIPMENT_LABELS: Record<string, string> = {
  loader: "Front loader", pmfeed: "Press mud feed line", grinder: "Napier grinder",
  straw: "Paddy straw line", mixtank: "Mixing tanks", feedtank: "Feeding tank",
  pd: "Stirred tank digester", pfr: "Plug flow digester", abs: "Sulphide scrubber",
  scrub: "Water scrubbing columns", memb: "Membrane modules", gc: "Gas chromatograph",
  xv: "Shut-off valve", scada: "SCADA control room", comp: "Gas compressor",
  gauge: "Pressure gauge", casc: "Cylinder cascade truck", station: "Refuelling station",
  sep: "Manure separator", fom: "Solid manure", lfom: "Liquid manure", field: "Napier field",
};

const INFO: Record<string, [string, string]> = {
  loader: [
    "Tractor with front loader",
    "Scoops press mud from the heap and tips it into the receiving hopper.",
  ],
  pmfeed: [
    "Press mud hopper, screw feeder & conveyor",
    "The receiving hopper holds the press mud; a screw feeder meters it out onto a belt conveyor that carries it up into mixing tank 1.",
  ],
  grinder: [
    "Napier grinder",
    "Grinds the Napier into short pieces so it mixes into a slurry and digests faster. A belt carries it up into mixing tank 2.",
  ],
  straw: [
    "Paddy straw line",
    "Bales are opened in a shredder, ground fine in a hammer mill and carried into mixing tank 3, where they soak in recycled digestate.",
  ],
  feedtank: [
    "Feeding tank",
    "The slurries from all three mixing tanks come together here. A pump feeds the digester from this tank at a steady rate.",
  ],
  mixtank: [
    "Mixing tanks",
    "One round tank per feedstock. A top-mounted agitator mixes each feed with water or recycled digestate into a slurry, which is pumped to the digester.",
  ],
  pfr: ["Plug flow digester", "The fibrous feed travels along the horizontal tank. Paddles keep the material moving through the digester."],
  pd: [
    "Raj MudX digester (CSTR)",
    "A patented continuously stirred tank with a fixed steel roof. The central agitator, driven from the roof, is the core of the CSTR; four submerged side mixers on masts add to it, keeping the slurry evenly mixed at mesophilic temperature.",
  ],
  abs: [
    "Gas upgrading",
    "The patented biochemical / redox scrubber removes hydrogen sulphide. Our METHASCRUB™ chilled-water scrubber (two columns) then removes carbon dioxide, lifting methane above 98%. Our METHARANE™ membrane unit is the option in place of water scrubbing.",
  ],
  scrub: ["METHASCRUB™ water scrubber", "After sulphide removal, chilled water absorbs carbon dioxide from the gas. Follow the clean gas pipe from the column to the quality check."],
  gc: [
    "Online gas chromatograph",
    "Measures the methane in the cleaned gas all the time and sends the reading to the control room.",
  ],
  xv: [
    "Automatic shut-off valve",
    "Sits just before the compressor. If the gas is below 95% methane, it closes automatically, so off-spec gas never reaches the cascades.",
  ],
  scada: [
    "Control room (SCADA)",
    "Operators watch the whole plant here. The methane reading and the shut-off valve are linked through SCADA.",
  ],
  memb: [
    "METHARANE™ membrane (option)",
    "Instead of the METHASCRUB™ chilled-water scrubber, our METHARANE™ membrane unit can separate CO₂ from methane after H₂S removal.",
  ],
  comp: [
    "Compressor",
    "Compresses the upgraded gas to 250 bar for storage and transport.",
  ],
  gauge: [
    "Pressure gauge",
    "Shows the cascade filling pressure, up to 250 bar.",
  ],
  casc: [
    "Cascade truck",
    "Small cylinder cascades fixed on one truck. They are filled to 250 bar at the plant, then the truck drives to the refuelling station and unloads the gas there.",
  ],
  station: [
    "Raj Refueling Station",
    "The cascade truck unloads its gas here, and the dispenser fills vehicles with CBG.",
  ],
  sep: [
    "Manure separator",
    "Splits the digested slurry into solid FOM and liquid LFOM.",
  ],
  fom: [
    "FOM · Fermented Organic Manure",
    "Solid organic manure, spread on fields to build up the soil.",
  ],
  lfom: [
    "LFOM · Liquid FOM",
    "Liquid organic manure. Part of it is pumped back to the mixing tanks to make the slurry (recirculation, which saves fresh water); the rest is sold as fertiliser for spraying or drip irrigation.",
  ],
  field: [
    "Field use",
    "FOM goes on the soil; LFOM is sprayed on growing crops or given through drip.",
  ],
};

export function PlantScene() {
  const secRef = useRef<HTMLElement>(null);
  const { visible, visited } = useSceneVisibility(secRef);
  const [inspecting, setInspecting] = useState(false);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const guideBody = useRef<HTMLDivElement>(null);
  const equipmentIndex = useRef<HTMLDetailsElement>(null);
  const hideButton = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  const ch4Ref = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [equipment, setEquipment] = useState("");
  const [curStage, setCurStage] = useState(0);
  const [digType, setDigType] = useState<"cstr" | "pfr">("cstr");
  const [gasType, setGasType] = useState<"ms" | "mb">("ms");
  const equipmentIds = STAGE_EQUIPMENT[curStage].map(id =>
    id === "pd" && digType === "pfr" ? "pfr" :
    id === "scrub" && gasType === "mb" ? "memb" : id
  );
  const selected = equipmentIds.includes(equipment) ? equipment : "";
  const pSRef = useRef(0);
  const curStageRef = useRef(-1);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const roomy = window.matchMedia("(min-width: 861px) and (min-height: 620px)");
    const resize = () => { if (equipmentIndex.current) equipmentIndex.current.open = roomy.matches; };
    resize();
    roomy.addEventListener("change", resize);
    return () => roomy.removeEventListener("change", resize);
  }, []);

  const toggleGuide = (open: boolean) => {
    setGuideOpen(open);
    requestAnimationFrame(() => (open ? hideButton : showButton).current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (guideBody.current) {
      guideBody.current.scrollTop = 0;
      animateHudPop(guideBody.current.querySelector(".plantIntro"));
    }
  }, [curStage, selected, guideOpen]);

  const inspectEquipment = (id: string) => {
    window.dispatchEvent(new Event("raj:pause-tour"));
    setEquipment(id);
    setGuideOpen(true);
  };

  useEffect(() => {
    const sec = secRef.current;
    if (!sec || !visible) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bounds = sec.getBoundingClientRect();
    pSRef.current = clamp(-bounds.top / Math.max(1, bounds.height - window.innerHeight));
    let lastNow = performance.now();
    let rafId = 0;
    let lastRenderedProgress = -1;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const r = sec.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
      pSRef.current += (target - pSRef.current) * (reduce ? 1 : Math.min(1, dt * 4));
      if (Math.abs(target - pSRef.current) < 0.000001) pSRef.current = target;
      const pS = pSRef.current;
      if (pS === lastRenderedProgress) return;
      lastRenderedProgress = pS;

      let st = B.findIndex((b, i) => i < 8 && pS < B[i + 1]);
      if (st < 0) st = 7;
      if (st !== curStageRef.current) {
        curStageRef.current = st;
        setCurStage(st);
        setEquipment("");
      }

      const u = ss(clamp((pS - 0.27) / 0.09));
      const bar = ss(clamp((pS - 0.385) / 0.09));
      if (ch4Ref.current) {
        ch4Ref.current.textContent =
          (u >= 0.999 ? ">98" : lerp(55, 98.4, u).toFixed(1)) + "%";
      }
      if (barRef.current) {
        barRef.current.textContent = String(Math.round(250 * bar));
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [visible]);

  const jumpTo = (i: number) => {
    window.dispatchEvent(new Event("raj:pause-tour"));
    setInspecting(false);
    const sec = secRef.current;
    if (!sec) return;
    const frac = i === B.length - 2 ? 0.97 : B[i] + (B[i + 1] - B[i]) * 0.55;
    const top =
      sec.getBoundingClientRect().top +
      window.scrollY +
      (sec.offsetHeight - window.innerHeight) * frac;
    scrollTo(top, { duration: 1.35, immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  };

  const dprMax = isLiteDevice() ? 1 : 1.5;

  return (
    <>
      <div className="wrap partHead">
        <div className="no">02</div>
        <div>
          <h2>Run the plant: every feedstock to fuel and fertiliser</h2>
          <p>
            Every feedstock goes into the same plant: digestion, gas upgrading,
            compression and dispatch, with the manure going back to the fields.
            Scroll to follow the process. Select a numbered marker to inspect that piece of equipment.
          </p>
        </div>
      </div>

      <section
        ref={secRef}
        className="scene"
        id="scene"
        aria-label="CBG process walkthrough"
      >
        <div className="stage plantStage" data-guide={guideOpen ? "open" : "closed"}>
          <aside className="plantGuide" aria-label="Plant process guide" hidden={!guideOpen}>
            <header className="plantGuideHead">
              <label htmlFor="plant-step">Plant walkthrough</label>
              <button type="button" ref={hideButton} className="guideClose" aria-label="Hide process guide" onClick={() => toggleGuide(false)}>−</button>
              <select id="plant-step" aria-label="Jump to a process stage" value={curStage} onChange={event => jumpTo(Number(event.target.value))}>
                {STAGE_NAMES.map((name, i) => <option key={name} value={i}>{String(i + 1).padStart(2, "0")} · {name}</option>)}
              </select>
              <div className="plantProgress" aria-hidden="true">
                {STAGE_NAMES.map((name, i) => <i key={name} data-done={i <= curStage} />)}
              </div>
            </header>
            <div className="plantGuideBody" ref={guideBody} data-lenis-prevent>
              <div className="plantIntro" aria-live="polite">
                <span className="guideRoute" data-stream={curStage < 2 ? "slurry" : curStage < 5 ? "gas" : curStage < 7 ? "digestate" : "all"}>{GUIDE[curStage][2]}</span>
                <h2>{selected ? INFO[selected][0] : GUIDE[curStage][0]}</h2>
                <p>{selected ? INFO[selected][1] : GUIDE[curStage][1]}</p>
                {selected && <button className="returnStep" type="button" onClick={() => setEquipment("")}>← Stage explanation</button>}
              </div>
              {curStage === 1 && <label className="plantField">Digester type
                <select value={digType} onChange={event => { setEquipment(""); setDigType(event.target.value as typeof digType); }}>
                  <option value="cstr">CSTR · patented</option>
                  <option value="pfr">Plug flow · option</option>
                </select>
              </label>}
              {curStage === 2 && <label className="plantField">Gas upgrading system
                <select value={gasType} onChange={event => { setEquipment(""); setGasType(event.target.value as typeof gasType); }}>
                  <option value="ms">METHASCRUB™ water scrubbing</option>
                  <option value="mb">METHARANE™ membrane</option>
                </select>
              </label>}
              <details className="plantIndex" ref={equipmentIndex}>
                <summary>Equipment in this view</summary>
                <ol>{equipmentIds.map((id, i) => (
                  <li key={id}><button type="button" aria-pressed={selected === id} onClick={() => inspectEquipment(id)}>
                    <span>{String(i + 1).padStart(2, "0")}</span>{EQUIPMENT_LABELS[id]}
                  </button></li>
                ))}</ol>
              </details>
              <details key={curStage} className="plantDetails">
                <summary>Equipment and process details</summary>
                <p className="plantEquipmentTitle">{UNITS[curStage]}</p>
            <div className="panels">
              <article className={`panel${curStage === 0 ? " on" : ""}`}>
                <div className="step">
                  <em>01</em>Feed &middot; 3 lines, 3 mixing tanks
                </div>
                <h2>Three feeds, three mixing tanks.</h2>
                <p>
                  <b>Press mud</b>: a tractor loader tips it into a{" "}
                  <b>hopper</b>, a <b>screw feeder</b> meters it onto a{" "}
                  <b>conveyor</b>, and the conveyor fills mixing tank 1.{" "}
                  <b>Napier</b> goes through a <b>grinder</b> and up a belt into
                  tank 2. <b>Paddy straw</b> bales are shredded, hammer-milled
                  and soaked with recycled digestate in tank 3. All three
                  slurries flow into one <b>feeding tank</b>, which feeds the
                  digester.
                </p>
                <div className="readout">
                  <span className="v">25</span>
                  <span className="k">kg press mud per kg of CBG</span>
                </div>
                <div className="chips">
                  <span>Napier 23</span>
                  <span>Paddy straw 10</span>
                </div>
              </article>

              <article className={`panel${curStage === 1 ? " on" : ""}`}>
                <div className="step">
                  <em>02</em>Digestion
                </div>
                <h2>A central agitator, plus four side mixers.</h2>
                <p>
                  A patented <b>CSTR biodigester</b> (Raj MudX) with a fixed
                  steel roof. The <b>central agitator</b>, driven from the roof,
                  is the core of the CSTR.{" "}
                  <b>Four fully submerged side mixers</b>, each on a mast from
                  the roof to the floor, add to it, so the slurry stays evenly
                  mixed at mesophilic temperature.
                </p>
                <div className="chips">
                  <span>CSTR</span>
                  <span>Central agitator</span>
                  <span>4 submersible mixers</span>
                  <span>Mesophilic</span>
                </div>
              </article>

              <article className={`panel${curStage === 2 ? " on" : ""}`}>
                <div className="step">
                  <em>03</em>Gas cleaning
                </div>
                <h2>Clean it, check it, then compress it.</h2>
                <p>
                  The patented <b>biochemical / redox scrubber</b> removes
                  hydrogen sulphide, then <b>METHASCRUB&trade;</b> chilled-water
                  scrubbing removes carbon dioxide (our <b>METHARANE&trade;</b>{" "}
                  membrane unit is the option). An{" "}
                  <b>online gas chromatograph</b> checks the gas continuously
                  and reports to the <b>SCADA control room</b>. If methane is
                  below <b>95%</b>, the <b>auto shut-off valve</b> closes and no
                  gas reaches the compressor.
                </p>
                <div className="readout">
                  <span className="v" id="ch4" ref={ch4Ref}>
                    55.0%
                  </span>
                  <span className="k">
                    methane in the gas &middot; valve opens at 95%
                  </span>
                </div>
                <div className="chips">
                  <span>GOBARdhan compliant</span>
                  <span>Online GC</span>
                  <span>SCADA</span>
                  <span>Auto shut-off</span>
                </div>
              </article>

              <article className={`panel${curStage === 3 ? " on" : ""}`}>
                <div className="step">
                  <em>04</em>Compression
                </div>
                <h2>Squeezed to 250 bar.</h2>
                <p>
                  Upgraded gas is compressed and filled straight into the{" "}
                  <b>small cylinder cascades fixed on the truck</b>, one cascade
                  after another.
                </p>
                <div className="readout">
                  <span className="v" id="bar" ref={barRef}>
                    0
                  </span>
                  <span className="k">bar of pressure</span>
                </div>
              </article>

              <article className={`panel${curStage === 4 ? " on" : ""}`}>
                <div className="step">
                  <em>05</em>Dispatch
                </div>
                <h2>Off to Raj Refueling Station.</h2>
                <p>
                  With every cascade full, the truck drives to{" "}
                  <b>Raj Refueling Station</b>. There the gas is{" "}
                  <b>unloaded</b> from the cascades into the station, and the
                  dispenser fills vehicles.
                </p>
                <div className="chips">
                  <span>Cascades fixed on the truck</span>
                  <span>Unloaded at the station</span>
                  <span>Vehicle refuelling</span>
                </div>
              </article>

              <article className={`panel${curStage === 5 ? " on" : ""}`}>
                <div className="step">
                  <em>06</em>Manure
                </div>
                <h2>The leftovers become manure.</h2>
                <p>
                  Digested slurry is separated into{" "}
                  <b>Fermented Organic Manure (FOM)</b> and{" "}
                  <b>Liquid FOM (LFOM)</b>, a second product line from the same
                  plant. Part of the <b>LFOM is recirculated</b> back to the
                  mixing tanks to make fresh slurry, which saves water.
                </p>
                <div className="chips">
                  <span>FOM</span>
                  <span>LFOM</span>
                  <span>LFOM recirculation</span>
                  <span>Compliance &amp; marketing support</span>
                </div>
              </article>

              <article className={`panel${curStage === 6 ? " on" : ""}`}>
                <div className="step">
                  <em>07</em>Field use &middot; FOM &amp; LFOM
                </div>
                <h2>Back to the soil. Back to the plant.</h2>
                <p>
                  <b>FOM</b> is spread on the soil, and <b>LFOM</b> is sprayed
                  on the <b>Napier</b> crop. That Napier is harvested and goes
                  back into the plant as feedstock, closing the loop: a{" "}
                  <b>circular economy</b>.
                </p>
                <div className="chips">
                  <span>FOM &middot; soil</span>
                  <span>LFOM &middot; Napier crop</span>
                  <span>Circular economy</span>
                </div>
              </article>

              <article className={`panel${curStage === 7 ? " on" : ""}`}>
                <div className="step">
                  <em>08</em>Full plant
                </div>
                <h2>One plant. Fuel and fertiliser.</h2>
                <p>
                  Designed, fabricated and commissioned by Raj Process from its
                  own units in Pune and Satara. Installations span{" "}
                  <b>India, Brazil, Africa and Southeast Asia</b>.
                </p>
                <div className="chips">
                  <span>EPC</span>
                  <span>In-house fabrication</span>
                  <span>After-sales</span>
                </div>
              </article>
            </div>

              </details>
            </div>
            <nav className="plantNav" aria-label="Process stage navigation">
              <button type="button" disabled={!curStage} onClick={() => jumpTo(curStage - 1)}>← Previous</button>
              <span>{curStage + 1} of {STAGE_NAMES.length}</span>
              <button type="button" disabled={curStage === STAGE_NAMES.length - 1} onClick={() => jumpTo(curStage + 1)}>Next →</button>
            </nav>
          </aside>
          <div className="plantFrame">
            <div className="plantViewport" data-lenis-prevent={inspecting || undefined}>
            <SceneViewport preview="/images/scene-preview.webp" visited={visited} preload={loadWorld}
              frameloop={visible ? "always" : "demand"}
              shadows
              dpr={[1, dprMax]}
              camera={{ position: [-27, 17, 26], fov: 40, near: 0.3, far: 700 }}
              gl={{ antialias: true, powerPreference: "high-performance" }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            >
              {visited && <PlantWorld
                inspecting={inspecting}
                pSRef={pSRef}
                digType={digType}
                gasType={gasType}
                markerRefs={markerRefs}
                showNapierReturn={curStage === 6 || curStage === 7}
              />}
            </SceneViewport>

            {equipmentIds.map((id, i) => (
              <button key={id} type="button" className="plantMarker" title={INFO[id][0]}
                aria-label={`Inspect ${INFO[id][0]}`} aria-pressed={selected === id}
                ref={node => {
                  if (node) markerRefs.current.set(id, node);
                  else markerRefs.current.delete(id);
                }}
                onClick={() => inspectEquipment(id)}>{String(i + 1).padStart(2, "0")}</button>
            ))}
            </div>
            <InspectionToggle compact active={inspecting} onChange={setInspecting} />
            {!guideOpen && <button type="button" ref={showButton} className="showPlantGuide" onClick={() => toggleGuide(true)}>Process guide · {curStage + 1} / 8</button>}
            <div className="gob">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="gobImg"
                src="/images/gobardhan.webp"
                alt="GOBARdhan"
                width={311}
                height={120}
              />
              <span>
                <b>Compliant</b>
                <br />
                plant
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
