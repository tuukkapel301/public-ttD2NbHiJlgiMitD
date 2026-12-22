export type ChatMessage = {
  id: string;
  role: "user" | "ai" | "system";
  content: string;
  timestamp?: string;
  userId?: string;
}