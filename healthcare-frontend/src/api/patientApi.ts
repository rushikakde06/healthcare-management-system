import apiClient from '@/lib/apiClient';

export type PatientRole = 'telehealth' | 'offline consultation';

export interface ConsultationRecord {
  consultation_id?: string | number;
  scheduled_at?: string;
  status?: string;
  notes?: string;
  jitsi_url?: string;
  total_consultations?: number;
}

export interface RawPatientRecord {
  id?: string | number;
  _id?: string | number;
  name?: string;
  first_name?: string;
  last_name?: string;
  gender?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  abha_number?: string;
  date_of_birth?: string;
  dob?: string;
  address?: string;
  emergency_contact?: string;
  created_at?: string;
  registered_at?: string;
  createdAt?: string;
  role?: string;
  patientRole?: string;
  consultation_role?: string;
  consultations?: ConsultationRecord[];
  total_consultations?: number;
}

export interface RegisterPatientPayload {
  name: string;
  gender: string;
  date_of_birth: string;
  mobile: string;
  email: string;
  address: string;
  abha_id?: string;
  emergency_contact: string;
  doctor_id: string;
}

export const getDoctorPatients = async (doctorId: string) => {
  const response = await apiClient.get<RawPatientRecord[]>(`/appointments/doctor/${doctorId}/patients`);
  return response.data;
};

export const registerPatient = async (payload: RegisterPatientPayload) => {
  const response = await apiClient.post('/patients/register', payload);
  return response.data;
};
