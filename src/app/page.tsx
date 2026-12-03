import { SheetHeader } from "@/components/SheetHeader";
import { Hero } from "@/components/Hero";
import { FeedsSection } from "@/components/FeedsSection";
import { Marquee } from "@/components/Marquee";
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

export default function HomePage() {
  return (
    <>
      <div className="wrap">
        <SheetHeader />
        <Hero />
      </div>

      <FeedsSection />
      <Marquee />
      <FarmScene />
      <PlantScene />
      <TechSection />
      <FeedstockPlanner />
      <LandCalculator />
      <CredentialsSection />
      <HaritvamSection />
      <InstallationsMap />
      <ServicesSection />
      <ContactCta />
      <Footer />
      <FloatingControls />
    </>
  );
}
