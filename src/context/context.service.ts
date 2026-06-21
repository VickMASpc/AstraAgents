import type { createRepositories } from "../db/repositories/index.js";
import type { BuiltContext, ContextBuildInput } from "./context.types.js";

type Repositories = ReturnType<typeof createRepositories>;

const PRIVACY_RANK = {
  minimal: 0,
  normal: 1,
  rich: 2
} as const;

const SENSITIVITY_RANK = {
  low: 0,
  medium: 1,
  high: 2
} as const;

function mostRestrictiveMode(
  userMode: "minimal" | "normal" | "rich",
  groupMode?: "minimal" | "normal" | "rich"
): "minimal" | "normal" | "rich" {
  if (!groupMode) {
    return userMode;
  }
  return PRIVACY_RANK[userMode] <= PRIVACY_RANK[groupMode] ? userMode : groupMode;
}

function isFactAllowed(
  mode: "minimal" | "normal" | "rich",
  sensitivity: "low" | "medium" | "high",
  explicit: boolean
): boolean {
  if (mode === "minimal") {
    return explicit && sensitivity === "low";
  }

  if (mode === "normal") {
    return sensitivity === "low" || sensitivity === "medium";
  }

  return SENSITIVITY_RANK[sensitivity] <= SENSITIVITY_RANK["medium"] || explicit;
}

export class ContextService {
  public constructor(private readonly repositories: Repositories) {}

  public build(input: ContextBuildInput): BuiltContext {
    const effectiveMode = mostRestrictiveMode(input.privacyMode, input.groupAdminPolicy);
    const userFacts = this.repositories.profiles.listProfileFacts({
      ownerUserId: input.actorUserId
    });
    const groupFacts =
      input.chatScope === "group" && input.groupId
        ? this.repositories.profiles.listProfileFacts({ groupId: input.groupId })
        : [];
    const memoryFacts = input.personaCapabilities.readMemoryFacts
      ? this.repositories.memory.list({
          scope: input.chatScope,
          ownerUserId: input.chatScope === "user" ? input.actorUserId : undefined,
          groupId: input.chatScope === "group" ? input.groupId : undefined
        })
      : [];

    const allowedProfileFacts = input.personaCapabilities.readProfileFacts
      ? [...userFacts, ...groupFacts]
          .filter((fact) =>
            isFactAllowed(
              effectiveMode,
              fact.sensitivity as "low" | "medium" | "high",
              fact.explicit
            )
          )
          .map((fact) => fact.fact)
      : [];

    const allowedMemoryFacts = memoryFacts
      .filter((fact) => {
        if (input.chatScope !== fact.scope) {
          return false;
        }
        return isFactAllowed(
          effectiveMode,
          fact.sensitivity as "low" | "medium" | "high",
          fact.explicit
        );
      })
      .map((fact) => fact.content);

    return {
      privacyMode: effectiveMode,
      profileFacts: allowedProfileFacts,
      memoryFacts: allowedMemoryFacts
    };
  }

  public trackUsed(params: { actorUserId?: string; groupId?: string; scope: "user" | "group"; context: BuiltContext }) {
    this.repositories.contextUse.record({
      actorUserId: params.actorUserId,
      groupId: params.groupId,
      scope: params.scope,
      usedContextJson: JSON.stringify(params.context)
    });
  }

  public latestUsed(actorUserId?: string, groupId?: string): BuiltContext | null {
    const record = this.repositories.contextUse.latestFor(actorUserId, groupId);
    if (!record) {
      return null;
    }
    return JSON.parse(record.usedContextJson) as BuiltContext;
  }
}
