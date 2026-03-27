"use client";

import { useState, useCallback } from "react";
import type { AggregatedResults, SearchParams } from "@/shared/types/job";

type SearchStatus = "idle" | "loading" | "success" | "error";

interface SearchState {
  status: SearchStatus;
  results: AggregatedResults | null;
  error: string | null;
}

export function useSearch() {
  const [state, setState] = useState<SearchState>({
    status: "idle",
    results: null,
    error: null,
  });

  const search = useCallback(async (params: SearchParams) => {
    setState({ status: "loading", results: null, error: null });
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error ?? "검색 요청 실패");
      }
      const data: AggregatedResults = await res.json();
      setState({ status: "success", results: data, error: null });
    } catch (err) {
      setState({
        status: "error",
        results: null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  return { ...state, search };
}
