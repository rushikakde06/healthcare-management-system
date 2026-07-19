import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Prescription } from "@/types/prescription";
import { format } from "date-fns";
import { Download, Calendar, Clock, User, Stethoscope, Pill, Info, Loader2 } from "lucide-react";
import { usePrescriptionDownload } from "@/hooks/usePrescriptionDownload";
import { Badge } from "@/components/ui/badge";

interface PrescriptionDetailsModalProps {
  prescription: Prescription | null;
  isOpen: boolean;
  onClose: () => void;
}

const PrescriptionDetailsModal: React.FC<PrescriptionDetailsModalProps> = ({ prescription, isOpen, onClose }) => {
  const { downloadPdf, isDownloading, error, success } = usePrescriptionDownload();

  if (!prescription) return null;

  const formattedDate = format(new Date(prescription.date), "dd MMMM yyyy");
  const formattedTime = format(new Date(prescription.date), "hh:mm a");

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed": return "bg-blue-100 text-blue-700 border-blue-200";
      case "Expired": return "bg-gray-100 text-gray-700 border-gray-200";
      default: return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl bg-white rounded-3xl p-0 overflow-hidden border-0 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 border-b border-green-100/50 flex items-start justify-between shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <DialogTitle className="text-2xl font-bold text-gray-900">{prescription.diagnosis}</DialogTitle>
              {prescription.status && prescription.status.toLowerCase() !== "active" && (
                <Badge variant="outline" className={`${getStatusColor(prescription.status)} font-semibold rounded-full px-3 py-0.5`}>
                  {prescription.status}
                </Badge>
              )}
            </div>
            <DialogDescription className="text-gray-500 font-medium">
              Prescription ID: {prescription.id.toUpperCase()}
            </DialogDescription>
          </div>
          <div className="flex flex-col items-end gap-2 pr-4 sm:pr-8">
            {error && <span className="text-xs text-red-500 font-semibold">{error}</span>}
            {success && <span className="text-xs text-green-600 font-semibold">Download started!</span>}
            <Button 
              variant="outline" 
              onClick={() => downloadPdf(prescription.id)}
              disabled={isDownloading}
              className="hidden sm:flex items-center gap-2 border-green-200 text-green-700 hover:bg-green-100 hover:text-green-800 bg-white"
            >
              {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {isDownloading ? "Downloading..." : "Download PDF"}
            </Button>
          </div>
        </div>

        {/* Content Scrollable Area */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          {/* Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <div className="flex items-center gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-green-500 shadow-sm">
                <User size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Prescribed By</p>
                <p className="text-sm font-bold text-gray-900">{prescription.doctorName}</p>
                <p className="text-xs text-gray-500">{prescription.doctorSpecialty}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-green-500 shadow-sm">
                <Calendar size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Date & Time</p>
                <p className="text-sm font-bold text-gray-900">{formattedDate}</p>
                <p className="text-xs text-gray-500">{formattedTime}</p>
              </div>
            </div>
          </div>

          {/* Medicines List */}
          <div className="mb-6">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-4">
              <Pill className="text-green-500" size={20} />
              Prescribed Medicines
            </h3>
            
            <div className="space-y-3">
              {prescription.medicines.map((med) => (
                <div key={med.id} className="bg-white border border-gray-200 rounded-2xl p-4 hover:border-green-300 transition-colors shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <h4 className="text-base font-bold text-gray-900">{med.name}</h4>
                      <p className="text-sm text-gray-600 mt-1"><span className="font-semibold">Dosage:</span> {med.dosage}</p>
                      <p className="text-sm text-gray-600"><span className="font-semibold">Frequency:</span> {med.frequency}</p>
                    </div>
                    <div className="sm:text-right bg-gray-50 p-3 rounded-xl sm:bg-transparent sm:p-0">
                      <p className="text-sm text-gray-600"><span className="font-semibold">Duration:</span> {med.duration}</p>
                      <p className="text-sm text-gray-600 flex items-start gap-1 sm:justify-end mt-1">
                        <Info size={14} className="text-green-500 mt-0.5 shrink-0" />
                        <span className="text-left">{med.instructions}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          {prescription.notes && (
            <div>
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-3">
                <Stethoscope className="text-green-500" size={20} />
                Doctor's Notes
              </h3>
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 text-orange-800 text-sm leading-relaxed">
                {prescription.notes}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Download Button */}
        <div className="p-4 border-t border-gray-100 bg-gray-50/50 sm:hidden shrink-0 flex flex-col gap-2">
          {error && <span className="text-xs text-red-500 font-semibold text-center">{error}</span>}
          {success && <span className="text-xs text-green-600 font-semibold text-center">Download started!</span>}
          <Button 
            onClick={() => downloadPdf(prescription.id)}
            disabled={isDownloading}
            className="w-full bg-[#22C55E] hover:bg-green-600 text-white shadow-sm shadow-green-200 flex items-center gap-2 justify-center"
          >
            {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            {isDownloading ? "Downloading..." : "Download PDF"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PrescriptionDetailsModal;
