import { createContext, useContext, useState, ReactNode } from 'react';
import { PatientProfile, InsuranceValidationResult, Claim } from '@/types/insurance';

interface InsuranceContextType {
  patientProfile: PatientProfile | null;
  updatePatientProfile: (profile: PatientProfile) => void;
  validateInsurance: (policyNumber: string) => Promise<InsuranceValidationResult>;
  submitClaim: (appointmentId: string, amount: number) => Promise<Claim>;
  claims: Claim[];
}

const InsuranceContext = createContext<InsuranceContextType | undefined>(undefined);

export const useInsurance = () => {
  const context = useContext(InsuranceContext);
  if (context === undefined) {
    throw new Error('useInsurance must be used within an InsuranceProvider');
  }
  return context;
};

interface InsuranceProviderProps {
  children: ReactNode;
}

export const InsuranceProvider = ({ children }: InsuranceProviderProps) => {
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);

  const updatePatientProfile = (profile: PatientProfile) => {
    setPatientProfile(profile);
  };

  const validateInsurance = async (policyNumber: string): Promise<InsuranceValidationResult> => {
    // Mock insurance validation
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Simulate validation logic
    const isValid = policyNumber.length > 5 && !policyNumber.includes('INVALID');
    
    if (!isValid) {
      return {
        isValid: false,
        coverage: 0,
        copay: 0,
        deductible: 0,
        deductibleMet: 0,
        message: 'Insurance policy not found or expired. Please verify your policy number or contact your insurance provider.',
        eligibilityDate: new Date().toISOString()
      };
    }

    return {
      isValid: true,
      coverage: 80,
      copay: 25,
      deductible: 1500,
      deductibleMet: 750,
      message: 'Insurance verified successfully. Your coverage is active.',
      eligibilityDate: new Date().toISOString()
    };
  };

  const submitClaim = async (appointmentId: string, amount: number): Promise<Claim> => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const newClaim: Claim = {
      id: `CLM-${Date.now()}`,
      patientId: patientProfile?.id || 'patient_1',
      appointmentId,
      providerId: 'HP-HEALTH-001',
      amount,
      status: 'processing',
      submittedDate: new Date().toISOString(),
      claimNumber: `CLM${Date.now().toString().slice(-8)}`
    };

    setClaims(prev => [...prev, newClaim]);
    return newClaim;
  };

  return (
    <InsuranceContext.Provider value={{ 
      patientProfile, 
      updatePatientProfile, 
      validateInsurance,
      submitClaim,
      claims
    }}>
      {children}
    </InsuranceContext.Provider>
  );
};
