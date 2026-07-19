import React from "react";
import { FileCheck, XCircle, Clock, CreditCard } from "lucide-react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { rcmMetrics, analyticsTrend } from "@/components/RCMcomponants/rcmData";

const RCMDashboard: React.FC = () => (
  <RCMSectionShell
    title="RCM Dashboard"
    description="Track revenue cycle health across claims, payments, denials, and compliance."
  >
    <div className="grid gap-6 xl:grid-cols-3 mb-8">
      {rcmMetrics.map((metric) => {
        const Icon = {
          FileCheck,
          XCircle,
          Clock,
          CreditCard,
        }[metric.iconName as keyof typeof Icon];

        return (
          <div key={metric.label} className="rounded-[32px] p-6 shadow-sm border border-gray-100 flex items-start gap-4 bg-white">
            <div className={`p-3 rounded-2xl text-white ${metric.color}`}>
              {Icon ? <Icon className="h-6 w-6" /> : null}
            </div>
            <div>
              <p className="text-sm text-gray-500">{metric.label}</p>
              <p className="mt-3 text-3xl font-black text-gray-900">{metric.value}</p>
              <p className="text-sm text-gray-500 mt-1">{metric.change} vs. last period</p>
            </div>
          </div>
        );
      })}
    </div>

    <div className="grid gap-6 xl:grid-cols-3">
      <div className="xl:col-span-2 rounded-[32px] border border-gray-100 bg-slate-50 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Revenue trend</p>
            <h3 className="text-2xl font-black text-gray-900 mt-2">Monthly collections</h3>
          </div>
          <div className="text-sm text-[#22C55E] font-semibold">+14% this month</div>
        </div>
        <div className="flex items-end gap-2 h-40">
          {analyticsTrend.map((value, index) => (
            <div key={index} className="flex-1 rounded-t-3xl bg-[#22C55E]" style={{ height: `${value}%` }} />
          ))}
        </div>
      </div>

      <div className="rounded-[32px] border border-gray-100 bg-white p-6">
        <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Claim pipeline</p>
        <div className="mt-6 space-y-4">
          {[
            { title: "Submitted", value: "74" },
            { title: "In review", value: "22" },
            { title: "Denied", value: "18" },
          ].map((item) => (
            <div key={item.title} className="flex items-center justify-between border-b border-gray-100 pb-4 last:border-b-0">
              <span className="text-sm text-gray-600">{item.title}</span>
              <span className="text-lg font-black text-gray-900">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </RCMSectionShell>
);

export default RCMDashboard;
