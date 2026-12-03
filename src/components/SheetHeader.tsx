"use client";

import { useSmoothScroll } from "./SmoothScrollProvider";

const NAV_LINKS = [
  { label: "Feedstocks", href: "#feeds" },
  { label: "3D Farm", href: "#farm" },
  { label: "CBG Plant", href: "#scene" },
  { label: "Technology", href: "#tech" },
  { label: "Services", href: "#services" },
  { label: "Contact", href: "#contact" },
];

export function SheetHeader() {
  const { scrollTo } = useSmoothScroll();

  return (
    <header className="sheet">
      <div className="sheetTop">
        <a
          className="logoBadge"
          href="https://www.rajprocess.com"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Raj Process Equipments and Systems Pvt. Ltd."
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Raj Process Equipments and Systems Pvt. Ltd."
            src="/images/logo-light.png"
          />
        </a>

        <nav className="sheetNav" aria-label="Portal stages">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={item.href === "#contact" ? "navCta" : undefined}
              onClick={(e) => {
                e.preventDefault();
                scrollTo(item.href, { duration: 0.85 });
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="colorLegend" aria-label="Process color coding">
        <span>
          <i style={{ background: "var(--methane)" }} />
          CBG / Methane
        </span>
        <span>
          <i style={{ background: "var(--napier)" }} />
          Napier Crop
        </span>
        <span>
          <i style={{ background: "var(--feed)" }} />
          Feedstock
        </span>
        <span>
          <i style={{ background: "var(--soil)" }} />
          Digestate / FOM
        </span>
        <span>
          <i style={{ background: "var(--sulfur)" }} />
          H&#x2082;S / Redox
        </span>
      </div>
    </header>
  );
}
