import React from "react";
import ProviderCalendar from "../components/dashboard/ProviderCalendar";

const ProviderAvailability: React.FC = () => {
  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-black text-green-500 tracking-tight">
          Provider Availability
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Check real-time availability and book slots directly
        </p>
      </div>

      <ProviderCalendar />
    </div>
  );
};

export default ProviderAvailability;
