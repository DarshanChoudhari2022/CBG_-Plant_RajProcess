import { SheetHeader } from "@/components/SheetHeader";
import { Footer } from "@/components/Footer";
import { FeedstockPlanner } from "@/components/FeedstockPlanner";
import { LandCalculator } from "@/components/LandCalculator";

export const metadata = { title: "Plant calculators | Raj Process", description: "Estimate daily feedstock demand and the land needed to grow Napier for your plant.", alternates: { canonical: null } };

export default function Page() {
  return <><div id="page-start" /><SheetHeader /><main className="resourcePage">
    <header className="resourceHead"><div className="wrap"><a href="/">← CBG overview</a><h1>Plant calculators</h1><p>Estimate daily feedstock demand and the land needed to grow Napier for your plant.</p><nav aria-label="On this page"><a href="#planner">Feedstock planner ↓</a><a href="#land">Land calculator ↓</a></nav></div></header>
    <FeedstockPlanner />
    <LandCalculator />
  </main><Footer /></>;
}
