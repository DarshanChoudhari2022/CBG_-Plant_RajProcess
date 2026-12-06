"use client";

import { useState } from "react";

export function ContactCta() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      const el = document.getElementById(id);
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  };

  return (
    <section className="cta" id="contact">
      <div className="wrap">
        <div className="ctaLogo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Raj Process" src="/images/logo-dark.png" loading="lazy" decoding="async" />
        </div>
        <h2>
          Bring us your <span>feedstock.</span>
        </h2>
        <div className="lines">
          <div className="line">
            <span className="lab">Call</span>
            <span className="val" id="ph">
              020-69018100
            </span>
            <button
              type="button"
              onClick={() => handleCopy("ph", "020-69018100")}
            >
              {copiedId === "ph" ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="line">
            <span className="lab">WhatsApp</span>
            <span className="val" id="wa">
              +91 84849 49040
            </span>
            <a
              href="https://wa.me/918484949040?text=Hello%20Raj%20Process%2C%20I%20would%20like%20to%20know%20more%20about%20a%20CBG%20plant."
              target="_blank"
              rel="noopener noreferrer"
            >
              Message &rarr;
            </a>
          </div>
          <div className="line">
            <span className="lab">Email</span>
            <span className="val" id="em">
              sales@rajprocess.com
            </span>
            <button
              type="button"
              onClick={() => handleCopy("em", "sales@rajprocess.com")}
            >
              {copiedId === "em" ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="line">
            <span className="lab">Read more</span>
            <a
              href="https://www.rajprocess.com/compressed-biogas-plant"
              target="_blank"
              rel="noopener noreferrer"
            >
              rajprocess.com/compressed-biogas-plant &#x2197;
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
