import React, { useState } from "react";
import { Mic, MicOff, PhoneOff, MoreVertical, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

import aiAssistantVideo from "../assets/video/Doctorgif.mp4"; 

interface AIAssistantProps {
  onEndCall?: () => void;
}

const AIAssistant: React.FC<AIAssistantProps> = ({ onEndCall }) => {
  const [isMuted, setIsMuted] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-lg mx-auto animate-in fade-in duration-500">
      
      {/* Video Container */}
      <div className="relative w-full aspect-square bg-gray-900 rounded-[40px] overflow-hidden shadow-2xl border-8 border-white group">
        
        <video 
          src={aiAssistantVideo} 
          autoPlay 
          loop 
          muted 
          playsInline
          className="w-full h-full object-cover brightness-90 transition-transform duration-700 group-hover:scale-105"
        />

        {/* Name */}
        <div className="absolute top-6 left-6 flex items-center gap-3 bg-black/30 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10">
          <div className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white text-[10px] font-black">
            Health Portal
          </div>
          <span className="text-white font-bold text-sm">
            AI Sarah
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-10 flex items-center gap-6 bg-white px-8 py-5 rounded-[32px] shadow-xl border">

        <button 
          onClick={() => setIsMuted(!isMuted)}
          className={`p-4 rounded-2xl ${
            isMuted ? "bg-red-50 text-red-500" : "bg-gray-50 text-gray-600"
          }`}
        >
          {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
        </button>

        {/* ✅ UPDATED */}
        <button 
          onClick={onEndCall ? onEndCall : () => navigate("/portal")}
          className="bg-red-500 text-white px-10 py-4 rounded-2xl font-bold flex items-center gap-3"
        >
          <PhoneOff size={20} />
          End Consultation
        </button>

        <button className="p-4 rounded-2xl bg-gray-50 text-gray-600">
          <MoreVertical size={24} />
        </button>
      </div>

      <div className="mt-8">
        <p className="text-gray-400 text-sm italic animate-pulse">
          "I'm listening... tell me how you are feeling today."
        </p>
      </div>

    </div>
  );
};

export default AIAssistant;
