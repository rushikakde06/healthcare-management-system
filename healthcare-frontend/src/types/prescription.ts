export type PrescriptionStatus = "Active" | "Completed" | "Expired";

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Prescription {
  id: string;
  diagnosis: string;
  doctorName: string;
  patientName?: string;
  doctorSpecialty: string;
  date: string; // ISO string
  status: PrescriptionStatus;
  medicines: Medicine[];
  notes?: string;
}
