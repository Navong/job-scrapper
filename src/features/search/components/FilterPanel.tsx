"use client";

import { Select } from "@/components/ui/Select";
import { EXPERIENCE_OPTIONS } from "@/shared/constants/sites";

interface FilterPanelProps {
  experience: string;
  onExperienceChange: (v: string) => void;
}

export function FilterPanel({ experience, onExperienceChange }: FilterPanelProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <div className="min-w-[140px]">
        <Select
          value={experience}
          onChange={(e) => onExperienceChange(e.target.value)}
          aria-label="경력 필터"
        >
          {EXPERIENCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
