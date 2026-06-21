export interface ParsedGitHubUrl {
  readonly owner: string;
  readonly repo: string;
  readonly url: string;
}

export function parsePublicGitHubUrl(input: string): ParsedGitHubUrl | null {
  try {
    const url = new URL(input.trim());
    if (url.hostname !== "github.com") {
      return null;
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) {
      return null;
    }
    const [owner, repo] = parts;
    if (!owner || !repo || repo.endsWith(".git")) {
      return null;
    }
    return {
      owner,
      repo,
      url: `https://github.com/${owner}/${repo}`
    };
  } catch {
    return null;
  }
}
