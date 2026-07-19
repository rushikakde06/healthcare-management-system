import React from "react";

interface RCMSectionShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

const RCMSectionShell: React.FC<RCMSectionShellProps> = ({ title, description, children }) => (
  <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
    <div>
      <h2 className="text-4xl font-black text-[#22C55E] tracking-tight">{title}</h2>
      <p className="text-gray-400 font-semibold mt-1">{description}</p>
    </div>

    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 min-h-[400px]">
      {children}
    </div>
  </div>
);

export default RCMSectionShell;
