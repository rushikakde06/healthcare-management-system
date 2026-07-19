import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import PrescriptionForm, { PrescriptionFormValues } from '@/components/doctor/PrescriptionForm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import prescriptionApi from '@/api/prescriptionApi';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import apiClient from '@/lib/apiClient';
import { parseFrequencyToCheckboxes } from '@/lib/utils';

const CreatePrescription: React.FC = () => {
  const { consultationId } = useParams<{ consultationId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [prescriptionId, setPrescriptionId] = useState<string | number | null>(null);
  const [patientInfo, setPatientInfo] = useState<any>(null);

  useEffect(() => {
    // optionally fetch appointment/patient info for header card
    if (!consultationId) return;
    apiClient.get(`/consultations/${consultationId}`).then(res => {
      setPatientInfo(res.data?.consultation || res.data || null);
    }).catch(() => {});
  }, [consultationId]);

  const onSubmit = async (data: PrescriptionFormValues) => {
    if (!consultationId) return;
    setIsSubmitting(true);
    try {
      const parsedId = Number(consultationId);
      const payload = {
        consultation_id: isNaN(parsedId) ? 1 : parsedId,
        diagnosis: data.diagnosis,
        medicines: data.medicines.map(m => ({
          name: m.name,
          dose: m.dose || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
          time_of_day: m.time_of_day || '',
          food_timing: m.food_timing || '',
          instructions: m.instructions || '',
          frequency_checkboxes: parseFrequencyToCheckboxes(m),
        })),
        notes: data.notes || '',
      };

      const res = await prescriptionApi.create(payload);
      const createdId = res.data?.prescription_id || res.data?.id || res.data?.prescription?.id;
      if (!createdId) {
        throw new Error('No prescription_id returned from server');
      }

      setPrescriptionId(createdId);
      toast({ title: 'Prescription Created Successfully', description: 'Prescription saved successfully.' });
    } catch (error: any) {
      console.error('Create prescription failed', error);
      toast({ title: 'Error', description: error?.response?.data?.message || 'Failed to create prescription.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Create Prescription</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="p-4 border rounded-md bg-gray-50">
              <div className="font-bold">Patient: {patientInfo?.patient_name || patientInfo?.patient?.name || 'Unknown'}</div>
              <div className="text-sm text-gray-500">Consultation ID: {consultationId}</div>
              <div className="text-sm text-gray-500">Visit Type: {patientInfo?.visit_type || 'Telehealth'}</div>
              <div className="text-sm text-gray-500">Appointment: {patientInfo?.scheduled_at || ''}</div>
            </div>

            {prescriptionId ? (
              <div className="space-y-4">
                <div className="p-6 border rounded-2xl bg-green-50 text-green-900">
                  <h3 className="text-xl font-bold">Prescription Created Successfully</h3>
                  <p className="mt-2 text-sm text-green-800">Your prescription has been created and is ready to download.</p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <Button
                    onClick={async () => {
                      if (!prescriptionId) return;
                      setDownloadLoading(true);
                      try {
                        const res = await apiClient.get(`/prescriptions/download/${prescriptionId}`, { responseType: 'blob' });
                        const blob = new Blob([res.data], { type: 'application/pdf' });
                        const url = window.URL.createObjectURL(blob);
                        
                        const patName = patientInfo?.patient_name || patientInfo?.patient?.name || 'Patient';
                        const cleanPatientName = patName.replace(/[/\\?%*:|"<>\s]/g, '_');
                        const filename = `${cleanPatientName}_Prescription.pdf`;

                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        window.URL.revokeObjectURL(url);
                        toast({ title: 'Download Complete', description: 'Prescription PDF downloaded successfully.' });
                      } catch (error: any) {
                        console.error('Download failed', error);
                        toast({ title: 'Download Failed', description: error?.response?.data?.message || 'Unable to download the prescription PDF.', variant: 'destructive' });
                      } finally {
                        setDownloadLoading(false);
                      }
                    }}
                    disabled={downloadLoading}
                  >
                    {downloadLoading ? 'Downloading...' : 'Download Prescription'}
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/doctor-portal/appointments')}>
                    Back to Appointments
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <PrescriptionForm onSubmit={onSubmit} isSubmitting={isSubmitting} />

                <div className="flex justify-end">
                  <Button variant="ghost" onClick={() => navigate('/doctor-portal/appointments')}>Cancel</Button>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CreatePrescription;
