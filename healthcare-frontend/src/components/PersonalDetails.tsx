import React, { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";
import { useToast } from '@/hooks/use-toast';   // ← Add this import

/* ─── Shared style constants ─── */

const selectBaseClasses =
  "w-full p-3 bg-gray-50 border border-gray-200 rounded-xl appearance-none text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500/20";

const inputBaseClasses =
  "w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20";

/* ─── Sub-components ─── */

interface FieldLabelProps {
  label: string;
  required?: boolean;
}

const FieldLabel: React.FC<FieldLabelProps> = ({ label, required = false }) => (
  <label className="text-sm font-bold text-gray-800">
    {label}
    {required ? <span className="text-red-400 ml-1">*</span> : null}
  </label>
);

interface TextFieldProps {
  label: string;
  required?: boolean;
  placeholder: string;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const TextField: React.FC<TextFieldProps> = ({ 
  label, 
  required = false, 
  placeholder, 
  type = "text",
  value,
  onChange 
}) => (
  <div className="flex flex-col gap-2">
    <FieldLabel label={label} required={required} />
    <input 
      type={type} 
      placeholder={placeholder} 
      value={value}
      onChange={onChange}
      className={inputBaseClasses} 
    />
  </div>
);

interface SelectFieldProps {
  label: string;
  required?: boolean;
  defaultOption: string;
  options: string[];
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

const SelectField: React.FC<SelectFieldProps> = ({ 
  label, 
  required = false, 
  defaultOption, 
  options,
  value,
  onChange 
}) => (
  <div className="flex flex-col gap-2">
    <FieldLabel label={label} required={required} />
    <div className="relative">
      <select 
        value={value}
        onChange={onChange}
        className={selectBaseClasses}
      >
        <option value="" disabled>
          {defaultOption}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
    </div>
  </div>
);

/* ─── Main Component ─── */

const PersonalDetails: React.FC = () => {
  const { toast } = useToast();

  // Form State
  const [fullName, setFullName] = useState(localStorage.getItem("temp_registration_name") || "");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [nationality, setNationality] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [email, setEmail] = useState(localStorage.getItem("temp_registration_email") || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation with Toast Messages
    if (!fullName.trim()) {
      toast({
        title: "Missing Field",
        description: "Please enter your Full Name.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!gender) {
      toast({
        title: "Missing Field",
        description: "Please select your Gender.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!contactNumber.trim()) {
      toast({
        title: "Missing Field",
        description: "Please enter your Primary Contact Number.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!email.trim()) {
      toast({
        title: "Missing Field",
        description: "Please enter your Email Address.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    // Optional fields can be skipped

    // If all required fields are filled
    toast({
      title: "Details Saved",
      description: "Personal information validated successfully.",
      variant: "default",
      duration: 2000,
    });

    
    // TODO: Add navigation or API call here
    // navigate('/next-step');
  };

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TextField
            label="Full Name"
            required
            placeholder="Enter full name as per ID"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              localStorage.setItem("temp_registration_name", e.target.value);
            }}
          />
          <SelectField
            label="Gender"
            required
            defaultOption="Select gender"
            options={["Male", "Female", "Other"]}
            value={gender}
            onChange={(e) => setGender(e.target.value)}
          />

          <SelectField
            label="Blood Group (Optional)"
            defaultOption="Select an option"
            options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]}
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
          />
          <SelectField
            label="Nationality"
            defaultOption="Select an option"
            options={["Indian", "American", "British", "Canadian", "Other"]}
            value={nationality}
            onChange={(e) => setNationality(e.target.value)}
          />

          <TextField
            label="Primary Contact Number"
            required
            placeholder="Enter mobile number"
            type="tel"
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
          />
          <TextField
            label="Email Address"
            required
            placeholder="Enter your email address"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              localStorage.setItem("temp_registration_email", e.target.value);
            }}
          />
        </div>

        <div className="flex items-center justify-between pt-4">
          <button
            type="button"
            className="inline-flex items-center gap-3 border border-gray-200 bg-gray-50 px-6 py-3 rounded-xl text-gray-800 font-semibold hover:bg-gray-100 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
            Previous
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 bg-[#22C55E] text-white px-8 py-3 rounded-xl font-bold hover:bg-green-600 transition-all"
          >
            Next Step
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default PersonalDetails;