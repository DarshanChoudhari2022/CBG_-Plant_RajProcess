"use client";

import { useState } from "react";

const KG = 23;
const HA = 2.47105;
const HOLD = 2;
// One shared formatter: toLocaleString() rebuilds locale data on every call.
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const n0 = (v: number) => inr.format(Math.round(v));

function useSyncedInput(initial: number, min: number, max: number) {
  const [val, setVal] = useState(initial);
  const [box, setBox] = useState(String(initial));
  const [bad, setBad] = useState(false);

  const onSlider = (v: number) => {
    setVal(v);
    setBox(String(Math.round(v * 100) / 100));
    setBad(false);
  };

  const onBox = (raw: string) => {
    setBox(raw);
    const num = parseFloat(raw);
    if (!Number.isFinite(num) || num < min || num > max) {
      setBad(true);
      return;
    }
    setBad(false);
    setVal(num);
  };

  const onBlur = () => {
    const num = parseFloat(box);
    if (!Number.isFinite(num) || num < min || num > max) {
      const clamped = Number.isFinite(num)
        ? Math.min(max, Math.max(min, num))
        : val;
      setVal(clamped);
      setBox(String(Math.round(clamped * 100) / 100));
      setBad(false);
    }
  };

  return { val, box, bad, onSlider, onBox, onBlur };
}

export function LandCalculator() {
  const t = useSyncedInput(12, 0.5, 500);
  const s = useSyncedInput(100, 1, 100);
  const y = useSyncedInput(100, 10, 400);
  const [days, setDays] = useState(360);

  const sh = s.val / 100;
  const cbg = t.val * sh;
  const day = cbg * KG;
  const yr = day * days;
  const ac = yr / y.val;

  const unit =
    [1, 2, 5, 10, 20, 25, 50, 100].find((u) => ac / u <= 220) || 200;
  const full = Math.floor(ac / unit);
  const part = ac / unit - full;
  const want = full + (part > 0.05 ? 1 : 0);

  return (
    <section
      className="block"
      id="land"
      aria-label="Napier grass land calculator"
      style={{ paddingTop: 0 }}
    >
      <div className="wrap">
        <div className="secHead">
          <h2>Napier land requirement calculator</h2>
          <p>
            Planning a Napier-based plant? Drag the sliders or type exact
            figures in the boxes to see how many acres of Napier you need to
            grow, and how many farmers that could involve.
          </p>
        </div>
        <div className="lc">
          <div className="lcCtl">
            <div className="lcF">
              <label htmlFor="lcT">
                CBG output{" "}
                <b>
                  <input
                    type="number"
                    className={`numIn${t.bad ? " bad" : ""}`}
                    id="lcTv"
                    value={t.box}
                    min={0.5}
                    max={500}
                    step="any"
                    inputMode="decimal"
                    aria-label="Type CBG output in TPD"
                    onChange={(e) => t.onBox(e.target.value)}
                    onBlur={t.onBlur}
                  />
                  <small>TPD</small>
                </b>
              </label>
              <input
                type="range"
                id="lcT"
                min={1}
                max={50}
                step={1}
                value={Math.min(50, Math.max(1, t.val))}
                onChange={(e) => t.onSlider(Number(e.target.value))}
              />
            </div>

            <div className="lcF">
              <label htmlFor="lcS">
                Napier in the feed{" "}
                <b>
                  <input
                    type="number"
                    className={`numIn${s.bad ? " bad" : ""}`}
                    id="lcSv"
                    value={s.box}
                    min={1}
                    max={100}
                    step="any"
                    inputMode="decimal"
                    aria-label="Type Napier share of feed in percent"
                    onChange={(e) => s.onBox(e.target.value)}
                    onBlur={s.onBlur}
                  />
                  <small>%</small>
                </b>
              </label>
              <input
                type="range"
                id="lcS"
                min={10}
                max={100}
                step={5}
                value={Math.min(100, Math.max(10, s.val))}
                onChange={(e) => s.onSlider(Number(e.target.value))}
              />
              <p className="hint">The rest can be press mud, straw or dung.</p>
            </div>

            <div className="lcF">
              <label htmlFor="lcY">
                Napier yield per acre{" "}
                <b>
                  <input
                    type="number"
                    className={`numIn${y.bad ? " bad" : ""}`}
                    id="lcYv"
                    value={y.box}
                    min={10}
                    max={400}
                    step="any"
                    inputMode="decimal"
                    aria-label="Type Napier yield in tonnes per acre per year"
                    onChange={(e) => y.onBox(e.target.value)}
                    onBlur={y.onBlur}
                  />
                  <small>t/yr</small>
                </b>
              </label>
              <input
                type="range"
                id="lcY"
                min={40}
                max={220}
                step={5}
                value={Math.min(220, Math.max(40, y.val))}
                onChange={(e) => y.onSlider(Number(e.target.value))}
              />
              <p className="hint">
                Fresh (green) Napier per acre per year. Use your own farm figure
                if you have one.
              </p>
            </div>

            <div className="lcF">
              <label>Plant runs</label>
              <div
                className="lcDays"
                id="lcD"
                role="group"
                aria-label="Operating days per year"
              >
                {[330, 350, 360].map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                  >
                    {d} days
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lcOut" aria-live="polite">
            <div className="lcBig">
              <span className="v" id="lcA">
                {n0(ac)}
              </span>
              <span className="u">acres of Napier</span>
              <span className="s" id="lcH">
                about {n0(ac / HA)} hectares, for {t.val} TPD of CBG with{" "}
                {Math.round(sh * 100)}% Napier
              </span>
            </div>
            <div className="lcRow">
              <div>
                <div className="v" id="lcDay">
                  {n0(day)} t
                </div>
                <div className="k">Napier a day</div>
              </div>
              <div>
                <div className="v" id="lcYr">
                  {n0(yr)} t
                </div>
                <div className="k">Napier a year</div>
              </div>
              <div>
                <div className="v" id="lcF">
                  {n0(ac / HOLD)}
                </div>
                <div className="k">Farmers at 2 acres each</div>
              </div>
              <div>
                <div className="v" id="lcC">
                  {Math.round(cbg * 10) / 10} TPD
                </div>
                <div className="k">CBG from Napier</div>
              </div>
            </div>
            <div className="lcField">
              <div className="lcKey">
                <i />
                <span id="lcKey">
                  Each square = {unit} acre{unit > 1 ? "s" : ""}
                </span>
              </div>
              <div className="lcGrid" id="lcG">
                {Array.from({ length: want }).map((_, i) => {
                  const isPartial = i === full && part > 0.05;
                  return (
                    <i
                      key={`${unit}-${i}`}
                      className={isPartial ? "p" : undefined}
                      style={
                        {
                          animationDelay: `${Math.min(i, 60) * 8}ms`,
                          ...(isPartial
                            ? { "--f": `${Math.round(part * 100)}%` }
                            : {}),
                        } as React.CSSProperties
                      }
                    />
                  );
                })}
              </div>
            </div>
            <p className="lcNote">
              Napier needed = CBG from Napier &times; 23 kg Napier per kg CBG
              (Raj Process figure) &times; days. Acres = Napier a year &divide;
              yield per acre. For reference, TNAU reports 375–400 t per hectare
              a year (about 150–160 t per acre) for its CO (CN) 4 hybrid; field
              yields are usually lower. Indicative only.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
