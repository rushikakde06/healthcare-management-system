import React from "react";
import { ChevronRight, ChevronLeft, ChevronDown, Calendar } from "lucide-react";

/* ─── Helper Components ─── */

interface InputFieldProps {
  label: string;
  placeholder: string;
}

const InputField: React.FC<InputFieldProps> = ({ label, placeholder }) => (
  <div className="flex flex-col gap-2">
    <label className="text-sm font-bold text-gray-800">{label}</label>
    <input
      type="text"
      placeholder={placeholder}
      className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl"
    />
  </div>
);

interface SelectFieldProps {
  label: string;
  options: string[];
}

const SelectField: React.FC<SelectFieldProps> = ({ label, options }) => (
  <div className="flex flex-col gap-2">
    <label className="text-sm font-bold text-gray-800">{label}</label>
    <div className="relative">
      <select className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl appearance-none">
        <option>Select an option</option>
        {options.map((opt) => (
          <option key={opt}>{opt}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
    </div>
  </div>
);

interface DateFieldProps {
  label: string;
}

const DateField: React.FC<DateFieldProps> = ({ label }) => (
  <div className="flex flex-col gap-2">
    <label className="text-sm font-bold text-gray-800">{label}</label>
    <div className="relative">
      <input
        type="text"
        placeholder="dd-mm-yyyy"
        className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl"
      />
      <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
    </div>
  </div>
);

/* ─── Main Component ─── */

const InsuranceDetails: React.FC = () => {
  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm">
      <form className="space-y-6">

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <InputField label="Insurance Provider Name" placeholder="Enter insurance provider name" />
          <InputField label="Policy Number" placeholder="Enter policy number" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SelectField
            label="Total Sum Insured"
            options={["$10,000 - $50,000", "$50,000 - $100,000"]}
          />
          <SelectField
            label="Policy Type"
            options={["Individual", "Family Floater"]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DateField label="Policy Start Date" />
          <DateField label="Policy End Date" />
        </div>

        <div className="flex justify-between pt-6">
          <button
            type="button"
            className="flex items-center gap-2 px-6 py-2 bg-gray-50 rounded-lg border border-gray-100 text-gray-700 font-semibold hover:bg-gray-100 transition-colors"
          >
            <ChevronLeft /> Previous
          </button>

          <button
            type="button"
            className="flex items-center gap-2 bg-green-500 text-white px-6 py-2 rounded-lg font-bold hover:bg-green-600 transition-colors"
          >
            Next <ChevronRight />
          </button>
        </div>

      </form>
    </div>
  );
};

export default InsuranceDetails;
