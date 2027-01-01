import { ChatBox } from "./chat-box";

export const metadata = { title: "Assistente" };

export default function ChatPage() {
  return (
    <main className="page page-width">
      <h1 className="page-title">Assistente</h1>
      <ChatBox />
    </main>
  );
}
