import { PRIVACY_MODES, type SENSITIVITY_LEVELS } from "../config/constants.js";
import type { createRepositories } from "../db/repositories/index.js";

export type PrivacyMode = (typeof PRIVACY_MODES)[number];
export type Sensitivity = (typeof SENSITIVITY_LEVELS)[number];

type Repositories = ReturnType<typeof createRepositories>;

export class ProfileService {
  public constructor(private readonly repositories: Repositories) {}

  public ensureProfiles(userId: string, groupId?: string) {
    const userProfile = this.repositories.profiles.ensureUserProfile(userId);
    const groupProfile = groupId ? this.repositories.profiles.ensureGroupProfile(groupId) : undefined;
    const userGroupProfile =
      groupId ? this.repositories.profiles.ensureUserGroupProfile(userId, groupId) : undefined;

    return {
      userProfile,
      groupProfile,
      userGroupProfile
    };
  }

  public getPrivacyMode(scope: "user" | "group", userId?: string, groupId?: string): PrivacyMode {
    return this.repositories.privacy.get(scope, userId, groupId) as PrivacyMode;
  }

  public setPrivacyMode(scope: "user" | "group", mode: PrivacyMode, userId?: string, groupId?: string) {
    return this.repositories.privacy.set(scope, mode, userId, groupId);
  }

  public addFact(params: {
    ownerScope: "user" | "group" | "user-group";
    ownerUserId?: string;
    groupId?: string;
    userGroupProfileId?: string;
    fact: string;
    source: string;
    confidence?: number;
    sensitivity?: Sensitivity;
    reason?: string;
    explicit?: boolean;
    expiresAt?: Date;
  }) {
    return this.repositories.profiles.createProfileFact(params);
  }

  public listFacts(params: { ownerUserId?: string; groupId?: string; userGroupProfileId?: string }) {
    return this.repositories.profiles.listProfileFacts(params);
  }

  public canResetProfile(
    scope: "user" | "group",
    actorUserId: string,
    targetUserId: string,
    isGroupAdmin: boolean
  ): boolean {
    if (scope === "user") {
      return actorUserId === targetUserId;
    }

    return isGroupAdmin;
  }
}
