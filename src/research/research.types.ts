export interface ResearchSourceRecord {
  readonly title: string;
  readonly url: string;
  readonly snippet?: string | null;
}

export interface ResearchResult {
  readonly report: string;
  readonly sources: readonly ResearchSourceRecord[];
  readonly reportId: string;
}
