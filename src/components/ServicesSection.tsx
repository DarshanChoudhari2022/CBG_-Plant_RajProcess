"use client";

import { useState } from "react";

const WA_SERVICES =
  "https://wa.me/918484949040?text=" +
  encodeURIComponent(
    "Hello Raj Process, I would like help with a CBG project (DPR / approvals)."
  );

const STAGES = [
  {
    t: "Plan",
    s: "Check the site and numbers",
    h: "Is CBG right for your site?",
    l: "Before anything is built, we check the land, the feedstock and the money, so you invest with clear eyes.",
    it: [
      [
        "Site survey",
        "Land, road, water, power, feedstock nearby and distance to the gas buyer (CGD).",
      ],
      [
        "Detailed Project Report (DPR)",
        "The full plan: plant size, cost, income and payback, ready for banks.",
      ],
      [
        "Feedstock planning",
        "Elite Napier planting material, cultivation, harvesting and silage support.",
      ],
      [
        "Company paperwork",
        "GST, Udyam (MSME), professional tax and corporate documentation.",
      ],
    ],
  },
  {
    t: "Approvals",
    s: "Permits, paperwork, finance",
    h: "We run the approvals for you",
    l: "The permits that slow most projects down. We prepare the files and follow them up.",
    it: [
      [
        "Pollution board consents",
        "Consent to Establish (CTE), Consent to Operate (CTO), Environmental Clearance (EC), hazardous waste and solid waste compliance.",
      ],
      [
        "Gas and safety approvals",
        "PESO, Fire NOC, Electrical Inspector, and Weights & Measures.",
      ],
      [
        "Water and power",
        "Groundwater NOC, water connection, electricity load sanction and transformer approval.",
      ],
      [
        "Bank finance and gas sale",
        "DPR for the bank, financial due diligence, LOI from the gas company (CGD) and tripartite agreement (TPA).",
      ],
    ],
  },
  {
    t: "Build",
    s: "Design, make, install",
    h: "One team from drawing to first gas",
    l: "We design the plant, make the equipment in our own factories, and put it up on your site.",
    it: [
      [
        "Design and engineering",
        "Process design sized for your feedstock and output.",
      ],
      [
        "Manufacturing",
        "Equipment made in our own five manufacturing units.",
      ],
      [
        "Installation and commissioning",
        "Erection on site, start-up and getting the plant to full output.",
      ],
      ["Training", "Your operators trained to run the plant safely."],
    ],
  },
  {
    t: "Run",
    s: "Operate and maintain",
    h: "We can run it with you",
    l: "A plant earns only when it runs well. We can take care of daily operation.",
    it: [
      [
        "Operation and maintenance",
        "Daily monitoring, methane purity tracking and breakdown support.",
      ],
      ["Trained manpower", "Operators and technicians for your plant."],
      [
        "Solar power",
        "Assessment, solar generation and energy monitoring to cut power bills.",
      ],
      [
        "Quality you can show",
        "Online gas analysis and SCADA records, ready for GOBARdhan reporting.",
      ],
    ],
  },
  {
    t: "Earn more",
    s: "Subsidies, fertiliser, carbon",
    h: "More income from the same plant",
    l: "Government support, fertiliser sales and carbon credits add to the gas income.",
    it: [
      [
        "Government schemes",
        "SATAT and GOBARdhan registration, MNRE incentives and Central Financial Assistance (CFA), and the Biomass Aggregation Machinery (BAM) scheme.",
      ],
      [
        "Fertiliser licences",
        "FCO registration, agriculture licence, product testing, packaging and label compliance.",
      ],
      [
        "Fertiliser buy-back",
        "Purchase, marketing and sales support for your FOM and LFOM.",
      ],
      ["Carbon credits", "Carbon registry registration and help selling credits."],
    ],
  },
];

export function ServicesSection() {
  const [cur, setCur] = useState(0);
  const stage = STAGES[cur];

  return (
    <section
      className="block"
      id="services"
      aria-label="Project services from idea to income"
    >
      <div className="wrap">
        <div className="secHead">
          <h2>From idea to income. We handle it all.</h2>
          <p>
            A CBG plant is more than steel and tanks. We also do the paperwork:
            DPR, CTE and every other approval, bank finance, subsidies and
            fertiliser licences. Pick a stage to see what we take off your
            plate.
          </p>
        </div>
        <div className="jy">
          <div className="jyTabs" role="tablist" id="jyTabs">
            {STAGES.map((x, i) => (
              <button
                key={x.t}
                type="button"
                role="tab"
                aria-selected={i === cur}
                onClick={() => setCur(i)}
              >
                <span className="no">0{i + 1}</span>
                <span className="t">{x.t}</span>
                <span className="s">{x.s}</span>
              </button>
            ))}
          </div>
          <div className="jyBar">
            <i
              id="jyBar"
              style={{ width: `${((cur + 1) / STAGES.length) * 100}%` }}
            />
          </div>
          <div className="jyPane" id="jyPane" role="tabpanel">
            <div>
              <h3>{stage.h}</h3>
              <p className="lead">{stage.l}</p>
              <div className="jyNav">
                <button
                  type="button"
                  disabled={cur === 0}
                  onClick={() => setCur((c) => Math.max(0, c - 1))}
                >
                  &larr; Back
                </button>
                <button
                  type="button"
                  disabled={cur === STAGES.length - 1}
                  onClick={() =>
                    setCur((c) => Math.min(STAGES.length - 1, c + 1))
                  }
                >
                  Next stage &rarr;
                </button>
              </div>
              <div className="jyCta">
                <a
                  className="wa2"
                  href={WA_SERVICES}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ask us on WhatsApp
                </a>
              </div>
            </div>
            <div className="jyList">
              {stage.it.map(([title, desc], k) => (
                <div
                  key={`${cur}-${title}`}
                  className="jyItem"
                  style={{ animationDelay: `${k * 70}ms` }}
                >
                  <b>{title}</b>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
