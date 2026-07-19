import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users, Phone, Calendar as CalendarIcon, Share2, ChevronDown, ChevronRight, Eye,
  MapPin, Star, Bot, Video, MessageSquare, Search, Languages, User, Building, Heart, Sparkles, Brain, Smile, Activity
} from "lucide-react";
import { getDoctors, DoctorRecord } from "@/api/doctorApi";
import { getDoctorImage } from "@/lib/doctorImage";
import BookingFormDialog from "../components/BookingFormDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Doctor = DoctorRecord;

const unique = (arr: string[]) => Array.from(new Set(arr.filter(Boolean)));

const FindDoctor: React.FC = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [query, setQuery] = useState("");
  const [specialization, setSpecialization] = useState("");
  // const [location, setLocation] = useState("");
  // const [experience, setExperience] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDoctorDetails, setSelectedDoctorDetails] = useState<Doctor | null>(null);

  useEffect(() => {
    const fetchDoctors = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await getDoctors();
        setDoctors(result);
      } catch (fetchError) {
        console.error("Failed to load doctors:", fetchError);
        setError(fetchError instanceof Error ? fetchError.message : String(fetchError) || "Unable to load doctors.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  const specializations = useMemo(() => unique(doctors.map((d) => d.specialization || "")), [doctors]);
  const cities = useMemo(() => unique(doctors.map((d) => d.city || "")), [doctors]);

  const filtered = useMemo(() => {
    return doctors.filter((d) => {
      // 1. Search Query
      const q = query.trim().toLowerCase();
      if (q) {
        const nameMatch = (d.name || "").toLowerCase().includes(q);
        const specMatch = (d.specialization || "").toLowerCase().includes(q);
        const cityMatch = (d.city || "").toLowerCase().includes(q);
        if (!nameMatch && !specMatch && !cityMatch) return false;
      }

      // 2. Specialization
      if (specialization && d.specialization !== specialization) return false;

      // 3. Location/City
      // if (location && d.city !== location) return false;

      // 4. Experience
      // if (experience) {
      //   if (experience === "3+" && d.experience < 3) return false;
      //   if (experience === "5+" && d.experience < 5) return false;
      //   if (experience === "10+" && d.experience < 10) return false;
      // }

      return true;
    });
  }, [doctors, query, specialization]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [query, specialization]);

  const itemsPerPage = 6;
  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const displayedDoctors = filtered.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const clearFilters = () => {
    setQuery("");
    setSpecialization("");
    // setLocation("");
    // setExperience("");

  };

  const handleBook = (doctor: Doctor) => {
    navigate("/portal/appointments", {
      state: {
        selectedDoctor: doctor,
        openBookingModal: true,
      },
    });
  };

  const getSpecTheme = (specName: string) => {
    const name = specName.toLowerCase();
    if (name.includes('cardio')) {
      return { icon: <Heart size={16} className="text-red-500" />, bg: 'bg-red-50' };
    }
    if (name.includes('derm') || name.includes('skin')) {
      return { icon: <Sparkles size={16} className="text-yellow-500" />, bg: 'bg-yellow-50' };
    }
    if (name.includes('neuro') || name.includes('brain')) {
      return { icon: <Brain size={16} className="text-purple-500" />, bg: 'bg-purple-50' };
    }
    if (name.includes('pedia') || name.includes('child')) {
      return { icon: <Smile size={16} className="text-green-500" />, bg: 'bg-green-50' };
    }
    if (name.includes('ortho') || name.includes('bone') || name.includes('joint')) {
      return { icon: <Activity size={16} className="text-blue-500" />, bg: 'bg-blue-50' };
    }
    if (name.includes('dent') || name.includes('teeth') || name.includes('odont')) {
      return { icon: <Smile size={16} className="text-cyan-500" />, bg: 'bg-cyan-50' };
    }
    if (name.includes('eye') || name.includes('opht') || name.includes('opt')) {
      return { icon: <Eye size={16} className="text-emerald-500" />, bg: 'bg-emerald-50' };
    }
    if (name.includes('physi') || name.includes('therap')) {
      return { icon: <Activity size={16} className="text-orange-500" />, bg: 'bg-orange-50' };
    }
    if (name.includes('gen') || name.includes('med')) {
      return { icon: <Activity size={16} className="text-teal-500" />, bg: 'bg-teal-50' };
    }
    return { icon: <User size={16} className="text-slate-500" />, bg: 'bg-slate-50' };
  };

  const popularSpecs = useMemo(() => {
    const countsMap = new Map<string, number>();
    doctors.forEach((d) => {
      const spec = d.specialization || "";
      if (spec) {
        countsMap.set(spec, (countsMap.get(spec) || 0) + 1);
      }
    });

    const sorted = Array.from(countsMap.entries())
      .map(([name, count]) => {
        const theme = getSpecTheme(name);
        return {
          name,
          count,
          icon: theme.icon,
          bg: theme.bg
        };
      })
      .sort((a, b) => b.count - a.count);

    return sorted.slice(0, 6);
  }, [doctors]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-green-500 tracking-tight">
            Find Doctors
          </h2>
          <p className="text-gray-400 font-semibold text-sm">
            Search and connect with the best doctors
          </p>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Filters + Doctors List */}
        <div className="lg:col-span-2 space-y-6">
          {/* Filters Bar Card */}
          {/*  */}
          <div className="flex items-center justify-between">
            <div className="text-xs font-black text-gray-800 uppercase tracking-wider">
              Showing {filtered.length} doctors
            </div>
            {/* <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-gray-400">Sort by:</span>
              <div className="relative">
                <select className="pl-3 pr-8 py-1.5 bg-white border border-gray-100 rounded-lg focus:outline-none text-xs font-bold text-gray-600 appearance-none cursor-pointer">
                  <option>Most Relevant</option>
                  <option>Experience: High to Low</option>

                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={12} />
              </div>
            </div> */}
          </div>

          {/* Doctors Stack */}
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                <div key={s} className="animate-pulse bg-white border border-gray-50 rounded-[24px] h-28" />
              ))}
            </div>
          ) : error ? (
            <div className="bg-white rounded-[32px] border border-red-50 p-12 text-center text-red-500">
              <p className="text-base font-bold">Unable to load doctors</p>
              <p className="text-xs mt-1">{error}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-[32px] border border-gray-100 p-12 text-center text-gray-400">
              <Users size={36} className="mx-auto mb-3 text-gray-300" />
              <p className="text-base font-bold text-gray-800">No doctors match your search</p>
              <p className="text-xs mt-1">Try resetting the filters or modifying your search query.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedDoctors.map((d) => {
                const imgUrl = getDoctorImage(d.doctor_id);

                return (
                  <div key={d.doctor_id} className="bg-white border border-gray-100 rounded-2xl py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-sm transition-all group">
                    <div className="flex items-center gap-4">
                      {/* Doctor Profile Photo */}
                      <div className="w-14 h-14 rounded-full overflow-hidden border border-slate-100 bg-slate-50 flex-shrink-0 flex items-center justify-center">
                        {imgUrl ? (
                          <img src={imgUrl} alt={d.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-black text-[#22C55E] text-sm uppercase">
                            {d.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                          </span>
                        )}
                      </div>

                      {/* Doctor Details */}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-extrabold text-gray-800 text-xs sm:text-sm">{d.name}</h4>
                          <span className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white flex items-center justify-center flex-shrink-0 text-[8px] font-bold">✓</span>
                        </div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{d.specialization}</p>
                      </div>
                    </div>

                    {/* Availability Status column */}
                    <div className="text-left sm:text-center min-w-[100px]">
                      <div className="flex items-center sm:justify-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-[#22C55E] rounded-full"></span>
                        <span className="text-[9px] text-[#22C55E] font-bold uppercase tracking-wider">Available Today</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold block mt-0.5">{d.available_from || '10:00 AM'} - {d.available_to || '06:00 PM'}</span>
                    </div>


                    {/* Buttons column */}
                    <div className="flex sm:flex-col gap-2 min-w-[120px]">
                      <button
                        onClick={() => setSelectedDoctorDetails(d)}
                        className="flex-1 py-1.5 border border-blue-200 hover:bg-blue-50 text-blue-600 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap text-center cursor-pointer"
                      >
                        View Details
                      </button>
                      <BookingFormDialog
                        trigger={
                          <button className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-all whitespace-nowrap text-center cursor-pointer">
                            Book Appointment
                          </button>
                        }
                        initialDoctorId={d.doctor_id.toString()}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Numbered Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6 pt-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-xs font-bold disabled:opacity-50 hover:bg-gray-50 bg-white"
                  >
                    &lt;
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${currentPage === page
                          ? "bg-blue-600 text-white shadow-md shadow-blue-100"
                          : "border border-gray-200 text-gray-600 hover:bg-gray-50 bg-white"
                        }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-xs font-bold disabled:opacity-50 hover:bg-gray-50 bg-white"
                  >
                    &gt;
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Sidebar Widgets */}
        <div className="space-y-6 mt-10">
          
          {/* Quick Actions List */}
          <div className="bg-white rounded-[32px] p-5 border border-gray-100">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 text-center">Quick Actions</h3>
            <div className="flex items-center justify-center gap-3">
              {/* Book Appointment (Trigger Dialog) */}
              <BookingFormDialog
                trigger={
                  <button 
                    title="Book Appointment"
                    aria-label="Book Appointment"
                    className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 hover:scale-105 active:scale-95 transition-all shadow-sm border border-blue-100/50"
                  >
                    <CalendarIcon size={18} />
                  </button>
                }
              />

              {/* Video Consultation (Navigate) */}
              <button
                onClick={() => navigate("/portal/find-doctor")}
                title="Video Consultation"
                aria-label="Video Consultation"
                className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center hover:bg-indigo-100 hover:scale-105 active:scale-95 transition-all shadow-sm border border-indigo-100/50"
              >
                <Video size={18} />
              </button>

              {/* Call Booking (Navigate) */}
              <button
                onClick={() => navigate("/portal/calling")}
                title="Call Booking"
                aria-label="Call Booking"
                className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center hover:bg-teal-100 hover:scale-105 active:scale-95 transition-all shadow-sm border border-teal-100/50"
              >
                <Phone size={18} />
              </button>

              {/* WhatsApp Booking (Trigger Dialog) */}
              <BookingFormDialog
                trigger={
                  <button 
                    title="WhatsApp Booking"
                    aria-label="WhatsApp Booking"
                    className="w-11 h-11 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center hover:bg-green-100 hover:scale-105 active:scale-95 transition-all shadow-sm border border-green-100/50"
                  >
                    <MessageSquare size={18} />
                  </button>
                }
              />
            </div>
          </div>

          {/* Popular Specializations */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-gray-800">Popular Specializations</h3>
              <button
                onClick={() => setSpecialization("")}
                className="text-[10px] font-black text-blue-600 uppercase tracking-wider"
              >
                View All
              </button>
            </div>
            <div className="space-y-3">
              {popularSpecs.map((spec, i) => {
                return (
                  <div
                    key={i}
                    onClick={() => setSpecialization(spec.name)}
                    className={`flex items-center justify-between p-2.5 rounded-2xl border border-gray-55 hover:bg-slate-50 cursor-pointer transition-colors ${specialization === spec.name ? 'bg-blue-50/50 border-blue-100' : ''
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl ${spec.bg} flex items-center justify-center`}>
                        {spec.icon}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-gray-800">{spec.name}</h4>
                        <p className="text-[9px] text-gray-400 font-medium">{spec.count} {spec.count === 1 ? 'Doctor' : 'Doctors'}</p>
                      </div>
                    </div>
                    <ChevronRight size={12} className="text-gray-400" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Support Banner */}
          {/* <div className="bg-gradient-to-br from-blue-50/70 via-indigo-50/40 to-blue-50/70 border border-blue-100/20 rounded-[32px] p-6 flex flex-col items-center text-center space-y-4 shadow-sm relative overflow-hidden">
            <div className="w-16 h-16 rounded-full bg-blue-100/30 flex items-center justify-center border border-blue-100/10">
              <Phone size={24} className="text-blue-600" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-gray-800 leading-tight">Can't find the right doctor?</h4>
              <p className="text-[10px] text-gray-400 font-semibold leading-relaxed">Let us help you find the best specialist.</p>
            </div>
            <button 
              onClick={() => navigate("/portal/calling")}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-100 uppercase tracking-wider"
            >
              Get Help
            </button>
          </div> */}
        </div>
      </div>

      {/* Doctor Details Modal */}
      <Dialog open={Boolean(selectedDoctorDetails)} onOpenChange={(open) => !open && setSelectedDoctorDetails(null)}>
        <DialogContent className="sm:max-w-md bg-white rounded-3xl p-6 border-0 shadow-2xl overflow-hidden flex flex-col">
          {selectedDoctorDetails && (
            <div className="space-y-6">
              <DialogHeader className="flex flex-row items-center gap-4 text-left border-b border-gray-100 pb-4">
                <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-150 bg-slate-50 flex-shrink-0 flex items-center justify-center">
                  {getDoctorImage(selectedDoctorDetails.doctor_id) ? (
                    <img src={getDoctorImage(selectedDoctorDetails.doctor_id)} alt={selectedDoctorDetails.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-black text-[#22C55E] text-lg uppercase">
                      {selectedDoctorDetails.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <DialogTitle className="font-extrabold text-gray-800 text-lg">{selectedDoctorDetails.name}</DialogTitle>
                    <span className="w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center flex-shrink-0 text-[9px] font-bold">✓</span>
                  </div>
                  <span className="px-2.5 py-0.5 bg-green-50 text-[#22C55E] rounded-full text-[10px] font-extrabold uppercase tracking-wide block w-fit mt-1.5 font-sans">
                    {selectedDoctorDetails.specialization}
                  </span>
                </div>
              </DialogHeader>

              {/* Profile Details List */}
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 bg-slate-50/50 border border-slate-100 rounded-2xl">
                  <Star className="text-yellow-500 fill-yellow-500 mt-0.5 flex-shrink-0" size={16} />
                  <div>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Ratings & Reviews</span>
                    <span className="text-sm font-extrabold text-gray-800">4.8 / 5.0</span>
                    <span className="text-xs font-semibold text-gray-400 ml-1.5">(120 reviews)</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50/50 border border-slate-100 rounded-2xl">
                  <Activity className="text-blue-500 mt-0.5 flex-shrink-0" size={16} />
                  <div>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Experience</span>
                    <span className="text-sm font-extrabold text-gray-800">{selectedDoctorDetails.experience || 5} Years of Clinical Practice</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50/50 border border-slate-100 rounded-2xl">
                  <Languages className="text-emerald-500 mt-0.5 flex-shrink-0" size={16} />
                  <div>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Education & Degree</span>
                    <span className="text-sm font-extrabold text-gray-800">MBBS, MD ({selectedDoctorDetails.specialization})</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50/50 border border-slate-100 rounded-2xl">
                  <MapPin className="text-red-500 mt-0.5 flex-shrink-0" size={16} />
                  <div>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Clinic Location</span>
                    <span className="text-sm font-extrabold text-gray-800 font-sans">City Care Hospital, {selectedDoctorDetails.city || 'Mumbai'}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 border-t border-gray-100 pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedDoctorDetails(null)}
                  className="flex-1 rounded-xl h-11 font-bold border-gray-250 text-gray-650"
                >
                  Close
                </Button>
                <BookingFormDialog
                  trigger={
                    <button className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-11 text-xs font-bold transition-all whitespace-nowrap text-center cursor-pointer">
                      Book Appointment
                    </button>
                  }
                  initialDoctorId={selectedDoctorDetails.doctor_id.toString()}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FindDoctor;
