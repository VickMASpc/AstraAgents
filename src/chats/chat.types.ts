export interface PersonaChatRecord {
  readonly id: string;
  readonly personaId: string;
  readonly ownerUserId?: string | null;
  readonly groupId?: string | null;
  readonly scope: "user" | "group";
  readonly slug: string;
  readonly title: string;
  readonly status: "active" | "archived" | "deleted";
}
