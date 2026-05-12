import React, { useState, useRef, useEffect } from "react";
import {
  Plus,
  History,
  Settings,
  Bookmark,
  X,
  MessageSquare,
  Trash2,
  User,
  GraduationCap,
  Sparkles,
  Edit2,
  Pin,
  PinOff,
  Check,
  MoreVertical,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ChatSession, SavedAnswer } from "../types";

interface SidebarProps {
  isOpen: boolean;
  isLargeScreen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  savedAnswers: SavedAnswer[];
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  activeSessionId?: string;
  onDeleteSession: (id: string) => void;
  onRenameSession?: (id: string, newTitle: string) => void;
  onTogglePinSession?: (id: string) => void;
  onOpenSettings: () => void;
  currentTheme?: "dark" | "light" | "system";
  onThemeChange?: (theme: "dark" | "light" | "system") => void;
  model?: "flash" | "standard" | "pro";
  onModelChange?: (model: "flash" | "standard" | "pro") => void;
}

function SidebarItem({
  icon,
  label,
  onClick,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all ${
        active
          ? "bg-premium-blue/20 text-premium-blue"
          : "text-premium-text-dim hover:bg-premium-border/50 hover:text-premium-text"
      }`}
    >
      {icon}
      <span className="text-[13px] font-medium">{label}</span>
    </div>
  );
}

function SessionItem({
  session,
  isActive,
  onSelect,
  onDelete,
  onRename,
  onTogglePin,
}: {
  session: ChatSession;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onRename?: (title: string) => void;
  onTogglePin?: () => void;
}) {
  const [showOptions, setShowOptions] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(session.title);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);

  const startPress = () => {
    longPressTimer.current = setTimeout(() => {
      setShowOptions(true);
    }, 500);
  };

  const endPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
  };

  useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
    };
  }, []);

  const handleRename = () => {
    if (editTitle.trim() && onRename) {
      onRename(editTitle.trim());
    }
    setIsEditing(false);
  };

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        setShowOptions(true);
      }}
      onTouchStart={startPress}
      onTouchEnd={endPress}
      onTouchMove={endPress}
      onMouseDown={startPress}
      onMouseUp={endPress}
      onMouseLeave={endPress}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all relative ${
        isActive
          ? "bg-premium-blue/15 text-premium-blue border-l-2 border-premium-blue rounded-l-none text-premium-blue"
          : "text-premium-text-dim hover:bg-premium-border/50 hover:text-premium-text"
      }`}
      onClick={(e) => {
        if (!isEditing) onSelect();
      }}
    >
      <MessageSquare className="w-4 h-4 flex-shrink-0" />
      {isEditing ? (
        <div className="flex flex-1 items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <input
            autoFocus
            type="text"
            className="flex-1 bg-premium-surface border border-premium-blue/50 rounded px-2 py-0.5 text-[13px] text-premium-text focus:outline-none min-w-0"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRename();
              if (e.key === "Escape") {
                setIsEditing(false);
                setEditTitle(session.title);
              }
            }}
          />
          <button onClick={handleRename} className="p-1 hover:text-green-500 flex-shrink-0">
            <Check className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => { setIsEditing(false); setEditTitle(session.title); }} className="p-1 hover:text-red-500 flex-shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          <span className={`text-[13px] truncate flex-1 font-medium select-none ${isActive ? 'text-premium-blue' : ''}`}>
            {session.isPinned && "📌 "}
            {session.title || "Untitled Chat"}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowOptions(!showOptions);
            }}
            className="md:opacity-0 md:group-hover:opacity-100 p-1 hover:text-premium-blue transition-opacity"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      <AnimatePresence>
        {showOptions && !isEditing && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -10 }}
            className="absolute right-0 top-full mt-1 z-50 bg-premium-surface border border-premium-border rounded-xl shadow-xl overflow-hidden min-w-[120px] flex flex-col"
          >
            <div 
               className="fixed inset-0 z-[-1]" 
               onClick={(e) => {
                  e.stopPropagation();
                  setShowOptions(false);
               }}
            />
            {onTogglePin && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin();
                  setShowOptions(false);
                }}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-premium-text hover:bg-premium-border/30 transition-colors text-left"
              >
                {session.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                {session.isPinned ? "Unpin" : "Pin"}
              </button>
            )}
            {onRename && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditing(true);
                  setShowOptions(false);
                }}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-premium-text hover:bg-premium-border/30 transition-colors text-left"
              >
                <Edit2 className="w-3.5 h-3.5" /> Rename
              </button>
            )}
            <div className="h-px w-full bg-premium-border" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
                setShowOptions(false);
              }}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors text-left flex-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Sidebar({
  isOpen,
  isLargeScreen,
  onClose,
  sessions,
  savedAnswers,
  onNewChat,
  onSelectSession,
  activeSessionId,
  onDeleteSession,
  onRenameSession,
  onTogglePinSession,
  onOpenSettings,
  currentTheme,
  onThemeChange,
  model = "standard",
  onModelChange,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<"history" | "saved">("history");

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{
          x: isLargeScreen ? 0 : isOpen ? 0 : -260,
          width: isLargeScreen ? (isOpen ? 260 : 0) : 260,
          opacity: isLargeScreen ? (isOpen ? 1 : 0) : 1,
        }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className={`fixed lg:relative inset-y-0 left-0 bg-premium-sidebar border-r border-premium-border z-50 flex flex-col overflow-hidden`}
      >
        {/* Header: Logo and Colorful Name */}
        <div className="p-5 flex flex-col items-center justify-center relative border-b border-premium-border/50 bg-linear-to-b from-premium-surface/50 to-transparent">
          <div className="w-12 h-12 rounded-xl bg-linear-to-br from-blue-400 to-indigo-600 flex items-center justify-center mb-3 shadow-lg shadow-blue-500/20 relative overflow-hidden">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
              className="absolute inset-0 bg-linear-to-br from-white/20 to-transparent opacity-50"
            />
            <Sparkles className="w-6 h-6 text-premium-text" />
          </div>
          <span 
            className="font-black text-2xl tracking-tighter animate-pulse"
            style={{ 
              backgroundImage: 'linear-gradient(to right, #60a5fa, #c084fc, #22d3ee)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              color: 'transparent'
            }}
          >
            Adi AI
          </span>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-premium-surface rounded-lg lg:hidden"
          >
            <X className="w-5 h-5 text-premium-text-dim" />
          </button>
        </div>

        {/* Start New Chat Button */}
        <div className="p-4">
          <button
            onClick={() => {
              onNewChat();
              if (!isLargeScreen) onClose();
            }}
            className="w-full h-11 flex items-center justify-center gap-2 premium-button rounded-xl text-sm font-bold tracking-wide shadow-lg shadow-premium-blue/20"
          >
            <Plus className="w-4 h-4" />
            Start new chat
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto chat-scroll px-2 space-y-6 pb-4">
          
          {/* Chat History */}
          <section>
            <div className="px-3 mb-2 flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-premium-text-dim" />
              <span className="text-[11px] font-bold text-premium-text-dim uppercase tracking-[0.1em]">
                Chat History
              </span>
            </div>
            <div className="space-y-0.5">
              {sessions.length === 0 ? (
                <div className="px-3 py-2 text-xs text-premium-text-dim italic">No recent chats</div>
              ) : (
                [...sessions]
                  .sort((a, b) => {
                    if (a.isPinned && !b.isPinned) return -1;
                    if (!a.isPinned && b.isPinned) return 1;
                    return 0;
                  })
                  .map((session) => (
                    <SessionItem
                      key={session.id}
                      session={session}
                      isActive={activeSessionId === session.id}
                      onSelect={() => onSelectSession(session.id)}
                      onDelete={() => onDeleteSession(session.id)}
                      onRename={onRenameSession ? (title) => onRenameSession(session.id, title) : undefined}
                      onTogglePin={onTogglePinSession ? () => onTogglePinSession(session.id) : undefined}
                    />
                  ))
              )}
            </div>
          </section>

          {/* Appearance */}
          <section>
            <div className="px-3 mb-2 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-premium-text-dim" />
              <span className="text-[11px] font-bold text-premium-text-dim uppercase tracking-[0.1em]">
                Appearance
              </span>
            </div>
            <div className="space-y-0.5">
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-gray-300" />} 
                label="System Default" 
                onClick={() => onThemeChange && onThemeChange('system')}
                active={currentTheme === 'system'}
              />
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-black border border-gray-600" />} 
                label="Dark Mode" 
                onClick={() => onThemeChange && onThemeChange('dark')}
                active={currentTheme === 'dark'}
              />
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-white border border-gray-300" />} 
                label="Light Mode" 
                onClick={() => onThemeChange && onThemeChange('light')}
                active={currentTheme === 'light'}
              />
            </div>
          </section>

          {/* Adi Versions */}
          <section>
            <div className="px-3 mb-2 flex items-center gap-2">
              <GraduationCap className="w-3.5 h-3.5 text-premium-text-dim" />
              <span className="text-[11px] font-bold text-premium-text-dim uppercase tracking-[0.1em]">
                Adi Versions
              </span>
            </div>
            <div className="space-y-0.5">
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-purple-500" />} 
                label="Adi Flash (Fast)" 
                active={model === 'flash'}
                onClick={() => onModelChange?.('flash')}
              />
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-blue-500" />} 
                label="Adi Standard (Best)" 
                active={model === 'standard'}
                onClick={() => onModelChange?.('standard')}
              />
              <SidebarItem 
                icon={<div className="w-2 h-2 rounded-full bg-rose-500" />} 
                label="Adi Pro (Deep)" 
                active={model === 'pro'}
                onClick={() => onModelChange?.('pro')}
              />
              <div className="flex items-center justify-between px-3 py-2.5 rounded-lg text-premium-text-dim opacity-70">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-orange-500" />
                  <span className="text-[13px] font-medium">Adi Codex</span>
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider bg-premium-border px-1.5 py-0.5 rounded text-premium-text-dim">Coming Soon</span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer / Settings */}
        <div className="p-4 border-t border-premium-border bg-premium-surface/30">
          <button
            onClick={onOpenSettings}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-premium-border/50 cursor-pointer text-premium-text-dim hover:text-premium-text transition-all group border border-transparent hover:border-premium-border"
          >
            <Settings className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
            <span className="text-sm font-bold flex-1 text-left">Settings & Options</span>
          </button>
        </div>
      </motion.aside>
    </>
  );
}
