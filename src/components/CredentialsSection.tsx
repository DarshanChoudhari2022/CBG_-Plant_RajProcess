export function CredentialsSection() {
  return (
    <section className="block" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div className="stats">
          <div className="stat">
            <div className="v">3300+</div>
            <div className="k">Clients</div>
          </div>
          <div className="stat">
            <div className="v">4700+</div>
            <div className="k">Successful installations</div>
          </div>
          <div className="stat">
            <div className="v">35+</div>
            <div className="k">Countries served</div>
          </div>
          <div className="stat">
            <div className="v">2003</div>
            <div className="k">
              Building process plants since (roots in Raj Industries, 1999)
            </div>
          </div>
        </div>
        <figure className="photo">
          <a
            className="photoVid"
            href="https://youtu.be/9P_jdNfJ9EI"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Watch the Raj Process CBG plant video on YouTube"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cbg-plant-photo.jpg"
              alt="Aerial view of Raj Clean Energy Pvt. Ltd., 12 TPD CBG plant at Ahire, Khandala, Satara"
              width={1600}
              height={900}
              loading="lazy"
            />
            <span className="play" aria-hidden="true">
              <i />
              Watch plant video
            </span>
          </a>
          <a
            className="rceLink"
            href="https://rajcleanenergy.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Raj Clean Energy Pvt. Ltd."
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="rceLogo"
              loading="lazy"
              src="/images/rce-logo.webp"
              alt="Raj Clean Energy"
              width={1024}
              height={422}
            />
          </a>
          <figcaption>
            Raj Clean Energy Pvt. Ltd. &middot; 12 TPD CBG plant built with Raj
            Process technology at Ahire, Khandala, Satara, Maharashtra &middot;{" "}
            <a
              href="https://youtu.be/9P_jdNfJ9EI"
              target="_blank"
              rel="noopener noreferrer"
            >
              Watch the video &#x2197;
            </a>
          </figcaption>
        </figure>
        <div className="note">
          <div className="tag">
            GOBAR
            <br />
            dhan
          </div>
          <p>
            <b>Five manufacturing units in Pune &amp; Satara, 500+ team</b>:
            process, mechanical, electrical, civil and automation engineers
            building reactors, heat exchangers, pressure vessels, scrubbers and
            turnkey CBG plants under one roof.
          </p>
        </div>
      </div>
    </section>
  );
}
