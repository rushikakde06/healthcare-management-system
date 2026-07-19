import React from "react";
import { ShieldCheck } from "lucide-react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { complianceItems } from "@/components/RCMcomponants/rcmData";

const ComplianceView: React.FC = () => (
  <RCMSectionShell
    title="RCM Compliance"
    description="Track audit readiness, regulatory checks, and claim quality controls."
  >
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-[32px] border border-gray-100 bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="rounded-3xl bg-[#22C55E] p-3 text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Audit score</p>
            <p className="mt-2 text-3xl font-black text-gray-900">96%</p>
          </div>
        </div>
        <div className="mt-8 space-y-4">
          {complianceItems.map((item) => (
            <div key={item.title} className="flex items-center justify-between gap-4 rounded-3xl border border-gray-100 p-4">
              <div>
                <p className="font-semibold text-gray-900">{item.title}</p>
                <p className="text-sm text-gray-500">{item.status}</p>
              </div>
              <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${item.status === "Complete" ? "bg-emerald-100 text-emerald-700" : item.status === "In progress" ? "bg-yellow-100 text-yellow-700" : "bg-slate-100 text-slate-700"}`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[32px] border border-gray-100 bg-white p-6">
        <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Compliance actions</p>
        <div className="mt-6 space-y-4">
          <div className="rounded-3xl border border-gray-100 bg-slate-50 p-4">
            <p className="font-semibold text-gray-900">Claim audit process</p>
            <p className="text-sm text-gray-500 mt-1">Review claim edits and ensure documentation before submission.</p>
          </div>
          <div className="rounded-3xl border border-gray-100 bg-slate-50 p-4">
            <p className="font-semibold text-gray-900">Regulatory alerts</p>
            <p className="text-sm text-gray-500 mt-1">Monitor payer policy updates and compliance deadlines.</p>
          </div>
        </div>
      </div>
    </div>
  </RCMSectionShell>
);

export default ComplianceView;
