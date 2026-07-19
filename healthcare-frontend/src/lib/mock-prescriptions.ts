import { Prescription } from "@/types/prescription";

export const mockPrescriptions: Prescription[] = [
  {
    id: "rx-001",
    diagnosis: "Acute Tonsillitis Treatment",
    doctorName: "Dr. Emily Carter",
    doctorSpecialty: "General Physician",
    date: "2026-05-16T10:30:00Z",
    status: "Active",
    medicines: [
      {
        id: "m-001",
        name: "Amoxicillin 500mg",
        dosage: "1 Tablet",
        frequency: "Twice a day",
        duration: "7 days",
        instructions: "Take after meals"
      },
      {
        id: "m-002",
        name: "Ibuprofen 400mg",
        dosage: "1 Tablet",
        frequency: "As needed for pain",
        duration: "3 days",
        instructions: "Do not exceed 3 tablets in 24 hours"
      }
    ],
    notes: "Rest and drink plenty of fluids. Gargle with warm salt water."
  },
  {
    id: "rx-002",
    diagnosis: "Migraine Management",
    doctorName: "Dr. Sarah Wilson",
    doctorSpecialty: "Neurologist",
    date: "2026-05-02T11:00:00Z",
    status: "Active",
    medicines: [
      {
        id: "m-003",
        name: "Sumatriptan 50mg",
        dosage: "1 Tablet",
        frequency: "At onset of migraine",
        duration: "As needed",
        instructions: "Take early in the attack"
      }
    ]
  },
  {
    id: "rx-003",
    diagnosis: "Acne Treatment",
    doctorName: "Dr. Michael Brown",
    doctorSpecialty: "Dermatologist",
    date: "2026-04-20T09:15:00Z",
    status: "Completed",
    medicines: [
      {
        id: "m-004",
        name: "Doxycycline 100mg",
        dosage: "1 Capsule",
        frequency: "Once a day",
        duration: "30 days",
        instructions: "Take with a full glass of water, remain upright for 30 mins"
      },
      {
        id: "m-005",
        name: "Adapalene Gel 0.1%",
        dosage: "Pea-sized amount",
        frequency: "Every night",
        duration: "Ongoing",
        instructions: "Apply to entire face after washing"
      }
    ]
  },
  {
    id: "rx-004",
    diagnosis: "Vitamin D Deficiency",
    doctorName: "Dr. Emily Carter",
    doctorSpecialty: "General Physician",
    date: "2026-04-10T16:30:00Z",
    status: "Expired",
    medicines: [
      {
        id: "m-006",
        name: "Cholecalciferol 60,000 IU",
        dosage: "1 Capsule",
        frequency: "Once a week",
        duration: "8 weeks",
        instructions: "Take with milk or fatty meal"
      }
    ]
  },
  {
    id: "rx-005",
    diagnosis: "Allergic Rhinitis",
    doctorName: "Dr. Michael Brown", // Assuming he also does some general stuff or ENT in this mock, based on image "ENT Specialist"
    doctorSpecialty: "ENT Specialist",
    date: "2026-03-25T14:30:00Z",
    status: "Completed",
    medicines: [
      {
        id: "m-007",
        name: "Levocetirizine 5mg",
        dosage: "1 Tablet",
        frequency: "Once a day",
        duration: "10 days",
        instructions: "Take at night to avoid drowsiness"
      },
      {
        id: "m-008",
        name: "Fluticasone Nasal Spray",
        dosage: "2 Sprays per nostril",
        frequency: "Once a day",
        duration: "30 days",
        instructions: "Shake well before use"
      }
    ]
  }
];

// Mock API functions
export const fetchPrescriptions = async (): Promise<Prescription[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(mockPrescriptions);
    }, 600);
  });
};

export const fetchPrescriptionById = async (id: string): Promise<Prescription | undefined> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(mockPrescriptions.find(p => p.id === id));
    }, 400);
  });
};

export const uploadPrescription = async (file: File): Promise<{ success: boolean; message: string }> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true, message: "Prescription uploaded successfully." });
    }, 1500);
  });
};
