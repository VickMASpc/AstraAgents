export const APP_NAME = "AstraAgents";
export const DEFAULT_COMMAND_PREFIX = "!";
export const DEFAULT_MENU_PAGE_SIZE = 6;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
export const DEFAULT_RATE_LIMIT_MAX = 5;

export const ID_PREFIXES = {
  user: "usr_",
  group: "grp_",
  groupMember: "gmb_",
  persona: "per_",
  chat: "chat_",
  message: "msg_",
  memory: "mem_",
  profileFact: "pf_",
  summary: "sum_",
  action: "act_",
  googleCall: "gcall_",
  audit: "audit_",
  pending: "pending_",
  userProfile: "upro_",
  groupProfile: "gpro_",
  userGroupProfile: "ugp_",
  memoryFact: "mf_",
  contextUse: "ctx_",
  privacy: "priv_",
  researchReport: "rr_",
  researchSource: "rsrc_",
  deepResearchRun: "drr_",
  deepResearchArtifact: "dra_",
  repoReport: "rpr_",
  repoFile: "rpf_",
  codeReview: "crv_"
} as const;

export const PRIVACY_MODES = ["minimal", "normal", "rich"] as const;
export const SENSITIVITY_LEVELS = ["low", "medium", "high"] as const;

export const DEFAULT_HTTP_HOST = "0.0.0.0";
export const DEFAULT_STATUS_ROUTE = "/";
export const HEALTH_ROUTE = "/health";

export const REDACTION_MASK = "[REDACTED]";
