// Insurance and Claims Types

export interface InsuranceProvider {
  id: string;
  name: string;
  policyNumber: string;
  groupNumber?: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'expired' | 'pending';
  coverageType: 'HMO' | 'PPO' | 'EPO' | 'POS';
}

export interface InsuranceDocument {
  id: string;
  type: 'insurance_card' | 'id_proof' | 'authorization' | 'claim';
  fileName: string;
  fileSize: number;
  uploadDate: string;
  url: string; // Mock URL for static implementation
}

export interface Claim {
  id: string;
  patientId: string;
  appointmentId: string;
  providerId: string;
  amount: number;
  status: 'pending' | 'approved' | 'denied' | 'processing';
  submittedDate: string;
  approvedAmount?: number;
  denialReason?: string;
  claimNumber: string;
}

export interface PatientProfile {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
  insurance?: InsuranceProvider;
  documents: InsuranceDocument[];
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
}

export interface InsuranceValidationResult {
  isValid: boolean;
  coverage: number; // Percentage
  copay: number;
  deductible: number;
  deductibleMet: number;
  message: string;
  eligibilityDate: string;
}
