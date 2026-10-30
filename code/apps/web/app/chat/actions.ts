"use server";

import { type ChatDraft, type ChatReply, sendChatMessage } from "@/lib/api";

export async function sendMessage(
  draft: ChatDraft,
  message: string,
): Promise<ChatReply | { error: string }> {
  const text = message.trim();
  if (!text) {
    return { error: "Escreve uma mensagem." };
  }
  try {
    return await sendChatMessage(text, draft);
  } catch {
    return {
      error:
        "O assistente não respondeu. Tenta novamente ou usa o formulário da página inicial.",
    };
  }
}
