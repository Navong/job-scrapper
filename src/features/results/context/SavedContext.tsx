"use client";

import { createContext, useContext, useState, useCallback } from "react";
import type { JobListing } from "@/shared/types/job";

interface SavedContextValue {
  isSaved: (url: string) => boolean;
  toggle: (job: JobListing) => Promise<void>;
  seed: (urls: string[]) => void;
}

const SavedContext = createContext<SavedContextValue>({
  isSaved: () => false,
  toggle: async () => {},
  seed: () => {},
});

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set());

  const isSaved = useCallback((url: string) => savedUrls.has(url), [savedUrls]);

  const seed = useCallback((urls: string[]) => {
    setSavedUrls((prev) => {
      const s = new Set(prev);
      urls.forEach((u) => s.add(u));
      return s;
    });
  }, []);

  const toggle = useCallback(async (job: JobListing) => {
    if (!job.url) return;
    const next = !savedUrls.has(job.url);
    // Optimistic update
    setSavedUrls((prev) => {
      const s = new Set(prev);
      if (next) s.add(job.url);
      else s.delete(job.url);
      return s;
    });
    try {
      const res = await fetch("/api/jobs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...job, saved: next }),
      });
      if (!res.ok) {
        // Revert on failure
        setSavedUrls((prev) => {
          const s = new Set(prev);
          if (next) s.delete(job.url);
          else s.add(job.url);
          return s;
        });
      } else if (next) {
        // Fire-and-forget: pre-generate summary so insights load fast later
        fetch("/api/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: job.url, title: job.title, company: job.company }),
        }).catch(() => {});
      }
    } catch {
      setSavedUrls((prev) => {
        const s = new Set(prev);
        if (next) s.delete(job.url);
        else s.add(job.url);
        return s;
      });
    }
  }, [savedUrls]);

  return (
    <SavedContext.Provider value={{ isSaved, toggle, seed }}>
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved() {
  return useContext(SavedContext);
}
