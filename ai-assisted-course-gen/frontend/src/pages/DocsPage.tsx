import { useRef, useState, useEffect } from "react";
import ChatApp from "../app/ChatApp";
import { useParams } from "react-router-dom";

export function UserDocsPage() {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!e.data || e.data.type !== "AI_BLOCK_QUESTION") return;

      window.dispatchEvent(
        new CustomEvent("chat-ai-block-question", {
          detail: e.data.payload
        })
      );
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    let alive = true;

    async function sendHeartbeat() {
      if (!alive) return;

      try {
        await fetch("/api/user/docs/heartbeat", {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // ei tehdä mitään – idle-timeout hoitaa
      }
    }

    sendHeartbeat();

    const id = setInterval(sendHeartbeat, 20_000);

    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const [chatOpen, setChatOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);

    function onPointerDown(e: React.PointerEvent) {
    resizingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!resizingRef.current || !wrapperRef.current) return;

    const newWidth = window.innerWidth - e.clientX;
    wrapperRef.current.style.width =
      Math.max(75, newWidth) + "px";
  }

  function onPointerUp(e: React.PointerEvent) {
    resizingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    e.currentTarget.releasePointerCapture(e.pointerId);
  }
  
  return (
    <>
      <div className="iframe-page">
        <iframe
          id="docs"
          src={`/api/user/docs/preview`} // proxy backendille
          onLoad={() => {window.dispatchEvent(new Event("auth-maybe-changed"));}}
          tabIndex={0}
          style={{ width: "100%", height: "100%", border: "none", pointerEvents: "auto" }}
        />
      </div>
      <button
        onClick={async () => {
          if (!confirm("Are you sure you want to restore the material to its original state? All your changes will be lost.")) {
            return;
          }

          await fetch("/api/user/docs/preview/reset", {
            method: "POST",
          });

          // reload iframe
          const iframe = document.getElementById("docs") as HTMLIFrameElement;
          iframe.contentWindow?.location.reload();

        }}
        style={{
          position: "fixed",
          top: 50,
          right: 20,
          height: 35,
          width: 150,
          zIndex: 999,
          padding: "12px 16px",
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
          borderRadius: 6,
          boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
        }}
      >
        Reset material
      </button>

      {/* TOGGLE */}
      <button
        id="toggle-chat"
        onClick={() => setChatOpen(o => !o)}
        style={{
          position: "fixed",
          bottom: 0,
          right: 0,
          width: 90,
          height: 35,
          zIndex: 2000,
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
        }}
      >
        {chatOpen ? "✖ Chat" : "💬 Chat"}
      </button>

      {/* CHAT WRAPPER */}

        <div
          ref={wrapperRef}
          style={{
            position: "fixed",
            bottom: 0,
            right: 0,
            width: 360,
            maxWidth: "98%",
            height: "100%",
            zIndex: 1500,
            background: "#111",
            boxShadow: "-2px 0 10px rgba(0,0,0,0.4)",
            display: chatOpen ? "block" : "none",
          }}
        >
          {/* RESIZER */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 6,
              height: "100%",
              cursor: "col-resize",
              zIndex: 99999999,
              pointerEvents: "auto",
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />

          {/* CHAT (EI IFRAMEA) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "auto",
            }}
          >
            <ChatApp />
          </div>
        </div>
    </>
  );
}


export function DocsPage() {
  const [chatOpen, setChatOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!e.data || e.data.type !== "AI_BLOCK_QUESTION") return;

      window.dispatchEvent(
        new CustomEvent("chat-ai-block-question", {
          detail: e.data.payload
        })
      );
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function onPointerDown(e: React.PointerEvent) {
    resizingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!resizingRef.current || !wrapperRef.current) return;

    const newWidth = window.innerWidth - e.clientX;
    wrapperRef.current.style.width =
      Math.max(75, newWidth) + "px";
  }

  function onPointerUp(e: React.PointerEvent) {
    resizingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  return (
    <>
      <div className="iframe-page">
      {/* DOCS */}
        <iframe
        id="docs"
        src="/api/docs/preview/"
        onLoad={() => {window.dispatchEvent(new Event("auth-maybe-changed"));}}
        tabIndex={0}
        style={{
            width: "100%",
            height: "100%",
            border: "none",
            pointerEvents: "auto",
        }}
        />
      </div>
      <button
        onClick={async () => {
          if (!confirm("Are you sure you want to restore the material to its current original gitlab state? All your changes will be lost.")) {
            return;
          }

          await fetch("/api/docs/preview/reset", {
            method: "POST",
          });

          // reload iframe
          const iframe = document.getElementById("docs") as HTMLIFrameElement;
          iframe.contentWindow?.location.reload();

        }}
        style={{
          position: "fixed",
          top: 50,
          right: 20,
          height: 35,
          width: 150,
          zIndex: 999,
          padding: "12px 16px",
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
          borderRadius: 6,
          boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
        }}
      >
        Reset to origin
      </button>
      {/* TOGGLE */}
      <button
        id="toggle-chat"
        onClick={() => setChatOpen(o => !o)}
        style={{
          position: "fixed",
          bottom: 0,
          right: 0,
          width: 90,
          height: 35,
          zIndex: 2000,
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
        }}
      >
        {chatOpen ? "✖ Chat" : "💬 Chat"}
      </button>

      {/* CHAT WRAPPER */}

        <div
          ref={wrapperRef}
          style={{
            position: "fixed",
            bottom: 0,
            right: 0,
            width: 360,
            maxWidth: "98%",
            height: "100%",
            zIndex: 1500,
            background: "#111",
            boxShadow: "-2px 0 10px rgba(0,0,0,0.4)",
            display: chatOpen ? "block" : "none",
          }}
        >
          {/* RESIZER */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 6,
              height: "100%",
              cursor: "col-resize",
              zIndex: 99999999,
              pointerEvents: "auto",
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />

          {/* CHAT (EI IFRAMEA) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "auto",
            }}
          >
            <ChatApp />
          </div>
        </div>
    </>
  );
}

export function FilesPage() {
  const [chatOpen, setChatOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);
  const params = useParams<{
      filename?: string;
      "*": string;
  }>();

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!e.data || e.data.type !== "AI_BLOCK_QUESTION") return;

      window.dispatchEvent(
        new CustomEvent("chat-ai-block-question", {
          detail: e.data.payload
        })
      );
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  let iframeSrc: string;

  if (params["*"] !== undefined) {
    // docs-structure/foo/bar
    iframeSrc = `/api/files/preview/docs-structure/${params["*"]}`;
  } else if (params.filename) {
    iframeSrc = `/api/files/preview/${encodeURIComponent(params.filename)}`;
  } else {
    return <div>File not found</div>;
  }
  

  function onPointerDown(e: React.PointerEvent) {
    resizingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!resizingRef.current || !wrapperRef.current) return;

    const newWidth = window.innerWidth - e.clientX;
    wrapperRef.current.style.width =
      Math.max(75, newWidth) + "px";
  }

  function onPointerUp(e: React.PointerEvent) {
    resizingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  return (
    <>
      <div className="iframe-page">
      {/* DOCS */}
        <iframe
        id="docs"
        src={iframeSrc}
        onLoad={() => {window.dispatchEvent(new Event("auth-maybe-changed"));}}
        tabIndex={0}
        style={{
            width: "100%",
            height: "100%",
            border: "none",
            pointerEvents: "auto",
        }}
        />
      </div>
      <button
        onClick={async () => {
          if (!confirm("Are you sure you want to restore the material to its current original gitlab state? All your changes will be lost.")) {
            return;
          }

          await fetch("/api/docs/preview/reset", {
            method: "POST",
          });

          // reload iframe
          const iframe = document.getElementById("docs") as HTMLIFrameElement;
          iframe.contentWindow?.location.reload();

        }}
        style={{
          position: "fixed",
          top: 50,
          right: 20,
          height: 35,
          width: 150,
          zIndex: 999,
          padding: "12px 16px",
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
          borderRadius: 6,
          boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
        }}
      >
        Reset to origin
      </button>
      {/* TOGGLE */}
      <button
        id="toggle-chat"
        onClick={() => setChatOpen(o => !o)}
        style={{
          position: "fixed",
          bottom: 0,
          right: 0,
          width: 90,
          height: 35,
          zIndex: 2000,
          background: "#2563eb",
          color: "#fff",
          border: "none",
          cursor: "pointer",
        }}
      >
        {chatOpen ? "✖ Chat" : "💬 Chat"}
      </button>

      {/* CHAT WRAPPER */}
      {chatOpen && (
        <div
          ref={wrapperRef}
          style={{
            position: "fixed",
            bottom: 0,
            right: 0,
            width: 360,
            maxWidth: "98%",
            height: "100%",
            zIndex: 1500,
            background: "#111",
            boxShadow: "-2px 0 10px rgba(0,0,0,0.4)",
          }}
        >
          {/* RESIZER */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 6,
              height: "100%",
              cursor: "col-resize",
              zIndex: 99999999,
              pointerEvents: "auto",
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />

          {/* CHAT (EI IFRAMEA) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "auto",
            }}
          >
            <ChatApp />
          </div>
        </div>
      )}
    </>
  );
}
