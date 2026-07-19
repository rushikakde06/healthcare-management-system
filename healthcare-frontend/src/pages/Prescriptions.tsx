import React, { useState, useEffect, useMemo } from "react";
import { Search, Calendar as CalendarIcon, ChevronDown, Upload, Plus, FileText, Pill, Package, AlertCircle, Clock, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import PrescriptionCard from "@/components/prescriptions/PrescriptionCard";
import UploadPrescriptionModal from "@/components/prescriptions/UploadPrescriptionModal";
import PrescriptionDetailsModal from "@/components/prescriptions/PrescriptionDetailsModal";
import { Prescription } from "@/types/prescription";
import { fetchPrescriptions, fetchPrescriptionById } from "@/lib/mock-prescriptions";

const Prescriptions: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'Week' | 'Month'>('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [totalCountApi, setTotalCountApi] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:9412/prescriptions/', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch prescriptions');
        }

        const data = await response.json();

        const fetchedPrescriptions: Prescription[] = data.prescriptions.map((p: any) => ({
          id: p.prescription_id.toString(),
          diagnosis: p.diagnosis,
          doctorName: p.doctor_name,
          patientName: p.patient_name,
          doctorSpecialty: "General",
          date: p.created_at,
          status: "Active", // temporarily show active since status is unavailable
          medicines: p.medicines.map((m: any, idx: number) => ({
            id: idx.toString(),
            name: m.name,
            dosage: m.dose,
            frequency: m.frequency,
            duration: m.duration,
            instructions: m.instructions || ""
          })),
          notes: p.notes
        }));

        setPrescriptions(fetchedPrescriptions);
        setTotalCountApi(data.total);
      } catch (err) {
        console.error("Error fetching prescriptions:", err);
        setError("Failed to load prescriptions. Please try again later.");
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  const handleViewDetails = (prescription: Prescription) => {
    setSelectedPrescriptionId(prescription.id);
    setSelectedPrescription(prescription);
    setIsDetailsModalOpen(true);
  };

  const filteredPrescriptions = useMemo(() => {
    let result = prescriptions.filter(p => {
      // 1. Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase().trim();
        const matchesDiagnosis = p.diagnosis && p.diagnosis.toLowerCase().includes(query);
        const matchesDoctor = p.doctorName && p.doctorName.toLowerCase().includes(query);
        const matchesPatient = p.patientName && p.patientName.toLowerCase().includes(query);
        const matchesMedicine = p.medicines && p.medicines.some(m => m.name && m.name.toLowerCase().includes(query));
        if (!matchesDiagnosis && !matchesDoctor && !matchesPatient && !matchesMedicine) {
          return false;
        }
      }

      // 2. Date filter
      if (dateFilter !== 'All') {
        const pDate = new Date(p.date);
        if (isNaN(pDate.getTime())) return false;

        const today = new Date();
        const todayStr = today.toDateString();
        const pDateStr = pDate.toDateString();

        if (dateFilter === 'Today') {
          return todayStr === pDateStr;
        }

        if (dateFilter === 'Week') {
          const oneWeekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          const oneWeekAhead = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          return pDate >= oneWeekAgo && pDate <= oneWeekAhead;
        }

        if (dateFilter === 'Month') {
          const oneMonthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
          const oneMonthAhead = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
          return pDate >= oneMonthAgo && pDate <= oneMonthAhead;
        }
      }

      return true;
    });

    // Sort by date
    return result.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      const timeA = isNaN(dateA) ? 0 : dateA;
      const timeB = isNaN(dateB) ? 0 : dateB;

      if (sortOrder === 'newest') {
        return timeB - timeA;
      } else {
        return timeA - timeB;
      }
    });
  }, [prescriptions, searchQuery, dateFilter, sortOrder]);

  // Derived stats
  const totalCount = totalCountApi;
  const activeCount = prescriptions.length > 0 ? prescriptions.filter(p => p.status === "Active").length : totalCountApi;
  const completedCount = 0;
  const expiredCount = 0;

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-green-500 mb-2">Prescriptions</h1>
          <p className="text-gray-500 font-medium">View and manage all your prescriptions in one place</p>
        </div>
        <div className="flex items-center gap-3">

        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-8 flex-1 pb-8">
        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">

          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Search by medicine or doctor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-all text-sm font-medium"
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as any)}
                  className="pl-10 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-750 hover:bg-gray-50 transition-colors appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-green-500/20"
                >
                  <option value="All">All Dates</option>
                  <option value="Today">Today</option>
                  <option value="Week">This Week</option>
                  <option value="Month">This Month</option>
                </select>
                <CalendarIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as any)}
                  className="pl-4 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-750 hover:bg-gray-50 transition-colors appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-green-500/20"
                >
                  <option value="newest">Sort by: Newest First</option>
                  <option value="oldest">Sort by: Oldest First</option>
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Prescriptions List */}
          <div className="flex-1">
            {error && (
              <div className="mb-4 p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl flex items-center gap-2">
                <AlertCircle size={20} />
                <p className="font-semibold">{error}</p>
              </div>
            )}
            {isLoading ? (
              <div className="flex items-center justify-center h-40">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
              </div>
            ) : filteredPrescriptions.length > 0 ? (
              <div className="space-y-4">
                {filteredPrescriptions.map(prescription => (
                  <PrescriptionCard
                    key={prescription.id}
                    prescription={prescription}
                    onViewDetails={handleViewDetails}
                  />
                ))}

                {/* Pagination (Mock visual only) */}
                <div className="flex items-center justify-between pt-4 mt-8 border-t border-gray-100">
                  <p className="text-sm font-medium text-gray-500">
                    Showing 1 to {filteredPrescriptions.length} of {filteredPrescriptions.length} prescriptions
                  </p>
                  <div className="flex items-center gap-1">
                    <button className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg disabled:opacity-50" disabled>
                      <ChevronDown size={16} className="rotate-90" />
                    </button>
                    <button className="w-8 h-8 flex items-center justify-center bg-green-50 text-green-600 font-bold rounded-lg text-sm">1</button>
                    <button className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 font-semibold rounded-lg text-sm">2</button>
                    <button className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 font-semibold rounded-lg text-sm hidden sm:flex">3</button>
                    <span className="text-gray-400 mx-1 hidden sm:block">...</span>
                    <button className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg">
                      <ChevronDown size={16} className="-rotate-90" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-16 bg-white rounded-2xl border border-gray-100 border-dashed">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-gray-900 mb-1">No Prescriptions Found</h3>
                <p className="text-gray-500 text-sm">There are no prescriptions matching your current filters.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar Widgets */}
        <div className="w-full xl:w-80 flex flex-col gap-6 shrink-0">

          {/* Overview Card */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Prescriptions Overview</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-green-50/50 border border-green-100/50 p-4 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-green-100 text-green-600 flex items-center justify-center">
                  <FileText size={16} />
                </div>
                <div>
                  <p className="text-xl font-bold text-green-900 leading-tight">{totalCount}</p>
                  <p className="text-[10px] uppercase font-bold text-green-600 tracking-wider">Total</p>
                </div>
              </div>
              <div className="bg-green-50/50 border border-green-100/50 p-4 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-green-100 text-green-600 flex items-center justify-center">
                  <Package size={16} />
                </div>
                <div>
                  <p className="text-xl font-bold text-green-900 leading-tight">{activeCount}</p>
                  <p className="text-[10px] uppercase font-bold text-green-600 tracking-wider">Active</p>
                </div>
              </div>
              <div className="bg-purple-50/50 border border-purple-100/50 p-4 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                  <CheckCircle size={16} />
                </div>
                <div>
                  <p className="text-xl font-bold text-purple-900 leading-tight">{completedCount}</p>
                  <p className="text-[10px] uppercase font-bold text-purple-600 tracking-wider">Completed</p>
                </div>
              </div>
              <div className="bg-orange-50/50 border border-orange-100/50 p-4 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Clock size={16} />
                </div>
                <div>
                  <p className="text-xl font-bold text-orange-900 leading-tight">{expiredCount}</p>
                  <p className="text-[10px] uppercase font-bold text-orange-600 tracking-wider">Expired</p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Card */}
          {/* <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Quick Actions</h3>
            <div className="flex flex-col gap-1">
              <button className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group text-left">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center group-hover:bg-green-100 transition-colors">
                    <Pill size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">Order Medicines</p>
                    <p className="text-xs text-gray-500">Get your medicines delivered</p>
                  </div>
                </div>
                <ChevronDown className="-rotate-90 text-gray-400 transform group-hover:translate-x-1 transition-transform" size={16} />
              </button>

              <button
                className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group text-left"
                onClick={() => setIsUploadModalOpen(true)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center group-hover:bg-green-100 transition-colors">
                    <Upload size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">Upload Prescription</p>
                    <p className="text-xs text-gray-500">Upload and save prescription</p>
                  </div>
                </div>
                <ChevronDown className="-rotate-90 text-gray-400 transform group-hover:translate-x-1 transition-transform" size={16} />
              </button>

              <button className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group text-left">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center group-hover:bg-green-100 transition-colors">
                    <AlertCircle size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">Medicine Reminder</p>
                    <p className="text-xs text-gray-500">Set reminders for your medicines</p>
                  </div>
                </div>
                <ChevronDown className="-rotate-90 text-gray-400 transform group-hover:translate-x-1 transition-transform" size={16} />
              </button>

              <button className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group text-left">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center group-hover:bg-green-100 transition-colors">
                    <FileText size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">View Medication History</p>
                    <p className="text-xs text-gray-500">See your past medications</p>
                  </div>
                </div>
                <ChevronDown className="-rotate-90 text-gray-400 transform group-hover:translate-x-1 transition-transform" size={16} />
              </button>
            </div>
          </div> */}

          {/* Prescription Tips Card */}
          <div className="bg-gradient-to-br from-green-50 to-emerald-50/50 rounded-2xl border border-green-100 p-5 shadow-sm">
            <h3 className="font-bold text-green-900 mb-4 flex items-center gap-2">
              Prescription Tips
            </h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-sm text-green-800">
                <CheckCircle size={14} className="mt-0.5 text-green-500 shrink-0" />
                Take your medicines as directed
              </li>
              <li className="flex items-start gap-2 text-sm text-green-800">
                <CheckCircle size={14} className="mt-0.5 text-green-500 shrink-0" />
                Do not skip or stop medicines without consulting your doctor
              </li>
              <li className="flex items-start gap-2 text-sm text-green-800">
                <CheckCircle size={14} className="mt-0.5 text-green-500 shrink-0" />
                Store medicines in a cool, dry place
              </li>
              <li className="flex items-start gap-2 text-sm text-green-800">
                <CheckCircle size={14} className="mt-0.5 text-green-500 shrink-0" />
                Keep track of your refills
              </li>
            </ul>
          </div>

        </div>
      </div>

      <UploadPrescriptionModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          // In a real app, we would refresh the list here.
          // loadData(); 
        }}
      />

      <PrescriptionDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        prescription={selectedPrescription}
      />
    </div>
  );
};

export default Prescriptions;
