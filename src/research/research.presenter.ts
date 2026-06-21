import type { ResearchSourceRecord } from "./research.types.js";

export function formatResearchReport(report: string, sources: readonly ResearchSourceRecord[]): string {
  const sourceLines = sources.map((source, index) => `${index + 1}. ${source.title} - ${source.url}`);
  return [report, "", "Sources:", ...sourceLines].join("\n");
}

export function formatSources(sources: readonly ResearchSourceRecord[]): string {
  return sources.length > 0
    ? sources.map((source, index) => `${index + 1}. ${source.title} - ${source.url}`).join("\n")
    : "No sources stored for the active chat.";
}
