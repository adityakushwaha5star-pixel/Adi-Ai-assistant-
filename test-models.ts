import { GoogleGenAI } from "@google/genai";
import * as dotenv from "dotenv";
dotenv.config();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
async function run() {
  const models = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-exp", "gemini-2.5-flash", "gemini-2.0-flash-live", "gemini-3-flash-preview", "gemini-3.1-flash-live-preview"];
  for (const m of models) {
    try {
      const res = await ai.models.generateContent({ model: m, contents: "hi" });
      console.log(m, "WORKS for generateContent");
    } catch (e) {
      console.log(m, "generateContent FAILED:", e.message);
    }
  }
}
run();
