//frontend/ChatApp.tsx
import { useEffect, useRef, useState } from "react";
import MessageList from "../components/MessageList";
import ChatInput from "../components/ChatInput";
import AgentDropdown from "../components/AgentDropdown";
import type { ChatMessage, BlockQuestionPayload } from "../types/types";
import "../App.css";
import axios from 'axios'

  function createThreadId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

function getOrCreateThreadId(): string {
  let threadId = localStorage.getItem("chat_thread_id");

  if (!threadId) {
    threadId = createThreadId();
    localStorage.setItem("chat_thread_id", threadId);
  }

  return threadId;
}

export default function ChatApp() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);
  const isResizingRef = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);
  const lastIdRef = useRef<string | null>(null);
  const [user, setUser] = useState<{ username: string;role: "admin" | "user" } | null>(null)
  const [userLoading, setUserLoading] = useState(true);
  const [agent, setAgent] = useState<string>(() => {
    return localStorage.getItem("selected_agent") || "designer";
  });

  useEffect(() => {
    localStorage.setItem("selected_agent", agent);
  }, [agent]);

  const api = axios.create({
    baseURL: import.meta.env.VITE_BASE_URL,
    withCredentials: true
  });

  api.interceptors.response.use(
    res => res,
    err => {
      if (err.response?.status === 401) {
        console.warn("Auth not ready yet");
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(err);
    }
  );

  const [threadId, setThreadId] = useState(() => getOrCreateThreadId());

  const loadUser = async () => {
    setUserLoading(true);
      try {
        const { data } = await api.get("/api/auth/whoami");
        setUser(data);
      } catch {
        setUser(null);
      } finally {
        setUserLoading(false);
      }
  };

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    window.addEventListener("auth-maybe-changed", loadUser);
    return () => window.removeEventListener("auth-maybe-changed", loadUser);
  }, []);

  /* scroll alas */
  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
    });
  }, [messages]);

  /* load */
   useEffect(() => {
    if (userLoading || !user) return

    async function load() {
      const { data }: { data: ChatMessage[] } = await api.get(`/api/chat-ui/thread/${threadId}`)

      setMessages(data);
      lastIdRef.current = data.at(-1)?.id ?? null;
    }
    load();
  }, [threadId, userLoading, user]);



  /* submit */
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (userLoading) return;
    if (!user) {
      alert("Sign in first");
      return;
    }

    const text = input.trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: createThreadId(), // MessageID, using the same tools at the moment
      role: user?.role ?? "user",
      content: text,
      username: user.username
    };

    setInput("");
    setMessages((m) => [...m, userMsg]);

    const { data } = await api.post("/api/chat-ui/message", {
      message: userMsg,
      threadId,
      agent
    });

    console.log(data)

    if (data?.Answer) {

      setMessages(m => [
        ...m,
        {
          id: createThreadId(), // MessageId, using the same tool at the moment
          role: data.role ?? "system",
          content: data.Answer,
          username: user.username
        }
      ]);
    }
  }

  /* polling */
  useEffect(() => {
    if (userLoading || !user) return;

    let cancelled = false;

    async function poll() {
      try {
        const { data }: { data: ChatMessage[] } =
          await api.get("/api/chat-ui/message/results", {
            params: {
              threadId,
              lastId: lastIdRef.current
            }
          });

        if (!cancelled && data.length) {
          setMessages(prev => {
            const ids = new Set(prev.map(m => m.id));
            return [...prev, ...data.filter(m => !ids.has(m.id))];
          });

          lastIdRef.current = data.at(-1)!.id;
        }
      } catch (err) {
        console.error(err)
      }

      if (!cancelled) {
        setTimeout(poll, 1000);
      }
    }

    poll();
    return () => {
      cancelled = true;
    };
  }, [threadId, userLoading, user]);


  /* Clear */
  async function clearHistory() {
    const threadId = localStorage.getItem("chat_thread_id");

    if (threadId) {
      await api.delete(`/api/chat-ui/thread/${threadId}`);
    }

    // resetoi kaikki
    const newThreadId = createThreadId();
    localStorage.setItem("chat_thread_id", newThreadId);

    setMessages([]);
    lastIdRef.current = null;
    setThreadId(newThreadId);
  }

  useEffect(() => {
    const handler = (event: Event) => {
      const e = event as CustomEvent<BlockQuestionPayload>;
      void onBlockQuestion(e); // ei jää unhandled promise warningia
    };

    async function onBlockQuestion(e: CustomEvent<BlockQuestionPayload>) {
      if (!userLoading && user) {
        const { blockText, filePath, question, blocks } = e.detail;

        const context =
          blocks
            ? blocks
                .map(b => b.text)
                .map(text =>
                  text
                    .split(/\r?\n/)
                    .filter(line => !line.trim().startsWith("<!--"))
                    .join("\n")
                )
                .join("\n")
            : (blockText ?? "")
                .split(/\r?\n/)
                .filter(line => !line.trim().startsWith("<!--"))
                .join("\n");

        const content = [
          `
          This message was generated when the user clicked on a text block.
          ""
          Context ${filePath} (read this file before making any changes):`,
          "",
          context,
          "",
          "User question:",
          question,
          "",

        ].join("\n");

        const userMsg = {
          id: createThreadId(),
          role: user.role,
          content,
          username: user.username
        };

        setMessages(m => [...m, userMsg]);

        const { data } = await api.post("/api/chat-ui/message", {
          message: userMsg,
          threadId
        });

        if (data?.Answer) {
          setMessages(m => [
            ...m,
            {
              id: createThreadId(),
              role: data.role ?? "system",
              content: data.Answer,
              username: user.username
            }
          ]);
        }
      }
    }

    window.addEventListener("chat-ai-block-question", handler);
    return () => {
      window.removeEventListener("chat-ai-block-question", handler);
    };
  }, [userLoading, user, threadId]);


    /* Resize chat*/
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!inputRef.current) return;

    isResizingRef.current = true;

    startYRef.current = e.clientY;
    startHeightRef.current =
      inputRef.current.getBoundingClientRect().height;
    
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isResizingRef.current) return;
    if (!panelRef.current || !inputRef.current) return;

    const delta = startYRef.current - e.clientY;
    const newHeight = startHeightRef.current + delta;

    const minInput = 40;
    const maxInput = 500;

    const clamped = Math.min(
      Math.max(newHeight, minInput),
      maxInput
    );

    inputRef.current.style.height = `${clamped}px`;

    // Jos paneeli on resizattu, varmista että viimeinen viesti pysyy näkyvissä
    const messagesContainer = messagesRef.current;
    if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    isResizingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    e.currentTarget.releasePointerCapture(e.pointerId);
  }


  return (
    <div className="chat-panel" ref={panelRef}>
      {userLoading ? (
        <div className="loading">Ladataan käyttäjää…</div>
      ) : (
        <>
          <MessageList messages={messages} messagesRef={messagesRef} />

          <div
            id="resize-handle"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />

          <div className="input-form" ref={inputRef}>
            <ChatInput input={input} setInput={setInput} onSubmit={onSubmit} />
          </div>

          <div className="btn-dropdown-row">
            <div className="clear-btn">
              <button onClick={clearHistory}>Clear history</button>
            </div>

            {user?.role === "admin" && (
              <div className="agent-dropdown-container">
                <AgentDropdown value={agent} onChange={setAgent} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
