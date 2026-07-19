import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PatientRegistrationModal from '@/components/doctor/PatientRegistrationModal';
import { format, parseISO } from 'date-fns';
import { getDoctorPatients, ConsultationRecord, RawPatientRecord } from '@/api/patientApi';
import { useAuth } from '@/contexts/AuthContext';
import apiClient, { API_BASE_URL } from '@/lib/apiClient';
import { useLocation } from 'react-router-dom';

export type ConsultationType = 'all' | 'offline consultation' | 'telehealth';

interface PatientDisplay {
  id: string;
  name: string;
  gender: string;
  phone: string;
  email: string;
  abha_number: string;
  created_at: string;
  role: Exclude<ConsultationType, 'all'>;
  consultations: ConsultationRecord[];
  totalConsultations: number;
}

const safeString = (value: unknown) => (typeof value === 'string' ? value : '');

const normalizeRole = (rawRole: string): Exclude<ConsultationType, 'all'> => {
  const normalized = rawRole.trim().toLowerCase();
  if (normalized.includes('telehealth') || normalized.includes('video') || normalized.includes('online')) {
    return 'telehealth';
  }
  return 'offline consultation';
};

const formatDate = (value?: string) => {
  if (!value) return 'N/A';
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return value;
    }
    return format(date, 'MMM dd, yyyy');
  } catch {
    return value || 'N/A';
  }
};

const formatDateTimeLabel = (value?: string) => {
  if (!value) return 'TBD';
  try {
    const date = parseISO(value);
    return `${format(date, 'MMM dd, yyyy')} ┬╖ ${format(date, 'hh:mm a')}`;
  } catch {
    return 'TBD';
  }
};

const getStatusPillStyle = (status?: string) => {
  if (!status) {
    return 'bg-slate-100 text-slate-700';
  }
  const normalized = status.toLowerCase();
  if (normalized.includes('completed') || normalized.includes('done') || normalized.includes('closed')) {
    return 'bg-emerald-50 text-emerald-700';
  }
  if (normalized.includes('pending') || normalized.includes('scheduled') || normalized.includes('upcoming')) {
    return 'bg-amber-50 text-amber-700';
  }
  if (normalized.includes('cancel') || normalized.includes('declined') || normalized.includes('no-show')) {
    return 'bg-rose-50 text-rose-700';
  }
  return 'bg-slate-100 text-slate-700';
};



const PatientsManagement: React.FC = () => {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientDisplay[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ConsultationType>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  
  const location = useLocation();

  useEffect(() => {
    if (location.state && (location.state as any).autoOpenRegister) {
      setIsRegisterOpen(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);
  
  // Developer Diagnostics State
  const [debugInfo, setDebugInfo] = useState<{
    backendUrl: string;
    allPatientsStatus: string;
    doctorPatientsStatus: string;
    allPatientsCount: number;
    doctorPatientsCount: number;
    rawAllPatients: unknown;
    rawDoctorPatients: unknown;
    tokenExists: boolean;
    resolvedDoctorId?: string | null;
    rawLocalUser?: unknown;
    tokenPayload?: unknown;
  }>({
    backendUrl: API_BASE_URL,
    allPatientsStatus: 'Not Started',
    doctorPatientsStatus: 'Not Started',
    allPatientsCount: 0,
    doctorPatientsCount: 0,
    rawAllPatients: null,
    rawDoctorPatients: null,
    tokenExists: false
  });

  const loadPatients = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);
    setErrorMessage('');
    
    const localToken = localStorage.getItem('token') || localStorage.getItem('access_token');
    
    // compute resolved doctor id for debugging
    const altId1 = (user as unknown as Record<string, unknown>)?._id;
    const altId2 = (user as unknown as Record<string, unknown>)?.userId;
    const altId3 = (user as unknown as Record<string, unknown>)?.user_id;
    const resolvedDoctorId: string | null = user
      ? (user.id ? String(user.id) : (altId1 ? String(altId1) : (altId2 ? String(altId2) : (altId3 ? String(altId3) : null))))
      : null;

    setDebugInfo(prev => ({
      ...prev,
      tokenExists: !!localToken,
      allPatientsStatus: 'Pending...',
      doctorPatientsStatus: resolvedDoctorId ? 'Pending...' : 'Skipped (No User ID)'
    }));

    // capture localStorage user and token payload for debugging
    let rawLocalUser: unknown = null;
    try {
      const u = localStorage.getItem('user');
      rawLocalUser = u ? JSON.parse(u) : null;
    } catch (e) {
      rawLocalUser = localStorage.getItem('user');
    }
    let tokenPayload: unknown = null;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (token) {
        const parts = token.split('.');
        if (parts.length >= 2) tokenPayload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      }
    } catch (e) {
      tokenPayload = null;
    }

    setDebugInfo(prev => ({ ...prev, resolvedDoctorId, rawLocalUser, tokenPayload }));

    try {
      
      let allPatientsResponse: unknown = null;
      let doctorPatientsResponse: unknown = null;
      
      // Define concurrent API fetches using Promise.allSettled
      // Fetch global patients list and doctor-specific list (if doctor id available)
      const allRespPromise = apiClient.get('/patients/all').catch((e) => ({ __error: e }));
      const doctorRespPromise = resolvedDoctorId ? getDoctorPatients(resolvedDoctorId).catch((e) => ({ __error: e })) : Promise.resolve([]);

      const [allResult, doctorResult] = await Promise.all([allRespPromise, doctorRespPromise]);

      const allResultRec = allResult as Record<string, unknown>;
      const allErr = allResultRec['__error'];
      if (allErr) {
        const errObj = allErr as Record<string, unknown> | undefined;
        console.error('/patients/all fetch failed:', errObj);
        const resp = errObj && errObj['response'] as Record<string, unknown> | undefined;
        const statusLabel = resp && 'status' in resp ? `Error ${String(resp['status'])}` : 'Network Error';
        const raw = resp && 'data' in resp ? resp['data'] : errObj?.['message'] ?? errObj;
        setDebugInfo(prev => ({
          ...prev,
          allPatientsStatus: statusLabel,
          rawAllPatients: raw
        }));
      } else {
        allPatientsResponse = (allResultRec['data'] as unknown) ?? allResult;
        let allCount = 0;
        if (Array.isArray(allPatientsResponse)) allCount = (allPatientsResponse as unknown[]).length;
        else if (typeof allPatientsResponse === 'object' && allPatientsResponse !== null) {
          const dataArr = (allPatientsResponse as Record<string, unknown>)['data'];
          if (Array.isArray(dataArr)) allCount = dataArr.length;
        }
        setDebugInfo(prev => ({
          ...prev,
          allPatientsStatus: '200 OK',
          rawAllPatients: allPatientsResponse,
          allPatientsCount: allCount
        }));
      }

      if (resolvedDoctorId) {
        const docRec = doctorResult as Record<string, unknown>;
        const docErr = docRec['__error'];
        if (docErr) {
          const errObj = docErr as Record<string, unknown> | undefined;
          console.error('Failed doctor-specific fetch:', errObj);
          const resp = errObj && errObj['response'] as Record<string, unknown> | undefined;
          const statusLabel = resp && 'status' in resp ? `Error ${String(resp['status'])}` : 'Network Error';
          const raw = resp && 'data' in resp ? resp['data'] : errObj?.['message'] ?? errObj;
          setDebugInfo(prev => ({
            ...prev,
            doctorPatientsStatus: statusLabel,
            rawDoctorPatients: raw
          }));
        } else {
          doctorPatientsResponse = doctorResult as unknown;
          const count = Array.isArray(doctorPatientsResponse) ? (doctorPatientsResponse as unknown[]).length : 0;
          setDebugInfo(prev => ({
            ...prev,
            doctorPatientsStatus: '200 OK',
            rawDoctorPatients: doctorPatientsResponse,
            doctorPatientsCount: count
          }));
        }
      }

      // Helper to robustly extract arrays from different wrappers
      const extractArray = (res: unknown): RawPatientRecord[] => {
        if (!res) return [];
        if (Array.isArray(res)) return res as RawPatientRecord[];
        if (typeof res === 'object' && res !== null) {
          const r = res as Record<string, unknown>;
          if (Array.isArray(r.data)) return r.data as RawPatientRecord[];
          if (Array.isArray(r.patients)) return r.patients as RawPatientRecord[];
          if (Array.isArray(r.results)) return r.results as RawPatientRecord[];
          if (Array.isArray(r.records)) return r.records as RawPatientRecord[];
        }
        return [];
      };

      const allList = extractArray(allPatientsResponse);
      const docList = extractArray(doctorPatientsResponse);

      // Merge results by a unique identifier (email, phone, name, or id) to avoid duplicates
      const mergedMap = new Map<string, unknown>();

      const addToMerged = (pt: unknown) => {
        if (!pt) return;
        const p = pt as Record<string, unknown>;
        // Construct a unique key
        const emailKey = safeString(p.email).trim().toLowerCase();
        const phoneKey = safeString(p.phone ?? p.mobile ?? p['phone_number'] ?? p['phoneNumber']).trim();
        const nameKey = safeString(p.name ?? p['patientName'] ?? p['patient_name']).trim().toLowerCase();

        const key = emailKey || phoneKey || nameKey || String(p.id ?? p._id ?? Math.random());

        if (mergedMap.has(key)) {
          const existing = mergedMap.get(key) as Record<string, unknown>;
          mergedMap.set(key, { ...existing, ...p });
        } else {
          mergedMap.set(key, p);
        }
      };

      allList.forEach(addToMerged);
      docList.forEach(addToMerged);

      const rawMergedList = Array.from(mergedMap.values());

      if (rawMergedList.length === 0) {
        setPatients([]);
        setIsDemoMode(false);
      } else {
        // Map elements using comprehensive naming parser to avoid crashes or null values
        const mappedPatients: PatientDisplay[] = rawMergedList.map((pt: unknown) => {
          const p = pt as Record<string, unknown>;
          const nameVal = safeString(p.name) || 
                          safeString(p['patientName']) || 
                          safeString(p['patient_name']) ||
                          safeString(p.fullName) ||
                          `${safeString(p.first_name)} ${safeString(p.last_name)}`.trim() || 
                          'Unknown Patient';

          const genderVal = safeString(p['gender']) || 
                            safeString(p['sex']) || 
                            safeString(p['patientGender']) || 
                            safeString(p['patient_gender']) || 
                            'Unknown';

          const phoneVal = safeString(p['phone']) || 
                           safeString(p['phoneNumber']) || 
                           safeString(p['phone_number']) || 
                           safeString(p['mobile']) || 
                           safeString(p['contact']) || 
                           'N/A';

          const emailVal = safeString(p['email']) || 
                           safeString(p['emailAddress']) || 
                           safeString(p['email_address']) || 
                           'N/A';

          const abhaVal = safeString(p['abha_number']) || 
                          safeString(p['abha_id']) || 
                          safeString(p['abhaNumber']) || 
                          safeString(p['abhaId']) || 
                          'N/A';

          const dateVal = safeString(p['created_at']) || 
                          safeString(p['registered_at']) || 
                          safeString(p['createdAt']) || 
                          safeString(p['registeredAt']) || 
                          safeString(p['date']) || 
                          'N/A';

          const rawRole = safeString(p['consultation_role']) || 
                          safeString(p['consultation_type']) || 
                          safeString(p['role']) || 
                          safeString(p['patientRole']) || 
                          safeString(p['patient_role']) || 
                          '';
          const resolvedRole = rawRole ? normalizeRole(rawRole) : 'offline consultation';
          const consultations = Array.isArray(p.consultations) ? (p.consultations as ConsultationRecord[]) : [];

          return {
            id: String(p.id ?? p._id ?? emailVal ?? phoneVal ?? Math.random()),
            name: nameVal,
            gender: genderVal,
            phone: phoneVal,
            email: emailVal,
            abha_number: abhaVal,
            created_at: dateVal,
            role: resolvedRole,
            consultations,
            totalConsultations: (p.total_consultations as number) ?? consultations.length,
          };
        });

        setPatients(mappedPatients);
        setIsDemoMode(false);
      }
    } catch (error: unknown) {
      console.error("Critical error in Patients loading pipeline:", error);
      setIsError(true);
      const message = (error && typeof error === 'object' && 'message' in (error as Record<string, unknown>)) ? String((error as Record<string, unknown>)['message']) : String(error);
      setErrorMessage(message || 'Pipeline failed to resolve API endpoints.');
      
      setPatients([]);
      setIsDemoMode(false);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  const filteredPatients = useMemo(() => {
    let list = patients;

    // Apply consultation role filter
    if (activeFilter !== 'all') {
      list = list.filter((patient) => patient.role === activeFilter);
    }

    // Apply query search (Case-insensitive matching on Name, Email, and Phone number)
    const normalizedQuery = searchQuery.toLowerCase().trim();
    if (normalizedQuery) {
      list = list.filter((patient) =>
        patient.name.toLowerCase().includes(normalizedQuery) ||
        patient.email.toLowerCase().includes(normalizedQuery) ||
        patient.phone.toLowerCase().includes(normalizedQuery)
      );
    }

    return list;
  }, [patients, searchQuery, activeFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* compute a robust doctor id (id | _id | userId) and pass to modal */}
      {(() => {
        const alt1 = (user as unknown as Record<string, unknown>)?._id;
        const alt2 = (user as unknown as Record<string, unknown>)?.userId;
        const resolved = user ? (user.id ?? (alt1 ? String(alt1) : undefined) ?? (alt2 ? String(alt2) : undefined) ?? undefined) : undefined;
        return <PatientRegistrationModal open={isRegisterOpen} onOpenChange={setIsRegisterOpen} onSuccess={() => { void loadPatients(); }} doctorId={resolved} />;
      })()}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6">
        <div className="relative w-full xl:max-w-md group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#22C55E] transition-colors" size={18} />
          <input
            type="text"
            placeholder="Search by name, email or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 pr-6 py-3 bg-white border border-gray-100 rounded-full w-full shadow-sm focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 transition-all font-semibold text-sm"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="flex bg-white rounded-full p-1 border border-gray-100 shadow-sm w-full sm:w-auto overflow-x-auto">
            {[
              { label: 'All', value: 'all' as ConsultationType },
              { label: 'Offline', value: 'offline consultation' as ConsultationType },
              { label: 'Telehealth', value: 'telehealth' as ConsultationType },
            ].map((filterOption) => (
              <button
                key={filterOption.value}
                type="button"
                onClick={() => setActiveFilter(filterOption.value)}
                className={`rounded-full px-5 py-2 text-xs font-bold transition-all focus:outline-none whitespace-nowrap ${
                  activeFilter === filterOption.value
                    ? 'bg-[#22C55E] text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {filterOption.label}
              </button>
            ))}
          </div>

          <Button 
            onClick={() => setIsRegisterOpen(true)} 
            className="bg-[#22C55E] hover:bg-green-600 text-white rounded-full px-6 py-2.5 h-auto font-bold flex items-center shadow-md hover:shadow-lg transition-all w-full sm:w-auto"
          >
            Register Patient
          </Button>
        </div>
      </div>

      <Card className="rounded-[32px] border-gray-100 shadow-sm overflow-hidden">
        {/* <CardHeader className="bg-white border-b border-gray-50 p-8">
          <CardTitle className="text-2xl font-black text-gray-800 flex items-center gap-3">
            <Users className="text-[#22C55E]" />
            Patient Directory
          </CardTitle>
          <CardDescription className="text-gray-400 font-medium">
            Manage your patient records and consultation details from the backend.
          </CardDescription>
        </CardHeader> */}

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gray-50/50">
                <TableRow className="border-gray-50">
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">Patient Name</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest text-center">Gender</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">Phone Number</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">Email</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">ABHA ID</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">Role</TableHead>
                  <TableHead className="font-black text-gray-800 p-6 uppercase text-[10px] tracking-widest">Registered Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="p-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-10 h-10 border-4 border-[#22C55E] border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-sm font-semibold text-gray-500">Fetching live patients directory...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredPatients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="p-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-2">
                          <Users size={20} />
                        </div>
                        <span className="font-bold text-gray-700">No Patients Found</span>
                        <span className="text-sm text-gray-400 max-w-sm text-center">
                          No patients match the selected filter or search query.
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPatients.map((patient) => (
                    <TableRow key={patient.id} className="border-gray-50 hover:bg-gray-50/50 transition-colors">
                      <TableCell className="p-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#22C55E]/10 flex items-center justify-center text-[#22C55E] font-black text-xs">
                            {patient.name?.charAt(0) || 'P'}
                          </div>
                          <div className="font-medium">{patient.name}</div>
                        </div>
                      </TableCell>
                      <TableCell className="p-6 text-center">{patient.gender}</TableCell>
                      <TableCell className="p-6 text-center">{patient.phone}</TableCell>
                      <TableCell className="p-6 text-center">{patient.email}</TableCell>
                      <TableCell className="p-6 text-center">{patient.abha_number}</TableCell>
                      <TableCell className="p-6 text-center">{patient.role}</TableCell>
                      <TableCell className="p-6 text-center">{formatDate(patient.created_at)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
export default PatientsManagement;