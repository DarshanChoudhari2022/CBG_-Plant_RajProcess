"use client";

import { useEffect, useRef, useState } from "react";

interface Product {
  n: string;
  what: string;
  acc: string;
  forms: string[] | null;
  sizes: string[];
}

const PRODUCTS: Product[] = [
  {
    n: "Bio Enrich",
    what: "Bio-enriched organic manure",
    acc: "#2f7d3e",
    forms: ["Powder", "Granule"],
    sizes: ["1 kg", "2 kg", "40 kg"],
  },
  {
    n: "PROM",
    what: "Phosphate rich organic manure",
    acc: "#b0661f",
    forms: ["Powder", "Granule"],
    sizes: ["1 kg", "2 kg", "40 kg"],
  },
  {
    n: "Bio Shakti",
    what: "Liquid",
    acc: "#1d7f86",
    forms: null,
    sizes: ["5 L"],
  },
  {
    n: "Gro Max",
    what: "Liquid fermented organic manure (LFOM)",
    acc: "#2a6fa8",
    forms: null,
    sizes: ["1 L"],
  },
];

function getPackArtwork(name: string, size: string, form: string) {
  if (name === "Bio Shakti") {
    return {
      type: "can" as const,
      f: "/images/haritvam/can-front.webp",
      b: "/images/haritvam/can-back.webp",
    };
  }
  if (name === "Gro Max") {
    return {
      type: "bottle" as const,
      f: "/images/haritvam/bot-front.webp",
      b: "/images/haritvam/bot-back.webp",
    };
  }
  const slugName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const slugSize = size.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const slugForm = form.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const pkg = size === "40 kg" ? "sack" : "pouch";
  return {
    type: "img" as const,
    f: `/images/haritvam/front-${slugName}-${slugSize}-${slugForm}.webp`,
    b: `/images/haritvam/back-${slugName}-${slugForm}-${pkg}.webp`,
  };
}

function CanSvg({ src, id }: { src?: string; id: string }) {
  return (
    <svg
      viewBox="0 0 200 240"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`cg${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#d5d8d1" />
          <stop offset=".16" stopColor="#f8f8f5" />
          <stop offset=".55" stopColor="#ebede7" />
          <stop offset=".88" stopColor="#d0d4cc" />
          <stop offset="1" stopColor="#b8bdb4" />
        </linearGradient>
        <linearGradient id={`lg${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".22" />
          <stop offset=".2" stopColor="#000" stopOpacity="0" />
          <stop offset=".8" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
        <clipPath id={`cc${id}`}>
          <rect x="38" y="100" width="124" height="100" rx="3" />
        </clipPath>
      </defs>
      <path
        fillRule="evenodd"
        d="M46 236 Q32 236 32 222 V78 Q32 60 50 58 H58 V24 Q58 12 70 12 H106 Q118 12 118 24 V58 H124 L127 42 H149 L152 58 Q168 62 168 78 V222 Q168 236 154 236 Z M72 34 H104 V56 H72 Z"
        fill={`url(#cg${id})`}
        stroke="#c3c7c0"
        strokeWidth="1.2"
      />
      <rect
        x="124"
        y="26"
        width="28"
        height="17"
        rx="2.5"
        fill="#f2f2ee"
        stroke="#c3c7c0"
      />
      <path
        d="M127 30 V40 M131 30 V40 M135 30 V40 M139 30 V40 M143 30 V40 M147 30 V40"
        stroke="#c3c7c0"
        strokeWidth="1"
      />
      <path
        d="M34 210 Q100 218 166 210"
        stroke="#d6d9d2"
        strokeWidth="2"
        fill="none"
      />
      <image
        href={src}
        x="38"
        y="100"
        width="124"
        height="100"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#cc${id})`}
      />
      <rect
        x="38"
        y="100"
        width="124"
        height="100"
        rx="3"
        fill={`url(#lg${id})`}
      />
    </svg>
  );
}

function BottleSvg({ src, id }: { src?: string; id: string }) {
  return (
    <svg
      viewBox="0 0 200 240"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bg${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#d5d8d1" />
          <stop offset=".2" stopColor="#fafaf7" />
          <stop offset=".6" stopColor="#ebede7" />
          <stop offset="1" stopColor="#c5c9c0" />
        </linearGradient>
        <linearGradient id={`bl${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".25" />
          <stop offset=".22" stopColor="#000" stopOpacity="0" />
          <stop offset=".78" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".25" />
        </linearGradient>
        <clipPath id={`bc${id}`}>
          <rect x="54" y="84" width="92" height="140" rx="3" />
        </clipPath>
      </defs>
      <path
        d="M86 36 H114 Q118 36 118 42 Q148 52 150 80 V222 Q150 236 136 236 H64 Q50 236 50 222 V80 Q52 52 82 42 Q82 36 86 36 Z"
        fill={`url(#bg${id})`}
        stroke="#c3c7c0"
        strokeWidth="1.2"
      />
      <rect x="81" y="4" width="38" height="28" rx="4" fill="#2e6b35" />
      <path
        d="M85 8 V28 M90 8 V28 M95 8 V28 M100 8 V28 M105 8 V28 M110 8 V28 M115 8 V28"
        stroke="#1d4923"
        strokeWidth="1.2"
      />
      <image
        href={src}
        x="54"
        y="84"
        width="92"
        height="140"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#bc${id})`}
      />
      <rect
        x="54"
        y="84"
        width="92"
        height="140"
        rx="3"
        fill={`url(#bl${id})`}
      />
    </svg>
  );
}

export function HaritvamSection() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [loadLabels, setLoadLabels] = useState(false);
  const [forms, setForms] = useState<Record<number, string>>({
    0: "Powder",
    1: "Powder",
  });
  const [sizes, setSizes] = useState<Record<number, string>>({
    0: "1 kg",
    1: "1 kg",
    2: "5 L",
    3: "1 L",
  });
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [buyMsg, setBuyMsg] = useState<Record<number | "all", boolean>>({
    all: false,
  });

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setLoadLabels(true));
      grid.querySelectorAll(".hvCard").forEach(card => card.classList.add("in"));
      return () => cancelAnimationFrame(frame);
    }
    const labels = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setLoadLabels(true);
        labels.disconnect();
      }
    }, { rootMargin: "450px 0px" });
    labels.observe(grid);
    const cards = Array.from(grid.querySelectorAll(".hvCard"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.2 }
    );
    cards.forEach((c) => io.observe(c));
    return () => { labels.disconnect(); io.disconnect(); };
  }, []);

  const waUrl = (item: string) =>
    `https://wa.me/918484949040?text=${encodeURIComponent(
      "Hello, I would like to buy " + item + "."
    )}`;

  return (
    <section
      className="block hv"
      id="haritvam"
      aria-label="Haritvam organic fertiliser range"
    >
      <div className="wrap">
        <div className="hvHead">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hvLogo"
            loading="lazy"
            src="/images/haritvam-logo.webp"
            alt="Haritvam — हरित्वम्"
            width={1024}
            height={611}
          />
          <div>
            <span className="hvBy">
              Made at our own Satara CBG plant &middot; Sold direct
            </span>
            <h2>
              From our own CBG plant: the organic fertiliser your soil needs.
            </h2>
            <p>
              The manure that comes out of our{" "}
              <b>Raj Clean Energy CBG plant in Satara</b> becomes{" "}
              <b>Haritvam</b>, our own range of solid and liquid organic
              fertilisers. Rich in organic carbon and beneficial microbes,
              FCO-compliant and packed at the plant.{" "}
              <b>
                Choose your pack and order directly for your farm, garden or
                nursery.
              </b>
            </p>
            <ul className="hvWhy">
              <li>100% organic, FCO-compliant</li>
              <li>Improves soil organic carbon</li>
              <li>Made from Napier &amp; press mud</li>
              <li>Small garden packs to 40 kg farm bags</li>
            </ul>
          </div>
        </div>

        <div className="hvGrid" id="hvGrid" ref={gridRef}>
          {PRODUCTS.map((p, i) => {
            const form = p.forms ? forms[i] || p.forms[0] : "Liquid";
            const size = sizes[i] || p.sizes[0];
            const art = getPackArtwork(p.n, size, form);
            const label = `${p.n} ${p.forms ? form + " " : ""}${size}`;
            const itemDesc = `Haritvam ${p.n}${
              p.forms ? ` (${form}, ${size})` : ` (${size})`
            }`;

            return (
              <article
                key={p.n}
                className="hvCard"
                style={
                  {
                    "--acc": p.acc,
                    transitionDelay: `${i * 0.12}s`,
                  } as React.CSSProperties
                }
              >
                <div className="hvStage">
                  <div
                    className={`hvPack${flipped[i] ? " flip" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${label} pack: tap to see back`}
                    onClick={() =>
                      setFlipped((prev) => ({ ...prev, [i]: !prev[i] }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setFlipped((prev) => ({ ...prev, [i]: !prev[i] }));
                      }
                    }}
                  >
                    <div className="face fr">
                      {art.type === "can" ? (
                        <CanSvg src={loadLabels ? art.f : undefined} id={`cf${i}`} />
                      ) : art.type === "bottle" ? (
                        <BottleSvg src={loadLabels ? art.f : undefined} id={`bf${i}`} />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img loading="lazy" decoding="async" src={art.f} alt={`${label} pack, front`} />
                      )}
                    </div>
                    <div className="face bk">
                      {art.type === "can" ? (
                        <CanSvg src={loadLabels ? art.b : undefined} id={`cb${i}`} />
                      ) : art.type === "bottle" ? (
                        <BottleSvg src={loadLabels ? art.b : undefined} id={`bb${i}`} />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img loading="lazy" decoding="async" src={art.b} alt={`${label} pack, back`} />
                      )}
                    </div>
                  </div>
                </div>
                <h3>{p.n}</h3>
                <p className="what">{p.what}</p>
                <div style={{ flex: "1 1 auto", marginBottom: "14px" }}>
                {p.forms && (
                  <div className="hvOpt" data-k="form">
                    <span className="lab">Form</span>
                    {p.forms.map((f) => (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={form === f}
                        onClick={() =>
                          setForms((prev) => ({ ...prev, [i]: f }))
                        }
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
                <div className="hvOpt" data-k="size">
                  <span className="lab">Pack size</span>
                  {p.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={size === s}
                      onClick={() => setSizes((prev) => ({ ...prev, [i]: s }))}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                </div>
                <button
                  type="button"
                  className="hvBuy"
                  style={{ marginTop: "auto" }}
                  onClick={() =>
                    setBuyMsg((prev) => ({ ...prev, [i]: true }))
                  }
                >
                  Buy {p.n}
                </button>
                {buyMsg[i] && (
                  <p className="hvMsg">
                    Online store coming soon. To order now,{" "}
                    <a
                      href={waUrl(itemDesc)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      message us on WhatsApp
                    </a>
                    .
                  </p>
                )}
              </article>
            );
          })}
        </div>

        <p className="hvNote">
          Available in 1 kg, 2 kg and 40 kg (powder and granules) for Bio Enrich
          and PROM; 5 L for Bio Shakti; 1 L for Gro Max.
        </p>
        <div className="hvBack">
          <span className="hvBackT">Planning a CBG plant too?</span>
          <p>
            Every Raj Process CBG plant produces the same{" "}
            <b>FOM and LFOM</b> &mdash; and we help you with FCO licensing,
            labelling and buy-back too.
          </p>
          <a href="/services#services">See our plant services &rarr;</a>
        </div>
        <div className="hvShop">
          <p>
            Haritvam is sold directly by Raj. Order for your farm, garden or
            shop.
          </p>
          <a
            className="hvBuy"
            href="#haritvam"
            onClick={(e) => {
              e.preventDefault();
              setBuyMsg((prev) => ({ ...prev, all: true }));
            }}
          >
            Buy Haritvam products
          </a>
          {buyMsg.all && (
            <p className="hvMsg">
              Online store coming soon. To order now,{" "}
              <a
                href={waUrl("Haritvam products")}
                target="_blank"
                rel="noopener noreferrer"
              >
                message us on WhatsApp
              </a>
              .
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
