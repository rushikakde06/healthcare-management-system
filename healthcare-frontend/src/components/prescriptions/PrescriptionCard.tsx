import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, MoreVertical, FileText, Download, Loader2 } from "lucide-react";
import { Prescription } from "@/types/prescription";
import { usePrescriptionDownload } from "@/hooks/usePrescriptionDownload";
import { format } from "date-fns";

interface PrescriptionCardProps {
  prescription: Prescription;
  onViewDetails: (prescription: Prescription) => void;
}

const PrescriptionCard: React.FC<PrescriptionCardProps> = ({ prescription, onViewDetails }) => {
  const { downloadPdf, isDownloading, error, success } = usePrescriptionDownload();

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Active":
        return "bg-green-100 text-green-700 hover:bg-green-100 border-green-200";
      case "Completed":
        return "bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200";
      case "Expired":
        return "bg-gray-100 text-gray-700 hover:bg-gray-100 border-gray-200";
      default:
        return "bg-gray-100 text-gray-700 hover:bg-gray-100 border-gray-200";
    }
  };

  const formattedDate = format(new Date(prescription.date), "dd MMM yyyy");
  const formattedTime = format(new Date(prescription.date), "hh:mm a");

  return (
    <Card className="flex items-center justify-between p-4 sm:p-5 mb-4 hover:shadow-md transition-shadow border border-gray-100/60 rounded-2xl bg-white group">
      <div className="flex items-center gap-4 sm:gap-6 flex-1 min-w-0">
        {/* Rx Icon */}
        <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center flex-shrink-0 font-serif font-bold text-xl group-hover:bg-green-600 group-hover:text-white transition-colors">
          Rx
        </div>

        {/* Prescription Details */}
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <h3 className="font-bold text-gray-900 text-sm sm:text-base truncate">{prescription.diagnosis}</h3>
          
          <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 truncate">
            <span className="font-medium text-gray-700 truncate">{prescription.doctorName}</span>
            <span className="w-1 h-1 rounded-full bg-gray-300 flex-shrink-0"></span>
            <span className="truncate">{prescription.patientName}</span>
          </div>

          <div className="flex items-center gap-4 text-xs text-gray-400 mt-1">
            <div className="flex items-center gap-1.5">
              <Calendar size={14} className="text-gray-400" />
              <span>{formattedDate}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={14} className="text-gray-400" />
              <span>{formattedTime}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Actions & Status */}
      <div className="flex items-center gap-4 sm:gap-6 ml-4">
        
        <div className="flex items-center gap-2 relative">
          {error && <span className="text-xs text-red-500 absolute -top-6 right-0 bg-white p-1 rounded shadow whitespace-nowrap z-10">{error}</span>}
          {success && <span className="text-xs text-green-500 absolute -top-6 right-0 bg-white p-1 rounded shadow whitespace-nowrap z-10">Download started!</span>}
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => onViewDetails(prescription)}
            className="text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700 hover:border-green-300 transition-all rounded-full px-4"
          >
            View Details
          </Button>
          <button className="text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-gray-50 transition-colors">
            <MoreVertical size={18} />
          </button>
        </div>
      </div>
    </Card>
  );
};

export default PrescriptionCard;
