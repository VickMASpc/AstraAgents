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
