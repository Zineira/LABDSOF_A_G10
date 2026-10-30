import Link from "next/link";
import { ChatBox } from "./chat-box";

export default function ChatPage() {
  return (
    <main>
      <h1>Assistente de perdidos e achados</h1>
      <p>
        Conta o que perdeste ou encontraste. O assistente pergunta o que falta e
        guarda o registo no fim.
      </p>
      <p className="note">
        O assistente usa um modelo de linguagem e pode perceber mal o que
        escreves. Não escrevas números de documentos ou de cartões.
      </p>
      <ChatBox />
      <p>
        <Link href="/">Prefiro o formulário</Link>
      </p>
    </main>
  );
}
