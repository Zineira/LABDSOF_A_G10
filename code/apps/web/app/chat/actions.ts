"use server";

import {
  type ChatDraft,
  type ChatReply,
  LimitError,
  sendChatMessage,
} from "@/lib/api";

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
  } catch (error) {
    if (error instanceof LimitError) {
      return { error: error.message };
    }
    return {
      error:
        "O assistente não respondeu. Tenta novamente ou usa o formulário da página inicial.",
    };
  }
}
