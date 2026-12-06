"use client";

import { useSmoothScroll } from "./SmoothScrollProvider";
import { useState } from "react";

const NAV_LINKS = [
  { label: "Feedstocks", href: "/#feeds" },
  { label: "3D Farm", href: "/#farm" },
  { label: "CBG Plant", href: "/#scene" },
  { label: "Plant map", href: "/#plants" },
  { label: "Calculators", href: "/calculators" },
  { label: "Technology", href: "/technology" },
  { label: "Services", href: "/services" },
  { label: "Contact", href: "/#contact" },
];

export function SheetHeader() {
  const { scrollTo } = useSmoothScroll();
  const [menuOpen, setMenuOpen] = useState(false);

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
            src="/images/raj-process-header.webp"
            width={540}
            height={116}
          />
        </a>

        <button type="button" className="menuToggle" aria-expanded={menuOpen} aria-controls="process-nav"
          onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? "Close ×" : "Menu ☰"}</button>
        <nav className="sheetNav" id="process-nav" data-open={menuOpen} aria-label="Portal stages"
          onKeyDown={event => { if (event.key === "Escape") {
            setMenuOpen(false);
            document.querySelector<HTMLButtonElement>(".menuToggle")?.focus();
          } }}>
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={item.href === "/#contact" ? "navCta" : undefined}
              onClick={(e) => {
                setMenuOpen(false);
                if (location.pathname !== "/" || !item.href.startsWith("/#") || e.metaKey || e.ctrlKey) return;
                e.preventDefault();
                scrollTo(item.href.slice(1), { duration: 0.75, offset: -72 });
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
