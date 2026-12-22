import type { ChatMessage } from "../types/types";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  messages: ChatMessage[];
  messagesRef: React.RefObject<HTMLDivElement | null>;
};

export default function MessageList({ messages, messagesRef }: Props) {
  return (
    <div id="messages" ref={messagesRef}>
      {messages.map((m, i) => (
        <div key={i} className="msg-container">
          <div className={`msg-${m.role}-container`}>
            <div className={`msg-${m.role}`}>
              <div className={`msg-${m.role}-content`}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {m.content}
                </ReactMarkdown>
              </div>
              <div className={`msg-${m.role}-role`}>{m.role}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
