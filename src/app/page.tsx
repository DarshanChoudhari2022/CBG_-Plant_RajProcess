import { Suspense } from "react";
import { SheetHeader } from "@/components/SheetHeader";
import { Hero } from "@/components/Hero";
import { FeedsSection } from "@/components/FeedsSection";
import { FarmScene } from "@/components/FarmScene";
import { PlantScene } from "@/components/PlantScene";
import { TechSection } from "@/components/TechSection";
import { FeedstockPlanner } from "@/components/FeedstockPlanner";
import { LandCalculator } from "@/components/LandCalculator";
import { CredentialsSection } from "@/components/CredentialsSection";
import { HaritvamSection } from "@/components/HaritvamSection";
import { InstallationsMap } from "@/components/InstallationsMap";
import { ServicesSection } from "@/components/ServicesSection";
import { ContactCta } from "@/components/ContactCta";
import { Footer } from "@/components/Footer";
import { FloatingControls } from "@/components/FloatingControls";

// Each section hydrates in its own boundary so React can yield between them.
export default function HomePage() {
  return (
    <>
      <div id="page-start" />
      <SheetHeader />
      <div className="wrap">
        <Hero />
      </div>

      <Suspense><FeedsSection /></Suspense>
      <Suspense><FarmScene /></Suspense>
      <Suspense><PlantScene /></Suspense>
      <Suspense><InstallationsMap /></Suspense>
      <Suspense><TechSection /></Suspense>
      <Suspense><FeedstockPlanner /></Suspense>
      <Suspense><LandCalculator /></Suspense>
      <Suspense><CredentialsSection /></Suspense>
      <Suspense><HaritvamSection /></Suspense>
      <Suspense><ServicesSection /></Suspense>
      <Suspense><ContactCta /></Suspense>
      <Suspense><Footer /></Suspense>
      <Suspense><FloatingControls /></Suspense>
    </>
  );
}
