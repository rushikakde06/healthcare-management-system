import React, { useRef, useState } from "react";
import { Camera, UploadCloud, ChevronRight, ChevronDown } from "lucide-react";
import { useToast } from '@/hooks/use-toast';   // ← Import this

/* ─── Upload Box Sub-component ─── */

interface UploadBoxProps {
  title: string;
  icon: React.ReactNode;
  description: string;
  note: string;
  btnText?: string;
  dualBtn?: boolean;
}

const UploadBox: React.FC<UploadBoxProps> = ({
  title,
  icon,
  description,
  note,
  btnText,
  dualBtn,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleClick = () => {
    fileRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {

      if (file.type.startsWith("image/")) {
        const imageUrl = URL.createObjectURL(file);
        setPreview(imageUrl);
      } else {
        setPreview(null);
      }
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-bold text-gray-800">{title}*</label>

      <div
        onClick={!dualBtn ? handleClick : undefined}
        className="border-2 border-dashed border-gray-100 rounded-2xl p-8 flex flex-col items-center gap-4 bg-gray-50/30 cursor-pointer"
      >
        {preview ? (
          <img
            src={preview}
            alt="preview"
            className="w-32 h-32 object-cover rounded-lg"
          />
        ) : (
          <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center text-green-500">
            {icon}
          </div>
        )}

        <div className="text-center">
          <p className="font-semibold text-gray-700">{description}</p>
          <p className="text-xs text-gray-400 mt-1">{note}</p>
        </div>

        <input
          type="file"
          ref={fileRef}
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex gap-3">
          {dualBtn ? (
            <button
              type="button"
              onClick={handleClick}
              className="bg-[#22C55E] text-white px-4 py-2 rounded-lg"
            >
              Upload Image
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClick}
              className="bg-[#22C55E] text-white px-6 py-2 rounded-lg"
            >
              {btnText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Main Component ─── */

const IdentityVerification: React.FC = () => {
  const { toast } = useToast();   // ← Initialize toast

  // State for form fields
  const [idType, setIdType] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [idFile, setIdFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation with Toast Messages
    if (!idType) {
      toast({
        title: "Missing Field",
        description: "Please select a Government ID Type.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!idNumber.trim()) {
      toast({
        title: "Missing Field",
        description: "Please enter your ID Number.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!idFile) {
      toast({
        title: "Missing Document",
        description: "Please upload your All Documents.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!selfieFile) {
      toast({
        title: "Missing Document",
        description: "Please upload your All Documents",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    // If all validations pass
    toast({
      title: "Verification Successful",
      description: "All fields are filled. Proceeding to next step...",
      variant: "default",
      duration: 2000,
    });

    // Add your next step logic here
    // navigate('/next-page') or API call
  };

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-8 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* ID Type */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-800">
              Government ID Type*
            </label>
            <div className="relative">
              <select 
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl appearance-none"
              >
                <option value="">Select ID Type</option>
                <option value="aadhaar">Aadhaar Card</option>
                <option value="pan">PAN Card</option>
                <option value="passport">Passport</option>
                <option value="driving_license">Driving License</option>
                <option value="voter_id">Voter ID</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
            </div>
          </div>

          {/* ID Number */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-800">
              ID Number*
            </label>
            <input
              type="text"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="Enter your ID number"
              className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl"
            />
          </div>
        </div>

        {/* Upload Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <UploadBox
            title="Insurance Card"
            icon={<UploadCloud />}
            description="Upload Front and Back."
            note="JPG, PNG, up to 2 MB"
            dualBtn
          />
          
          <UploadBox
            title="Government ID Proof"
            icon={<UploadCloud />}
            description="Drop file here or click to upload."
            note="JPG, PNG, PDF up to 5 MB"
            btnText="Choose File"
          />

          <UploadBox
            title="Authorization Form"
            icon={<UploadCloud />}
            description="Pre-authorization if required."
            note="JPG, PNG, up to 2 MB"
            dualBtn
          />

          <UploadBox
            title="Other Documents"
            icon={<UploadCloud />}
            description="Addidtional supporting documents."
            note="JPG, PNG, up to 2 MB"
            dualBtn
          />
        </div>

        {/* Next Button */}
        <div className="flex justify-end pt-4">
          <button
            type="submit"
            className="flex items-center gap-2 bg-[#22C55E] text-white px-8 py-3 rounded-xl font-bold hover:bg-green-600 transition-colors"
          >
            Next Step <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default IdentityVerification;