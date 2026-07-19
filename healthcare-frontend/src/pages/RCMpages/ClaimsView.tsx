import React from "react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { claimStatusClass, claimRows } from "@/components/RCMcomponants/rcmData";

const ClaimsView: React.FC = () => (
  <RCMSectionShell
    title="RCM Claims"
    description="Review claim status, payer progress, and balance details."
  >
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Total claims</p>
          <p className="mt-3 text-3xl font-black text-gray-900">242</p>
        </div>
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Pending submission</p>
          <p className="mt-3 text-3xl font-black text-gray-900">17</p>
        </div>
        <div className="rounded-[32px] border border-gray-100 bg-white p-6">
          <p className="text-sm text-gray-500">Highest payer</p>
          <p className="mt-3 text-3xl font-black text-gray-900">BlueCross</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[32px] border border-gray-100 bg-white">
        <table className="min-w-full text-left">
          <thead className="bg-gray-50 text-sm uppercase tracking-[0.15em] text-gray-500">
            <tr>
              <th className="px-6 py-4">Claim ID</th>
              <th className="px-6 py-4">Patient</th>
              <th className="px-6 py-4">Payer</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Amount</th>
              <th className="px-6 py-4">Submitted</th>
              <th className="px-6 py-4">Aging</th>
            </tr>
          </thead>
          <tbody className="text-sm text-gray-600">
            {claimRows.map((claim) => (
              <tr key={claim.id} className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50">
                <td className="px-6 py-4 font-semibold text-gray-900">{claim.id}</td>
                <td className="px-6 py-4">{claim.patient}</td>
                <td className="px-6 py-4">{claim.payer}</td>
                <td className="px-6 py-4">
                  <span className={`${claimStatusClass(claim.status)} inline-flex rounded-full px-3 py-1 text-xs font-semibold`}>
                    {claim.status}
                  </span>
                </td>
                <td className="px-6 py-4">{claim.amount}</td>
                <td className="px-6 py-4">{claim.submitted}</td>
                <td className="px-6 py-4">{claim.days} days</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </RCMSectionShell>
);

export default ClaimsView;
