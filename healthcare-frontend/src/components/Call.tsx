import React, { useState } from "react";
import { PhoneOff, Phone as PhoneIcon, X, ChevronDown } from "lucide-react";
import VoiceOrb from "./VoiceOrb";
import { useAuth } from "@/contexts/AuthContext";
import apiClient from "@/lib/apiClient";
import { useToast } from "@/hooks/use-toast";

interface CallProps {
  onEndCall: () => void;
}

interface Country {
  name: string;
  code: string;
  dialCode: string;
  flag: string;
}

const Call: React.FC<CallProps> = ({ onEndCall }) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const countries: Country[] = [
    { name: "United States", code: "US", dialCode: "+1", flag: "https://flagcdn.com/us.svg" },
    { name: "India", code: "IN", dialCode: "+91", flag: "https://flagcdn.com/in.svg" },
    { name: "Malaysia", code: "MY", dialCode: "+60", flag: "https://flagcdn.com/my.svg" },
    { name: "United Kingdom", code: "GB", dialCode: "+44", flag: "https://flagcdn.com/gb.svg" },
    { name: "United Arab Emirates", code: "AE", dialCode: "+971", flag: "https://flagcdn.com/ae.svg" },
  ];

  const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [phoneNumber, setPhoneNumber] = useState<string>("");
  const [isCalling, setIsCalling] = useState<boolean>(false);

  const handleStartCall = async () => {
    if (!phoneNumber) {
      toast({
        title: "Phone number required",
        description: "Please enter a phone number to call.",
        variant: "destructive",
      });
      return;
    }

    setIsCalling(true);
    try {
      await apiClient.post('/twilio/call', {
        userId: user?.id,
        toNumber: `${selectedCountry.dialCode}${phoneNumber}`
      });
      toast({
        title: "Call Initiated",
        description: `Dialing ${selectedCountry.dialCode} ${phoneNumber}...`,
        variant: "default",
      });
    } catch (error) {
      console.error("Call failed", error);
      toast({
        title: "Call Failed",
        description: "Unable to initiate call. Please try again.",
        variant: "destructive",
      });
      setIsCalling(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] bg-white rounded-[40px] p-10 shadow-2xl border border-green-200 flex flex-col text-gray-900 relative animate-in zoom-in duration-300">

      {/* Header Section */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-green-600 text-3xl font-black tracking-tight">{isCalling ? "Calling...." : "Make a Call"}</h2>
        <button onClick={onEndCall} className="p-2 hover:bg-green-100 rounded-full transition-colors">
          <X size={24} className="text-gray-400 hover:text-green-600" />
        </button>
      </div>

      {/* Number Display Input - ADDED z-50 HERE */}
      <div className="flex gap-3 mb-3 relative z-50">
        <div
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 bg-green-50 border border-green-300 rounded-2xl px-4 py-4 cursor-pointer hover:bg-green-100 transition-colors"
        >
          <img src={selectedCountry.flag} alt={selectedCountry.code} className="w-6 h-4 object-cover rounded-sm shadow-sm" />
          <ChevronDown size={14} className={`text-gray-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>

        {isOpen && (
          <div className="absolute top-20 left-0 z-[100] bg-white border border-green-300 rounded-2xl overflow-hidden shadow-2xl w-48 animate-in fade-in slide-in-from-top-2">
            {countries.map((c) => (
              <div
                key={c.code}
                onClick={() => {
                  setSelectedCountry(c);
                  setIsOpen(false);
                }}
                className="flex items-center gap-3 px-4 py-3 hover:bg-green-50 cursor-pointer transition-colors border-b border-green-200/50 last:border-0"
              >
                <img src={c.flag} className="w-5 h-3 object-cover rounded-sm" alt={c.code} />
                <span className="text-xs font-bold text-gray-700">{c.name} ({c.dialCode})</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 bg-green-50 border border-green-300 rounded-2xl px-4 py-4 flex items-center">
          <span className="text-gray-600 mr-2 font-bold">{selectedCountry.dialCode}</span>
          <input
            type="text"
            className="bg-transparent border-none outline-none text-gray-700 font-bold text-lg tracking-wide w-full placeholder-gray-400"
            placeholder="Phone number"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            disabled={isCalling}
          />
        </div>
      </div>

      {/* Visualizer Container - ADDED z-10 HERE */}
      <div className="relative z-10 mb-8 flex justify-center w-full h-48">
        <VoiceOrb
          isIdle={!isCalling}
          isListening={isCalling}
          isSpeaking={false}
        />
      </div>

      {/* Control Bar */}
      <div className="flex items-center gap-4 mt-auto">
        {!isCalling ? (
          <button onClick={handleStartCall} className="flex-[3] bg-green-600 hover:bg-green-700 text-white h-16 rounded-[24px] font-black flex items-center justify-center gap-3 transition-all active:scale-95 shadow-xl shadow-green-600/30">
            <PhoneIcon size={22} fill="currentColor" />
            <span className="text-lg">Call</span>
          </button>
        ) : (
          <button onClick={onEndCall} className="flex-[3] bg-red-500 hover:bg-red-600 text-white h-16 rounded-[24px] font-black flex items-center justify-center gap-3 transition-all active:scale-95 shadow-xl shadow-red-500/30">
            <PhoneOff size={22} fill="currentColor" />
            <span className="text-lg">End Call</span>
          </button>
        )}

      </div>
    </div>
  );
};

export default Call;
