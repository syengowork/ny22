import { HeroRack } from "@/components/sections/hero-rack";
import { LookbookDuo } from "@/components/sections/lookbook-duo";
import { NairobiEditionGrid } from "@/components/sections/nairobi-edition-grid";
import { VideoBanner } from "@/components/sections/video-banner";
import { JerseyGrid } from "@/components/sections/jersey-grid";
import { AccessoriesJigsaw } from "@/components/sections/accessories-jigsaw";
import { AccessoriesGrid } from "@/components/sections/accessories-grid";

export default function Home() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen w-full"
    >
      <HeroRack />
      <div id="lookbook">
        <LookbookDuo />
      </div>
      <NairobiEditionGrid />
      <div id="campaign">
        <VideoBanner />
      </div>
      <JerseyGrid />
      <div id="essentials">
        <AccessoriesJigsaw />
      </div>
      <AccessoriesGrid />
    </main>
  );
}