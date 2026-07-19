import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  CalendarCheck,
  Clock,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Video,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/lib/apiClient";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DoctorOption {
  id: number;
  name: string;
  specialty?: string;
}

/** Shape returned by GET /consultations/ */
interface Consultation {
  id: number | string;
  patient_id: number;
  doctor_id: number;
  status: string;
  notes: string;
  scheduled_at: string;
  jitsi_room_id: string | null;
  created_at: string;
  updated_at: string | null;
  doctor_name?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toJitsiUrl = (roomId: string | null | undefined) =>
  roomId ? `https://meet.jit.si/${roomId}` : null;

const getValidDateStr = (c: any) => c.scheduled_at || c.date || c.created_at;

const parseDateSafe = (val: any) => {
  if (!val) return new Date(''); // Intentional Invalid Date
  const str = String(val);
  let d = new Date(str);
  if (!isNaN(d.getTime())) return d;
  d = new Date(str.replace(' ', 'T'));
  if (!isNaN(d.getTime())) return d;
  return new Date('');
};

const fmtDate = (c: any) => {
  const val = getValidDateStr(c);
  if (!val) return 'N/A';
  const d = parseDateSafe(val);
  if (isNaN(d.getTime())) return String(val).split(' ')[0] || 'Unknown';
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusVariant = (
  s: string
): "default" | "secondary" | "destructive" | "outline" => {
  switch (s.toLowerCase()) {
    case "scheduled": return "default";
    case "pending":   return "secondary";
    case "completed": return "outline";
    case "cancelled": return "destructive";
    default:          return "secondary";
  }
};

// ─── Searchable Doctor Combobox ───────────────────────────────────────────────
// Pure HTML implementation — no Radix primitives — to avoid SelectContent crashes.

interface DoctorComboboxProps {
  doctors: DoctorOption[];
  value: string;           // currently selected doctor id (as string)
  search: string;          // current text in the input
  comboOpen: boolean;
  comboRef: React.RefObject<HTMLDivElement>;
  onSearchChange: (v: string) => void;
  onSelect: (d: DoctorOption) => void;
  onFocus: () => void;
  onClickOutside: () => void;
}

const DoctorCombobox: React.FC<DoctorComboboxProps> = ({
  doctors,
  value,
  search,
  comboOpen,
  comboRef,
  onSearchChange,
  onSelect,
  onFocus,
  onClickOutside,
}) => {
  // Close when user clicks anywhere outside the combobox container
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        onClickOutside();
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [comboRef, onClickOutside]);

  // Filter list by search term (name or specialty, case-insensitive)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.specialty ?? "").toLowerCase().includes(q)
    );
  }, [doctors, search]);

  const selectedDoctor = doctors.find((d) => String(d.id) === value) ?? null;

  return (
    <div ref={comboRef} className="relative w-full">
      {/* Search input */}
      <div className="relative">
        <input
          id="tc-doctor-search"
          type="text"
          autoComplete="off"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onFocus={onFocus}
          placeholder="Search doctor by name or specialty…"
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 pr-8 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {/* Clear button shown when a doctor is selected */}
        {selectedDoctor && (
          <button
            type="button"
            onClick={() => { onSearchChange(""); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            tabIndex={-1}
            aria-label="Clear selection"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {/* Dropdown list */}
      {comboOpen && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-gray-200 bg-white shadow-lg">
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-muted-foreground">
              No doctors match &ldquo;{search}&rdquo;
            </p>
          ) : (
            <ul className="max-h-52 overflow-y-auto py-1">
              {filtered.map((d) => {
                const isSelected = String(d.id) === value;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        // prevent input blur before click fires
                        e.preventDefault();
                        onSelect(d);
                      }}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-gray-50 ${
                        isSelected ? "bg-primary/5 font-semibold text-primary" : "text-gray-800"
                      }`}
                    >
                      {/* Checkmark for selected item */}
                      <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center">
                        {isSelected && (
                          <svg className="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate">{d.name}</span>
                        {d.specialty && (
                          <span className="block text-xs text-muted-foreground truncate">
                            {d.specialty}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

// ─── Component ────────────────────────────────────────────────────────────────

interface TelehealthCardProps {
  initialDoctorId?: string;
  initialDoctorName?: string;
  initialOpen?: boolean;
}

const TelehealthCard: React.FC<TelehealthCardProps> = ({
  initialDoctorId,
  initialDoctorName,
  initialOpen,
}) => {
  const { user } = useAuth();
  const { toast } = useToast();

  // Doctor list (loaded when dialog opens)
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorsStatus, setDoctorsStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [doctorsError, setDoctorsError] = useState("");

  // Consultation history
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [consultationsLoading, setConsultationsLoading] = useState(true);

  // Dialog / form
  const [open, setOpen] = useState(initialOpen ?? false);
  const [doctorId, setDoctorId] = useState(initialDoctorId ?? "");       // the selected doctor id (string)
  const [doctorSearch, setDoctorSearch] = useState(initialDoctorName ?? ""); // text in the combobox input
  const [comboOpen, setComboOpen] = useState(false);   // dropdown open/closed
  const comboRef = useRef<HTMLDivElement>(null);        // for click-outside detection
  const [apptTime, setApptTime] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // ── Load consultation history ─────────────────────────────────────────────
  const loadConsultations = useCallback(async () => {
    setConsultationsLoading(true);
    try {
      const res = await apiClient.get("/consultations/", {
        skipAuthRedirect: true,
      });
      const data = res.data;
      const list: Consultation[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.consultations)
        ? data.consultations
        : [];
      list.sort((a, b) => {
        const aTime = parseDateSafe(getValidDateStr(a)).getTime();
        const bTime = parseDateSafe(getValidDateStr(b)).getTime();
        const tA = isNaN(aTime) ? 0 : aTime;
        const tB = isNaN(bTime) ? 0 : bTime;
        return tB - tA;
      });
      setConsultations(list);
    } catch {
      // silently keep empty list; don't crash
    } finally {
      setConsultationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadConsultations();
  }, [user, loadConsultations]);



  // ── Upcoming banner ───────────────────────────────────────────────────────
  const upcoming = useMemo(
    () =>
      consultations.find(
        (c) =>
          c.status.toLowerCase() === "pending" ||
          c.status.toLowerCase() === "scheduled"
      ) ?? null,
    [consultations]
  );

  // ── id → name lookup map (built from the loaded doctors list) ─────────────
  const doctorMap = useMemo(
    () => new Map(doctors.map((d) => [d.id, d.name] as [number, string])),
    [doctors]
  );

  /** Returns the doctor's display name, falling back gracefully */
  const drName = (id: number, fallback?: string) =>
    fallback || doctorMap.get(id) || `Dr. #${id}`;

  // ── Load doctors when dialog opens ───────────────────────────────────────
  const loadDoctors = useCallback(() => {
    setDoctorsStatus("loading");
    setDoctorsError("");
    setDoctors([]);

    apiClient
      .get("/admin/doctors", { skipAuthRedirect: true })
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.doctors)
          ? raw.doctors
          : Array.isArray(raw?.data)
          ? raw.data
          : [];

        const normalised: DoctorOption[] = list
          .map((d: any) => {
            // Try common id field names — backend may use id, doctor_id, or _id
            const rawId = d.id ?? d.doctor_id ?? d._id;
            const id = parseInt(String(rawId), 10);
            return {
              id,
              name: (d.full_name || d.name || `Doctor #${rawId}`) as string,
              specialty: (d.specialization || d.specialty || undefined) as
                | string
                | undefined,
            };
          })
          // Drop any entry whose id could not be parsed (NaN)
          .filter((d) => !isNaN(d.id) && d.id > 0);

        setDoctors(normalised);
        setDoctorsStatus("ready");
      })
      .catch((err) => {
        const status = err?.response?.status;
        setDoctorsError(
          status === 401 || status === 403
            ? "Access denied — cannot load providers."
            : "Could not load doctors. Please retry."
        );
        setDoctorsStatus("error");
      });
  }, []);

  useEffect(() => {
    if (open) loadDoctors();
  }, [open, loadDoctors]);

  useEffect(() => {
    if (initialOpen) {
      setOpen(true);
    }
  }, [initialOpen]);

  useEffect(() => {
    if (initialDoctorId) {
      setDoctorId(initialDoctorId);
    }
  }, [initialDoctorId]);

  useEffect(() => {
    if (initialDoctorName && !doctorSearch) {
      setDoctorSearch(initialDoctorName);
    }
  }, [initialDoctorName, doctorSearch]);

  useEffect(() => {
    if (!initialDoctorId) return;
    const selected = doctors.find((doc) => String(doc.id) === initialDoctorId);
    if (selected) {
      setDoctorSearch(`${selected.name}${selected.specialty ? ` — ${selected.specialty}` : ""}`);
    }
  }, [doctors, initialDoctorId]);

  // Load doctors on mount too so names are available in the history list
  useEffect(() => {
    if (user) loadDoctors();
  }, [user, loadDoctors]);

  // ── Reset form helper ─────────────────────────────────────────────────────
  const resetForm = () => {
    setDoctorId("");
    setDoctorSearch("");
    setComboOpen(false);
    setApptTime("");
    setNotes("");
    setFormError(null);
  };

  // ── Booking submit ────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    // Validate doctor selection — parseInt so NaN/empty never reach the API
    const parsedDoctorId = parseInt(doctorId, 10);
    if (!doctorId || isNaN(parsedDoctorId) || parsedDoctorId <= 0) {
      setFormError("Please select a doctor from the dropdown.");
      return;
    }

    if (!apptTime) {
      setFormError("Please choose a date and time.");
      return;
    }
    if (!notes.trim()) {
      setFormError("Please describe your reason for consultation.");
      return;
    }

    const selectedDate = new Date(apptTime);
    if (isNaN(selectedDate.getTime())) {
      setFormError("Please choose a valid date and time.");
      return;
    }
    if (selectedDate < new Date()) {
      setFormError("Appointment time must be in the future.");
      return;
    }

    // Build a local-time ISO string that preserves the user's chosen time.
    // Using .toISOString() would convert to UTC (e.g. 1 PM IST → 07:30Z),
    // so we manually attach the local timezone offset instead.
    const tzOffset = -selectedDate.getTimezoneOffset(); // in minutes
    const tzSign = tzOffset >= 0 ? "+" : "-";
    const tzHH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, "0");
    const tzMM = String(Math.abs(tzOffset) % 60).padStart(2, "0");
    // Format: YYYY-MM-DDTHH:mm:ss+HH:MM  (local time with offset)
    const pad = (n: number) => String(n).padStart(2, "0");
    const localISOString =
      `${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}` +
      `T${pad(selectedDate.getHours())}:${pad(selectedDate.getMinutes())}:${pad(selectedDate.getSeconds())}` +
      `${tzSign}${tzHH}:${tzMM}`;

    setSubmitting(true);
    try {
      const scheduledAt = localISOString;
      await apiClient.post(
        "/consultations/",
        {
          doctor_id: parsedDoctorId,   // guaranteed integer, never NaN/null
          scheduled_at: scheduledAt,
          notes: notes.trim(),
        },
        { skipAuthRedirect: true }
      );

      // Re-fetch list so the new entry (with jitsi_room_id) appears
      await loadConsultations();

      // Reset form and close dialog
      setOpen(false);
      resetForm();

      toast({
        title: "Appointment Confirmed",
        description: "Your telehealth appointment is now scheduled.",
      });
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail;

      let msg = "We could not complete booking. Please try again.";
      if (status === 422 && Array.isArray(detail) && detail.length > 0) {
        msg = detail
          .map((d: any) => {
            const field = Array.isArray(d.loc)
              ? d.loc.filter((l: any) => l !== "body").join(" → ")
              : "";
            return field ? `${field}: ${d.msg}` : d.msg;
          })
          .join(" | ");
      } else if (status === 401 || status === 403) {
        msg = "Not authorised to book a consultation. Please log in again.";
      }

      setFormError(msg);
      toast({ title: "Booking Error", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="h-full w-full flex flex-col gap-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-[20px] bg-green-50 text-[#22C55E] shadow-sm">
            <Video className="h-8 w-8" />
          </div>
          <div>
            <h2 className="font-montserrat text-2xl font-black text-gray-800">Telehealth</h2>
            <p className="text-sm text-gray-400 font-semibold mt-1">
              Online video consultations
            </p>
          </div>
        </div>
        <Badge
          className="uppercase tracking-widest font-black bg-[#22C55E] text-white px-3 py-1 shadow-sm"
        >
          {upcoming ? "Online" : "Ready"}
        </Badge>
      </div>

      <CardContent className="space-y-6 pt-0 px-0">
        {/* ── Upcoming appointment banner ── */}
        

        {/* ── Book appointment section ── */}
        <div className="space-y-5 bg-white border border-gray-100 rounded-3xl p-6 shadow-sm">
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="text-xl font-black text-gray-800">
                Book Telehealth Appointment
              </h3>
              <p className="text-sm text-gray-400 mt-1 leading-relaxed">
                Select a doctor, date, time, and reason for your online consultation.
              </p>
            </div>
            <Button
              variant="default"
              onClick={() => { resetForm(); setOpen(true); }}
              className="w-full bg-[#22C55E] hover:bg-[#16a34a] text-white rounded-xl py-6 font-black shadow-md shadow-green-100 transition-all hover:scale-[1.02]"
            >
              <Plus className="h-5 w-5 mr-2" />
              Book Appointment
            </Button>
          </div>

          {/* ── Booking dialog ── */}
          <Dialog
            open={open}
            onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}
          >
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Book Telehealth Appointment</DialogTitle>
                <DialogDescription>
                  Complete the form to schedule a secure virtual visit with your provider.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Doctor field — searchable combobox */}
                  <div className="space-y-2">
                    <label
                      htmlFor="tc-doctor-search"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Doctor
                    </label>

                    {/* Loading */}
                    {doctorsStatus === "loading" && (
                      <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading Doctors…
                      </div>
                    )}

                    {/* Error */}
                    {doctorsStatus === "error" && (
                      <div className="space-y-1.5">
                        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                          {doctorsError}
                        </p>
                        <button
                          type="button"
                          onClick={loadDoctors}
                          className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry
                        </button>
                      </div>
                    )}

                    {/* Empty */}
                    {doctorsStatus === "ready" && doctors.length === 0 && (
                      <p className="rounded-md border border-dashed border-gray-200 px-3 py-2 text-xs text-muted-foreground">
                        No providers available at this time.
                      </p>
                    )}

                    {/* Searchable combobox — pure HTML, no Radix primitives */}
                    {doctorsStatus === "ready" && doctors.length > 0 && (
                      <DoctorCombobox
                        doctors={doctors}
                        value={doctorId}
                        search={doctorSearch}
                        comboOpen={comboOpen}
                        comboRef={comboRef}
                        onSearchChange={(v) => {
                          setDoctorSearch(v);
                          setComboOpen(true);
                          // clear selection when user edits the text
                          if (doctorId) setDoctorId("");
                        }}
                        onSelect={(d) => {
                          setDoctorId(String(d.id));
                          setDoctorSearch(d.name + (d.specialty ? ` — ${d.specialty}` : ""));
                          setComboOpen(false);
                        }}
                        onFocus={() => setComboOpen(true)}
                        onClickOutside={() => setComboOpen(false)}
                      />
                    )}
                  </div>

                  {/* Date & Time field */}
                  <div className="space-y-2">
                    <label
                      htmlFor="tc-time"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Date &amp; Time
                    </label>
                    <Input
                      id="tc-time"
                      type="datetime-local"
                      value={apptTime}
                      onChange={(e) => setApptTime(e.target.value)}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Reason field */}
                <div className="space-y-2">
                  <label
                    htmlFor="tc-reason"
                    className="text-sm font-semibold text-gray-700"
                  >
                    Reason for consultation
                  </label>
                  <Input
                    id="tc-reason"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe your symptoms or consultation reason"
                  />
                </div>

                {/* Inline form error */}
                {formError && (
                  <div className="rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {formError}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Booking…
                      </span>
                    ) : (
                      "Confirm Appointment"
                    )}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* ── Next Upcoming Appointment ── */}
        {!consultationsLoading && upcoming && (
          <div className="space-y-3 mt-6 border-t border-gray-50 pt-6">
            <h3 className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest">
              <CalendarCheck className="h-4 w-4 text-[#22C55E]" />
              Next Appointment
            </h3>

            {(() => {
              const joinUrl = toJitsiUrl(upcoming.jitsi_room_id);
              return (
                <div className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition-shadow group">
                  <div className="flex items-start gap-4">
                    <div className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-2xl bg-green-50 text-[#22C55E]">
                      <Video className="h-6 w-6" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-col gap-1">
                        <span className="text-md font-black text-gray-800 truncate">
                          {drName(upcoming.doctor_id, upcoming.doctor_name)}
                        </span>
                        <Badge variant="secondary" className="w-fit capitalize text-[10px] font-black tracking-widest text-[#22C55E] bg-green-50">
                          {upcoming.status}
                        </Badge>
                      </div>

                      <div className="flex flex-col gap-1.5 text-xs text-gray-500 font-medium">
                        <span className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5" />
                          {fmtDate(upcoming)}
                        </span>
                        {upcoming.notes && (
                          <span className="flex items-center gap-2 truncate max-w-[200px] text-gray-400 italic">
                            <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                            {upcoming.notes}
                          </span>
                        )}
                      </div>

                      {joinUrl && (
                        <a
                          href={joinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex w-full justify-center items-center gap-2 rounded-xl bg-green-50 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#22C55E] hover:bg-green-100 transition-colors"
                        >
                          <Video className="h-4 w-4" />
                          Join Video Call
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </CardContent>
    </div>
  );
};

export default TelehealthCard;
