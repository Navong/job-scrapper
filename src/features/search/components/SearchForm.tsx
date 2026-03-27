"use client";

import { useState, FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { SiteSelector } from "./SiteSelector";
import { FilterPanel } from "./FilterPanel";
import type { SearchParams, SiteSource } from "@/shared/types/job";
import { SITE_ORDER } from "@/shared/constants/sites";

interface SearchFormProps {
  onSearch: (params: SearchParams) => void;
  isLoading: boolean;
}

export function SearchForm({ onSearch, isLoading }: SearchFormProps) {
  const [keyword, setKeyword] = useState("");
  const [sites, setSites] = useState<SiteSource[]>([...SITE_ORDER]);
  const [experience, setExperience] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || sites.length === 0) return;
    onSearch({ keyword: keyword.trim(), sites, experience: experience || undefined });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder="키워드 입력 (예: 프론트엔드 개발자)"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          disabled={isLoading}
          className="text-base"
        />
        <Button type="submit" disabled={isLoading || !keyword.trim() || sites.length === 0} className="shrink-0">
          {isLoading ? <Spinner className="h-4 w-4" /> : "검색"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <SiteSelector selected={sites} onChange={setSites} />
        <div className="h-4 w-px bg-gray-200 hidden sm:block" />
        <FilterPanel experience={experience} onExperienceChange={setExperience} />
      </div>
    </form>
  );
}
