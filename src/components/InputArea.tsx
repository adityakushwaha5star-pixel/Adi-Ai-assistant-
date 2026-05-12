import React, { useState, useRef, useEffect } from "react";
import {
  Plus,
  Send,
  Radio,
  Square,
  Mic,
  Camera,
  Image as ImageIcon,
  FileText,
  X,
} from "lucide-react";

interface InputAreaProps {
  onSend: (text: string, images?: string[]) => void;
  onStop?: () => void;
  isLoading: boolean;
  onLiveModeClick: () => void;
}

export default function InputArea({
  onSend,
  onStop,
  isLoading,
  onLiveModeClick,
}: InputAreaProps) {
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);

  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const handleEditImage = (event: any) => {
      const url = event.detail.url;
      if (url && !selectedImages.includes(url)) {
        setSelectedImages((prev) => [...prev, url]);
      }
    };
    window.addEventListener("edit-image", handleEditImage);

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowAttachMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("edit-image", handleEditImage);
    };
  }, [selectedImages]);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onerror = (e: any) => {
        console.warn("Speech recognition error", e);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert(
        "Voice input is not supported in this browser. Please try Chrome or Edge.",
      );
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {
        console.warn(e);
      }
      setIsListening(false);
    } else {
      if (recognitionRef.current) {
        const startInput = input;
        recognitionRef.current.onresult = (event: any) => {
          let sessionTranscript = "";
          for (let i = 0; i < event.results.length; i++) {
            sessionTranscript += event.results[i][0].transcript;
          }
          setInput((startInput ? startInput + " " : "") + sessionTranscript);
        };

        try {
          recognitionRef.current.start();
          setIsListening(true);
        } catch (e: any) {
          if (
            e.name === "InvalidStateError" ||
            e.message?.includes("already started")
          ) {
            setIsListening(true);
          } else {
            console.warn(e);
          }
        }
      }
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((input.trim() || selectedImages.length > 0) && !isLoading) {
      onSend(input, selectedImages.length > 0 ? selectedImages : undefined);
      setInput("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
      setSelectedImages([]);
      if (isListening) {
        toggleListening();
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            let width = img.width;
            let height = img.height;
            const maxDim = 1200; // Increased max dimension for better quality
            const minDim = 600;  // Minimum dimension for upscaling

            if (width > height) {
              if (width > maxDim) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else if (width < minDim) {
                height = Math.round((height * minDim) / width);
                width = minDim;
              }
            } else {
              if (height > maxDim) {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              } else if (height < minDim) {
                width = Math.round((width * minDim) / height);
                height = minDim;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = "high";
              
              // 1. GPU-accelerated contrast and brightness boost
              ctx.filter = "contrast(1.15) brightness(1.05) saturate(1.1)";
              ctx.drawImage(img, 0, 0, width, height);
              ctx.filter = "none"; // reset filter

              // 2. Convolution-based Sharpening
              try {
                const imageData = ctx.getImageData(0, 0, width, height);
                const data = imageData.data;
                const buffer = new Uint8ClampedArray(data);
                const w = width;

                // Simple 3x3 sharpen kernel:
                //  0 -1  0
                // -1  5 -1
                //  0 -1  0
                for (let y = 1; y < height - 1; y++) {
                  for (let x = 1; x < width - 1; x++) {
                    const idx = (y * w + x) * 4;
                    for (let c = 0; c < 3; c++) { // RGB channels
                      const top = ((y - 1) * w + x) * 4 + c;
                      const bottom = ((y + 1) * w + x) * 4 + c;
                      const left = (y * w + (x - 1)) * 4 + c;
                      const right = (y * w + (x + 1)) * 4 + c;

                      const val = 5 * buffer[idx + c] - buffer[top] - buffer[bottom] - buffer[left] - buffer[right];
                      data[idx + c] = Math.max(0, Math.min(255, val));
                    }
                  }
                }
                ctx.putImageData(imageData, 0, 0);
              } catch (e) {
                console.error("Failed to apply sharpen filter", e);
              }

              // Use modern image/webp for better compression at same quality
              const dataUrl = canvas.toDataURL("image/webp", 0.7);
              setSelectedImages((prev) => [...prev, dataUrl]);
            } else {
              setSelectedImages((prev) => [...prev, event.target!.result as string]);
            }
          };
          img.src = event.target.result as string;
        }
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="max-w-4xl mx-auto w-full px-4 pb-6 pt-2 relative">
      {selectedImages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto mb-2 p-2 bg-premium-sidebar rounded-xl border border-premium-border">
          {selectedImages.map((img, i) => {
            const isImage = img.startsWith("data:image/");
            return (
              <div key={i} className="relative shrink-0">
                {isImage ? (
                  <img
                    src={img}
                    alt="Attachment"
                    className="h-[60px] w-[60px] object-cover rounded-lg border border-premium-border"
                  />
                ) : (
                  <div className="h-[60px] w-[60px] bg-premium-surface rounded-lg border border-premium-border flex flex-col items-center justify-center text-premium-text-dim">
                    <FileText className="w-6 h-6 mb-1" />
                    <span className="text-[9px] font-medium px-1 truncate w-full text-center">
                      File
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600 shadow-md"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center gap-3 w-full relative">
        {showAttachMenu && (
          <div
            ref={menuRef}
            className="absolute bottom-[60px] left-0 bg-premium-sidebar border border-premium-border rounded-xl shadow-xl py-2 flex flex-col min-w-[160px] z-50"
          >
            <button
              onClick={() => {
                cameraInputRef.current?.click();
                setShowAttachMenu(false);
              }}
              className="flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium text-premium-text-dim hover:text-premium-text hover:bg-premium-surface transition-colors w-full text-left"
            >
              <Camera className="w-[18px] h-[18px]" /> Camera
            </button>
            <button
              onClick={() => {
                fileInputRef.current?.click();
                setShowAttachMenu(false);
              }}
              className="flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium text-premium-text-dim hover:text-premium-text hover:bg-premium-surface transition-colors w-full text-left"
            >
              <ImageIcon className="w-[18px] h-[18px]" /> Photos
            </button>
            <button
              onClick={() => {
                documentInputRef.current?.click();
                setShowAttachMenu(false);
              }}
              className="flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium text-premium-text-dim hover:text-premium-text hover:bg-premium-surface transition-colors w-full text-left"
            >
              <FileText className="w-[18px] h-[18px]" /> Files
            </button>
          </div>
        )}

        <input
          type="file"
          accept="image/*"
          multiple
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={cameraInputRef}
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          type="file"
          accept="*/*"
          multiple
          ref={documentInputRef}
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => setShowAttachMenu(!showAttachMenu)}
          className={`w-[50px] h-[50px] rounded-full bg-premium-sidebar border border-premium-border flex items-center justify-center transition-all shrink-0 ${
            showAttachMenu
              ? "bg-premium-surface text-premium-text"
              : "text-premium-text-dim hover:text-premium-text hover:bg-premium-surface"
          }`}
        >
          {showAttachMenu ? (
            <X className="w-6 h-6" />
          ) : (
            <Plus className="w-6 h-6" />
          )}
        </button>

        <form
          onSubmit={handleSubmit}
          className="flex-1 bg-premium-sidebar border border-premium-border rounded-[25px] p-1 flex items-end gap-1 min-h-[50px] hover:border-premium-blue/50 transition-colors"
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask anything..."
            rows={1}
            className="w-full bg-transparent border-none focus:ring-0 text-premium-text placeholder-premium-text-dim text-[15px] pl-4 pr-2 py-[13px] outline-none resize-none self-center chat-scroll"
            style={{ maxHeight: "200px" }}
          />

          {isLoading ? (
            <button
              type="button"
              onClick={onStop}
              className="p-2 transition-colors shrink-0 text-premium-text-dim hover:text-premium-text"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleListening}
                className={`p-2 transition-colors shrink-0 ${isListening ? "text-red-500 animate-pulse" : "text-premium-text-dim hover:text-premium-text"}`}
                title={isListening ? "Stop listening" : "Start voice typing"}
              >
                <Mic className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={
                  (!input.trim() && selectedImages.length === 0) || isLoading
                }
                className={`p-2 transition-colors shrink-0 ${input.trim() || selectedImages.length > 0 ? "text-premium-text hover:text-premium-blue" : "text-premium-text-dim/50"}`}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onLiveModeClick}
            className="w-[42px] h-[42px] bg-premium-surface hover:bg-premium-border rounded-full flex items-center justify-center relative transition-colors focus:outline-none shrink-0 border border-transparent"
          >
            <Radio className="w-[20px] h-[20px] text-premium-text-dim" />
            <div className="absolute top-[10px] left-[10px] w-[5px] h-[5px] rounded-full bg-green-500 shadow-[0_0_6px_#22c55e]"></div>
            <div className="absolute bottom-[10px] right-[10px] w-[5px] h-[5px] rounded-full bg-green-500 shadow-[0_0_6px_#22c55e]"></div>
          </button>
        </form>
      </div>

      <div className="mt-4 flex justify-between items-center relative h-6">
        <div className="flex-1 text-center">
          <p className="text-[11px] text-premium-text-dim font-medium">
            Adi AI can make mistakes so double check it
          </p>
        </div>
        <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none">
          <svg
            className="w-8 h-8 text-premium-border fill-current opacity-50"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0Z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
