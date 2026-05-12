import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  PhoneOff,
  Sparkles,
  Loader2,
  Maximize2,
  Minimize2,
  AudioLines,
  Pause,
  MessageSquare,
  Camera,
  UploadCloud,
  Play,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { chatWithAdi } from "../services/gemini";
import { Message, ChatSession } from "../types";

interface LiveCallProps {
  onClose: () => void;
  onNewMessage: (msg: Message) => void;
  activeSessionId?: string;
  sessions: ChatSession[];
  voiceSetting?: string;
  language?: string;
  adiType?: string;
  model?: "flash" | "standard" | "pro";
}

export default function LiveCall({
  onClose,
  onNewMessage,
  activeSessionId,
  sessions,
  voiceSetting = "Voice 1",
  language = "Auto detect option",
  adiType = "assistant",
  model = "standard",
}: LiveCallProps) {
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isHold, setIsHold] = useState(false);
  const [localVoiceType, setLocalVoiceType] = useState<"Male" | "Female">(
    voiceSetting?.includes("Female") ? "Female" : "Male"
  );
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  
  const isMicOnRef = useRef(true);
  const isSpeakerOnRef = useRef(true);
  const isHoldRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync refs with state
  useEffect(() => {
    isMicOnRef.current = isMicOn;
  }, [isMicOn]);

  useEffect(() => {
    isSpeakerOnRef.current = isSpeakerOn;
  }, [isSpeakerOn]);
  
  useEffect(() => {
    isHoldRef.current = isHold;
    if (isHold) {
       if (window.speechSynthesis) window.speechSynthesis.pause();
       try { recognitionRef.current?.stop(); } catch(e) {}
       setStatus("connecting"); // Or "hold"
    } else {
       if (window.speechSynthesis) window.speechSynthesis.resume();
       if (isMicOnRef.current) {
         try { recognitionRef.current?.start(); } catch(e) {}
       }
       setStatus("listening");
    }
  }, [isHold]);
  const [status, setStatus] = useState<
    "connecting" | "listening" | "thinking" | "speaking" | "error"
  >("connecting");
  const [lastTranscript, setLastTranscript] = useState("");
  const [currentAiResponse, setCurrentAiResponse] = useState("");
  const [displayedAiResponse, setDisplayedAiResponse] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  
  // Real-time typing animation for AI response
  useEffect(() => {
    if (status === "speaking" && currentAiResponse) {
      let i = 0;
      const interval = setInterval(() => {
        setDisplayedAiResponse(currentAiResponse.slice(0, i));
        i += 3;
        if (i > currentAiResponse.length) {
          clearInterval(interval);
        }
      }, 50);
      return () => clearInterval(interval);
    } else {
      setDisplayedAiResponse("");
    }
  }, [status, currentAiResponse]);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [audioLevel, setAudioLevel] = useState(0);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === "speaking") {
      interval = setInterval(() => {
        setAiAudioLevel(20 + Math.random() * 80);
      }, 100);
    } else {
      setAiAudioLevel(0);
    }
    return () => clearInterval(interval);
  }, [status]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const isSpeakingRef = useRef(false);
  const isThinkingRef = useRef(false);
  const consecutiveRestartsRef = useRef(0);
  const handleAIPromptRef = useRef<((text: string) => void) | null>(null);

  const [isTextMode, setIsTextMode] = useState(false);
  const [textInput, setTextInput] = useState("");

  const handleTextSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!textInput.trim()) return;
    setIsTextMode(false);
    handleAIPromptRef.current?.(textInput.trim());
    setTextInput("");
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  useEffect(() => {
    handleAIPromptRef.current = async (text: string) => {
      if (status === "thinking" || status === "speaking") return;

      setStatus("thinking");
      isThinkingRef.current = true;
      try { recognitionRef.current?.stop(); } catch(e){}

      let attachment: string[] | undefined = uploadedImages.length > 0 ? [...uploadedImages] : undefined;
      if (
        isVideoOn &&
        videoRef.current &&
        videoRef.current.videoWidth > 0 &&
        videoRef.current.videoHeight > 0
      ) {
        const canvas = document.createElement("canvas");
        const scale = 0.5;
        canvas.width = videoRef.current.videoWidth * scale;
        canvas.height = videoRef.current.videoHeight * scale;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.scale(-1, 1);
          ctx.drawImage(
            videoRef.current,
            -canvas.width,
            0,
            canvas.width,
            canvas.height,
          );
          try {
            const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
            if (dataUrl.length > 50) {
              attachment = attachment ? [...attachment, dataUrl] : [dataUrl];
            }
          } catch (e) {}
        }
      }
      
      setUploadedImages([]);

      let finalPrompt = attachment
        ? `${text} (Visual context provided from my camera or uploads)`
        : text;

      const userMsg: Message = {
        id: Date.now().toString(),
        role: "user",
        content: finalPrompt,
        timestamp: new Date(),
        attachments: attachment,
      };

      onNewMessage(userMsg);
      // Keep last transcript visible while processing so user sees what they said
      // setLastTranscript(""); 

      try {
         const history = (activeSession?.messages || []).slice(-4);
         const response = await chatWithAdi(
          [...history, userMsg],
          undefined,
          undefined,
          model,
          language,
          adiType
        );

        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: response.text,
          generatedImages: response.images,
          generatedVideos: response.videos,
          timestamp: new Date(),
        };

        onNewMessage(aiMsg);
        setCurrentAiResponse(response.text);
        setLastTranscript(""); // Clear user transcript now that AI has responded
        speakResponse(response.text);
      } catch (error: any) {
        console.error("Live Call AI Error:", error);
        setStatus("error");
        setErrorMessage(error?.message || "Unknown AI error");
        isThinkingRef.current = false;
        setTimeout(() => {
          setStatus("listening");
          setErrorMessage("");
          if (isMicOnRef.current && !isHoldRef.current) {
            try { recognitionRef.current?.start(); } catch(e){}
          }
        }, 5000);
      }
    };
  });

  useEffect(() => {
    if (isVideoOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isVideoOn]);

  useEffect(() => {
    startMedia();
    setupSpeech();

    if (typeof window.speechSynthesis !== "undefined") {
      window.speechSynthesis.getVoices();
    }

    return () => {
      stopMedia();
      if (recognitionRef.current) recognitionRef.current.stop();
      if (audioCtxRef.current) audioCtxRef.current.close();
      window.speechSynthesis.cancel();
    };
  }, []);

  const startMedia = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
         setStatus("error");
         setErrorMessage("Media Devices API not available (please ensure you are using HTTPS).");
         return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
      });
      setupStream(stream);
    } catch (err: any) {
      console.warn("Could not get both video/audio, trying audio only", err);
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
        });
        setIsVideoOn(false);
        setupStream(audioStream);
      } catch (audioErr: any) {
        console.warn("Camera/Mic Error:", audioErr);
        setStatus("error");
        if (audioErr?.name === "NotFoundError") {
          setErrorMessage("No camera or microphone found on this device.");
        } else {
          setErrorMessage(
            "Camera & Microphone access is denied. Please click the site settings/padlock icon in your browser's URL bar, allow Camera and Microphone permissions, and then refresh the page.",
          );
        }
      }
    }
  };

  const setupStream = (stream: MediaStream) => {
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }

    // Setup Audio Visualizer
    const audioCtx = new (
      window.AudioContext || (window as any).webkitAudioContext
    )();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    audioCtxRef.current = audioCtx;
    analyserRef.current = analyser;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    let lastUpdate = performance.now();
    const updateLevel = (time: number) => {
      requestAnimationFrame(updateLevel);
      if (time - lastUpdate < 50) return; // ~20fps
      lastUpdate = time;
      
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;
      setAudioLevel(average);
    };
    requestAnimationFrame(updateLevel);

    setStatus("listening");
  };

  const stopMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
  };

  const setupSpeech = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech Recognition missing");
      setStatus("error");
      setErrorMessage("Speech Recognition is not supported in this browser. Live Mode relies on voice commands. Please use Chrome/Edge.");
      return;
    }

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      let speakStartTime = 0;
      recognition.onresult = (event: any) => {
        if (isThinkingRef.current) return; // Completely ignore mic input while thinking

        let finalTranscript = "";
        let interimTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        if (interimTranscript) {
          setLastTranscript(interimTranscript);
        }

        if (finalTranscript) {
          setLastTranscript(finalTranscript);
          if (isSpeakingRef.current) {
             // Let user interrupt if it's a solid final phrase
             window.speechSynthesis.cancel();
             isSpeakingRef.current = false;
          }
          handleAIPromptRef.current?.(finalTranscript);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech Recognition Error", event);
        if (event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "audio-capture") {
           setStatus("error");
           setErrorMessage(`Speech access denied (${event.error}). Please allow permissions, or use a browser that doesn't restrict mic to camera. Note: Safari/iOS may have issues with background mic.`);
        }
        if (event.error !== "no-speech") {
          try {
            recognition.stop();
          } catch (e) {}
        }
        
        if (event.error === "network" || event.error === "audio-capture" || event.error === "not-allowed") {
           consecutiveRestartsRef.current += 10; // Back off heavily on fatal errors
        }
      };

      recognition.onend = () => {
        if (!isMicOnRef.current || isHoldRef.current) return;
        try {
          consecutiveRestartsRef.current += 1;
          const delay = consecutiveRestartsRef.current > 3 ? 2000 : 300;
          setTimeout(() => {
            if (isMicOnRef.current && !isHoldRef.current) {
              try { recognition.start(); } catch(e){}
            }
          }, delay);
          
          // Clear the counter after a successful listening period
          setTimeout(() => {
            consecutiveRestartsRef.current = 0;
          }, 3000);
        } catch (e) {}
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (e) {}
    }
  };

  const speakResponse = (text: string) => {
    if (!isSpeakerOnRef.current) {
      setStatus("listening");
      return;
    }

    const isHindi = /[\u0900-\u097F]/.test(text);

    // Clean text of markdown for speech
    const cleanText = text
      .replace(/```[\s\S]*?```/g, "Code block.")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // Links
      .replace(/[*#_`~]/g, "")
      .slice(0, 1000); // Allow larger cut-off than before, 500 was short

    const utterance = new SpeechSynthesisUtterance(cleanText);
    (window as any)._speechUtterances = (window as any)._speechUtterances || [];
    (window as any)._speechUtterances.push(utterance);

    // Try to find a better voice based on voice config and language
    const voices = window.speechSynthesis.getVoices();
    let preferredVoice = null;
    
    if (isHindi) {
      preferredVoice = voices.find(v => v.lang.startsWith("hi"));
    }
    
    if (!preferredVoice && voices.length > 0) {
      if (localVoiceType === "Female") {
        preferredVoice = voices.find(v => v.name.includes("Female") || v.name.includes("Zira") || v.name.includes("Samantha") || v.name.includes("Victoria") || v.name.includes("Google UK English Female"));
      } else {
        preferredVoice = voices.find(v => v.name.includes("Male") || v.name.includes("David") || v.name.includes("Mark") || v.name.includes("Alex") || v.name.includes("Google US English"));
      }
    }

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    } else if (isHindi) {
      utterance.lang = "hi-IN";
    }

    // Safety timeout in case TTS engine hangs and never calls onend
    const safetyTimeout = setTimeout(
      () => {
        isSpeakingRef.current = false;
        isThinkingRef.current = false;
        setStatus("listening");
      },
      Math.max(5000, cleanText.length * 100),
    ); // Roughly 100ms per char

    utterance.onstart = () => {
      (window as any)._speakStartTime = Date.now();
      isSpeakingRef.current = true;
      isThinkingRef.current = false;
      setStatus("speaking");
      // we only stop it if we aren't supporting interruptions, but since we support interruptions, we leave it running
    };

    const finishSpeaking = () => {
      clearTimeout(safetyTimeout);
      isSpeakingRef.current = false;
      isThinkingRef.current = false;
      setStatus("listening");
    };

    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    // Immediately set to speaking to avoid stuck in thinking
    setStatus("speaking");
    isSpeakingRef.current = true;
    window.speechSynthesis.speak(utterance);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setUploadedImages((prev) => [...prev, event.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSwitchVoice = () => {
    setLocalVoiceType(prev => prev === "Female" ? "Male" : "Female");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-[#050510] flex flex-col font-sans text-white"
    >
      <input
        type="file"
        accept="image/*"
        multiple
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header */}
      <div className="relative z-10 px-4 pt-6 flex justify-between items-start">
        <button 
          onClick={handleSwitchVoice}
          className="flex items-center gap-2 px-4 py-2 rounded-full border border-blue-500/60 bg-[#050510]/50 text-white transition-colors text-[13px] font-medium shadow-[0_0_15px_rgba(59,130,246,0.15)] mt-1">
          <AudioLines className="w-4 h-4 text-cyan-400" />
          Switch voice
        </button>

        <div className="flex flex-col items-center flex-1">
          <div className="w-[4.5rem] h-[4.5rem] rounded-full border border-[#5a00ff]/50 bg-[#0a0a1e] flex items-center justify-center shadow-[0_0_30px_rgba(90,0,255,0.4)] relative">
            <div className="absolute inset-0 rounded-full border-2 border-transparent bg-gradient-to-tr from-[#00bfff] to-[#d400ff] opacity-40 mix-blend-screen" style={{ maskImage: 'linear-gradient(#fff, #fff)', WebkitMaskComposite: 'xor', maskComposite: 'exclude' }}></div>
            <Sparkles className="w-8 h-8 text-[#00bfff]" strokeWidth={1.5} fill="#00bfff" />
          </div>
          <h1 className="text-3xl font-bold mt-4 bg-gradient-to-r from-[#00bfff] to-[#d400ff] bg-clip-text text-transparent">
            Adi AI
          </h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-2 h-2 rounded-full bg-[#504bf1]" />
            <span className="text-sm text-gray-300">Live mode</span>
          </div>
        </div>

        <button 
          onClick={() => {
            setIsHold(!isHold);
            isHoldRef.current = !isHold;
            if (isHoldRef.current) {
               recognitionRef.current?.stop();
            } else if (isMicOnRef.current) {
               try { recognitionRef.current?.start(); } catch(e){}
            }
          }}
          className={`flex items-center gap-2 px-6 py-2 rounded-full border bg-[#050510]/50 transition-colors text-[13px] font-medium shadow-[0_0_15px_rgba(212,0,255,0.15)] mt-1 ${
            isHold 
              ? "border-red-500/60 text-red-100" 
              : "border-[#d400ff]/60 text-white"
          }`}
        >
          {isHold ? "Resume" : "Hold"}
          {isHold ? <Play className="w-4 h-4 text-red-400" fill="currentColor" /> : <Pause className="w-4 h-4 text-[#d400ff]" fill="currentColor" />}
        </button>
      </div>

      {/* Center Display Area */}
      <div className="flex-1 px-4 pb-4 relative z-10 flex flex-col">
        <div className="flex-1 w-full rounded-[2.5rem] p-[1.5px] bg-gradient-to-tr from-[#00bfff] via-[#050510] to-[#d400ff] shadow-[0_0_20px_rgba(212,0,255,0.1)]">
          <div className="w-full h-full rounded-[2.5rem] bg-[#050510]/95 backdrop-blur-3xl overflow-hidden relative flex flex-col">
            
            {/* Background Camera */}
            {isVideoOn && (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover opacity-60 scale-x-[-1] z-0"
              />
            )}

            <div className="flex-1 relative z-10 flex flex-col items-center justify-center p-8 overflow-y-auto">
                <div className="flex flex-col items-center justify-center text-center w-full">
                  <AnimatePresence mode="wait">
                    {status === "speaking" || status === "thinking" ? (
                      <motion.div
                        key="ai-visual"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="relative"
                      >
                        {status === "speaking" && (
                           <div className="absolute inset-0 flex items-center justify-center -z-10">
                              {[1, 2, 3].map((ring) => (
                                <motion.div
                                  key={ring}
                                  animate={{
                                    scale: 1 + (aiAudioLevel / 40) + (ring * 0.15),
                                    opacity: Math.max(0, 0.5 - (ring * 0.15) - (aiAudioLevel / 300)),
                                  }}
                                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                  className="absolute w-40 h-40 rounded-full border border-purple-400 bg-purple-500/5 mix-blend-screen"
                                />
                              ))}
                           </div>
                        )}
                        <motion.div
                          animate={{
                            scale: status === "speaking" ? 1 + aiAudioLevel / 80 : (status === "thinking" ? [1, 1.05, 1] : 1),
                            rotate: status === "thinking" ? [0, 180, 360] : 0,
                            borderRadius:
                              status === "speaking"
                                ? ["50%", "45%", "55%", "50%"]
                                : "50%",
                          }}
                          transition={{
                            duration: status === "speaking" ? 0.2 : 4,
                            repeat: status === "thinking" ? Infinity : 0,
                            ease: "easeInOut",
                          }}
                          className={`w-40 h-40 blur-xl bg-gradient-to-tr from-blue-500 via-purple-500 to-pink-500 opacity-60 absolute inset-0 -z-10`}
                        />
                        <div className={`w-40 h-40 rounded-full bg-[#050510]/80 backdrop-blur-2xl flex items-center justify-center border transition-all ${status === "speaking" ? "border-purple-400/50 shadow-[0_0_50px_rgba(168,85,247,0.5)]" : "border-[#1c1c38]"}`}>
                          {status === "thinking" ? (
                            <Loader2 className="w-12 h-12 text-purple-400 animate-spin" />
                          ) : (
                            <div className="flex gap-1.5 items-center justify-center h-16">
                              {[...Array(5)].map((_, i) => (
                                <motion.div
                                  key={i}
                                  animate={{ height: status === "speaking" ? 10 + (aiAudioLevel * (Math.random() * 0.6 + 0.4)) : 10 }}
                                  transition={{ type: "spring", stiffness: 500, damping: 25 }}
                                  className="w-2 bg-purple-400 rounded-full"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div 
                        key="user-visual"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="relative"
                      >
                        <div className="absolute inset-0 flex items-center justify-center -z-10">
                           {[1, 2].map((ring) => (
                             <motion.div
                               key={ring}
                               animate={{
                                 scale: 1 + (audioLevel / 50) + (ring * 0.15),
                                 opacity: Math.max(0, 0.5 - (ring * 0.15) - (audioLevel / 200)),
                               }}
                               transition={{ type: "spring", stiffness: 300, damping: 20 }}
                               className={`absolute w-32 h-32 rounded-full border mix-blend-screen ${isMicOn && !isHold ? 'border-cyan-400 bg-cyan-500/5' : 'border-red-400 bg-red-400/5'}`}
                             />
                           ))}
                        </div>
                        <div className={`w-32 h-32 rounded-full border flex items-center justify-center relative z-10 transition-all duration-300 ${isMicOn && !isHold ? 'bg-[#050510]/80 backdrop-blur-md border-cyan-400/50 shadow-[0_0_40px_rgba(34,211,238,0.2)]' : 'bg-[#050510]/80 border-red-500/40 shadow-none'}`}>
                           {isHold ? (
                             <Pause className="w-10 h-10 text-red-500" />
                           ) : isMicOn ? (
                             <Mic className="w-10 h-10 text-cyan-400" />
                           ) : (
                             <MicOff className="w-10 h-10 text-red-500" />
                           )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  <div className="mt-12 text-center w-full max-w-sm mx-auto">
                    {status === "listening" && !isHold && (
                      <p className="text-xl font-medium text-gray-300 animate-pulse">{lastTranscript || "Listening..."}</p>
                    )}
                    {status === "listening" && isHold && (
                      <p className="text-lg font-medium text-gray-500">On hold...</p>
                    )}
                    {status === "thinking" && (
                      <div className="flex flex-col gap-3 items-center">
                        {lastTranscript && <p className="text-xl font-medium text-gray-400">{lastTranscript}</p>}
                        <p className="text-lg font-medium text-purple-400 animate-pulse">Adi AI is thinking...</p>
                      </div>
                    )}
                    {(status === "speaking") && (
                      <p className="text-xl font-medium text-cyan-200">
                        {displayedAiResponse || "Adi AI is speaking..."}
                        <span className="animate-pulse">_</span>
                      </p>
                    )}
                    {status === "error" && <span className="text-red-400">{errorMessage}</span>}
                  </div>
                  {uploadedImages.length > 0 && (status === "listening" || status === "thinking") && !isHold && (
                     <div className="mt-4 max-w-sm text-sm text-gray-400 flex flex-col items-center gap-2">
                       <span className="text-blue-400 text-xs px-3 py-1 bg-blue-500/10 rounded-full border border-blue-500/20">Image attached for next prompt</span>
                     </div>
                  )}
                </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 px-4 pb-8 pt-4 max-w-lg mx-auto w-full">
        {isTextMode ? (
          <form onSubmit={handleTextSubmit} className="flex gap-2 w-full animate-in slide-in-from-bottom-4">
            <input
              type="text"
              autoFocus
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 rounded-full bg-[#050510]/80 border border-purple-500/30 px-6 py-4 text-white outline-none focus:border-purple-500 backdrop-blur-md"
            />
            <button
              type="submit"
              className="w-14 h-14 rounded-full bg-purple-600 flex items-center justify-center text-white shrink-0 hover:bg-purple-700 transition"
            >
              <MessageSquare className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => setIsTextMode(false)}
              className="w-14 h-14 rounded-full bg-gray-800 flex items-center justify-center text-white shrink-0 hover:bg-gray-700 transition"
            >
              <X className="w-6 h-6" />
            </button>
          </form>
        ) : (
          <div className="flex justify-between items-start gap-1">
            <BottomButton
              icon={<MessageSquare className="w-6 h-6" />}
              active={false}
              onClick={() => setIsTextMode(true)}
              label="Text"
              description={"Shows text\nwhen I respond"}
            />
            <BottomButton
              icon={<Camera className="w-6 h-6" />}
              active={isVideoOn}
              onClick={() => setIsVideoOn(!isVideoOn)}
              label="Camera"
              description={"Live with\nvideo"}
            />
            <div className="flex flex-col items-center flex-1">
              <button
                onClick={onClose}
                className="w-[4.5rem] h-[4.5rem] rounded-full border border-gray-600/60 bg-[#0a0a1a] flex items-center justify-center text-white hover:bg-neutral-800 transition-colors"
                title="Cut"
              >
                <X className="w-8 h-8" />
              </button>
              <span className="mt-3 text-sm font-medium text-gray-200 text-center leading-tight">Cut</span>
              <span className="mt-0.5 text-[10px] text-gray-500 text-center leading-tight whitespace-pre-line">{"Exit from\nlive mode"}</span>
            </div>
            <BottomButton
              icon={isMicOn ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
              active={isMicOn}
              onClick={() => {
                const newMicState = !isMicOn;
                setIsMicOn(newMicState);
                isMicOnRef.current = newMicState;
                if (!newMicState) {
                  recognitionRef.current?.stop();
                } else if (!isHoldRef.current) {
                  try { recognitionRef.current?.start(); } catch (e) {}
                }
              }}
              label="Mic"
              description={"Mute or\nunmute"}
            />
            <BottomButton
              icon={<UploadCloud className="w-6 h-6" />}
              active={uploadedImages.length > 0}
              onClick={() => fileInputRef.current?.click()}
              label="Upload"
              description={"Used to upload\nfiles, images"}
            />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function BottomButton({
  icon,
  active,
  onClick,
  label,
  description,
}: {
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center flex-1">
      <button
        onClick={onClick}
        className={`w-14 h-14 rounded-full border flex items-center justify-center transition-colors shadow-lg ${
          active
            ? "border-blue-500 bg-blue-500/10 text-blue-400"
            : "border-gray-700 bg-[#0a0a1a] text-blue-500 hover:border-gray-500 hover:text-blue-400"
        }`}
      >
        {icon}
      </button>
      <span className="mt-3 text-sm font-medium text-gray-200 text-center leading-tight whitespace-pre-line">{label}</span>
      <span className="mt-0.5 text-[10px] text-gray-500 text-center leading-tight whitespace-pre-line">{description}</span>
    </div>
  );
}
