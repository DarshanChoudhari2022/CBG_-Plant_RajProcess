"use client";

import { useState } from "react";

const FEEDS: [string, number, number][] = [
  ["Paddy straw", 10, 10],
  ["Agri waste", 20, 25],
  ["Napier grass", 23, 23],
  ["Press mud", 25, 25],
  ["Municipal solid waste", 25, 30],
  ["Cow dung", 60, 60],
];

// One shared formatter: toLocaleString() rebuilds locale data on every call.
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const fmt = (n: number) => inr.format(Math.round(n));

function nice(max: number) {
  const raw = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

export function FeedstockPlanner() {
  const [tpd, setTpd] = useState(12);
  const [boxVal, setBoxVal] = useState("12");
  const [bad, setBad] = useState(false);
  const [sel, setSel] = useState(2);

  const step = nice(tpd * 70);
  const max = step * 4;
  const activeFeed = FEEDS[sel];

  const handleSlider = (val: number) => {
    setTpd(val);
    setBoxVal(String(Math.round(val * 100) / 100));
    setBad(false);
  };

  const handleBox = (raw: string) => {
    setBoxVal(raw);
    const v = parseFloat(raw);
    if (!Number.isFinite(v) || v < 0.5 || v > 500) {
      setBad(true);
      return;
    }
    setBad(false);
    setTpd(v);
  };

  const handleBlur = () => {
    const v = parseFloat(boxVal);
    if (!Number.isFinite(v) || v < 0.5 || v > 500) {
      const clamped = Number.isFinite(v)
        ? Math.min(500, Math.max(0.5, v))
        : tpd;
      setTpd(clamped);
      setBoxVal(String(Math.round(clamped * 100) / 100));
      setBad(false);
    }
  };

  return (
    <section className="block" id="planner">
      <div className="wrap">
        <div className="secHead">
          <h2>Feedstock requirement calculator</h2>
          <p>
            Select a feedstock and enter your planned CBG output. The calculator
            shows the daily feedstock quantity your plant will need, based on
            Raj Process design ratios for each feedstock.
          </p>
        </div>
        <div className="planner">
          <div className="ctrl">
            <label htmlFor="tpd">CBG output</label>
            <div className="tpd">
              <input
                type="number"
                className={`numIn big${bad ? " bad" : ""}`}
                id="tpdV"
                value={boxVal}
                min={0.5}
                max={500}
                step="any"
                inputMode="decimal"
                aria-label="Type CBG output in TPD"
                onChange={(e) => handleBox(e.target.value)}
                onBlur={handleBlur}
              />
              <small>TPD</small>
            </div>
            <p className="numHint">
              Drag the slider or type the exact capacity.
            </p>
            <input
              type="range"
              id="tpd"
              min={1}
              max={50}
              step={1}
              value={Math.min(50, Math.max(1, tpd))}
              aria-label="CBG output in tonnes per day"
              onChange={(e) => handleSlider(Number(e.target.value))}
            />
            <div className="result">
              <div className="big" id="resV">
                {activeFeed[1] === activeFeed[2]
                  ? `${fmt(tpd * activeFeed[1])} t`
                  : `${fmt(tpd * activeFeed[1])}–${fmt(tpd * activeFeed[2])} t`}
              </div>
              <p id="resK">
                of {activeFeed[0].toLowerCase()} every day for {tpd} TPD of CBG
              </p>
            </div>
          </div>
          <div className="chart">
            <div className="rows" id="rows">
              {FEEDS.map(([name, a, b], i) => (
                <button
                  key={name}
                  type="button"
                  className="row"
                  aria-pressed={i === sel}
                  onClick={() => setSel(i)}
                >
                  <span className="n">{name}</span>
                  <span className="bar">
                    <b
                      style={{
                        left: `${((tpd * a) / max) * 100}%`,
                        width: `${Math.max(0.6, ((tpd * (b - a)) / max) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="t">
                    {a === b
                      ? `${fmt(tpd * a)} t`
                      : `${fmt(tpd * a)}–${fmt(tpd * b)} t`}
                  </span>
                </button>
              ))}
            </div>
            <div className="axis">
              <span />
              <div className="ticks" id="ticks">
                {[0, 1, 2, 3, 4].map((k) => (
                  <span key={k}>{fmt(step * k)}</span>
                ))}
              </div>
              <span />
            </div>
            <div className="src">
              Tonnes of feedstock per day = CBG TPD &times; kg feedstock per kg
              CBG. Ratios are Raj Process figures. Indicative only; real figures
              depend on lab analysis of your feedstock.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
