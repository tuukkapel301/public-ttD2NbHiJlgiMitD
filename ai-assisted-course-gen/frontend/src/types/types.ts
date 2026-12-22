export type ChatMessage = {
  id: string,
  role: "user" | "ai" | "system" | "admin";
  content: string;
  username: string
};

export interface BlockQuestionPayload {
  filePath: string;
  question: string;
  blockText?: string;
  blocks?: {
    id: string;
    text: string;
  }[];
}