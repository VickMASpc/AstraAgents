import { parsePublicGitHubUrl } from "./github-url.js";

export interface GitHubFileRecord {
  readonly path: string;
  readonly content: string;
}

export interface GitHubRepositorySnapshot {
  readonly url: string;
  readonly files: readonly GitHubFileRecord[];
}

const PRIORITY_PATTERNS = [
  /^README/i,
  /^package(-lock)?\.json$/i,
  /^pnpm-lock\.yaml$/i,
  /^yarn\.lock$/i,
  /^tsconfig\.json$/i,
  /^drizzle/i,
  /^src\/app\./i,
  /^src\/.*(router|command|schema|db|config).*\.(ts|js)$/i
];

export class GitHubFetcher {
  public constructor(
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  public async fetchRepository(input: string, limits = { maxFiles: 12, maxBytes: 100_000 }): Promise<GitHubRepositorySnapshot> {
    const parsed = parsePublicGitHubUrl(input);
    if (!parsed) {
      throw new Error("Only public GitHub repository URLs are supported.");
    }
    const contentsUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents`;
    const listingResponse = await this.fetchImpl(contentsUrl, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!listingResponse.ok) {
      throw new Error("Could not fetch repository metadata.");
    }
    const listing = (await listingResponse.json()) as Array<{ type: string; name: string; download_url?: string; path: string }>;
    const prioritized = listing
      .filter((entry) => entry.type === "file")
      .sort((left, right) => Number(PRIORITY_PATTERNS.some((pattern) => pattern.test(right.path))) - Number(PRIORITY_PATTERNS.some((pattern) => pattern.test(left.path))))
      .slice(0, limits.maxFiles);

    const files: GitHubFileRecord[] = [];
    let totalBytes = 0;
    for (const file of prioritized) {
      if (!file.download_url) {
        continue;
      }
      const response = await this.fetchImpl(file.download_url);
      if (!response.ok) {
        continue;
      }
      const content = await response.text();
      totalBytes += Buffer.byteLength(content, "utf8");
      if (totalBytes > limits.maxBytes) {
        break;
      }
      files.push({
        path: file.path,
        content
      });
    }

    return {
      url: parsed.url,
      files
    };
  }
}
