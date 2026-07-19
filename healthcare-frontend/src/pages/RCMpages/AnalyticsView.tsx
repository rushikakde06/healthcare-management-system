import React from "react";
import { TrendingUp } from "lucide-react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { analyticsTrend } from "@/components/RCMcomponants/rcmData";

const AnalyticsView: React.FC = () => (
  <RCMSectionShell
    title="RCM Analytics"
    description="Analyze performance trends and revenue cycle efficiency."
  >
    <div className="space-y-8">
      <div className="grid gap-6 xl:grid-cols-4">
        {[
          { label: "Clean claim rate", value: "92%" },
          { label: "Net collection rate", value: "88%" },
          { label: "Discharge to bill", value: "1.8 days" },
          { label: "First pass yield", value: "83%" },
        ].map((card) => (
          <div key={card.label} className="rounded-[32px] border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="mt-4 text-3xl font-black text-gray-900">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-[32px] border border-gray-100 bg-slate-50 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Revenue performance</p>
            <h3 className="text-2xl font-black text-gray-900">Weekly trend</h3>
          </div>
          <div className="flex items-center gap-2 text-sm text-emerald-700 font-semibold">
            <TrendingUp className="h-4 w-4" />
            +9.4%
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {['Mon', 'Tue', 'Wed', 'Thu'].map((day, index) => (
            <div key={day} className="rounded-3xl bg-white p-4 shadow-sm">
              <p className="text-sm text-gray-500">{day}</p>
              <p className="mt-3 text-2xl font-black text-gray-900">{72 + index * 8}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </RCMSectionShell>
);

export default AnalyticsView;
