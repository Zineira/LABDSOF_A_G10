"use client";

import Link from "next/link";
import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { ChatDraft } from "@/lib/api";
import { sendMessage } from "./actions";

type Message = { from: "user" | "assistant"; text: string; link?: string };

const GREETING =
  "Olá! Sou o assistente de perdidos e achados do ISEP. Perdeste ou encontraste algum objeto? Conta-me o que aconteceu.";

/** Sem GPU, o modelo pode demorar: ao fim deste tempo, diz-se à pessoa (#223). */
const SLOW_AFTER_MS = 5000;

function Thinking() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <span className="message-text">
      <span className="thinking">A pensar…</span>
      {slow && (
        <>
          {" "}
          Está a demorar mais do que o normal. Podes esperar ou{" "}
          <Link href="/#formulario" className="message-link">
            usar o formulário
          </Link>
          .
        </>
      )}
    </span>
  );
}

export function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([
    { from: "assistant", text: GREETING },
  ]);
  const [draft, setDraft] = useState<ChatDraft>({});
  const [input, setInput] = useState("");
  const [aiDown, setAiDown] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const transcript = useRef<HTMLOListElement>(null);

  useEffect(() => {
    transcript.current?.scrollTo({ top: transcript.current.scrollHeight });
  }, [messages, pending]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || pending) {
      return;
    }
    setMessages((current) => [...current, { from: "user", text }]);
    setInput("");
    setError(undefined);
    // «Enviar» fica desativado enquanto se espera: o foco volta ao campo.
    field.current?.focus();

    startTransition(async () => {
      const result = await sendMessage(draft, text);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      // Há mensagens que não precisam do modelo («na B201», os detalhes, o «sim»): não
      // dizem nada sobre ele, e o aviso fica como estava.
      if (result.usedAi) setAiDown(false);
      else if (result.aiFailed) setAiDown(true);
      setDraft(result.draft);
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
    <section className="panel chat" aria-labelledby="chat-title">
      <h2 id="chat-title" className="panel-bar">
        Assistente
      </h2>
      <ol
        ref={transcript}
        className="transcript"
        aria-live="polite"
        aria-labelledby="chat-title"
        tabIndex={0}
      >
        {messages.map((message, index) => (
          <li key={index} className={`message ${message.from}`}>
            <span className="message-from">
              {message.from === "user" ? "Tu" : "Assistente"}
            </span>
            <span className="message-text">
              {message.text}
              {message.link && (
                <>
                  {" "}
                  <Link href={message.link} className="message-link">
                    Ver o registo <span aria-hidden="true">→</span>
                  </Link>
                </>
              )}
            </span>
          </li>
        ))}
        {pending && (
          <li className="message assistant">
            <span className="message-from">Assistente</span>
            <Thinking />
          </li>
        )}
      </ol>
      {aiDown && (
        <p className="chat-status">
          A IA não está disponível de momento: o assistente faz perguntas fixas.
        </p>
      )}
      {error && (
        <p role="alert" className="chat-status error">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="chat-form">
        <label htmlFor="message" className="visually-hidden">
          Mensagem
        </label>
        <input
          ref={field}
          id="message"
          name="message"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={1000}
          placeholder="Escreve uma mensagem…"
          autoComplete="off"
        />
        <button
          type="submit"
          className="button"
          disabled={pending || !input.trim()}
        >
          Enviar
        </button>
      </form>
      <p className="chat-note">
        Pode perceber mal o que escreves. Não escrevas números de documentos ou
        de cartões.
      </p>
    </section>
  );
}
