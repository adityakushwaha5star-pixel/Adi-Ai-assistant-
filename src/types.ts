export type Role = "user" | "assistant";

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
  attachments?: string[]; // base64 strings
  generatedImages?: string[];
  generatedVideos?: string[];
  isStudyMode?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt?: Date;
  isPinned?: boolean;
}

export interface SavedAnswer {
  id: string;
  title: string;
  content: string;
  timestamp: Date;
}
