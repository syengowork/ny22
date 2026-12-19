import type { Metadata } from "next";
import { ExploreExperience } from "@/components/explore/explore-experience";

export const metadata: Metadata = {
  title: "Explore — NAIROBI YETU | Runway & Studio 047",
  description:
    "Nairobi Yetu Runway & Studio lookbook. Editorial model photography, cyclorama sessions, street dispatches, and live 047 Reels, TikToks, and Shorts.",
};

export default function ExplorePage() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen w-full">
      <ExploreExperience />
    </main>
  );
}