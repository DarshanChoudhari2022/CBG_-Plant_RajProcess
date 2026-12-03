"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { animateHeroEntrance } from "@/lib/anime3d";
import { useSmoothScroll } from "./SmoothScrollProvider";

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const l1Ref = useRef<HTMLSpanElement>(null);
  const l2Ref = useRef<HTMLSpanElement>(null);
  const { lenis, scrollTo } = useSmoothScroll();

  useEffect(() => {
    if (heroRef.current) {
      animateHeroEntrance(heroRef.current);
    }
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduce) return;

    const update = (scrollY: number) => {
      const hx = Math.min(scrollY, 600);
      if (l1Ref.current) {
        l1Ref.current.style.transform = `translateX(${-hx * 0.35}px)`;
      }
      if (l2Ref.current) {
        l2Ref.current.style.transform = `translateX(${hx * 0.35}px)`;
      }
    };

    if (lenis) {
      update(lenis.scroll);
      const onScroll = ({ scroll }: { scroll: number }) => update(scroll);
      lenis.on("scroll", onScroll);
      return () => {
        lenis.off("scroll", onScroll);
      };
    }

    const onNativeScroll = () => update(window.scrollY);
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    update(window.scrollY);
    return () => window.removeEventListener("scroll", onNativeScroll);
  }, [lenis]);

  return (
    <header className="hero" ref={heroRef}>
      <div>
        <p className="eyebrow">Compressed biogas &middot; Turnkey plants</p>
        <h1>
          <span className="l l1" ref={l1Ref}>
            Grown in fields.
          </span>
          <span className="l l2" ref={l2Ref}>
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
        <div className="cue">
          <i />
          Scroll to grow the crop, then run the plant
        </div>
      </div>
      <figure className="plantPortrait">
        <Image src="/images/cbg-plant-photo.jpg" alt="Compressed biogas plant and process equipment" fill sizes="(max-width: 860px) 100vw, 50vw" priority />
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
              scrollTo("#services", { duration: 1.2 });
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
