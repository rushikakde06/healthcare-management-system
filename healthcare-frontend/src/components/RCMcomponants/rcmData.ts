export const claimStatusClass = (status: string) => {
  switch (status) {
    case "Approved":
      return "bg-emerald-100 text-emerald-700";
    case "Pending":
      return "bg-yellow-100 text-yellow-700";
    case "Denied":
      return "bg-red-100 text-red-700";
    case "Under Review":
      return "bg-sky-100 text-sky-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

export const rcmMetrics = [
  { label: "Open Claims", value: "128", change: "+6%", iconName: "FileCheck", color: "bg-emerald-500" },
  { label: "Denial Rate", value: "7.3%", change: "-1.2%", iconName: "XCircle", color: "bg-yellow-500" },
  { label: "A/R Days", value: "42", change: "-3", iconName: "Clock", color: "bg-sky-500" },
  { label: "Payments Collected", value: "$72.4K", change: "+14%", iconName: "CreditCard", color: "bg-emerald-500" },
];

export const claimRows = [
  { id: "CLM-00124", patient: "Mia Johnson", payer: "BlueCross", status: "Pending", amount: "$2,400", submitted: "Apr 28", days: 18 },
  { id: "CLM-00130", patient: "Jordan Smith", payer: "Aetna", status: "Approved", amount: "$5,100", submitted: "Apr 23", days: 11 },
  { id: "CLM-00101", patient: "Harper Lee", payer: "UnitedHealth", status: "Denied", amount: "$1,850", submitted: "Apr 18", days: 22 },
  { id: "CLM-00142", patient: "Noah Patel", payer: "Cigna", status: "Under Review", amount: "$3,200", submitted: "Apr 30", days: 9 },
];

export const deniedClaims = [
  { id: "CLM-00101", patient: "Harper Lee", payer: "UnitedHealth", reason: "Missing authorization", appeal: "Pending", amount: "$1,850" },
  { id: "CLM-00118", patient: "Ava Davis", payer: "Medicaid", reason: "Duplicate submission", appeal: "Ready", amount: "$980" },
  { id: "CLM-00106", patient: "Liam Brown", payer: "Aetna", reason: "Coding error", appeal: "Complete", amount: "$2,000" },
];

export const paymentRows = [
  { ref: "PAY-984", payer: "BlueCross", amount: "$15,600", date: "May 2", status: "Posted" },
  { ref: "PAY-976", payer: "Aetna", amount: "$8,120", date: "Apr 30", status: "Reconciled" },
  { ref: "PAY-961", payer: "Cigna", amount: "$4,480", date: "Apr 29", status: "Pending" },
];

export const analyticsTrend = [68, 82, 73, 90, 88, 96, 104];

export const rcmUsers = [
  { name: "Sofia Nguyen", role: "RCM Manager", email: "sofia@healthportal.local", status: "Active" },
  { name: "Ethan Carter", role: "Claims Specialist", email: "ethan@healthportal.local", status: "Active" },
  { name: "Priya Sharma", role: "Denials Analyst", email: "priya@healthportal.local", status: "Inactive" },
];

export const complianceItems = [
  { title: "HIPAA claim documentation audit", status: "Complete" },
  { title: "EHR / billing code alignment review", status: "In progress" },
  { title: "Payment posting accuracy check", status: "Pending" },
  { title: "RCM user access audit", status: "Complete" },
];

export const settingsOptions = [
  { label: "Auto-appeal denied claims", value: "Enabled" },
  { label: "Realtime payer eligibility checks", value: "Enabled" },
  { label: "Payment reconciliation alerts", value: "Daily" },
  { label: "Compliance reminders", value: "Weekly" },
];
