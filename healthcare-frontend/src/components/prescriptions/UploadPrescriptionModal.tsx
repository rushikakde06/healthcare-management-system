import React, { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, File, X, CheckCircle2, AlertCircle } from "lucide-react";
import { uploadPrescription } from "@/lib/mock-prescriptions";

interface UploadPrescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const UploadPrescriptionModal: React.FC<UploadPrescriptionModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
      
      if (!validTypes.includes(selectedFile.type)) {
        setError("Please upload a PDF, JPG, or PNG file.");
        return;
      }
      
      if (selectedFile.size > 5 * 1024 * 1024) { // 5MB limit
        setError("File size must be less than 5MB.");
        return;
      }

      setFile(selectedFile);
      setError(null);
      setSuccess(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
      
      if (!validTypes.includes(droppedFile.type)) {
        setError("Please upload a PDF, JPG, or PNG file.");
        return;
      }

      setFile(droppedFile);
      setError(null);
      setSuccess(false);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setUploadProgress(0);

    // Simulate progress
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 150);

    try {
      const response = await uploadPrescription(file);
      if (response.success) {
        setUploadProgress(100);
        setSuccess(true);
        setTimeout(() => {
          onSuccess();
          resetAndClose();
        }, 1500);
      } else {
        setError(response.message || "Failed to upload prescription.");
      }
    } catch (err) {
      setError("An unexpected error occurred during upload.");
    } finally {
      clearInterval(progressInterval);
      setIsUploading(false);
    }
  };

  const resetAndClose = () => {
    setFile(null);
    setUploadProgress(0);
    setError(null);
    setSuccess(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isUploading && resetAndClose()}>
      <DialogContent className="sm:max-w-md bg-white rounded-3xl p-0 overflow-hidden border-0 shadow-2xl">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-xl font-bold text-gray-900">Upload Prescription</DialogTitle>
          <DialogDescription className="text-gray-500 text-sm mt-1">
            Upload your physical prescription to digitize and manage it easily.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 pt-4 space-y-4">
          {!file ? (
            <div 
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer
                ${error ? 'border-red-200 bg-red-50' : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/50 bg-gray-50'}`}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto shadow-sm border border-gray-100 mb-4">
                <Upload className="text-blue-500 w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-gray-800 mb-1">Click to upload or drag and drop</p>
              <p className="text-xs text-gray-500">SVG, PNG, JPG or PDF (max. 5MB)</p>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept=".pdf,.jpg,.jpeg,.png"
              />
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm border border-gray-100 flex-shrink-0">
                    <File className="text-blue-500 w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 truncate pr-4">{file.name}</p>
                    <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                </div>
                {!isUploading && !success && (
                  <button onClick={() => setFile(null)} className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded-full hover:bg-red-50">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {(isUploading || success) && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-gray-700">{success ? 'Completed' : 'Uploading...'}</span>
                    <span className="text-gray-500">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-1.5">
                    <div 
                      className={`h-1.5 rounded-full transition-all duration-300 ${success ? 'bg-green-500' : 'bg-blue-500'}`}
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-xl text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-xl text-sm">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>File uploaded successfully!</span>
            </div>
          )}
        </div>

        <DialogFooter className="p-6 pt-0 border-t border-gray-100 bg-gray-50/50 flex-row gap-3 justify-end sm:justify-end">
          <Button 
            variant="outline" 
            onClick={resetAndClose} 
            disabled={isUploading || success}
            className="flex-1 sm:flex-none border-gray-200 text-gray-700 hover:bg-gray-100"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleUpload} 
            disabled={!file || isUploading || success}
            className="flex-1 sm:flex-none bg-[#22C55E] hover:bg-green-600 text-white shadow-sm shadow-green-200 transition-colors"
          >
            {isUploading ? 'Uploading...' : 'Upload Prescription'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UploadPrescriptionModal;
