import React, { useEffect, useRef } from 'react';

export interface OrbProps {
  isListening: boolean;
  isSpeaking: boolean;
  isIdle: boolean;
}

const VoiceOrb: React.FC<OrbProps> = ({ isListening, isSpeaking, isIdle }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number>(0);

  const timeRef = useRef(0);
  const volumeRef = useRef(0);
  const targetVolumeRef = useRef(0);

  useEffect(() => {
    let stream: MediaStream | null = null;

    const startAudio = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 128; // lower size for smoother volume
        sourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
        sourceRef.current.connect(analyserRef.current);
        dataArrayRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
      } catch (err) {
        console.error("Error accessing microphone:", err);
      }
    };

    if (isListening) {
      startAudio();
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(console.error);
      }
    };
  }, [isListening]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI displays for crisp rendering
    const dpr = window.devicePixelRatio || 1;
    let rect = canvas.getBoundingClientRect();
    
    // Fallback if bounding client rect is 0 (e.g. before full mount)
    if (rect.width === 0) {
      rect = { width: 300, height: 300, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => {} };
    }
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const baseRadius = Math.min(width, height) * 0.25;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      timeRef.current += 0.02;

      // Update volume
      if (isListening && analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);
        let sum = 0;
        for (let i = 0; i < dataArrayRef.current.length; i++) {
          sum += dataArrayRef.current[i];
        }
        const avg = sum / dataArrayRef.current.length;
        targetVolumeRef.current = avg / 128.0; 
      } else if (isSpeaking) {
        targetVolumeRef.current = 0.3 + Math.sin(timeRef.current * 2) * 0.2;
      } else {
        targetVolumeRef.current = 0;
      }

      // Smooth volume transition
      volumeRef.current += (targetVolumeRef.current - volumeRef.current) * 0.1;

      let radiusScale = 1;
      let gradientOffset = 0;

      if (isIdle) {
        radiusScale = 0.95 + Math.sin(timeRef.current * 1.5) * 0.05;
        gradientOffset = Math.sin(timeRef.current) * 0.05;
      } else if (isSpeaking) {
        radiusScale = 1.05 + Math.sin(timeRef.current * 3) * 0.05;
        gradientOffset = Math.sin(timeRef.current * 2) * 0.15;
      } else if (isListening) {
        radiusScale = 1.0 + volumeRef.current * 0.6;
        gradientOffset = Math.sin(timeRef.current * 3) * 0.1;
      }

      const radius = baseRadius * radiusScale;

      // Inner fluid movement (moves gradient center slightly to look alive without breaking circle)
      const gradientCx = centerX + Math.cos(timeRef.current) * radius * gradientOffset;
      const gradientCy = centerY + Math.sin(timeRef.current) * radius * gradientOffset;

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);

      // Layer 2 — Outer glow ONLY (drawn via shadow)
      ctx.shadowBlur = 35;
      ctx.shadowColor = "#38BDF8";

      // Layer 1 — The orb itself (sharp circle, no blur)
      const gradient = ctx.createRadialGradient(gradientCx, gradientCy, 0, centerX, centerY, radius);
      gradient.addColorStop(0, "rgba(255, 255, 255, 1)");     // bright white center
      gradient.addColorStop(0.3, "rgba(125, 211, 252, 1)");   // light blue
      gradient.addColorStop(0.7, "rgba(56, 189, 248, 1)");    // sky blue
      gradient.addColorStop(1, "rgba(14, 165, 233, 1)");      // slightly deeper blue edge

      // No filter: blur() allowed
      ctx.filter = "none";
      ctx.fillStyle = gradient;
      ctx.fill();

      // Reset shadow for next frame clear
      ctx.shadowBlur = 0;

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isListening, isSpeaking, isIdle]);

  // Use a ResizeObserver to handle canvas resizing
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        const ctx = canvas.getContext('2d');
        if (ctx) {
           ctx.scale(dpr, dpr);
        }
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative w-full h-full min-h-[250px] flex items-center justify-center overflow-hidden bg-transparent">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: 'block' }}
      />
    </div>
  );
};

export default VoiceOrb;
