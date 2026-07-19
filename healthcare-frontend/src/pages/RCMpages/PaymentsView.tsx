import React from "react";
import { CreditCard } from "lucide-react";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { paymentRows } from "@/components/RCMcomponants/rcmData";

const PaymentsView: React.FC = () => (
  <RCMSectionShell
    title="RCM Payments"
    description="Monitor payment posting, reconciliation, and cash collections."
  >
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-[32px] border border-gray-100 bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">Collected this month</p>
            <p className="mt-3 text-3xl font-black text-gray-900">$72,400</p>
          </div>
          <CreditCard className="h-7 w-7 text-[#22C55E]" />
        </div>
        <div className="mt-8 space-y-3 text-sm text-gray-600">
          <div className="flex justify-between">
            <span>Reconciled payments</span>
            <span className="font-semibold text-gray-900">82%</span>
          </div>
          <div className="flex justify-between">
            <span>Outstanding gateway settlements</span>
            <span className="font-semibold text-gray-900">$9,900</span>
          </div>
        </div>
      </div>

      <div className="rounded-[32px] border border-gray-100 bg-white p-6">
        <p className="text-sm text-gray-500 uppercase tracking-[0.2em]">Recent payments</p>
        <div className="mt-6 space-y-4">
          {paymentRows.map((payment) => (
            <div key={payment.ref} className="rounded-3xl border border-gray-100 p-4 hover:bg-gray-50 transition">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-gray-900">{payment.ref}</p>
                  <p className="text-sm text-gray-500">{payment.payer}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-900">{payment.amount}</p>
                  <p className="text-sm text-gray-500">{payment.date}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </RCMSectionShell>
);

export default PaymentsView;
