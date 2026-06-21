import { AppError } from "../utils/errors.js";
import { paginate } from "../utils/text.js";
import { ChatRepository } from "./chat.repository.js";

export class ChatService {
  public constructor(private readonly repository: ChatRepository) {}

  public createNew(params: {
    personaId: string;
    ownerUserId?: string;
    groupId?: string;
    scope: "user" | "group";
    title?: string;
    firstUserMessage?: string;
    createdByUserId?: string;
  }) {
    const title = params.title?.trim() || params.firstUserMessage?.slice(0, 40) || "New Chat";
    const chat = this.repository.create({
      personaId: params.personaId,
      ownerUserId: params.ownerUserId,
      groupId: params.groupId,
      scope: params.scope,
      title,
      createdByUserId: params.createdByUserId
    });
    this.repository.setActivePointer({
      ownerUserId: params.ownerUserId,
      groupId: params.groupId,
      scope: params.scope,
      personaId: params.personaId,
      chatId: chat.id
    });
    return chat;
  }

  public continueChat(scope: "user" | "group", slug: string, ownerUserId?: string, groupId?: string) {
    const chat = this.repository.getBySlug(scope, slug, ownerUserId, groupId);
    if (!chat || chat.status === "deleted") {
      throw new AppError("Chat not found.", "CHAT_NOT_FOUND");
    }
    if (chat.status === "archived") {
      throw new AppError("Archived chat cannot be active.", "CHAT_ARCHIVED");
    }
    this.repository.setActivePointer({
      ownerUserId,
      groupId,
      scope,
      personaId: chat.personaId,
      chatId: chat.id
    });
    return chat;
  }

  public list(scope: "user" | "group", ownerUserId?: string, groupId?: string, page = 1, personaId?: string) {
    return paginate(this.repository.list(scope, ownerUserId, groupId, personaId), page, 10);
  }

  public current(scope: "user" | "group", personaId: string, ownerUserId?: string, groupId?: string) {
    const pointer = this.repository.getActivePointer(scope, personaId, ownerUserId, groupId);
    return pointer ? this.repository.getById(pointer.chatId) : undefined;
  }

  public rename(chatId: string, title: string) {
    if (title.trim().length === 0) {
      throw new AppError("Chat title cannot be empty.", "INVALID_CHAT_TITLE");
    }
    return this.repository.update(chatId, { title });
  }

  public archive(chatId: string) {
    return this.repository.update(chatId, { status: "archived" });
  }

  public restore(chatId: string) {
    return this.repository.update(chatId, { status: "active" });
  }

  public delete(chatId: string) {
    return this.repository.update(chatId, { status: "deleted" });
  }

  public clear(chatId: string) {
    return this.repository.clearMessages(chatId);
  }

  public addUserMessage(chatId: string, content: string, contextJson?: string) {
    return this.repository.addMessage(chatId, "user", content, contextJson);
  }

  public addModelMessage(chatId: string, content: string, contextJson?: string) {
    return this.repository.addMessage(chatId, "model", content, contextJson);
  }

  public messages(chatId: string) {
    return this.repository.listMessages(chatId);
  }

  public summary(chatId: string) {
    return this.repository.getSummary(chatId);
  }
}
