import { GoogleGenAI } from "@google/genai";
async function run() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
     const res = await ai.models.generateContent({
       model: 'gemini-2.5-flash-image',
       contents: "a dog",
       config: { imageConfig: { aspectRatio: "4:5" as any } }
     });
     console.log("Success with 4:5");
  } catch (e: any) {
     console.error("Error with 4:5:", e.message);
  }
}
run();
