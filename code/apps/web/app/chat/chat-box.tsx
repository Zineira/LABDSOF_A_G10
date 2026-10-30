"use client";

import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import type { ChatDraft } from "@/lib/api";
import { sendMessage } from "./actions";

type Message = { from: "user" | "assistant"; text: string; link?: string };

const GREETING =
  "Olá! Sou o assistente de perdidos e achados do ISEP. Perdeste ou encontraste algum objeto? Conta-me o que aconteceu.";

export function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([
    { from: "assistant", text: GREETING },
  ]);
  const [draft, setDraft] = useState<ChatDraft>({});
  const [input, setInput] = useState("");
  const [aiDown, setAiDown] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || pending) {
      return;
    }
    setMessages((current) => [...current, { from: "user", text }]);
    setInput("");
    setError(undefined);

    startTransition(async () => {
      const result = await sendMessage(draft, text);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setDraft(result.draft);
      // A última mensagem (os detalhes) nunca passa pelo modelo, por isso não diz nada sobre ele.
      if (!result.saved) {
        setAiDown(!result.usedAi);
      }
      setMessages((current) => [
        ...current,
        {
          from: "assistant",
          text: result.reply,
          link:
            result.saved?.kind === "lost"
              ? `/lost-items/${result.saved.id}`
              : undefined,
        },
      ]);
    });
  }

  return (
    <section className="chat" aria-label="Conversa com o assistente">
      <ol aria-live="polite">
        {messages.map((message, index) => (
          <li key={index} className={`message ${message.from}`}>
            <span className="visually-hidden">
              {message.from === "user" ? "Tu:" : "Assistente:"}
            </span>
            {message.text}
            {message.link && (
              <>
                {" "}
                <Link href={message.link}>Ver o registo</Link>
              </>
            )}
          </li>
        ))}
        {pending && <li className="message assistant">A pensar…</li>}
      </ol>
      {aiDown && (
        <p className="note">
          A IA não está disponível de momento: o assistente faz perguntas fixas.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <form onSubmit={submit}>
        <label htmlFor="message" className="visually-hidden">
          Mensagem
        </label>
        <input
          id="message"
          name="message"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={1000}
          autoComplete="off"
          autoFocus
        />
        <button type="submit" disabled={pending || !input.trim()}>
          Enviar
        </button>
      </form>
    </section>
  );
}
