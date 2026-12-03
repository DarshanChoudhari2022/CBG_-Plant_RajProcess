"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useSmoothScroll } from "./SmoothScrollProvider";

gsap.registerPlugin(ScrollTrigger);

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const l1Ref = useRef<HTMLSpanElement>(null);
  const l2Ref = useRef<HTMLSpanElement>(null);
  const portraitRef = useRef<HTMLElement>(null);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out", duration: 0.7 } });
      tl.from(".eyebrow", { y: 14, opacity: 0, duration: 0.45 })
        .from([l1Ref.current, l2Ref.current], { y: 24, opacity: 0, stagger: 0.1 }, "-=0.25")
        .from(".lede", { y: 14, opacity: 0, duration: 0.5 }, "-=0.35")
        .from(portraitRef.current, { scale: 0.96, opacity: 0, duration: 0.75 }, "-=0.5")
        .from(".offer > *", { y: 14, opacity: 0, stagger: 0.06, duration: 0.5 }, "-=0.5")
        .from(".cue", { y: 10, opacity: 0, duration: 0.4 }, "-=0.3");

      // GPU-accelerated GSAP ScrollTrigger parallax
      gsap.to(l1Ref.current, {
        x: -16,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 0.35,
        },
      });
      gsap.to(l2Ref.current, {
        x: 16,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 0.35,
        },
      });
      gsap.to(portraitRef.current, {
        y: 28,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 0.4,
        },
      });
    }, hero);

    return () => ctx.revert();
  }, []);

  return (
    <header className="hero" ref={heroRef}>
      <div className="heroCopy">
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
        <div className="heroActions">
          <a className="storyButton" href="#feeds" onClick={(event) => {
            event.preventDefault();
            scrollTo("#feeds", { offset: -72, duration: 1.1 });
          }}>Explore the process <span aria-hidden="true">↓</span></a>
          <span className="cue">Scroll to grow the crop, then run the plant</span>
        </div>
      </div>
      <figure className="plantPortrait" ref={portraitRef}>
        <Image
          src="/images/cbg-plant-photo.jpg"
          alt="Compressed biogas plant and process equipment"
          fill
          sizes="(max-width: 860px) 100vw, 48vw"
          priority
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
