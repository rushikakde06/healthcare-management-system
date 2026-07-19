import apiClient from '@/lib/apiClient';

export interface DoctorRecord {
  doctor_id: number | string;
  name: string;
  specialization: string;
  experience: number;
  city: string;
  location?: string;
  role?: string;
  is_available?: boolean;
  available_days?: string[];
  available_from?: string;
  available_to?: string;
}

export const getDoctors = async (): Promise<DoctorRecord[]> => {
  const response = await apiClient.get('/admin/doctors');
  const data = response.data;
  
  
  // Handle direct array
  if (Array.isArray(data)) {
    return data;
  }
  
  // Handle wrapped data structures
  if (Array.isArray(data?.data)) {
    return data.data;
  }
  
  // Handle doctors key
  if (Array.isArray(data?.doctors)) {
    return data.doctors;
  }
  
  // Handle result key
  if (Array.isArray(data?.result)) {
    return data.result;
  }
  
  // Handle items key
  if (Array.isArray(data?.items)) {
    return data.items;
  }
  
  console.warn('Could not parse doctor response. Data structure:', data);
  return [];
};
