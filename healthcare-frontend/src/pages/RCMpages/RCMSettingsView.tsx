import React from "react";
import { Button } from "@/components/ui/button";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { settingsOptions } from "@/components/RCMcomponants/rcmData";

const RCMSettingsView: React.FC = () => (
  <RCMSectionShell
    title="RCM Settings"
    description="Configure automation, notifications, and revenue cycle workflows."
  >
    <div className="space-y-6">
      {settingsOptions.map((option) => (
        <div key={option.label} className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-gray-900">{option.label}</p>
              <p className="text-sm text-gray-500 mt-1">Current configuration: {option.value}</p>
            </div>
            <Button variant="outline" size="sm">
              Edit
            </Button>
          </div>
        </div>
      ))}
    </div>
  </RCMSectionShell>
);

export default RCMSettingsView;
