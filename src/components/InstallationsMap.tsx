"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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

const FULL = { x: 0, y: 0, w: W, h: H };
const fmt = (v: number) => (Math.round(v * 10) / 10).toString();
const sum = (a: Plant[]) => a.reduce((s, p) => s + p.t, 0);
const feedTxt = (p: Plant) => [...p.f].map((c) => FEED[c]).join(" + ");

export function InstallationsMap() {
  const rootRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);

  const [inView, setInView] = useState(false);
  const [fs, setFs] = useState<"all" | "c" | "u">("all");
  const [fset, setFset] = useState<string[]>([]);
  const [selIdx, setSelIdx] = useState<number | null>(null);
  const [hovIdx, setHovIdx] = useState<number | null>(null);
  const [vb, setVb] = useState(FULL);

  const vbRef = useRef(FULL);
  const animRef = useRef<number>(0);
  const ptsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const movedRef = useRef(0);
  const pinch0Ref = useRef<{
    d: number;
    vb: typeof FULL;
    c: [number, number];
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

  const clampVB = useCallback((v: typeof FULL) => {
    const w = Math.min(FULL.w, Math.max(110, v.w));
    const hh = (w * FULL.h) / FULL.w;
    return {
      w,
      h: hh,
      x: Math.min(FULL.w - w, Math.max(0, v.x)),
      y: Math.min(FULL.h - hh, Math.max(0, v.y)),
    };
  }, []);

  const updateVB = useCallback(
    (next: typeof FULL) => {
      const clamped = clampVB(next);
      vbRef.current = clamped;
      setVb(clamped);
    },
    [clampVB]
  );

  const goTo = useCallback(
    (target: typeof FULL, ms = 650) => {
      const t = clampVB(target);
      cancelAnimationFrame(animRef.current);
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduce) {
        updateVB(t);
        return;
      }
      const a = { ...vbRef.current };
      const t0 = performance.now();
      const ease = (x: number) =>
        x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      const step = (now: number) => {
        const q = Math.min(1, (now - t0) / ms);
        const e = ease(q);
        updateVB({
          x: a.x + (t.x - a.x) * e,
          y: a.y + (t.y - a.y) * e,
          w: a.w + (t.w - a.w) * e,
          h: a.h + (t.h - a.h) * e,
        });
        if (q < 1) animRef.current = requestAnimationFrame(step);
      };
      animRef.current = requestAnimationFrame(step);
    },
    [clampVB, updateVB]
  );

  const zoomAt = useCallback(
    (f: number, cx: number, cy: number) => {
      const cur = vbRef.current;
      const w = cur.w * f;
      const hh = cur.h * f;
      return clampVB({
        x: cx - (cx - cur.x) * f,
        y: cy - (cy - cur.y) * f,
        w,
        h: hh,
      });
    },
    [clampVB]
  );

  const around = useCallback((ps: typeof pinned, pad = 0.18) => {
    if (!ps.length) return FULL;
    const xs = ps.map((p) => p.xy![0]);
    const ys = ps.map((p) => p.xy![1]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    let w = Math.max(x1 - x0, 180),
      hh = Math.max(y1 - y0, 180);
    const ar = FULL.w / FULL.h;
    if (w / hh > ar) hh = w / ar;
    else w = hh * ar;
    w *= 1 + pad * 2;
    hh *= 1 + pad * 2;
    return {
      x: (x0 + x1) / 2 - w / 2,
      y: (y0 + y1) / 2 - hh / 2,
      w,
      h: hh,
    };
  }, []);

  const [svgWidth, setSvgWidth] = useState(800);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const updateW = () => setSvgWidth(svg.getBoundingClientRect().width || 800);
    updateW();
    const ro = new ResizeObserver(updateW);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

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

  const pxPerUnit = svgWidth / vb.w || 1;
  const sm = svgWidth < 520 ? 0.72 : 1;
  const lf = svgWidth < 520 ? 0.9 : 1;
  const patSize = Math.max(12 / pxPerUnit, 6);

  const activePlant =
    hovIdx !== null
      ? indexed[hovIdx]
      : selIdx !== null
        ? indexed[selIdx]
        : null;

  const [tipPos, setTipPos] = useState<{
    left: number;
    top: number;
    on: boolean;
  }>({ left: 0, top: 0, on: false });

  useEffect(() => {
    const svg = svgRef.current;
    const map = mapRef.current;
    const tip = tipRef.current;
    if (!activePlant || !activePlant.xy || !svg || !map || !tip) {
      setTipPos((p) => (p.on ? { ...p, on: false } : p));
      return;
    }
    const r = svg.getBoundingClientRect();
    const m = map.getBoundingClientRect();
    const k = r.width / vb.w;
    const sx = (activePlant.xy[0] - vb.x) * k + (r.left - m.left);
    const sy = (activePlant.xy[1] - vb.y) * k + (r.top - m.top);
    if (sx < 0 || sy < 0 || sx > m.width || sy > m.height) {
      setTipPos((p) => (p.on ? { ...p, on: false } : p));
      return;
    }
    const tw = tip.offsetWidth || 240;
    const th = tip.offsetHeight || 120;
    let x = sx + 18;
    let y = sy - th / 2;
    if (x + tw > m.width - 8) x = sx - 18 - tw;
    if (x < 8) x = 8;
    y = Math.max(8, Math.min(m.height - th - 8, y));
    setTipPos({ left: x, top: y, on: true });
  }, [activePlant, vb]);

  const selectPlant = (idx: number | null, zoom = false) => {
    setSelIdx(idx);
    if (idx === null) {
      setHovIdx(null);
      return;
    }
    const p = indexed[idx];
    if (zoom && p.xy) {
      const w = Math.min(vbRef.current.w, 560);
      const hh = (w * FULL.h) / FULL.w;
      goTo({ x: p.xy[0] - w / 2, y: p.xy[1] - hh / 2, w, h: hh });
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

  const toUser = (cx: number, cy: number): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect();
    const cur = vbRef.current;
    return [
      cur.x + ((cx - r.left) / r.width) * cur.w,
      cur.y + ((cy - r.top) / r.height) * cur.h,
    ];
  };

  const sea = pj(71.9, 16.2);
  const bay = pj(81.45, 15.3);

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
          <div
            className="pmMap"
            id="pmMap"
            ref={mapRef}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              ptsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              movedRef.current = 0;
              cancelAnimationFrame(animRef.current);
              try {
                mapRef.current?.setPointerCapture(e.pointerId);
              } catch {}
              if (ptsRef.current.size === 2) {
                const [a, b] = [...ptsRef.current.values()];
                pinch0Ref.current = {
                  d: Math.hypot(a.x - b.x, a.y - b.y),
                  vb: { ...vbRef.current },
                  c: toUser((a.x + b.x) / 2, (a.y + b.y) / 2),
                };
              }
            }}
            onPointerMove={(e) => {
              if (!ptsRef.current.has(e.pointerId)) return;
              const prev = ptsRef.current.get(e.pointerId)!;
              const cur = { x: e.clientX, y: e.clientY };
              ptsRef.current.set(e.pointerId, cur);
              if (ptsRef.current.size === 2 && pinch0Ref.current) {
                const [a, b] = [...ptsRef.current.values()];
                const d = Math.hypot(a.x - b.x, a.y - b.y);
                if (d > 0) {
                  const f = pinch0Ref.current.d / d;
                  const c = pinch0Ref.current.c;
                  updateVB({
                    x: c[0] - (c[0] - pinch0Ref.current.vb.x) * f,
                    y: c[1] - (c[1] - pinch0Ref.current.vb.y) * f,
                    w: pinch0Ref.current.vb.w * f,
                    h: pinch0Ref.current.vb.h * f,
                  });
                }
                movedRef.current = 9;
                return;
              }
              const dx = cur.x - prev.x;
              const dy = cur.y - prev.y;
              movedRef.current += Math.abs(dx) + Math.abs(dy);
              if (movedRef.current > 4) {
                mapRef.current?.classList.add("drag");
                updateVB({
                  ...vbRef.current,
                  x: vbRef.current.x - dx / pxPerUnit,
                  y: vbRef.current.y - dy / pxPerUnit,
                });
              }
            }}
            onPointerUp={(e) => {
              ptsRef.current.delete(e.pointerId);
              if (ptsRef.current.size < 2) pinch0Ref.current = null;
              if (!ptsRef.current.size) mapRef.current?.classList.remove("drag");
            }}
            onPointerCancel={(e) => {
              ptsRef.current.delete(e.pointerId);
              if (ptsRef.current.size < 2) pinch0Ref.current = null;
              if (!ptsRef.current.size) mapRef.current?.classList.remove("drag");
            }}
            onClick={(e) => {
              if (movedRef.current > 6) return;
              if (
                !(e.target as HTMLElement).closest(".pmPin,button") &&
                selIdx !== null
              ) {
                selectPlant(null);
              }
            }}
          >
            <svg
              ref={svgRef}
              id="pmSvg"
              role="img"
              aria-label="Map of central and western India with plant locations"
              viewBox={`${r1(vb.x)} ${r1(vb.y)} ${r1(vb.w)} ${r1(vb.h)}`}
              onDoubleClick={(e) => {
                const c = toUser(e.clientX, e.clientY);
                goTo(zoomAt(0.55, c[0], c[1]), 350);
              }}
            >
              <defs>
                <pattern
                  id="pmDot"
                  width={patSize.toFixed(3)}
                  height={patSize.toFixed(3)}
                  patternUnits="userSpaceOnUse"
                >
                  <circle
                    cx={(patSize / 2).toFixed(3)}
                    cy={(patSize / 2).toFixed(3)}
                    r={(0.9 / pxPerUnit).toFixed(3)}
                    fill="#9fb3a8"
                    opacity=".55"
                  />
                </pattern>
                <clipPath id="pmClip">
                  <path d={LAND} />
                </clipPath>
                <linearGradient id="pmFx" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity="0" />
                  <stop offset=".07" stopColor="#fff" />
                  <stop offset=".93" stopColor="#fff" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="pmFy" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity="0" />
                  <stop offset=".07" stopColor="#fff" />
                  <stop offset=".94" stopColor="#fff" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
                <mask
                  id="pmMx"
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={r1(W)}
                  height={r1(H)}
                >
                  <rect width={r1(W)} height={r1(H)} fill="url(#pmFx)" />
                </mask>
                <mask
                  id="pmMy"
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={r1(W)}
                  height={r1(H)}
                >
                  <rect width={r1(W)} height={r1(H)} fill="url(#pmFy)" />
                </mask>
              </defs>
              <g mask="url(#pmMx)">
                <g mask="url(#pmMy)">
                  <path className="pmLand" d={LAND} />
                  <rect
                    className="pmDots"
                    x="0"
                    y="0"
                    width={r1(W)}
                    height={r1(H)}
                    clipPath="url(#pmClip)"
                  />
                </g>
              </g>
              <text
                className="pmSea"
                x={r1(sea[0])}
                y={r1(sea[1])}
                fontSize={(12 * lf) / pxPerUnit}
              >
                ARABIAN SEA
              </text>
              <text
                className="pmSea"
                x={r1(bay[0])}
                y={r1(bay[1])}
                fontSize={(12 * lf) / pxPerUnit}
                textAnchor="middle"
              >
                BAY OF BENGAL
              </text>
              {LBL.map(([name, lon, lat]) => {
                const p = pj(lon, lat);
                return (
                  <text
                    key={name}
                    className="pmState"
                    data-m={/UTTAR|CHHATT/.test(name) ? "0" : undefined}
                    x={r1(p[0])}
                    y={r1(p[1])}
                    fontSize={(10.5 * lf) / pxPerUnit}
                  >
                    {name}
                  </text>
                );
              })}
              {CITY.map(([name, lon, lat, left]) => {
                const p = pj(lon, lat);
                const dir = left ? -1 : 1;
                return (
                  <g key={name} className="pmCity">
                    <circle
                      cx={r1(p[0])}
                      cy={r1(p[1])}
                      r={2.6 / pxPerUnit}
                    />
                    <text
                      x={r1(p[0] + (dir * 6) / pxPerUnit)}
                      y={r1(p[1] + 4 / pxPerUnit)}
                      fontSize={(11.5 * lf) / pxPerUnit}
                      textAnchor={left ? "end" : "start"}
                    >
                      {name}
                    </text>
                  </g>
                );
              })}
              <g id="pmPins">
                {pinned.map((p, k) => {
                  const R = ((4.5 + Math.sqrt(p.t) * 1.9) * sm) / pxPerUnit;
                  const cx = r1(p.xy![0] * 10) / 10;
                  const cy = r1(p.xy![1] * 10) / 10;
                  const isVis = vis(p);
                  const isSel = selIdx === p.i;
                  return (
                    <g
                      key={p.n}
                      className={`pmPin ${p.s}${p.own ? " own" : ""}${
                        !isVis ? " off" : ""
                      }${isSel ? " sel" : ""}`}
                      tabIndex={0}
                      role="button"
                      aria-label={`${p.n}, ${p.t} tonnes a day, ${
                        p.s === "c" ? "commissioned" : "under construction"
                      }${p.loc ? ", " + p.loc : ""}`}
                      onPointerOver={() => setHovIdx(p.i)}
                      onPointerOut={() => setHovIdx(null)}
                      onClick={() => {
                        if (movedRef.current > 6) return;
                        selectPlant(selIdx === p.i ? null : p.i);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectPlant(p.i, true);
                        }
                      }}
                    >
                      <g
                        className="g"
                        style={{
                          transitionDelay: `${(0.15 + k * 0.05).toFixed(2)}s`,
                        }}
                      >
                        <circle className="halo" cx={cx} cy={cy} r={R} />
                        <circle
                          className="ring"
                          cx={cx}
                          cy={cy}
                          r={p.own ? R + 4 / pxPerUnit : 0}
                          strokeWidth={(1.4 / pxPerUnit).toFixed(3)}
                        />
                        <circle
                          className="ring2"
                          cx={cx}
                          cy={cy}
                          r={R + (p.own ? 7 : 4) / pxPerUnit}
                          strokeWidth={(1.6 / pxPerUnit).toFixed(3)}
                        />
                        <circle
                          className="dot"
                          cx={cx}
                          cy={cy}
                          r={R}
                          strokeWidth={(
                            (p.s === "c" ? 1.6 : 2.6) / pxPerUnit
                          ).toFixed(3)}
                        />
                        <circle
                          className="core"
                          cx={cx}
                          cy={cy}
                          r={p.s === "u" ? R * 0.34 : R * 0.3}
                        />
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>

            <div className="pmPre" id="pmPre">
              <button type="button" onClick={() => goTo(FULL)}>
                All plants
              </button>
              <button
                type="button"
                onClick={() =>
                  goTo(around(pinned.filter((p) => stateOf(p) === "Maharashtra")))
                }
              >
                Maharashtra
              </button>
              <button
                type="button"
                onClick={() =>
                  goTo(
                    around(
                      pinned.filter((p) =>
                        ["Telangana", "Karnataka", "Andhra Pradesh"].includes(
                          stateOf(p)
                        )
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
                  goTo(
                    zoomAt(
                      0.6,
                      vbRef.current.x + vbRef.current.w / 2,
                      vbRef.current.y + vbRef.current.h / 2
                    ),
                    350
                  )
                }
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  goTo(
                    zoomAt(
                      1 / 0.6,
                      vbRef.current.x + vbRef.current.w / 2,
                      vbRef.current.y + vbRef.current.h / 2
                    ),
                    350
                  )
                }
              >
                &minus;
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
              ref={tipRef}
              className={`pmTip${tipPos.on ? " on" : ""}`}
              id="pmTip"
              role="status"
              aria-live="polite"
              style={{ left: `${tipPos.left}px`, top: `${tipPos.top}px` }}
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
