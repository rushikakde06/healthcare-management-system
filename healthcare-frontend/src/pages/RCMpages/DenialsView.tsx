import React from "react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { deniedClaims } from "@/components/RCMcomponants/rcmData";

const DenialsView: React.FC = () => (
  <RCMSectionShell
    title="RCM Denials"
    description="Investigate denied claims and streamline appeals."
  >
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Total denials</p>
          <p className="mt-3 text-3xl font-black text-gray-900">18</p>
        </div>
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Appeals pending</p>
          <p className="mt-3 text-3xl font-black text-gray-900">7</p>
        </div>
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Top denial reason</p>
          <p className="mt-3 text-3xl font-black text-gray-900">Authorization</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[32px] border border-gray-100 bg-white">
        <table className="min-w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 uppercase tracking-[0.15em] text-gray-500">
            <tr>
              <th className="px-6 py-4">Claim ID</th>
              <th className="px-6 py-4">Patient</th>
              <th className="px-6 py-4">Payer</th>
              <th className="px-6 py-4">Reason</th>
              <th className="px-6 py-4">Appeal</th>
              <th className="px-6 py-4">Amount</th>
            </tr>
          </thead>
          <tbody>
            {deniedClaims.map((item) => (
              <tr key={item.id} className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50">
                <td className="px-6 py-4 font-semibold text-gray-900">{item.id}</td>
                <td className="px-6 py-4">{item.patient}</td>
                <td className="px-6 py-4">{item.payer}</td>
                <td className="px-6 py-4">{item.reason}</td>
                <td className="px-6 py-4">{item.appeal}</td>
                <td className="px-6 py-4">{item.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </RCMSectionShell>
);

export default DenialsView;
