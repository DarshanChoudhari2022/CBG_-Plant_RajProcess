import { SheetHeader } from "@/components/SheetHeader";
import { Footer } from "@/components/Footer";
import { CredentialsSection } from "@/components/CredentialsSection";
import { InstallationsMap } from "@/components/InstallationsMap";
import { ServicesSection } from "@/components/ServicesSection";

export const metadata = { title: "Projects and services | Raj Process", description: "Explore Raj Process installations and the engineering support available at each phase of a project.", alternates: { canonical: null } };

export default function Page() {
  return <><div id="page-start" /><SheetHeader /><main className="resourcePage">
    <header className="resourceHead"><div className="wrap"><a href="/">← CBG overview</a><h1>Projects and services</h1><p>Explore Raj Process installations and the engineering support available at each phase of a project.</p><nav aria-label="On this page"><a href="#track-record">Track record ↓</a><a href="#plants">Installations ↓</a><a href="#services">Project delivery ↓</a></nav></div></header>
<div className="wrap serviceOffer">      <div className="offer">
        <p className="oTag">Your CBG plant, by Raj Process</p>
        <p className="oBig">
          We build the plant.
          <br />
          <em>You sell the gas.</em>
        </p>
        <p className="oTxt">
          One partner from the first site visit to the first cylinder of gas:{" "}
          <b>
            DPR and approvals, design, our own manufacturing, installation,
            commissioning and operation
          </b>
          .
        </p>
        <p className="oTech">
          Patented CSTR digester &middot; METHASCRUB&trade; &middot;
          METHARANE&trade; &middot; GOBARdhan-ready quality control
        </p>
        <p className="oGo">
          <a
            href="#services"
          >
            See what we handle &rarr;
          </a>
          <a
            href="https://wa.me/918484949040?text=Hello%20Raj%20Process%2C%20I%20am%20interested%20in%20a%20CBG%20plant%20and%20would%20like%20to%20discuss%20DPR%20and%20pricing."
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask for a quote &rarr;
          </a>
        </p>
      </div>
</div>
    <div id="track-record"><CredentialsSection /></div>
    <InstallationsMap />
    <ServicesSection />
  </main><Footer /></>;
}
