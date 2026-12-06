"use client";

import Image from "next/image";
import { useSmoothScroll } from "./SmoothScrollProvider";

export function Hero() {
  const { scrollTo } = useSmoothScroll();

  return (
    <header className="hero">
      <div className="heroCopy">
        <h1>
          <span className="l l1">
            Grown in fields.
          </span>
          <span className="l l2">
            Fuelling India.
          </span>
        </h1>
        <p className="lede">
          Raj Process builds complete compressed biogas (CBG) plants that turn{" "}
          <b>
            Napier grass, paddy straw, press mud, cow dung, agri waste and
            municipal waste
          </b>{" "}
          into vehicle-grade fuel and <b>Haritvam</b> organic fertiliser.
        </p>
        <div className="heroActions">
          <a className="storyButton" href="#feeds" onClick={(event) => {
            event.preventDefault();
            scrollTo("#feeds", { offset: -72, duration: 1.1 });
          }}>Explore the process <span aria-hidden="true">↓</span></a>
          <span className="cue">Scroll to grow the crop, then run the plant</span>
        </div>
      </div>
      <figure className="plantPortrait">
        <Image
          src="/images/cbg-plant-photo.jpg"
          alt="Compressed biogas plant and process equipment"
          fill
          sizes="(max-width: 860px) 100vw, 48vw"
          preload
        />
        <figcaption><span>Raj Clean Energy · Satara</span><strong>12 TPD CBG plant</strong></figcaption>
      </figure>
      <div className="offer">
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
            onClick={(e) => {
              e.preventDefault();
              scrollTo("#services", { duration: 0.85 });
            }}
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
    </header>
  );
}
