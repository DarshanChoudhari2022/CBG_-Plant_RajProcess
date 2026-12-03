"use client";

import { useState } from "react";

interface TechItem {
  i: keyof typeof ICONS;
  c: string;
  n: string;
  tag: string;
  say: string;
  more: string;
}

const ICONS = {
  dig: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M8 20v18a3 3 0 0 0 3 3h26a3 3 0 0 0 3-3V20" />
      <path d="M6 20c4-8 32-8 36 0" />
      <path d="M24 12v22M18 30h12M19 24h10" />
      <circle cx="14" cy="34" r="2" />
      <circle cx="34" cy="34" r="2" />
    </svg>
  ),
  bug: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="14" y="6" width="20" height="36" rx="4" />
      <path d="M14 16h20M14 26h20" />
      <circle cx="20" cy="21" r="1.6" />
      <circle cx="28" cy="31" r="1.6" />
      <circle cx="26" cy="11" r="1.6" />
    </svg>
  ),
  wat: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="15" y="4" width="18" height="40" rx="3" />
      <path d="M24 12c-3 4-3 6 0 8 3-2 3-4 0-8zM20 30h8M20 35h8" />
      <path d="M33 10h8M7 38h8" />
    </svg>
  ),
  mem: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="6" y="16" width="36" height="16" rx="8" />
      <path d="M14 20v8M20 20v8M26 20v8M32 20v8" />
      <path d="M42 24h4M2 24h4" />
    </svg>
  ),
  psa: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="8" y="8" width="12" height="32" rx="6" />
      <rect x="28" y="8" width="12" height="32" rx="6" />
      <path d="M20 16h8M20 32h8" />
    </svg>
  ),
  gc: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="6" y="8" width="36" height="24" rx="3" />
      <path d="M10 26l7-8 6 5 7-9 8 7" />
      <path d="M18 40h12M24 32v8" />
    </svg>
  ),
  cmp: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M4 34h28V20H4zM32 26h8l4 4v4h-12" />
      <circle cx="12" cy="37" r="3" />
      <circle cx="36" cy="37" r="3" />
      <path d="M8 20v14M14 20v14M20 20v14M26 20v14" />
    </svg>
  ),
  pre: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M8 10h20l-6 12H14z" />
      <path d="M18 22v6" />
      <rect x="8" y="28" width="20" height="8" rx="2" />
      <path d="M28 32h12l4 6" />
      <circle cx="13" cy="32" r="1.5" />
      <circle cx="23" cy="32" r="1.5" />
    </svg>
  ),
  crop: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M6 42h36" />
      <path d="M12 42V22M12 30c-4-2-6-6-6-10 4 1 6 4 6 8M12 26c3-3 7-4 9-3-1 4-5 6-9 6" />
      <path d="M30 42V16M30 24c-4-2-7-7-7-11 5 1 7 5 7 9M30 22c3-4 8-5 10-4-1 5-6 7-10 7" />
    </svg>
  ),
  pfr: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <rect x="4" y="16" width="40" height="18" rx="9" />
      <path d="M8 25h32" />
      <path d="M14 21v8M22 21v8M30 21v8" />
      <path d="M10 34v6M38 34v6" />
    </svg>
  ),
  hold: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M6 36h36" />
      <path d="M8 36c0-12 7-20 16-20s16 8 16 20" />
      <path d="M14 36c0-8 4-14 10-14s10 6 10 14" />
      <path d="M24 16v-6" />
    </svg>
  ),
  fer: (
    <svg
      className="ic"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M24 42V22" />
      <path d="M24 26c-8 0-12-6-12-12 8 0 12 6 12 12zM24 22c0-7 5-12 12-12 0 7-5 12-12 12z" />
      <path d="M10 42h28" />
    </svg>
  ),
} as const;

const TECH_ITEMS: TechItem[] = [
  {
    i: "pre",
    c: "var(--feed)",
    n: "Feedstock pretreatment",
    tag: "Feed preparation",
    say: "Every feedstock is prepared before it goes in: chopped, ground and mixed into an even slurry.",
    more: "Napier grinders, paddy straw shredding and hammer milling with soaking in recycled digestate, and press mud handling with hopper, screw feeder and conveyors into the mixing tanks.",
  },
  {
    i: "crop",
    c: "var(--napier)",
    n: "Napier energy crop support",
    tag: "Raj Farm know-how",
    say: "We help you grow your own feedstock: Napier grass, harvested every 60 days.",
    more: "Elite Napier planting material, paired-row planting, cultivation and harvesting support, silage making and feedstock quality monitoring.",
  },
  {
    i: "dig",
    c: "var(--napier)",
    n: "Patented CSTR digester",
    tag: "Patented",
    say: "The plant’s stomach. Bacteria in a big warm tank eat the feedstock and give off biogas.",
    more: "Our patented design uses one central agitator plus four submersible mixers, so nothing settles at the bottom and gas output stays steady.",
  },
  {
    i: "pfr",
    c: "var(--napier)",
    n: "Plug flow digester (PFR)",
    tag: "Dry digestion",
    say: "For dry, fibrous feed. The material moves slowly through a long horizontal digester, so far less water is needed.",
    more: "Suited to high-solids feed such as paddy straw, Napier and other agri residues. The feed is pushed along the digester in order, so each batch gets its full digestion time.",
  },
  {
    i: "hold",
    c: "var(--methane)",
    n: "Gas holders",
    tag: "Biogas storage",
    say: "A gas holder stores the biogas between the digesters and the cleaning section.",
    more: "It evens out the flow, so the gas cleaning and compression run steadily even when gas production goes up and down during the day.",
  },
  {
    i: "bug",
    c: "var(--sulfur)",
    n: "Biochemical scrubber",
    tag: "Patented",
    say: "Takes out the rotten-egg gas. Friendly bacteria remove hydrogen sulphide (H2S).",
    more: "H2S smells bad and eats away at engines and pipes. Our patented biochemical (redox) scrubber strips it out first, before the gas is cleaned further.",
  },
  {
    i: "wat",
    c: "var(--methane)",
    n: "METHASCRUB™",
    tag: "Chilled-water scrubbing",
    say: "Cold water washes CO2 out of the gas, leaving almost pure methane.",
    more: "Methane hardly dissolves in water, but CO2 does, and cold water holds more of it than warm water. So chilled water washes the CO2 away and the methane passes through.",
  },
  {
    i: "mem",
    c: "var(--methane)",
    n: "METHARANE™",
    tag: "Membrane upgrading",
    say: "A filter of very fine fibres lets CO2 slip through and keeps the methane.",
    more: "A compact, dry route with no washing water. Offered as an option where it suits the site better than water scrubbing.",
  },
  {
    i: "psa",
    c: "var(--methane)",
    n: "PSA and VPSA",
    tag: "Upgrading option",
    say: "Beds of special granules grab CO2 under pressure, then let it go.",
    more: "Pressure swing adsorption (PSA) and its vacuum version (VPSA) are other upgrading routes we offer. We pick the route that fits the gas volume, power cost and site.",
  },
  {
    i: "gc",
    c: "var(--ink)",
    n: "Quality check and auto cut-off",
    tag: "GOBARdhan compliant",
    say: "An online gas analyser checks the gas round the clock. Below 95% methane, a valve shuts automatically.",
    more: "The online gas chromatograph reports to a SCADA control room. The automatic shut-off valve sits before the compressor, so only fuel-grade gas is filled.",
  },
  {
    i: "cmp",
    c: "var(--methane)",
    n: "Compression and cascades",
    tag: "250 bar",
    say: "The clean gas is squeezed to 250 bar and filled into cascades fixed on trucks.",
    more: "The truck carries the cascades to the fuel station, where the gas is unloaded and sold as CBG, just like CNG.",
  },
  {
    i: "fer",
    c: "var(--soil)",
    n: "Fertiliser from leftovers",
    tag: "FOM · LFOM",
    say: "What is left after digestion becomes solid FOM and liquid LFOM. Part of the LFOM goes back to the mixing tanks; the rest becomes our Haritvam range.",
    more: "Drying, granulation, bagging and bottling, plus help with fertiliser registration (FCO), testing and labelling.",
  },
];

export function TechSection() {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const toggle = (idx: number) => {
    setExpanded((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <section
      className="block"
      id="tech"
      aria-label="Raj Process CBG technologies"
    >
      <div className="wrap">
        <div className="secHead">
          <h2>What&#x2019;s inside our plants</h2>
          <p>
            Twelve technologies, from feedstock preparation to fuel-grade gas
            and fertiliser. Tap any card for a closer look.
          </p>
        </div>
        <div className="tk">
          {TECH_ITEMS.map((t, k) => {
            const isOpen = !!expanded[k];
            return (
              <button
                key={t.n}
                type="button"
                className="tkC"
                style={{ "--tc": t.c } as React.CSSProperties}
                aria-expanded={isOpen}
                onClick={() => toggle(k)}
              >
                <span style={{ color: t.c }}>{ICONS[t.i]}</span>
                <span className="n">{String(k + 1).padStart(2, "0")}</span>
                <h3>{t.n}</h3>
                <span className="tag">{t.tag}</span>
                <p className="say">{t.say}</p>
                <p className="more">{t.more}</p>
                <span className="tg">{isOpen ? "Close details −" : "Read details +"}</span>
              </button>
            );
          })}
        </div>
        <div className="tkBeyond">
          <span className="lab">Beyond CBG</span>
          <a
            href="https://www.rajprocess.com/distillery-plant"
            target="_blank"
            rel="noopener noreferrer"
          >
            Distillery &amp; ethanol plants &#x2197;
          </a>
          <a
            href="https://www.rajprocess.com/2g-ethanol-plant"
            target="_blank"
            rel="noopener noreferrer"
          >
            2G ethanol &#x2197;
          </a>
          <a
            href="https://www.rajprocess.com/hydrogen-plant"
            target="_blank"
            rel="noopener noreferrer"
          >
            Hydrogen &#x2197;
          </a>
          <a
            href="https://www.rajprocess.com/carbon-capture-utilization"
            target="_blank"
            rel="noopener noreferrer"
          >
            Carbon capture (CCU) &#x2197;
          </a>
          <a
            href="https://www.rajprocess.com/zero-liquid-discharge-plant-manufacturers-in-india"
            target="_blank"
            rel="noopener noreferrer"
          >
            Zero liquid discharge &#x2197;
          </a>
          <a
            href="https://www.rajprocess.com/spent-wash-dryer"
            target="_blank"
            rel="noopener noreferrer"
          >
            Spent wash dryer &#x2197;
          </a>
        </div>
      </div>
    </section>
  );
}
