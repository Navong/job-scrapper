"use client";

import { SITE_LABELS, SITE_ORDER, SITE_BADGE_CLASSES } from "@/shared/constants/sites";
import { cn } from "@/shared/utils/cn";
import type { SiteSource } from "@/shared/types/job";

interface SiteSelectorProps {
  selected: SiteSource[];
  onChange: (sites: SiteSource[]) => void;
}

export function SiteSelector({ selected, onChange }: SiteSelectorProps) {
  const toggle = (site: SiteSource) => {
    if (selected.includes(site)) {
      onChange(selected.filter((s) => s !== site));
    } else {
      onChange([...selected, site]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {SITE_ORDER.map((site) => {
        const isSelected = selected.includes(site);
        return (
          <button
            key={site}
            type="button"
            onClick={() => toggle(site)}
            className={cn(
              "rounded-full px-3 py-1 text-sm font-medium border transition-all",
              isSelected
                ? cn(SITE_BADGE_CLASSES[site], "border-transparent")
                : "border-gray-300 text-gray-500 bg-white hover:bg-gray-50"
            )}
          >
            {SITE_LABELS[site]}
          </button>
        );
      })}
    </div>
  );
}
