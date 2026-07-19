import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import PrescriptionForm, { PrescriptionFormValues } from '@/components/doctor/PrescriptionForm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import prescriptionApi from '@/api/prescriptionApi';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { parseFrequencyToCheckboxes, deriveTimeOfDay, deriveFoodTiming } from '@/lib/utils';

const EditPrescription: React.FC = () => {
  const { prescriptionId } = useParams<{ prescriptionId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [initialData, setInitialData] = useState<PrescriptionFormValues | null>(null);

  useEffect(() => {
    if (!prescriptionId) return;
    prescriptionApi.getById(prescriptionId).then(res => {
      const data = res.data?.prescription || res.data;
      if (data) {
        setInitialData({
          diagnosis: data.diagnosis || data.reason || '',
          medicines: Array.isArray(data.medicines) 
            ? data.medicines.map((m: any) => {
                const cb = parseFrequencyToCheckboxes(m);
                return {
                  name: m.name || '', 
                  dose: m.dose || '', 
                  frequency: m.frequency || '', 
                  duration: m.duration || '',
                  time_of_day: m.time_of_day || deriveTimeOfDay(cb),
                  food_timing: m.food_timing || deriveFoodTiming(cb),
                  instructions: m.instructions || '',
                  frequency_checkboxes: cb,
                };
              }) 
            : [],
          notes: data.notes || '',
        });
      }
    }).catch((e) => {
      console.error('Failed to load prescription', e);
      toast({ title: 'Error', description: 'Could not load prescription', variant: 'destructive' });
    });
  }, [prescriptionId, toast]);

  const onSubmit = async (data: PrescriptionFormValues) => {
    if (!prescriptionId) return;
    setIsSubmitting(true);
    try {
      const payload = {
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
      await prescriptionApi.update(prescriptionId, payload);
      toast({ title: 'Updated', description: 'Prescription updated successfully.' });
      navigate('/doctor-portal/appointments');
    } catch (error: any) {
      console.error('Update failed', error);
      toast({ title: 'Error', description: error?.response?.data?.message || 'Failed to update prescription.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Edit Prescription</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {initialData ? (
              <PrescriptionForm defaultValues={initialData} onSubmit={onSubmit} isSubmitting={isSubmitting} />
            ) : (
              <div>Loading prescription...</div>
            )}

            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => navigate('/doctor-portal/appointments')}>Back</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default EditPrescription;
