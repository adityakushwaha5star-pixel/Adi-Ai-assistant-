import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";

const customTheme: any = {
  'code[class*="language-"]': {
    color: 'black',
    background: 'none',
    fontFamily: 'monospace',
    textAlign: 'left',
    whiteSpace: 'pre',
    wordSpacing: 'normal',
    wordBreak: 'normal',
    wordWrap: 'normal',
    lineHeight: '1.5',
    tabSize: 4,
    hyphens: 'none',
  },
  'pre[class*="language-"]': {
    color: 'black',
    background: '#f8f8f8',
  },
  'comment': { color: 'gray' },
  'prolog': { color: 'gray' },
  'doctype': { color: 'gray' },
  'cdata': { color: 'gray' },
  'punctuation': { color: 'black' },
  'namespace': { opacity: '.7' },
  'property': { color: 'red' },
  'tag': { color: 'blue' },
  'boolean': { color: 'red' },
  'number': { color: 'red' },
  'constant': { color: 'red' },
  'symbol': { color: 'red' },
  'deleted': { color: 'red' },
  'selector': { color: 'blue' },
  'attr-name': { color: 'red' },
  'string': { color: 'red' },
  'char': { color: 'red' },
  'builtin': { color: 'blue' },
  'inserted': { color: 'blue' },
  'operator': { color: 'black' },
  'entity': { color: 'blue', cursor: 'help' },
  'url': { color: 'blue' },
  'variable': { color: 'black' },
  'atrule': { color: 'blue' },
  'attr-value': { color: 'red' },
  'keyword': { color: 'blue' },
  'function': { color: 'blue' },
  'class-name': { color: 'blue' },
  'regex': { color: 'red' },
  'important': { color: 'red', fontWeight: 'bold' },
  'bold': { fontWeight: 'bold' },
  'italic': { fontStyle: 'italic' }
};
import {
  Copy,
  Share2,
  Download,
  Volume2,
  VolumeX,
  User,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  Check,
  Pencil,
  X,
  MoreVertical,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Message, ChatSession } from "../types";
import { generateNotesPDF } from "../lib/pdf";

interface MessageBubbleProps {
  message: Message;
  onEdit?: (messageId: string, newContent: string) => void;
  onRegenerate?: (messageId: string) => void;
  voiceSetting?: string;
}

export default function MessageBubble({ message, onEdit, onRegenerate, voiceSetting = "Voice 1 (Understandable Male)" }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const [displayText, setDisplayText] = useState(message.content);
  const [isTyping, setIsTyping] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(message.content);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);
  const [showMore, setShowMore] = useState(false);
  const textRef = useRef(message.content);

  const [showActions, setShowActions] = useState(false);

  const handleDownloadImage = (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = `adi-ai-generated-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShareImage = async (url: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const file = new File([blob], "adi-ai-generated.png", { type: blob.type });
      if (navigator.share) {
        await navigator.share({
          title: "Image from Adi AI",
          files: [file],
        });
      } else {
        alert("Sharing is not supported on this device.");
      }
    } catch (err) {
      console.error("Error sharing image", err);
      alert("Could not share image.");
    }
  };

  useEffect(() => {
    if (isUser) {
      setDisplayText(message.content);
      return;
    }

    // Update immediately to keep up with stream speed
    setDisplayText(message.content);

    if (message.content !== textRef.current) {
      setIsTyping(true);
      textRef.current = message.content;

      const timeout = setTimeout(() => {
        setIsTyping(false);
      }, 300);

      return () => clearTimeout(timeout);
    }
  }, [message.content, isUser]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(message.content);
  };

  const speakingRef = useRef(false);

  useEffect(() => {
    speakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const speak = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      speakingRef.current = false;
      return; // Stop entirely
    }

    const isHindi = /[\u0900-\u097F]/.test(message.content);
    
    // Strip markdown formatting before speaking
    let cleanText = message.content
      .replace(/```[\s\S]*?```/g, "Code block omitted.")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // Links
      .replace(/[*#_`]/g, "")
      .trim();
      
    if (!cleanText) return;

    // Chunk text into sentences correctly without losing text at the end
    const sentences: string[] = cleanText.match(/[^.!?\n]+[.!?\n]+/g) || [];
    const lastSentenceMatch = cleanText.match(/[^.!?\n]+$/);
    if (lastSentenceMatch && lastSentenceMatch[0].trim()) {
      sentences.push(lastSentenceMatch[0].trim());
    }
    if (sentences.length === 0) {
      sentences.push(cleanText);
    }

    const allVoices = window.speechSynthesis.getVoices();
    let selectedVoice = null;
    
    if (isHindi) {
      selectedVoice = allVoices.find(v => v.lang.startsWith("hi") || v.lang.startsWith("en-IN"));
    }
    
    if (!selectedVoice && allVoices.length > 0) {
      if (voiceSetting.includes("Female")) {
        selectedVoice = allVoices.find(v => v.name.includes("Female") || v.name.includes("Zira") || v.name.includes("Samantha") || v.name.includes("Victoria") || v.name.includes("Google US English"));
      } else {
        selectedVoice = allVoices.find(v => v.name.includes("Male") || v.name.includes("David") || v.name.includes("Mark") || v.name.includes("Alex"));
      }
    }

    setIsSpeaking(true);
    speakingRef.current = true;

    let currentSegment = 0;
    // Keep reference to utterances to prevent Safari GC issues
    (window as any)._speechUtterances = (window as any)._speechUtterances || [];

    const startExecution = () => {
      const playNext = () => {
        if (!speakingRef.current || currentSegment >= sentences.length) {
          setIsSpeaking(false);
          speakingRef.current = false;
          // Clean up memory
          (window as any)._speechUtterances = [];
          return;
        }

        const textToSpeak = sentences[currentSegment].trim();
        if (!textToSpeak) {
          currentSegment++;
          return playNext();
        }

        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        // Persist the utterance
        (window as any)._speechUtterances.push(utterance);
        
        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }
        
        utterance.onend = () => {
          currentSegment++;
          playNext();
        };
        
        utterance.onerror = (e) => {
          console.error("Speech error", e);
          if (speakingRef.current) {
            currentSegment++;
            playNext();
          }
        };
        
        window.speechSynthesis.speak(utterance);
      };

      playNext();
    };

    // If already speaking, cancel must complete before playing next. 
    // Browsers need a tick for the engine to reset after cancel()
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      setTimeout(() => {
        if (speakingRef.current) startExecution();
      }, 100);
    } else {
      startExecution();
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Adi AI Answer",
          text: message.content,
        });
      } catch (err) {
        console.error(err);
      }
    }
  };

  const downloadPDF = () => {
    generateNotesPDF("Adi AI Answer", message.content);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleShareCode = async (code: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Code Snippet",
          text: code,
        });
      } catch (err) {
        console.error(err);
      }
    } else {
      handleCopyCode(code);
    }
  };

  const renderWithCursor =
    (tagType: any, isParagraph: boolean = false) =>
    ({ node, children, ...props }: any) => {
      const newChildren = React.Children.map(children, (child) => {
        if (typeof child === "string" && child.includes("⚆_⚆")) {
          const parts = child.split("⚆_⚆");
          return (
            <>
              {parts[0]}
              <motion.span
                className="inline-flex items-center justify-center align-middle mx-1 drop-shadow-[0_0_8px_rgba(186,98,248,0.8)]"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
              >
                <svg
                  className="w-4 h-4 text-premium-blue fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
                </svg>
              </motion.span>
              {parts[1]}
            </>
          );
        }
        return child;
      });
      let tagClass = props.className || "";
      if (tagType === "h1") tagClass += " text-3xl font-bold mt-8 mb-4";
      else if (tagType === "h2") tagClass += " text-2xl font-bold mt-6 mb-3";
      else if (tagType === "h3") tagClass += " text-xl font-bold mt-4 mb-2";
      else if (tagType === "h4" || tagType === "h5" || tagType === "h6") tagClass += " text-lg font-bold mt-3 mb-2";
      else if (isParagraph || tagType === "p") tagClass += " mb-4 last:mb-0 leading-[1.7]";
      else if (tagType === "strong") tagClass += " font-bold";
      else if (tagType === "a") tagClass += " text-premium-blue hover:underline";
      else if (tagType === "ul") tagClass += " list-disc ml-6 mb-4 leading-[1.7]";
      else if (tagType === "ol") tagClass += " list-decimal ml-6 mb-4 leading-[1.7]";

      const Tag = tagType;
      if (tagType === "a") {
        return <Tag {...props} target="_blank" rel="noopener noreferrer" className={tagClass.trim()}>{newChildren}</Tag>;
      }
      return <Tag {...props} className={tagClass.trim()}>{newChildren}</Tag>;
    };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex w-full mb-8 ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`flex max-w-[90%] lg:max-w-[80%] gap-4 ${isUser ? "flex-row-reverse" : "flex-row"}`}
      >
        {/* Avatar */}
        <div
          className={`w-9 h-9 flex-shrink-0 flex items-center justify-center relative ${
            isUser
              ? "rounded-lg bg-premium-surface border border-premium-border"
              : "rounded-full"
          }`}
        >
          {isUser ? (
            <User className="w-5 h-5 text-premium-text-dim" />
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* Outer spinning dash (searching/thinking state) */}
              {!message.content && (
                <svg
                  className="absolute inset-0 w-full h-full animate-[spin_1.5s_linear_infinite] text-premium-blue"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="20 40"
                    strokeLinecap="round"
                    className="opacity-80"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="8 60"
                    strokeDashoffset="15"
                    strokeLinecap="round"
                    className="opacity-50"
                  />
                </svg>
              )}

              {/* Bot Logo / Avatar (Shown fully static while NOT writing, but hidden/dimmed while writing? No, keep it static during writing since cursor handles it) */}
              <motion.div className="w-full h-full flex items-center justify-center drop-shadow-[0_0_8px_rgba(186,98,248,0.5)]">
                <svg
                  className="w-5 h-5 text-premium-blue fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
                </svg>
              </motion.div>
            </div>
          )}
        </div>

        {/* Content Area */}
        <div
          className={`flex flex-col gap-2 min-w-0 w-full ${isUser ? "" : "pt-1.5"}`}
        >
          <div
            className={`whitespace-pre-wrap text-[15px] leading-relaxed w-full ${
              isUser
                ? "bg-premium-surface border border-premium-border text-premium-text p-4 rounded-3xl rounded-tr-sm shadow-sm"
                : "bg-transparent border-none text-premium-text py-0"
            }`}
          >
            {message.attachments && message.attachments.length > 0 && (
              <div className="flex gap-2 mb-4">
                {message.attachments.map((img, idx) => (
                  <div
                    key={idx}
                    className="w-24 h-24 rounded-lg border-2 border-premium-blue overflow-hidden relative"
                  >
                    <img
                      src={img}
                      alt="Attachment"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-0 w-full bg-premium-blue text-[8px] text-white text-center font-bold py-0.5 uppercase">
                      IMAGE ANALYZED
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="markdown-body text-premium-text max-w-none relative flex flex-col group/msg">
              {isUser ? (
                isEditing ? (
                  <div className="flex flex-col gap-3 w-full">
                    <textarea
                      className="w-full bg-premium-surface border border-premium-border rounded-lg p-3 text-[14px] text-premium-text focus:outline-none focus:border-premium-blue resize-none min-h-[100px]"
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                    />
                    <div className="flex justify-end gap-2 mt-2">
                      <button
                        onClick={() => {
                          setIsEditing(false);
                          setEditedText(message.content);
                        }}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold bg-premium-sidebar text-premium-text-dim hover:bg-premium-border hover:text-premium-text transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          setIsEditing(false);
                          if (onEdit) onEdit(message.id, editedText);
                        }}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold bg-premium-blue text-white hover:opacity-80 transition-colors"
                      >
                        Save & Submit
                      </button>
                    </div>
                  </div>
                ) : (
                  <div 
                    className="relative cursor-text hover:bg-premium-border/10 p-2 rounded-lg -m-2 transition-colors"
                    onClick={() => setShowActions(!showActions)}
                    title="Click for options"
                  >
                    <div className="whitespace-pre-wrap leading-relaxed">{displayText}</div>
                  </div>
                )
              ) : (
                <div 
                  className="relative w-full"
                  onClick={() => setShowActions(!showActions)}
                >
                  {!displayText ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col gap-3 py-2"
                    >
                      <div className="flex items-center gap-2 text-premium-blue italic text-sm font-medium">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                        >
                          <RefreshCw className="w-4 h-4 text-premium-blue" />
                        </motion.div>
                        <TypingStatus />
                      </div>
                      
                      {/* Skeleton or pulsing lines */}
                      <div className="flex flex-col gap-2">
                        <div className="h-2 w-3/4 bg-premium-blue/10 rounded-full animate-pulse" />
                        <div className="h-2 w-1/2 bg-premium-blue/10 rounded-full animate-pulse [animation-delay:0.2s]" />
                        <div className="h-2 w-2/3 bg-premium-blue/10 rounded-full animate-pulse [animation-delay:0.4s]" />
                      </div>
                    </motion.div>
                  ) : (
                    <ReactMarkdown
                      urlTransform={(value) => value}
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[rehypeRaw, rehypeKatex]}
                      components={{
                        p: renderWithCursor("div", true),
                        h1: renderWithCursor("h1"),
                        h2: renderWithCursor("h2"),
                        h3: renderWithCursor("h3"),
                        h4: renderWithCursor("h4"),
                        h5: renderWithCursor("h5"),
                        h6: renderWithCursor("h6"),
                        li: renderWithCursor("li"),
                        span: renderWithCursor("span"),
                        // @ts-ignore - custom components
                        "adi-generating-image": () => (
                          <div className="flex items-center gap-3 p-4 bg-premium-dark rounded-xl border border-premium-border/50 text-premium-text shadow-sm my-4 w-fit">
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                              className="drop-shadow-[0_0_8px_rgba(186,98,248,0.8)]"
                            >
                              <svg
                                className="w-5 h-5 text-premium-blue fill-current"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
                              </svg>
                            </motion.div>
                            <span className="text-sm font-medium animate-pulse">Generating your image...</span>
                          </div>
                        ),
                        // @ts-ignore - custom components
                        "adi-generating-video": () => (
                          <div className="flex flex-col gap-3 p-4 bg-premium-dark rounded-xl border border-premium-border/50 text-premium-text shadow-sm my-4 w-fit max-w-[320px]">
                            <div className="flex items-center gap-3">
                              <motion.div
                                animate={{ rotate: 360 }}
                                transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                                className="drop-shadow-[0_0_8px_rgba(186,98,248,0.8)]"
                              >
                                <svg
                                  className="w-5 h-5 text-premium-blue fill-current"
                                  viewBox="0 0 24 24"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
                                </svg>
                              </motion.div>
                              <span className="text-sm font-medium animate-pulse">Generating your video...</span>
                            </div>
                            <span className="text-xs text-premium-text-dim border-t border-premium-border/50 pt-2">This may take a few minutes. Don't close the chat!</span>
                          </div>
                        ),
                        "adi-generated-image": ({src}: any) => (
                          <div className="flex flex-col gap-3 my-4 bg-premium-dark p-3 rounded-2xl border border-premium-border w-fit max-w-full shadow-lg shadow-black/10">
                            <div className="relative w-fit">
                              <motion.img 
                                 initial={{opacity: 0, scale: 0.95}} 
                                 animate={{opacity: 1, scale: 1}} 
                                 transition={{duration: 0.4}} 
                                 className="rounded-xl w-full max-w-[320px] object-cover cursor-pointer hover:opacity-95 transition-opacity" 
                                 src={src}
                                 onClick={() => setFullscreenImage(src)} 
                              />
                              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded backdrop-blur-md bg-white/20 text-[10px] font-black tracking-tighter pointer-events-none" style={{ backgroundImage: "linear-gradient(to right, #1e3a8a, #db2777)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                                Adi AI
                              </div>
                            </div>
                            <div className="flex flex-col gap-2">
                              <span className="adi-ai-credit flex items-center gap-1.5 font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-gradient-x"><Sparkles className="w-5 h-5 text-purple-500"/> Image Generated by Adi AI</span>
                              <div className="flex items-center gap-1 w-full mt-1 border-t border-premium-border/60 pt-2 text-premium-text-dim">
                                <ActionButton icon={<Download className="w-4 h-4"/>} title="Download" onClick={() => handleDownloadImage(src)} />
                                <ActionButton icon={<ThumbsUp className={`w-4 h-4 ${feedback === 'like' ? 'fill-current text-white' : ''}`}/>} title="Like" onClick={() => setFeedback(feedback === 'like' ? null : 'like')} />
                                <ActionButton icon={<ThumbsDown className={`w-4 h-4 ${feedback === 'dislike' ? 'fill-current text-white' : ''}`}/>} title="Unlike" onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')} />
                                {onRegenerate && <ActionButton icon={<RefreshCw className="w-4 h-4"/>} title="Redo" onClick={() => onRegenerate(message.id)} />}
                              </div>
                            </div>
                          </div>
                        ),
                        img: ({node, ...props}: any) => <motion.img initial={{opacity: 0, scale: 0.95}} animate={{opacity: 1, scale: 1}} transition={{duration: 0.4}} className="rounded-xl shadow-lg shadow-black/20 border border-premium-border/50 max-w-[min(100%,300px)] mt-4 mb-2 object-cover cursor-pointer hover:opacity-90 transition-opacity" onClick={() => { if (props.src) setFullscreenImage(props.src) }} {...props} />,
                        pre: ({ node, children, ...props }: any) => (
                          <>{children}</>
                        ),
                        code: ({
                          node,
                          inline,
                          className,
                          children,
                          ...props
                        }: any) => {
                          const match = /language-(\w+)/.exec(className || "");
                          const isInlineCode = inline || (!match && !className && !String(children).includes('\n'));

                          if (isInlineCode) {
                            return (
                              <code
                                className="bg-premium-surface text-premium-blue border border-premium-border px-1.5 py-0.5 rounded-md text-[13px] font-mono font-medium"
                                {...props}
                              >
                                {children}
                              </code>
                            );
                          }

                          const language = match ? match[1] : "text";
                          const codeString = String(children).replace(/\n$/, "");

                          if (language === "document") {
                            return (
                              <div className="my-6 rounded-sm bg-[#fcfaf7] shadow-[0_4px_12px_rgba(0,0,0,0.1)] border border-gray-200/60 w-full text-gray-800 flex flex-col font-serif relative overflow-hidden">
                                {/* Paper top edge noise/texture effect */}
                                <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-b from-gray-200/40 to-transparent"></div>
                                
                                <div className="flex items-center justify-end px-4 py-2 bg-gray-50/80 border-b border-gray-200/60 transition-colors font-sans relative z-10">
                                  <div className="flex items-center gap-4">
                                    <button
                                      onClick={() => handleShareCode(codeString)}
                                      className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 transition-colors"
                                    >
                                      <Share2 className="w-3.5 h-3.5" />
                                      <span>Share</span>
                                    </button>
                                    <button
                                      onClick={() => handleCopyCode(codeString)}
                                      className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 transition-colors w-[70px] justify-start"
                                    >
                                      {copiedCode === codeString ? (
                                        <>
                                          <Check className="w-3.5 h-3.5 text-green-600" />
                                          <span className="text-green-600">Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3.5 h-3.5" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                                
                                <div className="p-8 sm:p-10 pb-12 text-[15.5px] leading-relaxed whitespace-pre-wrap">
                                  <ReactMarkdown 
                                    urlTransform={(value) => value}
                                    remarkPlugins={[remarkGfm]}
                                    rehypePlugins={[rehypeRaw]}
                                    components={{
                                      p: ({children}) => <div className="text-gray-800 mb-4 last:mb-0 leading-[1.7]">{children}</div>,
                                      h1: ({children}) => <h1 className="text-gray-900 font-bold text-2xl mb-4 mt-6">{children}</h1>,
                                      h2: ({children}) => <h2 className="text-gray-900 font-bold text-xl mb-3 mt-5">{children}</h2>,
                                      h3: ({children}) => <h3 className="text-gray-900 font-bold text-lg mb-2 mt-4">{children}</h3>,
                                      li: ({children}) => <li className="text-gray-800 list-disc ml-6 mb-1">{children}</li>,
                                      ul: ({children}) => <ul className="mb-4">{children}</ul>,
                                      ol: ({children}) => <ol className="mb-4 list-decimal ml-6">{children}</ol>,
                                      strong: ({children}) => <strong className="font-bold text-gray-900">{children}</strong>,
                                      em: ({children}) => <em className="italic text-gray-700">{children}</em>
                                    }}
                                  >
                                    {codeString}
                                  </ReactMarkdown>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="my-4 rounded-xl overflow-hidden border border-premium-border bg-premium-dark shadow-md w-full">
                              <div className="flex items-center justify-between px-4 py-2 bg-premium-surface border-b border-premium-border">
                                <span className="text-xs font-mono text-premium-text-dim capitalize">
                                  {language}
                                </span>
                                <div className="flex items-center gap-3">
                                  <button
                                    onClick={() => handleShareCode(codeString)}
                                    className="flex items-center gap-1 text-xs text-premium-text-dim hover:text-premium-text transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                    <span>Share</span>
                                  </button>
                                  <button
                                    onClick={() => handleCopyCode(codeString)}
                                    className="flex items-center gap-1 text-xs text-premium-text-dim hover:text-premium-text transition-colors w-[70px] justify-start"
                                  >
                                    {copiedCode === codeString ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-green-400" />
                                        <span className="text-green-400">
                                          Copied
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                              <div className="text-[13.5px] font-mono leading-relaxed">
                                <SyntaxHighlighter
                                  language={language}
                                  style={customTheme}
                                  PreTag="div"
                                  customStyle={{ margin: 0, padding: '1rem', background: '#f8f8f8', border: 'none' }}
                                  {...props}
                                >
                                  {codeString}
                                </SyntaxHighlighter>
                              </div>
                            </div>
                          );
                        },
                      }}
                    >
                      {displayText + (isTyping && displayText ? " ⚆_⚆" : "")}
                    </ReactMarkdown>
                  )}
                  {/* Render generated images outside of ReactMarkdown to prevent lag from huge base64 strings */}
                  {message.generatedImages && message.generatedImages.length > 0 && (
                    <div className="flex flex-col gap-4 mt-4">
                      {message.generatedImages.map((src, idx) => (
                        <div key={idx} className="flex flex-col gap-3 bg-premium-dark p-3 rounded-2xl border border-premium-border w-fit max-w-full shadow-lg shadow-black/10">
                          <div className="relative w-fit">
                            <motion.img 
                              initial={{opacity: 0, scale: 0.95}} 
                              animate={{opacity: 1, scale: 1}} 
                              transition={{duration: 0.4}} 
                              className="rounded-xl w-full max-w-[320px] object-cover cursor-pointer hover:opacity-95 transition-opacity" 
                              src={src}
                              onClick={() => setFullscreenImage(src)} 
                            />
                            <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded backdrop-blur-md bg-white/20 text-[10px] font-black tracking-tighter pointer-events-none" style={{ backgroundImage: "linear-gradient(to right, #1e3a8a, #db2777)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                              Adi AI
                            </div>
                          </div>
                          <div className="flex flex-col gap-2">
                            <span className="adi-ai-credit flex items-center gap-1.5 font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-gradient-x"><Sparkles className="w-5 h-5 text-purple-500"/> Image Generated by Adi AI</span>
                            <div className="flex items-center gap-1 w-full mt-1 border-t border-premium-border/60 pt-2 text-premium-text-dim">
                              <ActionButton icon={<Download className="w-4 h-4"/>} title="Download" onClick={() => handleDownloadImage(src)} />
                              <ActionButton icon={<ThumbsUp className={`w-4 h-4 ${feedback === 'like' ? 'fill-current text-white' : ''}`}/>} title="Like" onClick={() => setFeedback(feedback === 'like' ? null : 'like')} />
                              <ActionButton icon={<ThumbsDown className={`w-4 h-4 ${feedback === 'dislike' ? 'fill-current text-white' : ''}`}/>} title="Unlike" onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')} />
                              {onRegenerate && <ActionButton icon={<RefreshCw className="w-4 h-4"/>} title="Redo" onClick={() => onRegenerate(message.id)} />}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {message.generatedVideos && message.generatedVideos.length > 0 && (
                    <div className="flex flex-col gap-4 mt-4">
                      {message.generatedVideos.map((uri, idx) => {
                         // Videos need fetching because they are URIs requiring API key
                         return (
                           <div key={idx} className="flex flex-col gap-3 bg-premium-dark p-3 rounded-2xl border border-premium-border w-fit max-w-full shadow-lg shadow-black/10">
                              <video 
                                controls 
                                className="rounded-xl w-full max-w-[320px] cursor-pointer"
                                src={uri}
                              />
                              <div className="flex flex-col gap-2">
                                <span className="adi-ai-credit flex items-center gap-1.5 font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-gradient-x"><Sparkles className="w-5 h-5 text-purple-500"/> Video Generated by Adi AI</span>
                              </div>
                           </div>
                         );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* User Action Buttons */}
          {isUser && !isEditing && (
            <div className={`flex items-center gap-1 transition-opacity py-1 justify-end ${showActions ? "opacity-100" : "opacity-0 md:group-hover/msg:opacity-60 md:hover:!opacity-100"}`}>
              <ActionButton
                icon={<Pencil className="w-3.5 h-3.5" />}
                title="Edit"
                onClick={() => setIsEditing(true)}
              />
              <ActionButton
                icon={<Copy className="w-3.5 h-3.5" />}
                title="Copy"
                onClick={copyToClipboard}
              />
            </div>
          )}
          
          {/* AI Action Buttons */}
          {!isUser && message.content && (
            <div className="flex items-center gap-1 relative w-full mt-2 text-premium-text-dim">
              <ActionButton
                icon={isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                title={isSpeaking ? "Stop" : "Listen"}
                onClick={speak}
              />
              <ActionButton
                icon={<Copy className="w-4 h-4" />}
                title="Copy"
                onClick={copyToClipboard}
              />
              {onRegenerate && (
                <ActionButton
                  icon={<RefreshCw className="w-4 h-4" />}
                  title="Regenerate"
                  onClick={() => onRegenerate(message.id)}
                />
              )}
              
              <div className="w-px h-4 bg-premium-border/50 mx-1" />
              
              <ActionButton
                icon={<ThumbsUp className={`w-4 h-4 ${feedback === 'like' ? 'fill-current text-white' : ''}`} />}
                title="Like"
                onClick={() => setFeedback(feedback === 'like' ? null : 'like')}
              />
              <ActionButton
                icon={<ThumbsDown className={`w-4 h-4 ${feedback === 'dislike' ? 'fill-current text-white' : ''}`} />}
                title="Dislike"
                onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')}
              />
              
              <div className="relative ml-auto">
                <ActionButton
                  icon={<MoreVertical className="w-4 h-4" />}
                  title="More options"
                  onClick={() => setShowMore(!showMore)}
                />
                
                <AnimatePresence>
                  {showMore && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute bottom-full right-0 mb-2 w-32 bg-premium-surface border border-premium-border rounded-xl shadow-xl overflow-hidden z-20"
                    >
                      <button
                        onClick={() => {
                          handleShare();
                          setShowMore(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-premium-text hover:bg-premium-border/20 transition-colors"
                      >
                        <Share2 className="w-4 h-4" /> Share
                      </button>
                      <button
                        onClick={() => {
                          downloadPDF();
                          setShowMore(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-premium-text hover:bg-premium-border/20 transition-colors"
                      >
                        <Download className="w-4 h-4" /> Export PDF
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
      <AnimatePresence>
        {fullscreenImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <div className="relative max-w-5xl w-full h-full flex flex-col items-center justify-center">
              <div className="absolute top-4 left-0 right-0 px-4 flex justify-between items-start z-50 pointer-events-none w-full max-w-5xl mx-auto">
                <div className="flex flex-wrap gap-2 pointer-events-auto max-w-[75%] sm:max-w-none">
                  <button
                    onClick={() => handleDownloadImage(fullscreenImage)}
                    className="flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white rounded-full transition-colors text-xs md:text-sm font-medium shadow-sm border border-white/10"
                  >
                    <Download className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    Download
                  </button>
                  <button
                    onClick={() => handleShareImage(fullscreenImage)}
                    className="flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white rounded-full transition-colors text-xs md:text-sm font-medium shadow-sm border border-white/10"
                  >
                    <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    Share
                  </button>
                  <button
                    onClick={() => {
                      const event = new CustomEvent('edit-image', { detail: { url: fullscreenImage } });
                      window.dispatchEvent(event);
                      setFullscreenImage(null);
                    }}
                    className="flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white rounded-full transition-colors text-xs md:text-sm font-medium shadow-sm border border-white/10"
                  >
                    <Pencil className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    Edit
                  </button>
                </div>
                
                <button
                  onClick={() => setFullscreenImage(null)}
                  className="p-2 md:p-2.5 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white rounded-full transition-colors pointer-events-auto flex-shrink-0 shadow-sm border border-white/10 ml-2"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
                </button>
              </div>

              <div className="relative">
                <motion.img
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0.9 }}
                  src={fullscreenImage}
                  alt="Fullscreen generated image"
                  className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                />
                <div className="absolute bottom-3 right-3 px-2 py-1 rounded backdrop-blur-md bg-white/20 text-xs font-black tracking-tighter pointer-events-none shadow-sm" style={{ backgroundImage: "linear-gradient(to right, #1e3a8a, #db2777)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  Adi AI
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ActionButton({
  icon,
  onClick,
  title,
}: {
  icon: React.ReactNode;
  onClick?: () => void;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      className="p-2 text-premium-text-dim hover:text-premium-blue hover:bg-premium-blue/10 rounded-lg transition-all group relative"
    >
      {icon}
      <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
        {title}
      </span>
    </button>
  );
}

function TypingStatus() {
  const [statusIndex, setStatusIndex] = useState(0);
  const statuses = [
    "Thinking",
    "Analyzing your request",
    "Searching for information",
    "Processing dependencies",
    "Drafting response",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % statuses.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.span
      key={statusIndex}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
    >
      {statuses[statusIndex]}...
    </motion.span>
  );
}

// Simple HandThumb icons because Lucide might have different names
function HandThumbUp({ size, className }: { size: number; className: string }) {
  return (
    <path
      className={className}
      d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"
    />
  );
}

function HandThumbDown({
  size,
  className,
}: {
  size: number;
  className: string;
}) {
  return (
    <path
      className={className}
      d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zM17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"
    />
  );
}
