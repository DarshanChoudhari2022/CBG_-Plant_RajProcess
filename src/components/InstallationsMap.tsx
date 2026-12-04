"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { toWorld } from "@/lib/mapProjection";
import { useSceneVisibility } from "@/lib/useSceneVisibility";
import {
  type CameraTarget,
  type Plant3DItem,
} from "./InstallationsMap3D";

const InstallationsMap3D = dynamic(
  () => import("./InstallationsMap3D").then((m) => m.InstallationsMap3D),
  {
    ssr: false,
    loading: () => (
      <div className="pm3dLoading">Loading 3D CBG Network Map…</div>
    ),
  }
);

interface Plant {
  n: string;
  t: number;
  f: string;
  s: "c" | "u";
  loc: string;
  ll: [number, number] | null;
  at: string;
  own?: number;
}

const PL: Plant[] = [
  { n: "Raj Clean Energy Pvt. Ltd.", t: 12, f: "NP", s: "c", loc: "Ahire, Khandala, Satara, Maharashtra", ll: [74.02, 18.05], at: "site", own: 1 },
  { n: "Jakraya Sugar Ltd.", t: 20, f: "S", s: "c", loc: "Watwate, Mohol, Solapur, Maharashtra", ll: [75.62, 17.72], at: "site" },
  { n: "Sahakar Maharshi Shankarrao Kolhe S.S.K. Ltd.", t: 12, f: "PS", s: "c", loc: "Kopargaon, Ahilyanagar, Maharashtra", ll: [74.47, 19.88], at: "town" },
  { n: "VINP Distilleries and Sugars Pvt. Ltd.", t: 11, f: "S", s: "c", loc: "Karnataka", ll: [75.55, 16.6], at: "temp" },
  { n: "Srishaila Bio Industries Ltd.", t: 15, f: "SP", s: "c", loc: "Karnataka", ll: [75.610073, 14.379172], at: "site" },
  { n: "Manjra Sugars", t: 8, f: "SP", s: "c", loc: "Latur, Maharashtra", ll: [76.57, 18.4], at: "town" },
  { n: "National Dairy Development Board (NDDB)", t: 1.6, f: "D", s: "c", loc: "Vinchhiwadi, Banaskantha, Gujarat", ll: [72.25, 24.25], at: "town" },
  { n: "Raj CBG and Fertiliser India Pvt. Ltd.", t: 20, f: "N", s: "u", loc: "Padal, Khatav, Satara, Maharashtra", ll: [74.38, 17.62], at: "site", own: 1 },
  { n: "Raj Clean Energy Pvt. Ltd. (Unit 2)", t: 25, f: "N", s: "u", loc: "Gursale, near Natepute, Solapur, Maharashtra", ll: [74.8, 17.86], at: "town", own: 1 },
  { n: "Raj Clean Energy Pvt. Ltd. (Unit 3)", t: 25, f: "N", s: "u", loc: "Solapur, Maharashtra", ll: [75.495166, 17.941995], at: "site", own: 1 },
  { n: "Kholeshwar Green Energy Pvt. Ltd.", t: 20, f: "N", s: "u", loc: "Ambad, Jalna, Maharashtra", ll: [75.79, 19.61], at: "town", own: 1 },
  { n: "Nibe Ltd.", t: 15, f: "N", s: "u", loc: "Ahilyanagar, Maharashtra", ll: [74.431412, 19.789552], at: "site" },
  { n: "TruAlt Bioenergy (Shree Kedarnath Sugar unit)", t: 20, f: "", s: "u", loc: "Karnataka", ll: [75.553786, 16.123179], at: "site" },
  { n: "TruAlt Bioenergy (Badami Sugars unit)", t: 20, f: "", s: "u", loc: "Badami, Bagalkot, Karnataka", ll: [75.641201, 15.909373], at: "site" },
  { n: "Ark Builder", t: 12, f: "N", s: "u", loc: "Telangana", ll: [79.105959, 17.281756], at: "site" },
  { n: "Poorna S.S.K. Ltd.", t: 10, f: "SN", s: "u", loc: "Basmat, Hingoli, Maharashtra", ll: [77.16, 19.32], at: "town" },
  { n: "Shiur Eco Pvt. Ltd.", t: 16, f: "SP", s: "u", loc: "Near Hingoli, Maharashtra", ll: [77.05, 19.8], at: "town" },
  { n: "Sitaram Maharaj Sakhar Karkhana", t: 12, f: "SP", s: "u", loc: "Pandharpur, Solapur, Maharashtra", ll: [75.42, 17.62], at: "town" },
  { n: "Malegaon Sahakari Sakhar Karkhana", t: 15, f: "", s: "u", loc: "Malegaon, Baramati, Pune, Maharashtra", ll: [74.54, 18.13], at: "town" },
  { n: "Dalmia Bharat Sugar Ltd.", t: 13, f: "", s: "u", loc: "Kolhapur, Maharashtra", ll: [74.15, 16.8], at: "town" },
  { n: "Shri Gami Renewable Pvt. Ltd.", t: 12, f: "N", s: "u", loc: "Telangana", ll: [78.014542, 17.955202], at: "site" },
  { n: "Sparkling Savours LLP", t: 20, f: "N", s: "u", loc: "Madhya Pradesh", ll: [78.9, 22.85], at: "temp" },
  { n: "Kayak Green Energy", t: 5, f: "N", s: "u", loc: "Telangana", ll: [79.75, 18.25], at: "temp" },
  { n: "Vedshree Food Industries Pvt. Ltd.", t: 8, f: "N", s: "u", loc: "Madhya Pradesh", ll: [78.35, 23.55], at: "temp" },
  { n: "Raji Green Energy", t: 6, f: "N", s: "u", loc: "Andhra Pradesh", ll: [79.6, 15.9], at: "temp" },
  { n: "Ambey Laboratories Ltd.", t: 12, f: "N", s: "u", loc: "Bundi, Rajasthan", ll: [75.93, 25.38], at: "town" },
  { n: "Nisarga Agri Energy (Unit 1)", t: 12, f: "N", s: "u", loc: "Karnataka", ll: [76.539483, 14.140882], at: "site" },
  { n: "Nisarga Agri Energy (Unit 2)", t: 12, f: "N", s: "u", loc: "Karnataka", ll: [76.361514, 14.485577], at: "site" },
  { n: "Juno Joule Bio Fuels", t: 30, f: "NR", s: "u", loc: "Narmetta, Siddipet, Telangana", ll: [79.02, 17.95], at: "site" },
];

const FEED: Record<string, string> = {
  N: "Napier grass",
  P: "Press mud",
  S: "Spentwash",
  D: "Cow dung",
  R: "Paddy straw",
};

const STATES = [
  "Maharashtra",
  "Karnataka",
  "Gujarat",
  "Telangana",
  "Andhra Pradesh",
  "Madhya Pradesh",
  "Rajasthan",
];

const stateOf = (p: Plant) => STATES.find((s) => p.loc.includes(s)) || "";

const LON0 = 71.3,
  LON1 = 82.6,
  LAT0 = 13.55,
  LAT1 = 26.35,
  KX = 93.7,
  KY = 100;
const W = (LON1 - LON0) * KX;
const H = (LAT1 - LAT0) * KY;
const pj = (lon: number, lat: number): [number, number] => [
  (lon - LON0) * KX,
  (LAT1 - lat) * KY,
];
const r1 = (v: number) => Math.round(v * 10) / 10;

const smooth = (pts: [number, number][]) => {
  let d = "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d;
};

const EAST = [
  [82.6, 17.32], [82.4, 17.12], [82.28, 16.98], [82.35, 16.85], [82.3, 16.6],
  [82.05, 16.45], [81.75, 16.3], [81.5, 16.3], [81.2, 16.2], [81.15, 16.05],
  [81.05, 15.74], [80.75, 15.86], [80.42, 15.84], [80.2, 15.6], [80.08, 15.3],
  [80.1, 14.9], [80.15, 14.3], [80.2, 13.9], [80.25, 13.55],
].map((a) => pj(a[0], a[1]));

const WEST = [
  [74.68, 13.55], [74.6, 13.9], [74.42, 14.3], [74.3, 14.55], [74.13, 14.8],
  [73.95, 15.15], [73.8, 15.5], [73.65, 15.85], [73.45, 16.3], [73.33, 16.75],
  [73.27, 17.0], [73.2, 17.5], [73.08, 17.9], [72.95, 18.3], [72.87, 18.64],
  [72.82, 18.93], [72.8, 19.4], [72.72, 19.95], [72.85, 20.4], [72.9, 20.65],
  [72.7, 21.05], [72.62, 21.4], [72.55, 21.7], [72.6, 22.05], [72.62, 22.3],
  [72.5, 22.36], [72.3, 22.1], [72.2, 21.8], [72.2, 21.4], [72.0, 21.2],
  [71.6, 20.95], [71.3, 20.85],
].map((a) => pj(a[0], a[1]));

const LAND = `M0,0L${r1(W)},0L${r1(EAST[0][0])},${r1(EAST[0][1])}${smooth(EAST)}L${r1(WEST[0][0])},${r1(WEST[0][1])}${smooth(WEST)}Z`;

const CITY: [string, number, number, number][] = [
  ["Mumbai", 72.88, 19.07, 1],
  ["Pune", 73.86, 18.52, 1],
  ["Hyderabad", 78.49, 17.38, 1],
  ["Ahmedabad", 72.57, 23.02, 0],
  ["Nagpur", 79.09, 21.15, 0],
  ["Bhopal", 77.41, 23.26, 0],
];

const LBL: [string, number, number][] = [
  ["GUJARAT", 72.55, 23.75],
  ["RAJASTHAN", 74.3, 25.7],
  ["MADHYA PRADESH", 79.3, 23.9],
  ["UTTAR PRADESH", 80.2, 25.75],
  ["CHHATTISGARH", 81.7, 21.9],
  ["MAHARASHTRA", 76.2, 21.0],
  ["TELANGANA", 79.2, 18.95],
  ["KARNATAKA", 75.4, 13.8],
  ["ANDHRA PRADESH", 78.6, 15.2],
];

const FULL_CAM: Omit<CameraTarget, "nonce"> = {
  pos: [0, 12.5, 13.5],
  lookAt: [0, 0.3, 0.5],
};
const fmt = (v: number) => (Math.round(v * 10) / 10).toString();
const sum = (a: Plant[]) => a.reduce((s, p) => s + p.t, 0);
const feedTxt = (p: Plant) => [...p.f].map((c) => FEED[c]).join(" + ");

export function InstallationsMap() {
  const rootRef = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const { visited, visible } = useSceneVisibility(mapRef);
  const itemsRef = useRef<HTMLDivElement>(null);

  const [inView, setInView] = useState(false);
  const [fs, setFs] = useState<"all" | "c" | "u">("all");
  const [fset, setFset] = useState<string[]>([]);
  const [selIdx, setSelIdx] = useState<number | null>(null);
  const [hovIdx, setHovIdx] = useState<number | null>(null);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget>({
    ...FULL_CAM,
    nonce: 0,
  });
  const [zoomStepNonce, setZoomStepNonce] = useState<{
    dir: 1 | -1;
    nonce: number;
  } | null>(null);

  const indexed = useMemo(
    () => PL.map((p, i) => ({ ...p, i, xy: p.ll ? pj(p.ll[0], p.ll[1]) : null })),
    []
  );

  const pinned = useMemo(
    () =>
      indexed
        .filter((p) => p.xy !== null)
        .sort((a, b) => b.t - a.t),
    [indexed]
  );

  const C = useMemo(() => indexed.filter((p) => p.s === "c"), [indexed]);
  const U = useMemo(() => indexed.filter((p) => p.s === "u"), [indexed]);
  const nStates = useMemo(
    () => new Set(PL.map(stateOf).filter(Boolean)).size,
    []
  );

  const vis = useCallback(
    (p: Plant) =>
      (fs === "all" || p.s === fs) &&
      (!fset.length || [...p.f].some((c) => fset.includes(c))),
    [fs, fset]
  );

  const visiblePlants = useMemo(() => indexed.filter(vis), [indexed, vis]);
  const visibleTpd = useMemo(() => sum(visiblePlants), [visiblePlants]);

  const plants3D: Plant3DItem[] = useMemo(
    () =>
      pinned.map((p) => ({
        i: p.i,
        n: p.n,
        t: p.t,
        f: p.f,
        s: p.s,
        loc: p.loc,
        ll: p.ll,
        xy: p.xy,
        own: p.own,
        visible: vis(p),
      })),
    [pinned, vis]
  );

  const flyTo = useCallback(
    (pos: [number, number, number], lookAt: [number, number, number]) => {
      setCameraTarget((prev) => ({ pos, lookAt, nonce: prev.nonce + 1 }));
    },
    []
  );

  const flyAround = useCallback(
    (ps: typeof pinned) => {
      if (!ps.length) {
        flyTo(FULL_CAM.pos, FULL_CAM.lookAt);
        return;
      }
      const worlds = ps.map((p) => toWorld(p.xy!, W, H));
      const xs = worlds.map((w) => w[0]);
      const zs = worlds.map((w) => w[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const span = Math.max(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...zs) - Math.min(...zs),
        3.2
      );
      const dist = Math.min(18, Math.max(6.2, span * 1.45));
      flyTo([cx + dist * 0.15, dist * 0.85, cz + dist * 0.92], [cx, 0.5, cz]);
    },
    [flyTo]
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setInView(true);
            io.disconnect();
          }
        });
      },
      { threshold: 0.2 }
    );
    io.observe(root);
    return () => io.disconnect();
  }, []);

  const activePlant =
    hovIdx !== null
      ? indexed[hovIdx]
      : selIdx !== null
        ? indexed[selIdx]
        : null;

  const selectPlant = (idx: number | null, zoom = false) => {
    setSelIdx(idx);
    if (idx === null) {
      setHovIdx(null);
      return;
    }
    const p = indexed[idx];
    if (zoom && p.xy) {
      const [wx, wz] = toWorld(p.xy, W, H);
      flyTo([wx + 1.4, 5.2, wz + 5.6], [wx, 0.7, wz]);
    }
    const items = itemsRef.current;
    if (items) {
      const row = items.querySelector(`[data-i="${idx}"]`) as HTMLElement | null;
      if (row) {
        const top = row.offsetTop - items.offsetTop;
        if (
          top < items.scrollTop + 30 ||
          top > items.scrollTop + items.clientHeight - 60
        ) {
          items.scrollTo({ top: Math.max(0, top - 60), behavior: "smooth" });
        }
      }
    }
  };

  useEffect(() => {
    if (selIdx !== null && !vis(indexed[selIdx])) {
      setSelIdx(null);
    }
  }, [fs, fset, selIdx, indexed, vis]);

  return (
    <section
      ref={rootRef}
      className={`block pm${inView ? " in" : ""}`}
      id="plants"
      aria-label="Map of Raj Process CBG plant installations"
    >
      <div className="wrap">
        <div className="secHead">
          <h2>Where our plants run</h2>
          <p id="pmLede">
            CBG plants built with Raj Process technology, running and under
            construction. Tap a pin or a name to see the plant&apos;s capacity
            and feedstock.
          </p>
        </div>

        <div className="pmStats" id="pmStats">
          <div className="pmStat">
            <div className="v">{PL.length}</div>
            <div className="k">CBG plants</div>
          </div>
          <div className="pmStat">
            <div className="v">{nStates}</div>
            <div className="k">States</div>
          </div>
          <div className="pmStat c">
            <div className="v">
              <span>{fmt(sum(C))}</span>
              <small>TPD</small>
            </div>
            <div className="k">Commissioned &middot; {C.length} plants</div>
          </div>
          <div className="pmStat u">
            <div className="v">
              <span>{fmt(sum(U))}</span>
              <small>TPD</small>
            </div>
            <div className="k">
              Under construction &middot; {U.length} plants
            </div>
          </div>
        </div>

        <div className="pmBar">
          <div
            className="pmSeg"
            role="group"
            aria-label="Filter by status"
            id="pmSeg"
          >
            {(
              [
                ["all", "All"],
                ["c", "Commissioned"],
                ["u", "Under construction"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={fs === k}
                onClick={() => setFs(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="pmChips"
            role="group"
            aria-label="Filter by feedstock"
            id="pmChips"
          >
            <span className="lab">Feedstock</span>
            {Object.entries(FEED).map(([k, label]) => {
              if (!PL.some((p) => p.f.includes(k))) return null;
              const active = fset.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setFset((prev) =>
                      prev.includes(k)
                        ? prev.filter((x) => x !== k)
                        : [...prev, k]
                    )
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pmBody">
          <div ref={mapRef} className="pmMap pmMap3d" id="pmMap">
            {visited && <InstallationsMap3D
              visible={visible}
              W={W}
              H={H}
              east={EAST}
              west={WEST}
              cities={CITY}
              states={LBL}
              pj={pj}
              plants={plants3D}
              selIdx={selIdx}
              hovIdx={hovIdx}
              onSelect={(idx) => selectPlant(idx, idx !== null)}
              onHover={setHovIdx}
              cameraTarget={cameraTarget}
              zoomStepNonce={zoomStepNonce}
            />}

            <div className="pm3dHint">
              Drag to orbit 3D · Scroll to zoom · Click a beacon
            </div>

            <div className="pmPre" id="pmPre">
              <button
                type="button"
                onClick={() => flyTo(FULL_CAM.pos, FULL_CAM.lookAt)}
              >
                All plants
              </button>
              <button
                type="button"
                onClick={() =>
                  flyAround(pinned.filter((p) => stateOf(p) === "Maharashtra"))
                }
              >
                Maharashtra
              </button>
              <button
                type="button"
                onClick={() =>
                  flyAround(
                    pinned.filter((p) =>
                      ["Telangana", "Karnataka", "Andhra Pradesh"].includes(
                        stateOf(p)
                      )
                    )
                  )
                }
              >
                Telangana &amp; South
              </button>
            </div>

            <div className="pmCtl">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() =>
                  setZoomStepNonce((prev) => ({
                    dir: 1,
                    nonce: (prev?.nonce ?? 0) + 1,
                  }))
                }
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  setZoomStepNonce((prev) => ({
                    dir: -1,
                    nonce: (prev?.nonce ?? 0) + 1,
                  }))
                }
              >
                &minus;
              </button>
              <button
                type="button"
                aria-label="Reset 3D view"
                title="Reset 3D view"
                onClick={() => flyTo(FULL_CAM.pos, FULL_CAM.lookAt)}
              >
                3D
              </button>
            </div>

            <div className="pmLegend" aria-hidden="true">
              <span>
                <i className="c" />
                Commissioned
              </span>
              <span>
                <i className="u" />
                Under construction
              </span>
              <span>
                <i className="o" />
                Raj group&apos;s own plant
              </span>
            </div>

            <div
              className={`pmTip pmTip3d${activePlant ? " on" : ""}`}
              id="pmTip"
              role="status"
              aria-live="polite"
            >
              {activePlant && (
                <>
                  <h4>{activePlant.n}</h4>
                  {activePlant.loc && (
                    <div className="loc">{activePlant.loc}</div>
                  )}
                  <div className="row">
                    <span className="pmCap">
                      {fmt(activePlant.t)}
                      <small>TPD CBG</small>
                    </span>
                    <span className={`pmSt ${activePlant.s}`}>
                      {activePlant.s === "c"
                        ? "Commissioned"
                        : "Under construction"}
                    </span>
                  </div>
                  {(activePlant.f || activePlant.own) && (
                    <div className="pmFeeds">
                      {[...activePlant.f].map((c) => (
                        <span key={c}>{FEED[c]}</span>
                      ))}
                      {activePlant.own && <span>Raj group plant</span>}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="pmList">
            <div className="head">
              <span id="pmCount">
                {visiblePlants.length} plant
                {visiblePlants.length === 1 ? "" : "s"} &middot;{" "}
                {fmt(visibleTpd)} TPD
              </span>
              <span>CBG, tonnes/day</span>
            </div>
            <div
              className="pmItems"
              id="pmItems"
              ref={itemsRef}
              data-lenis-prevent
            >
              {C.some(vis) && (
                <div className="pmGrp c">Commissioned</div>
              )}
              {C.slice()
                .sort((a, b) => b.t - a.t)
                .map((p) => (
                  <button
                    key={p.n}
                    type="button"
                    className={`pmItem ${p.s}${selIdx === p.i ? " sel" : ""}`}
                    data-i={p.i}
                    hidden={!vis(p)}
                    onClick={() =>
                      selectPlant(selIdx === p.i ? null : p.i, true)
                    }
                  >
                    <span className="b" />
                    <span className="n">
                      {p.n}
                      {p.own ? <span className="own">Raj group</span> : null}
                    </span>
                    <span className="t">
                      {fmt(p.t)}
                      <small>TPD</small>
                    </span>
                    <span className="l">
                      {[p.loc, feedTxt(p)].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                ))}
              {U.some(vis) && (
                <div className="pmGrp u">Under construction</div>
              )}
              {U.slice()
                .sort((a, b) => b.t - a.t)
                .map((p) => (
                  <button
                    key={p.n}
                    type="button"
                    className={`pmItem ${p.s}${selIdx === p.i ? " sel" : ""}`}
                    data-i={p.i}
                    hidden={!vis(p)}
                    onClick={() =>
                      selectPlant(selIdx === p.i ? null : p.i, true)
                    }
                  >
                    <span className="b" />
                    <span className="n">
                      {p.n}
                      {p.own ? <span className="own">Raj group</span> : null}
                    </span>
                    <span className="t">
                      {fmt(p.t)}
                      <small>TPD</small>
                    </span>
                    <span className="l">
                      {[p.loc, feedTxt(p)].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
        <p className="pmNote">
          Pins mark the plant site where we have it, otherwise the town or
          district. Capacity is tonnes of CBG a day (TPD). Map is a simplified
          sketch of the region and coastline, not an official boundary map.
        </p>
      </div>
    </section>
  );
}
