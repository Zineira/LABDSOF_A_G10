import { ChatBox } from "./chat/chat-box";
import { ReportForm } from "./report-form";

export default function Home() {
  return (
    <main className="page page-width">
      <h1 className="page-title">Perdeste ou encontraste algo?</h1>
      <div className="home-stack">
        <ChatBox />
        <ReportForm />
      </div>
    </main>
  );
}
