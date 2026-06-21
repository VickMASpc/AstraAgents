import { randomUUID } from "node:crypto";

import { ID_PREFIXES } from "../config/constants.js";

type IdPrefix = (typeof ID_PREFIXES)[keyof typeof ID_PREFIXES];

function makeId(prefix: IdPrefix): string {
  return `${prefix}${randomUUID().replaceAll("-", "")}`;
}

export function createUserId(): string {
  return makeId(ID_PREFIXES.user);
}

export function createGroupId(): string {
  return makeId(ID_PREFIXES.group);
}

export function createGroupMemberId(): string {
  return makeId(ID_PREFIXES.groupMember);
}

export function createPersonaId(): string {
  return makeId(ID_PREFIXES.persona);
}

export function createChatId(): string {
  return makeId(ID_PREFIXES.chat);
}

export function createMessageId(): string {
  return makeId(ID_PREFIXES.message);
}

export function createMemoryId(): string {
  return makeId(ID_PREFIXES.memory);
}

export function createProfileFactId(): string {
  return makeId(ID_PREFIXES.profileFact);
}

export function createUserProfileId(): string {
  return makeId(ID_PREFIXES.userProfile);
}

export function createGroupProfileId(): string {
  return makeId(ID_PREFIXES.groupProfile);
}

export function createUserGroupProfileId(): string {
  return makeId(ID_PREFIXES.userGroupProfile);
}

export function createMemoryFactId(): string {
  return makeId(ID_PREFIXES.memoryFact);
}

export function createContextUseId(): string {
  return makeId(ID_PREFIXES.contextUse);
}

export function createPrivacyId(): string {
  return makeId(ID_PREFIXES.privacy);
}

export function createResearchReportId(): string {
  return makeId(ID_PREFIXES.researchReport);
}

export function createResearchSourceId(): string {
  return makeId(ID_PREFIXES.researchSource);
}

export function createDeepResearchRunId(): string {
  return makeId(ID_PREFIXES.deepResearchRun);
}

export function createDeepResearchArtifactId(): string {
  return makeId(ID_PREFIXES.deepResearchArtifact);
}

export function createRepoReportId(): string {
  return makeId(ID_PREFIXES.repoReport);
}

export function createRepoFileId(): string {
  return makeId(ID_PREFIXES.repoFile);
}

export function createCodeReviewId(): string {
  return makeId(ID_PREFIXES.codeReview);
}

export function createSummaryId(): string {
  return makeId(ID_PREFIXES.summary);
}

export function createActionId(): string {
  return makeId(ID_PREFIXES.action);
}

export function createGoogleCallId(): string {
  return makeId(ID_PREFIXES.googleCall);
}

export function createAuditId(): string {
  return makeId(ID_PREFIXES.audit);
}

export function createPendingId(): string {
  return makeId(ID_PREFIXES.pending);
}
