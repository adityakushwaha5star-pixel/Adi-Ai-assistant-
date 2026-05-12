import React, { useState } from "react";
import {
  X,
  Palette,
  Type,
  Globe,
  Mic,
  Brain,
  MessageSquare,
  Info,
  HelpCircle,
  ChevronDown,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
  currentTheme: "dark" | "light" | "system";
  onThemeChange: (theme: "dark" | "light" | "system") => void;
  currentAccent: string;
  onAccentChange: (accent: string) => void;
  selectedModel: "flash" | "standard" | "pro";
  onModelChange: (model: "flash" | "standard" | "pro") => void;
  textColor: string;
  onTextColorChange: (color: string) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  voice: string;
  onVoiceChange: (voice: string) => void;
  adiType: string;
  onAdiTypeChange: (type: string) => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  currentTheme,
  onThemeChange,
  currentAccent,
  onAccentChange,
  selectedModel,
  onModelChange,
  textColor,
  onTextColorChange,
  language,
  onLanguageChange,
  voice,
  onVoiceChange,
  adiType,
  onAdiTypeChange,
}: SettingsModalProps) {
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const toggleSection = (section: string) => {
    if (expandedSection === section) {
      setExpandedSection(null);
    } else {
      setExpandedSection(section);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full h-full md:h-auto md:max-w-xl bg-premium-dark/95 md:bg-premium-surface md:border md:border-premium-border md:rounded-[24px] shadow-2xl flex flex-col md:max-h-[85vh] overflow-hidden"
          >
            <div className="p-4 border-b border-premium-border flex items-center justify-between bg-premium-surface/50">
              <h2 className="text-xl font-bold text-premium-text">Settings</h2>
              <button
                onClick={onClose}
                className="p-2 hover:bg-premium-border/50 rounded-full transition-colors text-premium-text"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto chat-scroll p-4 space-y-4">
              {/* 1. Accent Color */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('accent')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Palette className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">1. Accent Color</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'accent' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'accent' && (
                  <div className="p-4 pt-0 flex flex-wrap gap-3">
                    {(
                      ["blue", "purple", "green", "orange", "rose", "cyan", "yellow"] as const
                    ).map((color) => (
                      <button
                        key={color}
                        onClick={() => onAccentChange(color)}
                        className={`w-10 h-10 rounded-full border-2 transition-all cursor-pointer ${currentAccent === color ? "scale-110 border-white ring-4 ring-white/10" : "border-transparent opacity-60 hover:opacity-100"}`}
                        style={{
                          backgroundColor:
                            color === "blue" ? "#3b82f6" :
                            color === "purple" ? "#a855f7" :
                            color === "green" ? "#10b981" :
                            color === "orange" ? "#f97316" :
                            color === "rose" ? "#f43f5e" :
                            color === "cyan" ? "#06b6d4" :
                            "#eab308",
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Text Colors */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('text')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Type className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">2. Text Colors</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'text' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'text' && (
                  <div className="p-4 pt-0 flex flex-wrap gap-2">
                    {["White", "Light Gray", "Silver", "Soft Blue", "Soft Green"].map((tColor) => (
                      <button
                        key={tColor}
                        onClick={() => onTextColorChange(tColor)}
                        className={`px-3 py-1.5 rounded-lg text-sm transition-colors border ${textColor === tColor ? 'bg-premium-blue/20 border-premium-blue text-premium-blue' : 'bg-transparent border-premium-border/50 hover:border-premium-border text-premium-text'}`}
                      >
                        {tColor}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Language */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('lang')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Globe className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">3. Language</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'lang' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'lang' && (
                  <div className="p-4 pt-0 flex flex-col gap-2">
                    {["Auto detect option", "English", "Hindi"].map((l) => (
                      <button
                        key={l}
                        onClick={() => onLanguageChange(l)}
                        className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${language === l ? 'bg-premium-blue/20 text-premium-blue font-bold' : 'hover:bg-premium-border/50 text-premium-text'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Voice */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('voice')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Mic className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">4. Voice</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'voice' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'voice' && (
                  <div className="p-4 pt-0 flex flex-col gap-2">
                    {["Voice 1 (Understandable Male)", "Voice 2 (Understandable Female)"].map((v) => (
                      <button
                        key={v}
                        onClick={() => onVoiceChange(v)}
                        className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${voice === v ? 'bg-premium-blue/20 text-premium-blue font-bold' : 'hover:bg-premium-border/50 text-premium-text'}`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Adi AI Models */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('model')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Brain className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">5. Adi AI Models</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'model' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'model' && (
                  <div className="p-4 pt-0 flex flex-col gap-2">
                    <button onClick={() => onModelChange('flash')} className={`text-left px-3 py-3 rounded-lg flex flex-col gap-1 transition-colors ${selectedModel === 'flash' ? 'bg-premium-blue/20 border border-premium-blue' : 'hover:bg-premium-border/50 border border-transparent'}`}>
                      <span className={`font-bold ${selectedModel === 'flash' ? 'text-premium-blue' : 'text-premium-text'}`}>Adi Flash</span>
                      <span className="text-xs text-premium-text-dim">Fast, used for daily life</span>
                    </button>
                    <button onClick={() => onModelChange('standard')} className={`text-left px-3 py-3 rounded-lg flex flex-col gap-1 transition-colors ${selectedModel === 'standard' ? 'bg-premium-blue/20 border border-premium-blue' : 'hover:bg-premium-border/50 border border-transparent'}`}>
                      <span className={`font-bold ${selectedModel === 'standard' ? 'text-premium-blue' : 'text-premium-text'}`}>Adi Standard</span>
                      <span className="text-xs text-premium-text-dim">Thinking, best, understandable answers</span>
                    </button>
                    <button onClick={() => onModelChange('pro')} className={`text-left px-3 py-3 rounded-lg flex flex-col gap-1 transition-colors ${selectedModel === 'pro' ? 'bg-premium-blue/20 border border-premium-blue' : 'hover:bg-premium-border/50 border border-transparent'}`}>
                      <span className={`font-bold ${selectedModel === 'pro' ? 'text-premium-blue' : 'text-premium-text'}`}>Adi Pro</span>
                      <span className="text-xs text-premium-text-dim">Extra deep thinking, high accuracy</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 6. Adi Type */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('type')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">6. Adi Type</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'type' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'type' && (
                  <div className="p-4 pt-0 flex flex-col gap-2">
                    <button onClick={() => onAdiTypeChange('assistant')} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${adiType === 'assistant' ? 'bg-premium-blue/20 text-premium-blue font-bold' : 'hover:bg-premium-border/50 text-premium-text'}`}>
                      Assistant (Professional)
                    </button>
                    <button onClick={() => onAdiTypeChange('friendly')} className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${adiType === 'friendly' ? 'bg-premium-blue/20 text-premium-blue font-bold' : 'hover:bg-premium-border/50 text-premium-text'}`}>
                      Friendly (Behave like friend)
                    </button>
                  </div>
                )}
              </div>

              {/* 7. About */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('about')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <Info className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">7. About</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'about' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'about' && (
                  <div className="p-4 pt-0 flex flex-col gap-3 text-sm text-premium-text-dim">
                    <p><strong>Adi AI</strong> is an advanced artificial intelligence assistant designed to help with daily tasks, deep thinking, and conversational companionship.</p>
                    <p>Developed by <strong>Aditya Kushwaha</strong></p>
                  </div>
                )}
              </div>

              {/* 8. Help */}
              <div className="bg-premium-surface border border-premium-border/60 rounded-xl overflow-hidden">
                <button onClick={() => toggleSection('help')} className="w-full flex items-center justify-between p-4 hover:bg-premium-border/50 text-premium-text">
                  <div className="flex items-center gap-3">
                    <HelpCircle className="w-5 h-5 text-premium-blue" />
                    <span className="font-medium text-[15px]">8. Help Option</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 transition-transform ${expandedSection === 'help' ? 'rotate-180' : ''}`} />
                </button>
                {expandedSection === 'help' && (
                  <div className="p-4 pt-0 flex flex-col gap-2 text-sm text-premium-text-dim">
                    <p><strong>Instructions for use:</strong></p>
                    <p>• Type your questions in the bottom chat bar.</p>
                    <p>• Use the Plus option to start a new chat session.</p>
                    <p>• Choose the appropriate AI model (Flash, Standard, Pro) depending on the complexity of your task in these settings.</p>
                    <p>• Go to Appearance in the sidebar to switch between Dark and Light mode.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
