export function SheetHeader() {
  return (
    <div className="sheet">
      <a
        className="logo"
        href="https://www.rajprocess.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Raj Process Equipments and Systems Pvt. Ltd."
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="lt"
          alt="Raj Process Equipments and Systems Pvt. Ltd."
          src="/images/logo-light.png"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="dk"
          alt="Raj Process Equipments and Systems Pvt. Ltd."
          src="/images/logo-dark.png"
        />
      </a>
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
    </div>
  );
}
