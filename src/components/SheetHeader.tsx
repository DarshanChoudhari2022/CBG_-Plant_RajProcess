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
      <div className="wrap sheetTop">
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
                scrollTo(item.href, { duration: 0.75, offset: -72 });
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
