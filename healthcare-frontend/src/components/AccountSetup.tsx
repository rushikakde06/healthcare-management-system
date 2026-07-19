import React, { useState } from "react";
import { ChevronLeft, Pencil, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const AccountSetup: React.FC = () => {
  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(false);
  const [authorizedProcessing, setAuthorizedProcessing] = useState<boolean>(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const navigate = useNavigate();
  const { register, isLoading } = useAuth();
  const { toast } = useToast();

  React.useEffect(() => {
    const savedName = localStorage.getItem("temp_registration_name") || "";
    const savedEmail = localStorage.getItem("temp_registration_email") || "";
    setName(savedName);
    setEmail(savedEmail);
  }, []);

  const handleComplete = async () => {
    if (!agreedToTerms || !authorizedProcessing) {
      alert("Please accept all terms before continuing.");
      return;
    }
    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    const finalName = name.trim() || "New Patient";
    const success = await register(email, password, finalName, "patient");
    if (success) {
      toast({
        title: "Registration Successful",
        description: "Welcome! Your account has been created.",
        variant: "default",
        duration: 2000,
      });
      navigate("/login");
    } else {
      toast({
        title: "Registration Failed",
        description: "Please check your details and try again.",
        variant: "destructive",
        duration: 2000,
      });
    }
  };

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm">
      <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>

        {/* Username */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-gray-800">Email / Username</label>
          <div className="relative">
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20 text-gray-600"
            />
            <Pencil className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 cursor-pointer" />
          </div>
        </div>

        {/* Passwords */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-800">
              Create Password<span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-800">
              Confirm Password<span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20"
            />
          </div>
        </div>

        {/* Checkboxes */}
        <div className="space-y-4 pt-2">

          {/* Terms */}
          <div
            className="flex items-start gap-3 cursor-pointer"
            onClick={() => setAgreedToTerms(!agreedToTerms)}
          >
            <div
              className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center ${
                agreedToTerms
                  ? "bg-green-500 border-green-500"
                  : "bg-white border-gray-300"
              }`}
            >
              {agreedToTerms && (
                <Check className="text-white w-3 h-3 stroke-[4px]" />
              )}
            </div>

            <p className="text-sm text-gray-600">
              I agree to the{" "}
              <span className="text-green-500 font-semibold underline">
                Terms &amp; Conditions
              </span>{" "}
              and{" "}
              <span className="text-green-500 font-semibold underline">
                Privacy Policy
              </span>
            </p>
          </div>

          {/* Authorization */}
          <div
            className="flex items-start gap-3 cursor-pointer"
            onClick={() =>
              setAuthorizedProcessing(!authorizedProcessing)
            }
          >
            <div
              className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center ${
                authorizedProcessing
                  ? "bg-green-500 border-green-500"
                  : "bg-white border-gray-300"
              }`}
            >
              {authorizedProcessing && (
                <Check className="text-white w-3 h-3 stroke-[4px]" />
              )}
            </div>

            <p className="text-sm text-gray-600">
              I authorize the processing of my insurance claims and medical data
            </p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex justify-between items-center pt-8">

          {/* Previous */}
          <button
            type="button"
            className="flex items-center gap-2 px-6 py-2 bg-gray-50 text-gray-700 font-semibold rounded-lg border border-gray-100 hover:bg-gray-100"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          {/* Complete */}
          <button
            type="button"
            onClick={handleComplete}
            disabled={isLoading}
            className="flex items-center gap-2 bg-[#22C55E] text-white px-8 py-3 rounded-xl font-bold hover:bg-green-600 shadow-lg shadow-green-500/20 disabled:opacity-50"
          >
            {isLoading ? "Signing Up..." : "Complete Signup"}
          </button>

        </div>

      </form>
    </div>
  );
};

export default AccountSetup;
