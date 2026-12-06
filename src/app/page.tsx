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

export default function HomePage() {
  return (
    <>
      <div id="page-start" />
      <SheetHeader />
      <div className="wrap">
        <Hero />
      </div>

      <FeedsSection />
      <FarmScene />
      <PlantScene />
      <InstallationsMap />
      <TechSection />
      <FeedstockPlanner />
      <LandCalculator />
      <CredentialsSection />
      <HaritvamSection />
      <ServicesSection />
      <ContactCta />
      <Footer />
      <FloatingControls />
    </>
  );
}
