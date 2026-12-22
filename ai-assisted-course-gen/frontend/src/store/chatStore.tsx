import { create } from "zustand";

export type Role = "user" | "ai";

export interface ChatMessage {
  role: Role;
  content: string;
}

interface ChatState {
  threadId: string;
  messages: ChatMessage[];

  setThreadId: (id: string) => void;
  addMessage: (msg: ChatMessage) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  threadId: "",
  messages: [],

  setThreadId: (id) => set({ threadId: id, messages: [] }),

  addMessage: (msg) =>
    set((state) => ({ messages: [...state.messages, msg] })),
}));
