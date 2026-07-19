import React from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type Medicine = {
  name: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  time_of_day?: string;
  food_timing?: string;
  instructions?: string;
  frequency_checkboxes?: any;
};

export type PrescriptionFormValues = {
  diagnosis: string;
  investigations?: string;
  medicines: Medicine[];
  notes?: string;
};

interface Props {
  defaultValues?: PrescriptionFormValues;
  onSubmit: (data: PrescriptionFormValues) => Promise<void> | void;
  isSubmitting?: boolean;
}

const PrescriptionForm: React.FC<Props> = ({ defaultValues, onSubmit, isSubmitting }) => {
  const { control, register, handleSubmit } = useForm<PrescriptionFormValues>({
    defaultValues: defaultValues || { 
      diagnosis: '', 
      medicines: [{ name: '', dose: '', frequency: '', duration: '', time_of_day: '', food_timing: '', instructions: '' }], 
      notes: '' 
    }
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'medicines' });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 text-left">
      <div>
        <Label className="font-bold">Diagnosis</Label>
        <textarea {...register('diagnosis', { required: true })} className="mt-2 w-full border rounded-md p-2 bg-white" rows={4} />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label className="font-bold">Medicines</Label>
          <Button type="button" variant="secondary" onClick={() => append({ name: '', dose: '', frequency: '', duration: '', time_of_day: '', food_timing: '', instructions: '' })}>
            Add Medicine
          </Button>
        </div>

        <div className="space-y-4 mt-3">
          {fields.map((field, idx) => (
            <div key={field.id} className="p-4 border rounded-xl bg-slate-50/50 space-y-4 relative">
              <div className="flex justify-between items-center pb-2 border-b border-gray-150">
                <span className="text-xs font-bold text-gray-500">Medicine #{idx + 1}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => remove(idx)} className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 rounded-lg px-2 text-xs font-bold">
                  Remove
                </Button>
              </div>

              {/* Row 1: Name, Dose, Frequency, Duration */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Name *</Label>
                  <Input {...register(`medicines.${idx}.name` as const, { required: true })} className="bg-white mt-1" placeholder="e.g. Paracetamol" />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Dose</Label>
                  <Input {...register(`medicines.${idx}.dose` as const)} className="bg-white mt-1" placeholder="e.g. 500mg" />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Frequency</Label>
                  <Input {...register(`medicines.${idx}.frequency` as const)} className="bg-white mt-1" placeholder="e.g. 1-0-1" />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Duration</Label>
                  <Input {...register(`medicines.${idx}.duration` as const)} className="bg-white mt-1" placeholder="e.g. 5 days" />
                </div>
              </div>

              {/* Row 2: Time of Day, Food Timing, Instructions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Time of Day</Label>
                  <Input {...register(`medicines.${idx}.time_of_day` as const)} className="bg-white mt-1" placeholder="e.g. Morning, Night" />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Food Timing</Label>
                  <Input {...register(`medicines.${idx}.food_timing` as const)} className="bg-white mt-1" placeholder="e.g. After Food" />
                </div>
                <div>
                  <Label className="text-[11px] font-semibold text-gray-500">Instructions</Label>
                  <Input {...register(`medicines.${idx}.instructions` as const)} className="bg-white mt-1" placeholder="e.g. Take with warm water" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label className="font-bold">Additional Notes</Label>
        <textarea {...register('notes')} className="mt-2 w-full border rounded-md p-2 bg-white" rows={3} />
      </div>

      <div className="flex items-center gap-3 justify-end">
        <Button type="submit" disabled={isSubmitting} className="bg-[#22C55E] text-white">
          {isSubmitting ? 'Saving...' : 'Save Prescription'}
        </Button>
      </div>
    </form>
  );
};

export default PrescriptionForm;
