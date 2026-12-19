"use client";

import { useMemo, useState } from "react";
import {
  RUNWAY_LOOKS,
  type RunwayCategoryId,
  type RunwayLook,
} from "@/data/explore";
import {
  ExploreHero,
  type RunwayViewMode,
} from "@/components/explore/explore-hero";
import { RunwayGallery } from "@/components/explore/runway-gallery";
import { RunwayLightbox } from "@/components/explore/runway-lightbox";
import { SocialStage } from "@/components/explore/social-stage";

export function ExploreExperience() {
  const [category, setCategory] = useState<RunwayCategoryId>("all");
  const [viewMode, setViewMode] = useState<RunwayViewMode>("runway");
  const [activeLook, setActiveLook] = useState<RunwayLook | null>(null);

  const categoryCounts = useMemo<Record<RunwayCategoryId, number>>(() => {
    const counts: Record<RunwayCategoryId, number> = {
      all: RUNWAY_LOOKS.length,
      studio: 0,
      street: 0,
      kits: 0,
      headwear: 0,
    };
    for (const look of RUNWAY_LOOKS) {
      for (const c of look.categories) {
        counts[c]++;
      }
    }
    return counts;
  }, []);

  const filteredLooks = useMemo(
    () =>
      category === "all"
        ? RUNWAY_LOOKS
        : RUNWAY_LOOKS.filter((look) => look.categories.includes(category)),
    [category]
  );

  return (
    <div className="ny-section min-h-screen w-full">
      <ExploreHero
        activeCategory={category}
        onCategoryChange={setCategory}
        categoryCounts={categoryCounts}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        visibleCount={filteredLooks.length}
        totalCount={RUNWAY_LOOKS.length}
      />

      <RunwayGallery
        looks={filteredLooks}
        viewMode={viewMode}
        onSelectLook={setActiveLook}
      />

      <SocialStage />

      <RunwayLightbox
        looks={filteredLooks}
        activeLook={activeLook}
        onSelectLook={setActiveLook}
        onClose={() => setActiveLook(null)}
      />
    </div>
  );
}