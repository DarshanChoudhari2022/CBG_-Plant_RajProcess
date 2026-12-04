import { SheetHeader } from "@/components/SheetHeader";
import { Footer } from "@/components/Footer";
import { TechSection } from "@/components/TechSection";
import { HaritvamSection } from "@/components/HaritvamSection";

export const metadata = { title: "Plant technology | Raj Process", description: "Explore the equipment that converts feedstock into compressed gas and organic fertiliser.", alternates: { canonical: null } };

export default function Page() {
  return <><div id="page-start" /><SheetHeader /><main className="resourcePage">
    <header className="resourceHead"><div className="wrap"><a href="/">← CBG overview</a><h1>Plant technology</h1><p>Explore the equipment that converts feedstock into compressed gas and organic fertiliser.</p><nav aria-label="On this page"><a href="#tech">Equipment ↓</a><a href="#haritvam">Haritvam fertiliser ↓</a></nav></div></header>
    <TechSection />
    <HaritvamSection />
  </main><Footer /></>;
}
