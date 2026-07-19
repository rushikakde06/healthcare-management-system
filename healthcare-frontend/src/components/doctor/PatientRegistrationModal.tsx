import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { registerPatient } from '@/api/patientApi';

export interface PatientRegistrationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  doctorId?: string;
}

export const PatientRegistrationModal: React.FC<PatientRegistrationModalProps> = ({ open, onOpenChange, onSuccess, doctorId }) => {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [phone, setPhone] = useState('');
  const [abha, setAbha] = useState('');
  const [password, setPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [consultationRole, setConsultationRole] = useState<'telehealth' | 'offline consultation'>('telehealth');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateEmail = (value: string) => {
    // simple email validation
    return /\S+@\S+\.\S+/.test(value);
  };

  const handleResetForm = () => {
    setName('');
    setEmail('');
    setGender('');
    setPhone('');
    setAbha('');
    setPassword('');
    setDateOfBirth('');
    setAddress('');
    setEmergencyContact('');
  };

  const handleSubmit = async () => {
    // validation
    if (!name.trim()) {
      toast({ title: 'Validation Error', description: 'Patient name is required.', variant: 'destructive' });
      return;
    }
    if (!email.trim() || !validateEmail(email.trim())) {
      toast({ title: 'Validation Error', description: 'A valid email is required.', variant: 'destructive' });
      return;
    }
    if (!gender) {
      toast({ title: 'Validation Error', description: 'Gender is required.', variant: 'destructive' });
      return;
    }
    if (!phone.trim()) {
      toast({ title: 'Validation Error', description: 'Phone number is required.', variant: 'destructive' });
      return;
    }
    if (!password) {
      toast({ title: 'Validation Error', description: 'Password is required.', variant: 'destructive' });
      return;
    }

    // Resolve doctor id from prop, localStorage user, or token
    const resolveDoctorId = (): string | undefined => {
      if (doctorId) return doctorId;
      try {
        const userRaw = localStorage.getItem('user');
        if (userRaw) {
          const parsed = JSON.parse(userRaw);
          if (parsed?.id) return String(parsed.id);
          if (parsed?._id) return String(parsed._id);
        }
      } catch (e) {
        // ignore
      }
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('access_token');
        if (token) {
          const parts = token.split('.');
          if (parts.length >= 2) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (payload?.id) return String(payload.id);
            if (payload?._id) return String(payload._id);
            if (payload?.sub) return String(payload.sub);
            if (payload?.userId) return String(payload.userId);
          }
        }
      } catch (e) {
        // ignore
      }
      return undefined;
    };

    const finalDoctorId = resolveDoctorId();
    if (!finalDoctorId) {
      toast({ title: 'Missing Doctor ID', description: 'Unable to determine your doctor id. Please ensure you are logged in as a doctor.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        name: name.trim(),
        email: email.trim(),
        password,
        mobile: phone.trim(),
        phone: phone.trim(),
        gender,
        abha_id: abha.trim() || undefined,
        date_of_birth: dateOfBirth,
        address: address.trim(),
        emergency_contact: emergencyContact.trim(),
        doctor_id: finalDoctorId,
      };

      const res = await registerPatient(payload);
      console.info('registerPatient response:', res);
      toast({ title: 'Patient Registered', description: 'Patient was registered successfully.' });
      handleResetForm();
      onOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      console.error('Registration error:', err);
      let message = 'Unable to register patient.';
      try {
        const anyErr = err as any;
        if (anyErr?.response) {
          const status = anyErr.response.status;
          const dataMsg = anyErr.response.data?.message || anyErr.response.data || JSON.stringify(anyErr.response.data);
          message = `Server ${status}: ${dataMsg}`;
        } else if (anyErr?.message) {
          message = anyErr.message;
        }
      } catch (e) {
        // ignore
      }
      toast({ title: 'Registration Failed', description: message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden bg-white rounded-[32px] border-0 shadow-2xl">
        <DialogHeader className="p-6 sm:p-8 border-b border-gray-50 bg-gradient-to-b from-white to-gray-50/30">
          <DialogTitle className="text-2xl font-black text-gray-900">Register Patient</DialogTitle>
          <DialogDescription className="text-gray-400 font-medium mt-1">
            Create a new patient profile and associate it with your clinic.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 sm:p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Patient Name <span className="text-rose-500">*</span></label>
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="e.g. Aarav Sharma" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Email Address <span className="text-rose-500">*</span></label>
              <Input 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="e.g. aarav@example.com" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Phone Number <span className="text-rose-500">*</span></label>
              <Input 
                value={phone} 
                onChange={(e) => setPhone(e.target.value)} 
                placeholder="10-digit mobile number" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Gender <span className="text-rose-500">*</span></label>
              <Select onValueChange={(v) => setGender(v as any)} value={gender}>
                <SelectTrigger className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium">
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-gray-100 shadow-xl">
                  <SelectGroup>
                    <SelectLabel className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Gender Options</SelectLabel>
                    <SelectItem value="male" className="font-medium focus:bg-[#22C55E]/10 focus:text-[#22C55E]">Male</SelectItem>
                    <SelectItem value="female" className="font-medium focus:bg-[#22C55E]/10 focus:text-[#22C55E]">Female</SelectItem>
                    <SelectItem value="other" className="font-medium focus:bg-[#22C55E]/10 focus:text-[#22C55E]">Other</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">ABHA ID <span className="text-gray-300 font-semibold normal-case tracking-normal">(Optional)</span></label>
              <Input 
                value={abha} 
                onChange={(e) => setAbha(e.target.value)} 
                placeholder="e.g. 14-XXXX-XXXX-XX" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Account Password <span className="text-rose-500">*</span></label>
              <Input 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                type="password" 
                placeholder="Create a secure password" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Date of Birth <span className="text-gray-300 font-semibold normal-case tracking-normal">(Optional)</span></label>
              <Input 
                type="date"
                value={dateOfBirth} 
                onChange={(e) => setDateOfBirth(e.target.value)} 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Emergency Contact <span className="text-gray-300 font-semibold normal-case tracking-normal">(Optional)</span></label>
              <Input 
                value={emergencyContact} 
                onChange={(e) => setEmergencyContact(e.target.value)} 
                placeholder="Name or phone number" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Home Address <span className="text-gray-300 font-semibold normal-case tracking-normal">(Optional)</span></label>
              <Input 
                value={address} 
                onChange={(e) => setAddress(e.target.value)} 
                placeholder="Full residential address" 
                className="h-12 rounded-xl bg-gray-50 border-gray-100 focus:bg-white focus:border-[#22C55E]/30 focus:ring-4 focus:ring-[#22C55E]/10 transition-all font-medium"
              />
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 border-t border-gray-50 bg-gray-50/30 flex justify-end gap-3 rounded-b-[32px]">
          <Button 
            variant="ghost" 
            onClick={() => {
              handleResetForm();
              onOpenChange(false);
            }} 
            disabled={isSubmitting}
            className="rounded-xl font-bold text-gray-500 hover:text-gray-900 px-6 h-12"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting}
            className="bg-[#22C55E] hover:bg-green-600 text-white rounded-xl px-8 h-12 font-bold shadow-md hover:shadow-lg transition-all"
          >
            {isSubmitting ? 'Registering Profile...' : 'Complete Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PatientRegistrationModal;
