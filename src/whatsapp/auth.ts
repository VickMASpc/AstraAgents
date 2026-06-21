import fs from "node:fs";

import { useMultiFileAuthState } from "@whiskeysockets/baileys";

export async function loadWhatsAppAuthState(authDir: string) {
  fs.mkdirSync(authDir, { recursive: true });
  return await useMultiFileAuthState(authDir);
}
