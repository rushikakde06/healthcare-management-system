import React, { useEffect, useRef } from "react";

interface VisualizerProps {
  videoSrc: string;
  isLive?: boolean;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  distance: number;
  size: number;
  hue: number;
}

// Color mapping for gradient effect
const getColorFromHue = (hue: number, brightness: number): string => {
  const colors = [
    { r: 0, g: 188, b: 212 },      // Cyan
    { r: 0, g: 150, b: 255 },      // Blue
    { r: 100, g: 50, b: 255 },     // Purple
    { r: 200, g: 50, b: 220 },     // Magenta
    { r: 255, g: 50, b: 150 },     // Pink
    { r: 255, g: 100, b: 50 },     // Orange
  ];
  
  const index = Math.floor(hue * (colors.length - 1));
  const nextIndex = (index + 1) % colors.length;
  const blend = (hue * (colors.length - 1)) % 1;
  
  const current = colors[index];
  const next = colors[nextIndex];
  
  const r = Math.round(current.r * (1 - blend) + next.r * blend);
  const g = Math.round(current.g * (1 - blend) + next.g * blend);
  const b = Math.round(current.b * (1 - blend) + next.b * blend);
  
  return `rgba(${r}, ${g}, ${b}, ${brightness})`;
};

const ParticleSphere: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number>();
  const audioScaleRef = useRef(1);

  // Initialize particles
  useEffect(() => {
    const particles: Particle[] = [];
    const particleCount = 2000;

    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const distance = 60 + Math.random() * 25;
      const hue = (angle / (Math.PI * 2)); // Hue based on position

      particles.push({
        x: Math.sin(phi) * Math.cos(angle) * distance,
        y: Math.sin(phi) * Math.sin(angle) * distance,
        z: Math.cos(phi) * distance,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        vz: (Math.random() - 0.5) * 0.2,
        angle: angle,
        distance: distance,
        size: Math.random() * 1 + 0.4,
        hue: hue,
      });
    }

    particlesRef.current = particles;
  }, []);

  // Animation loop
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animate = () => {
      // Clear with white fade
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const particles = particlesRef.current;
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const time = Date.now() * 0.0004;

      // Simulate voice activity
      audioScaleRef.current += (Math.random() * 0.5 + 0.85 - audioScaleRef.current) * 0.08;
      audioScaleRef.current = Math.max(0.8, Math.min(1.5, audioScaleRef.current));

      particles.forEach((p, idx) => {
        // Organic motion
        p.x += p.vx * 0.3;
        p.y += p.vy * 0.3;
        p.z += p.vz * 0.3;

        // Wave-based spike effect
        const wave = Math.sin(time + idx * 0.008) * 0.3 + Math.cos(time * 0.7 + idx * 0.012) * 0.2;
        p.distance = 60 + 25 * (0.5 + wave * 0.5) + (audioScaleRef.current - 0.8) * 30;

        // Rotation
        p.angle += 0.0012;

        const phi = Math.acos(Math.min(1, Math.max(-1, (p.z / 100) * audioScaleRef.current)));
        p.x = Math.sin(phi) * Math.cos(p.angle) * p.distance;
        p.y = Math.sin(phi) * Math.sin(p.angle) * p.distance;

        // Perspective projection
        const scale = 220 / (220 + p.z);
        const x2d = centerX + p.x * scale;
        const y2d = centerY + p.y * scale;

        // Depth-based brightness
        const depthOpacity = (p.z + 100) / 200;
        const shimmer = Math.sin(time * 3 + idx * 0.05) * 0.3 + 0.7;
        const brightness = depthOpacity * (0.5 + audioScaleRef.current * 0.3) * shimmer;

        // Draw particle with glow
        const size = p.size * scale * (0.9 + audioScaleRef.current * 0.3);

        // Glow
        const gradient = ctx.createRadialGradient(x2d, y2d, 0, x2d, y2d, size * 2.5);
        gradient.addColorStop(0, getColorFromHue(p.hue, brightness * 0.8));
        gradient.addColorStop(0.5, getColorFromHue(p.hue, brightness * 0.3));
        gradient.addColorStop(1, getColorFromHue(p.hue, 0));

        ctx.fillStyle = gradient;
        ctx.fillRect(x2d - size * 2.5, y2d - size * 2.5, size * 5, size * 5);

        // Core particle
        ctx.fillStyle = getColorFromHue(p.hue, brightness);
        ctx.beginPath();
        ctx.arc(x2d, y2d, size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-6 py-8">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={380}
          height={320}
          className="rounded-3xl shadow-2xl bg-white"
        />
        {/* Soft glow reflection underneath */}
        <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 w-80 h-16 bg-gradient-to-r from-blue-300/30 via-pink-300/40 to-orange-300/30 blur-3xl rounded-full" />
      </div>
    </div>
  );
};

const Visualizer: React.FC<VisualizerProps> = ({ videoSrc, isLive = false }) => {
  if (isLive) {
    return <ParticleSphere />;
  }

  return (
    <div className="w-full h-full rounded-2xl overflow-hidden border-2 border-slate-800 bg-slate-900">
      <video
        src={videoSrc}
        autoPlay
        loop
        muted
        playsInline
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export default Visualizer;
