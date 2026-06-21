import { paginate } from "../utils/text.js";
import type { createRepositories } from "../db/repositories/index.js";

type Repositories = ReturnType<typeof createRepositories>;

export class MemoryService {
  public constructor(private readonly repositories: Repositories) {}

  public add(params: {
    scope: "user" | "group";
    ownerUserId?: string;
    groupId?: string;
    content: string;
    source?: string;
    sensitivity?: "low" | "medium" | "high";
    confidence?: number;
    explicit?: boolean;
  }) {
    return this.repositories.memory.add({
      ...params,
      source: params.source ?? "user",
      explicit: params.explicit ?? true
    });
  }

  public list(params: { scope: "user" | "group"; ownerUserId?: string; groupId?: string; page?: number; pageSize?: number }) {
    const items = this.repositories.memory.list(params);
    return paginate(items, params.page ?? 1, params.pageSize ?? 10);
  }

  public show(id: string) {
    return this.repositories.memory.getById(id);
  }

  public delete(id: string): boolean {
    return this.repositories.memory.delete(id);
  }

  public clear(params: { scope: "user" | "group"; ownerUserId?: string; groupId?: string }) {
    return this.repositories.memory.clear(params);
  }
}
