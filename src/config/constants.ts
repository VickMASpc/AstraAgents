export const APP_NAME = "AstraAgents";

export const ID_PREFIXES = {
  user: "usr_",
  group: "grp_",
  persona: "per_",
  chat: "chat_",
  message: "msg_",
  memory: "mem_",
  profileFact: "pf_",
  summary: "sum_",
  action: "act_",
  googleCall: "gcall_",
  audit: "audit_",
  pending: "pending_"
} as const;

export const DEFAULT_HTTP_HOST = "0.0.0.0";
export const DEFAULT_STATUS_ROUTE = "/";
export const HEALTH_ROUTE = "/health";

export const REDACTION_MASK = "[REDACTED]";
