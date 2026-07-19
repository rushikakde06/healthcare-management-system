import apiClient from '@/lib/apiClient';

export interface FrequencyCheckboxesPayload {
  as_needed: boolean;
  evening_after: boolean;
  morning_after: boolean;
  evening_before: boolean;
  morning_before: boolean;
  afternoon_after: boolean;
  afternoon_before: boolean;
}

export interface MedicinePayload {
  name: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  time_of_day?: string;
  food_timing?: string;
  instructions?: string;
  route?: string;
  frequency_checkboxes?: FrequencyCheckboxesPayload | null;
}

export interface CreatePrescriptionPayload {
  consultation_id: number;
  diagnosis: string;
  medicines: MedicinePayload[];
  notes?: string;
  investigations?: string[] | string | null;
  reference_nutritionist?: boolean | null;
  reference_physiotherapist?: boolean | null;
  reference_other?: string | null;
  follow_up_date?: string | null;
}

export interface UpdatePrescriptionPayload {
  diagnosis: string;
  medicines: MedicinePayload[];
  notes?: string;
  investigations?: string[] | string | null;
  reference_nutritionist?: boolean | null;
  reference_physiotherapist?: boolean | null;
  reference_other?: string | null;
  follow_up_date?: string | null;
}

const prescriptionApi = {
  create: (payload: CreatePrescriptionPayload) => apiClient.post('/prescriptions/', payload),
  update: (id: string | number, payload: UpdatePrescriptionPayload) => apiClient.put(`/prescriptions/${id}`, payload),
  getByConsultation: (consultationId: string | number) => apiClient.get(`/prescriptions?consultation_id=${consultationId}`),
  getById: (id: string | number) => apiClient.get(`/prescriptions/${id}`),
  download: (id: string | number) => apiClient.get(`/prescriptions/download/${id}`, { responseType: 'blob' }),
};

export default prescriptionApi;
