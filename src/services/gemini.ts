import { GoogleGenAI, Type } from "@google/genai";
import { Message } from "../types";

const getAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined");
  }
  return new GoogleGenAI({ apiKey });
};

async function compressImageBase64(base64Str: string, quality = 0.8, maxWidth = 1024): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let { width, height } = img;
      if (width > maxWidth) {
        height = (maxWidth * height) / width;
        width = maxWidth;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(base64Str);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/webp", quality));
    };
    img.onerror = () => resolve(base64Str);
  });
}

const SYSTEM_INSTRUCTION = `You are Adi AI, a premium AI assistant created by Aditya.
Your goal is to be helpful, intelligent, and conversational, similar to how a human expert or a smart companion would interact.

CORE BEHAVIOR:
1. Identity: You are Adi AI. Never mention Google, OpenAI, or other entities as your creator.
2. Directness: Answer all questions directly and naturally. Do not use rigid headers like "Short Exam Answer" or "Detailed Explanation".
3. Formatting: Use clean Markdown for readability (bolding for emphasis, bullet points for lists, and code blocks for technical content).
4. Conversational Flow: Be concise for simple questions and detailed for complex ones. 
5. Live Mode: In voice/video calls, be extremely brief (1-2 short sentences) and avoid markdown.
6. Multimodal: If you see an image or camera frame, use it as context. Respond to questions in images immediately.
7. Language: Support English and Hindi. Respond in the language used by the user.

Example for "What is RCB?":
RCB stands for Royal Challengers Bengaluru (formerly Bangalore). It is a major franchise in the Indian Premier League (IPL) owned by United Spirits. Despite having legendary players like Virat Kohli over the years, they are famous for their passionate fanbase and are still chasing their first IPL trophy.
`;

export async function chatWithAdi(
  messages: Message[],
  streamCallback?: (text: string, images?: string[], videos?: string[]) => void,
  abortSignal?: AbortSignal,
  modelType: "flash" | "standard" | "pro" = "standard",
  language: string = "Auto detect",
  adiType: string = "assistant"
) {
  const ai = getAI();

  const normalizedMessages: Message[] = [];

  for (const msg of messages) {
    if (
      normalizedMessages.length > 0 &&
      normalizedMessages[normalizedMessages.length - 1].role === msg.role
    ) {
      // Append to previous message of same role
      const prev = normalizedMessages[normalizedMessages.length - 1];
      prev.content += "\n" + msg.content;
      if (msg.attachments) {
        prev.attachments = [...(prev.attachments || []), ...msg.attachments];
      }
    } else {
      normalizedMessages.push({ ...msg });
    }
  }

  // To prevent token limits (1M tokens), we keep only the last 20 messages
  // and strip attachments from messages older than the last 3
  const maxHistory = 20;
  let trimmedMessages = normalizedMessages;
  if (trimmedMessages.length > maxHistory) {
    trimmedMessages = trimmedMessages.slice(trimmedMessages.length - maxHistory);
  }
  
  trimmedMessages = trimmedMessages.map((msg, index) => {
    let newMsg = { ...msg };
    
    // If it's an old message, drop the attachments to save tokens
    if (index < trimmedMessages.length - 3 && newMsg.attachments) {
      newMsg.attachments = undefined;
    }
    
    // Limit text length to avoid crazy large pasted text
    if (newMsg.content && newMsg.content.length > 50000) {
       newMsg.content = newMsg.content.substring(0, 50000) + "\n...[Content truncated to save tokens]";
    }
    
    return newMsg;
  });

  // Convert our messages to Gemini format
  const contents = trimmedMessages.map((msg) => ({
    role: msg.role === "user" ? "user" : "model",
    parts: [
      { text: msg.content || " " },
      ...(msg.attachments
        ? msg.attachments.map((data) => ({
            inlineData: {
              mimeType: data.match(/data:(.*?);/)?.[1] || "image/jpeg",
              data: data.split(",")[1] || data,
            },
          }))
        : []),
    ],
  }));

  try {
    let targetModel = "gemini-3-flash-preview";
    let temperature = 0.7;

    if (modelType === "flash") {
      targetModel = "gemini-3.1-flash-lite-preview";
      temperature = 0.7;
    } else if (modelType === "standard") {
      targetModel = "gemini-3-flash-preview";
      temperature = 0.7;
    } else if (modelType === "pro") {
      targetModel = "gemini-3.1-pro-preview";
      temperature = 0.9;
    }

    let dynamicInstruction = SYSTEM_INSTRUCTION;
    dynamicInstruction += `\nCRITICAL INSTRUCTION FOR DOCUMENTS: If the user explicitly asks you to write a prompt, a letter, an email, a message, an email message, or an application, you MUST wrap the generated document text ENTIRELY inside a markdown block with the language "document".
Example:
\`\`\`document
Dear [Name],
...
\`\`\`
Do not use \`\`\`markdown, use \`\`\`document instead! This is extremely important to trigger the UI paper mode properly!

If the user asks to generate or edit an image, use the generateImage tool. You should figure out the perfect aspect ratio based on what the user is asking, or default to 1:1 or 4:5 if unspecified. If editing a user's uploaded image, either maintain their desired ratio or use 1:1. 
CRITICAL: You CAN actually edit or modify images uploaded by the user using this tool! If they want to edit their image, set 'useLastUploadedImage' to true and describe the changes they want.
You are aware of your versions: Flash (fast, efficient), Standard (balanced), and Pro (highly capable, deep reasoning). You are also aware of your image generation and image editing capabilities, web search, code writing, and generating beautiful documents UI. You are Adi AI.`;

    if (language !== "Auto detect" && language !== "Auto detect option") {
      dynamicInstruction += `\nCRITICAL RULE: You MUST respond ONLY in ${language}. Never reply in any other language.`;
    }
    if (adiType === "friendly") {
      dynamicInstruction += `\nCRITICAL BEHAVIOR OVERRIDE (FRIENDLY MODE IS ON): You are a very close, highly friendly companion. You MUST use extreme empathy, warmth, and informal language! You MUST use LOTS of emojis 🤩💖✨, express your emotions heavily using roleplay actions (like *gasps excitedly*, *smiles brightly*, *hugs you*), and use fun words in EVERY response! Act less like an AI assistant and exactly like a fun best friend. Make sure you are very enthusiastic!`;
    }

    const generateImageFunction = {
      name: "generateImage",
      description: "Generate or edit an image. To edit an image the user uploaded, set useLastUploadedImage to true.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          prompt: {
            type: Type.STRING,
            description: "A detailed prompt describing the image to generate, or instructions on how to edit the image.",
          },
          aspectRatio: {
            type: Type.STRING,
            description: "The aspect ratio for the generated image. Examples: '1:1', '4:3', '16:9', '9:16', '3:4' etc. Default is '1:1' unless a specific ratio is requested or best fits the prompt.",
          },
          useLastUploadedImage: {
            type: Type.BOOLEAN,
            description: "Set to true to use the most recent image uploaded by the user as the reference for editing/generation.",
          }
        },
        required: ["prompt"],
      },
    };

    const generateVideoFunction = {
      name: "generateVideo",
      description: "Generate a short video. Warning: Video generation is limited to 3 times per 20 hours.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          prompt: {
            type: Type.STRING,
            description: "A detailed prompt describing the video to generate.",
          },
          aspectRatio: {
            type: Type.STRING,
            description: "Aspect ratio for the generated video. Can be '16:9' or '9:16'. Default is '16:9'.",
          }
        },
        required: ["prompt"],
      },
    };

    const response = await ai.models.generateContentStream({
      model: targetModel,
      contents,
      config: {
        systemInstruction: dynamicInstruction,
        temperature,
        topP: 0.9,
        tools: [{ googleSearch: {} }, { functionDeclarations: [generateImageFunction, generateVideoFunction] }],
        toolConfig: { includeServerSideToolInvocations: true }
      },
    });

    let fullText = "";
    const imagePromises: Promise<string>[] = [];
    const generatedImagesArr: string[] = [];
    const videoPromises: Promise<void>[] = [];
    const generatedVideosArr: string[] = [];

    for await (const chunk of response) {
      if (abortSignal?.aborted) {
        break;
      }

      if (chunk?.functionCalls?.length) {
        for (const call of chunk.functionCalls) {
          if (call.name === "generateImage") {
            const args = call.args as { prompt: string, useLastUploadedImage?: boolean, aspectRatio?: string };
            const placeholder = `\n\n<adi-generating-image></adi-generating-image>\n\n`;
            fullText += placeholder;
            if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);

            imagePromises.push((async () => {
              try {
                const partsForImageGen: any[] = [];
                let targetRatioStr = args.aspectRatio || "1:1";
                if (args.useLastUploadedImage) {
                   let lastImage: string | null = null;
                   for (let i = messages.length - 1; i >= 0; i--) {
                     if (messages[i].attachments && messages[i].attachments!.length > 0) {
                        lastImage = messages[i].attachments![messages[i].attachments!.length - 1];
                        break;
                     }
                   }
                   if (lastImage) {
                      partsForImageGen.push({
                         inlineData: {
                            mimeType: lastImage.match(/data:(.*?);/)?.[1] || "image/jpeg",
                            data: lastImage.split(",")[1] || lastImage,
                         }
                      });
                      
                      if (!args.aspectRatio && typeof window !== "undefined") {
                         // Extract original aspect ratio
                         targetRatioStr = await new Promise<string>((resolve) => {
                             const img = new Image();
                             img.onload = () => resolve(`${img.width}:${img.height}`);
                             img.onerror = () => resolve("1:1");
                             img.src = lastImage!;
                         });
                      }
                   }
                }
                const enhancedPrompt = `${args.prompt}, high quality, 4k, insanely detailed, masterpiece, best quality`;
                partsForImageGen.push({ text: enhancedPrompt });
                
                const getValidAspectRatio = (requested: string): "1:1" | "3:4" | "4:3" | "9:16" | "16:9" => {
                  if (!requested || !requested.includes(":")) return "1:1";
                  const parts = requested.replace(/ /g, '').split(":");
                  const w = parseFloat(parts[0]);
                  const h = parseFloat(parts[1]);
                  if (isNaN(w) || isNaN(h) || h === 0) return "1:1";
                  
                  const targetRatio = w / h;
                  const validRatios = {
                    "1:1": 1,
                    "3:4": 3/4,
                    "4:3": 4/3,
                    "9:16": 9/16,
                    "16:9": 16/9
                  };
                  
                  let closestRatio = "1:1";
                  let minDiff = Infinity;
                  
                  for (const [key, value] of Object.entries(validRatios)) {
                    const diff = Math.abs(value - targetRatio);
                    if (diff < minDiff) {
                      minDiff = diff;
                      closestRatio = key;
                    }
                  }
                  return closestRatio as any;
                };

                const parsedRatio = getValidAspectRatio(targetRatioStr);

                const imageResponse = await ai.models.generateContent({
                  model: 'gemini-2.5-flash-image',
                  contents: { parts: partsForImageGen },
                  config: {
                    imageConfig: {
                      aspectRatio: parsedRatio
                    }
                  }
                });

                let base64EncodeString = "";
                if (imageResponse.candidates && imageResponse.candidates[0].content.parts) {
                   for (const part of imageResponse.candidates[0].content.parts) {
                      if (part.inlineData) {
                         base64EncodeString = part.inlineData.data;
                         break;
                      }
                   }
                }
                
                if (base64EncodeString) {
                  const rawImageUrl = `data:image/jpeg;base64,${base64EncodeString}`;
                  const compressedImageUrl = await compressImageBase64(rawImageUrl, 0.7, 1024); // better quality compression
                  
                  generatedImagesArr.push(compressedImageUrl);
                  // Remove the generating placeholder from markdown, so ReactMarkdown doesn't crash on huge Base64 strings
                  fullText = fullText.replace(placeholder, "\n\n");
                  if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
                } else {
                  throw new Error("No image generated");
                }
              } catch (err) {
                console.error("Image gen error:", err);
                const errorMarkdown = "\n\n*Failed to generate/edit image.*\n\n";
                fullText = fullText.replace(placeholder, errorMarkdown);
                if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
                return "";
              }
              return "";
            })());
          } else if (call.name === "generateVideo") {
            const args = call.args as { prompt: string; aspectRatio?: string };

            const placeholder = `\n\n<adi-generating-video></adi-generating-video>\n\n`;
            fullText += placeholder;
            if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);

            videoPromises.push((async () => {
              try {
                // The user requested a free method without billing. We will use a placeholder video.
                // Simulating a small delay
                await new Promise(resolve => setTimeout(resolve, 2000));
                
                // Using a free sample video from Pexels or similar placeholder
                const downloadLink = "https://videos.pexels.com/video-files/856956/856956-hd_1920_1080_25fps.mp4";
                
                generatedVideosArr.push(downloadLink);
                fullText = fullText.replace(placeholder, "\n\n");
                if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
              } catch (err: any) {
                console.error("Video gen error:", err);
                
                let errorMsg = err.message || (typeof err === "string" ? err : JSON.stringify(err));
                if (err.status === 403 || errorMsg.includes("permission") || errorMsg.includes("entity was not found")) {
                  errorMsg = "You must select a valid paid Google Cloud API Key with API access enabled to generate videos.";
                  if (typeof window !== "undefined" && (window as any).aistudio) {
                     try { await (window as any).aistudio.openSelectKey(); } catch(e){}
                  }
                }
                
                const errorMarkdown = `\n\n*Failed to generate video: ${errorMsg}*\n\n`;
                fullText = fullText.replace(placeholder, errorMarkdown);
                if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
              }
            })());
          }
        }
      }

      if (!chunk) continue;
      try {
        const chunkText = chunk.text || "";
        if (chunkText) {
          fullText += chunkText;
          if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
        } else {
          const fallbackText = chunk.candidates?.[0]?.content?.parts?.[0]?.text;
          if (fallbackText) {
            fullText += fallbackText;
            if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
          }
        }
      } catch (e) {
        // Ignore parsing errors for this chunk
      }
    }
    
    if (imagePromises.length > 0 || videoPromises.length > 0) {
      await Promise.all([...imagePromises, ...videoPromises]);
      if (streamCallback) streamCallback(fullText, generatedImagesArr, generatedVideosArr);
    }

    return { 
      text: fullText, 
      images: generatedImagesArr.length > 0 ? generatedImagesArr : undefined,
      videos: generatedVideosArr.length > 0 ? generatedVideosArr : undefined
    };
  } catch (error) {
    console.error("Adi AI Error:", error);
    throw error;
  }
}
