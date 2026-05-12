import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Sparkles,
  BookOpen,
  BrainCircuit,
  PenTool,
  Code,
  Zap,
  Lightbulb,
  Volume2,
  GraduationCap,
  MessageSquare,
  BarChart2,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import Sidebar from "./components/Sidebar";
import InputArea from "./components/InputArea";
import MessageBubble from "./components/MessageBubble";
import LiveCall from "./components/LiveCall";
import SettingsModal from "./components/SettingsModal";
import { Message, ChatSession, SavedAnswer } from "./types";
import { chatWithAdi } from "./services/gemini";
import { auth, signInWithGoogle, logout, loadSessionsFromFirebase, saveSessionToFirebase, deleteSessionFromFirebase } from "./services/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
  const [isLargeScreen, setIsLargeScreen] = useState(window.innerWidth >= 1024);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light" | "system">("system");
  const [accentColor, setAccentColor] = useState("blue");
  const [model, setModel] = useState<"flash" | "standard" | "pro">("flash");
  const [textColor, setTextColor] = useState("White");
  const [language, setLanguage] = useState("Auto detect option");
  const [voice, setVoice] = useState("Voice 1 (Understandable Male)");
  const [adiType, setAdiType] = useState("assistant");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>();
  const [savedAnswers, setSavedAnswers] = useState<SavedAnswer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [mode, setMode] = useState<"study" | "general">("study");

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const userSessions = await loadSessionsFromFirebase(currentUser.uid);
        if (userSessions.length > 0) {
            setSessions(userSessions);
            setActiveSessionId(prev => prev ? prev : userSessions[0].id);
        } else {
            setSessions([]);
        }
      } else {
        setSessions([]);
        setActiveSessionId(undefined);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !activeSessionId) return;
    const session = sessions.find(s => s.id === activeSessionId);
    if (!session || session.messages.length === 0) return;

    const saveTimeout = setTimeout(() => {
      saveSessionToFirebase(user.uid, session);
    }, 1000);

    return () => clearTimeout(saveTimeout);
  }, [sessions, activeSessionId, user]);

  useEffect(() => {
    const root = document.documentElement;
    
    const applyTheme = (isDark: boolean) => {
      let baseTextMain = "#f9fafb";
      if (!isDark) {
        root.style.setProperty("--bg-dark", "#f3f4f6");
        root.style.setProperty("--bg-sidebar", "#ffffff");
        root.style.setProperty("--bg-surface", "#f9fafb");
        baseTextMain = "#111827";
        root.style.setProperty("--text-dim", "#4b5563");
        root.style.setProperty("--border-color", "#e5e7eb");
      } else {
        root.style.setProperty("--bg-dark", "#050505");
        root.style.setProperty("--bg-sidebar", "#0a0c10");
        root.style.setProperty("--bg-surface", "#111827");
        baseTextMain = "#f9fafb";
        root.style.setProperty("--text-dim", "#9ca3af");
        root.style.setProperty("--border-color", "#1f2937");
      }

      // Override with user's specific text color if chosen
      let finalTextColor = baseTextMain;
      if (isDark) {
        switch (textColor) {
          case "White": finalTextColor = "#ffffff"; break;
          case "Light Gray": finalTextColor = "#d1d5db"; break;
          case "Silver": finalTextColor = "#9ca3af"; break;
          case "Soft Blue": finalTextColor = "#bfdbfe"; break;
          case "Soft Green": finalTextColor = "#bbf7d0"; break;
        }
      } else {
        // In light mode, reverse the color logic so it's readable
        switch (textColor) {
          case "White": finalTextColor = "#111827"; break; // Black for White option
          case "Light Gray": finalTextColor = "#374151"; break; // Dark Gray for Light Gray
          case "Silver": finalTextColor = "#4b5563"; break; 
          case "Soft Blue": finalTextColor = "#1e3a8a"; break; // Dark Blue
          case "Soft Green": finalTextColor = "#14532d"; break; // Dark Green
        }
      }
      root.style.setProperty("--text-main", finalTextColor);
    };

    if (theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      applyTheme(mediaQuery.matches);
      
      const handleChange = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    } else {
      applyTheme(theme === "dark");
    }
  }, [theme, textColor]);

  useEffect(() => {
    const root = document.documentElement;
    const colors: Record<string, { p: string; s: string }> = {
      blue: { p: "#3b82f6", s: "#1e40af" },
      purple: { p: "#a855f7", s: "#7e22ce" },
      green: { p: "#10b981", s: "#047857" },
      orange: { p: "#f97316", s: "#c2410c" },
      rose: { p: "#f43f5e", s: "#be123c" },
    };
    const c = colors[accentColor] || colors.blue;
    root.style.setProperty("--accent-primary", c.p);
    root.style.setProperty("--accent-secondary", c.s);
  }, [accentColor]);

  useEffect(() => {
    const handleResize = () => {
      const large = window.innerWidth >= 1024;
      setIsLargeScreen(large);
      if (large) setIsSidebarOpen(true);
      else setIsSidebarOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleNewChat = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: "New Chat",
      messages: [],
      createdAt: new Date(),
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const handleSend = async (content: string, attachments?: string[], customHistory?: Message[]) => {
    if (!content.trim() && (!attachments || attachments.length === 0)) return;

    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
      const newSession: ChatSession = {
        id: Date.now().toString(),
        title: content.slice(0, 30) + "...",
        messages: [],
        createdAt: new Date(),
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      currentSessionId = newSession.id;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content,
      timestamp: new Date(),
      attachments,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId
          ? {
              ...s,
              messages: [...s.messages, userMessage],
              title: s.messages.length === 0 ? content.slice(0, 30) : s.title,
            }
          : s,
      ),
    );

    setIsLoading(true);
    abortControllerRef.current = new AbortController();

    try {
      const aiMessageId = (Date.now() + 1).toString();
      const initialAiMessage: Message = {
        id: aiMessageId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, initialAiMessage] }
            : s,
        ),
      );

      const history = customHistory !== undefined 
        ? customHistory 
        : sessions.find((s) => s.id === currentSessionId)?.messages || [];
        
      const response = await chatWithAdi(
        [...history, userMessage],
        (streamText, generatedImages, generatedVideos) => {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === currentSessionId
                ? {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === aiMessageId ? { 
                        ...m, 
                        content: streamText, 
                        generatedImages: generatedImages ? [...generatedImages] : m.generatedImages,
                        generatedVideos: generatedVideos ? [...generatedVideos] : m.generatedVideos
                      } : m,
                    ),
                  }
                : s,
            ),
          );
        },
        abortControllerRef.current.signal,
        model,
        language,
        adiType
      );
    } catch (error) {
      console.error(error);
      const errorMessage: Message = {
        id: "err-" + Date.now().toString(),
        role: "assistant",
        content:
          "I'm sorry, I encountered an error or the request was stopped.",
        timestamp: new Date(),
      };
      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, errorMessage] }
            : s,
        ),
      );
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleRegenerate = async (messageId: string) => {
    // Finds the message and triggers a rewrite
    const currentSessionId = activeSessionId;
    if (!currentSessionId || isLoading) return;

    const session = sessions.find((s) => s.id === currentSessionId);
    if (!session) return;

    const messageIndex = session.messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) return;

    // truncate history up to the previous user message
    const history = session.messages.slice(0, messageIndex);
    const lastUserMessage = history[history.length - 1];

    if (!lastUserMessage || lastUserMessage.role !== "user") return;

    // Remove the previous user message from history array to avoid duplicate when we send it again
    const historyBeforeUserMessage = history.slice(0, history.length - 1);

    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId ? { ...s, messages: historyBeforeUserMessage } : s,
      ),
    );

    handleSend(lastUserMessage.content, lastUserMessage.attachments, historyBeforeUserMessage);
  };

  const handleEditMessage = (messageId: string, newContent: string) => {
    const currentSessionId = activeSessionId;
    if (!currentSessionId) return;

    const session = sessions.find((s) => s.id === currentSessionId);
    if (!session) return;

    const messageIndex = session.messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) return;

    // truncate history before resend
    const history = session.messages.slice(0, messageIndex);

    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId ? { ...s, messages: history } : s,
      ),
    );

    handleSend(newContent, session.messages[messageIndex].attachments, history);
  };

  const handleStop = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsLoading(false);
    }
  };

  const deleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) setActiveSessionId(undefined);
    if (user) {
       deleteSessionFromFirebase(user.uid, id);
    }
  };

  const renameSession = (id: string, newTitle: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: newTitle } : s))
    );
    const sessionToSave = sessions.find(s => s.id === id);
    if (user && sessionToSave) {
      saveSessionToFirebase(user.uid, { ...sessionToSave, title: newTitle });
    }
  };

  const togglePinSession = (id: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isPinned: !s.isPinned } : s))
    );
    const sessionToSave = sessions.find(s => s.id === id);
    if (user && sessionToSave) {
      saveSessionToFirebase(user.uid, { ...sessionToSave, isPinned: !sessionToSave.isPinned });
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [sessions, isLoading]);

  return (
    <div className="flex h-screen bg-premium-dark text-premium-text font-sans overflow-hidden">
      <Sidebar
        isOpen={isSidebarOpen}
        isLargeScreen={isLargeScreen}
        onClose={() => setIsSidebarOpen(false)}
        sessions={sessions}
        savedAnswers={savedAnswers}
        onNewChat={handleNewChat}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          if (window.innerWidth < 1024) setIsSidebarOpen(false);
        }}
        activeSessionId={activeSessionId}
        onDeleteSession={deleteSession}
        onRenameSession={renameSession}
        onTogglePinSession={togglePinSession}
        onOpenSettings={() => setIsSettingsOpen(true)}
        currentTheme={theme}
        onThemeChange={setTheme}
        model={model}
        onModelChange={setModel}
      />

      <main
        className={`flex-1 flex flex-col relative h-full main-gradient min-w-0 transition-all duration-300 ease-in-out`}
      >
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-4 md:px-6 sticky top-0 z-30">
          <div className="flex items-center gap-2 md:gap-4">
            <button
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className="p-2 hover:bg-premium-border/50 rounded-lg transition-colors text-premium-text-dim hover:text-premium-text"
            >
              <Menu className="w-5 h-5 md:w-6 md:h-6" />
            </button>
            <div className="flex items-center gap-2 font-extrabold text-xl md:text-2xl tracking-tighter text-premium-blue">
              <svg
                className="w-5 h-5 fill-current"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
              </svg>
              Adi AI
            </div>
          </div>

          <div className="flex items-center gap-4">
            {user ? (
               <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center p-2 rounded-full cursor-pointer hover:bg-premium-border/50 text-premium-text-dim transition-colors" title="Sign out" onClick={() => logout()}>
                    <LogOut className="w-5 h-5" />
                  </div>
                  <div className="w-8 h-8 rounded-full bg-premium-blue/20 text-premium-blue flex items-center justify-center font-bold text-sm overflow-hidden" title={user.displayName || "User"}>
                    {user.photoURL ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" /> : user.displayName?.charAt(0) || "U"}
                  </div>
               </div>
            ) : (
                <button
                  onClick={() => signInWithGoogle()}
                  className="px-4 py-2 bg-premium-blue hover:bg-premium-blue/90 text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
                >
                  <UserIcon className="w-4 h-4" />
                  Sign In
                </button>
            )}
          </div>
        </header>

        {/* Chat Content */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto chat-scroll px-4 md:px-8 py-8 flex flex-col"
        >
          {!activeSessionId ||
          !activeSession ||
          activeSession.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-between max-w-4xl mx-auto w-full pb-2">
              <div className="flex-1 flex flex-col justify-center items-center text-center">
                <h1 
                  className="text-5xl md:text-7xl font-black tracking-tight leading-tight mb-2 pb-2 animate-shine"
                  style={{ 
                    backgroundImage: 'linear-gradient(to right, #ec4899, #3b82f6, #a855f7, #ec4899)',
                    backgroundSize: '200% auto',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    color: 'transparent'
                  }}
                >
                  {user ? `Hello ${user.displayName?.split(' ')[0] || 'there'}` : `Hello I'm Adi ${model === 'flash' ? 'Flash' : model === 'pro' ? 'Pro' : 'Standard'}`}
                </h1>
                <h3 className="text-2xl md:text-4xl font-medium tracking-tight text-premium-text-dim">
                  How can I help you?
                </h3>
              </div>

              <div className="flex overflow-x-auto w-full gap-2 pb-2 no-scrollbar snap-x">
                <div className="min-w-[140px] md:min-w-[160px] flex-1 snap-start">
                  <PromptCard
                    icon={
                      <svg
                        className="w-4 h-4 text-premium-blue fill-current"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
                      </svg>
                    }
                    title="Explain a concept"
                    desc="Break down ideas and topics in a simple way"
                    onClick={() =>
                      handleSend(
                        "Explain a concept: Break down ideas and topics in a simple way",
                      )
                    }
                  />
                </div>
                <div className="min-w-[140px] md:min-w-[160px] flex-1 snap-start">
                  <PromptCard
                    icon={<MessageSquare className="w-4 h-4 text-premium-blue" />}
                    title="Help me write"
                    desc="Write stories, emails, blogs and more"
                    onClick={() =>
                      handleSend(
                        "Help me write: Write stories, emails, blogs and more",
                      )
                    }
                  />
                </div>
                <div className="min-w-[140px] md:min-w-[160px] flex-1 snap-start">
                  <PromptCard
                    icon={<Lightbulb className="w-4 h-4 text-premium-blue" />}
                    title="Give me ideas"
                    desc="Get inspiration and suggestions for any topic"
                    onClick={() =>
                      handleSend(
                        "Give me ideas: Get inspiration and suggestions for any topic",
                      )
                    }
                  />
                </div>
                <div className="min-w-[140px] md:min-w-[160px] flex-1 snap-start">
                  <PromptCard
                    icon={<BarChart2 className="w-4 h-4 text-premium-blue" />}
                    title="Analyze data"
                    desc="Solve problemo and analyze data"
                    onClick={() =>
                      handleSend(
                        "Analyze data: Solve problemo and analyze data",
                      )
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full">
              {activeSession?.messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onEdit={handleEditMessage}
                  onRegenerate={handleRegenerate}
                  voiceSetting={voice}
                />
              ))}
              {/* Removed redundant indicator as MessageBubble handles it */}
            </div>
          )}
        </div>

        {/* Input Area */}
        <InputArea
          onSend={handleSend}
          onStop={handleStop}
          isLoading={isLoading}
          onLiveModeClick={() => {
            if (typeof window !== "undefined" && window.speechSynthesis) {
              window.speechSynthesis.getVoices();
              const u = new SpeechSynthesisUtterance("");
              u.volume = 0;
              window.speechSynthesis.speak(u);
            }
            setIsLiveMode(true);
          }}
        />
      </main>
      <AnimatePresence>
        {isLiveMode && (
          <LiveCall
            onClose={() => setIsLiveMode(false)}
            activeSessionId={activeSessionId}
            sessions={sessions}
            voiceSetting={voice}
            language={language}
            adiType={adiType}
            model={model}
            onNewMessage={(msg) => {
              setSessions((prev) => {
                const updated = prev.map((s) =>
                  s.id === activeSessionId
                    ? {
                        ...s,
                        messages: [...s.messages, msg],
                        updatedAt: new Date(),
                      }
                    : s,
                );
                return updated;
              });
            }}
          />
        )}
      </AnimatePresence>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userEmail="adityakushwaha5star@gmail.com"
        currentTheme={theme}
        onThemeChange={setTheme}
        currentAccent={accentColor}
        onAccentChange={setAccentColor}
        selectedModel={model}
        onModelChange={setModel}
        textColor={textColor}
        onTextColorChange={setTextColor}
        language={language}
        onLanguageChange={setLanguage}
        voice={voice}
        onVoiceChange={setVoice}
        adiType={adiType}
        onAdiTypeChange={setAdiType}
      />
    </div>
  );
}

function PromptCard({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="p-3 bg-premium-sidebar border border-premium-border rounded-2xl text-left hover:bg-premium-surface transition-all group active:scale-[0.98] h-[100px] flex flex-col justify-start gap-2 w-full"
    >
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-[12px] font-semibold text-premium-text">{title}</span>
      </div>
      <p className="text-[10px] leading-relaxed text-premium-text-dim transition-colors line-clamp-3">
        {desc}
      </p>
    </button>
  );
}
