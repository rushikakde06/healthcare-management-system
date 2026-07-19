import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  User,
  Mail,
  Phone,
  Award,
  MapPin,
  Edit2,
  Globe,
  Building,
  Loader2,
  CheckCircle,
  ShieldCheck,
  Paintbrush
} from 'lucide-react';
import apiClient from '@/lib/apiClient';

interface DoctorProfileData {
  user_id: number;
  doctor_name: string;
  clinic_name: string;
  clinic_address: string;
  accreditation: string;
  phone: string;
  website: string;
  email: string;
  brand_color: string;
  logo_url: string | null;
  signature_url: string | null;
  credentials: string;
  designation: string;
  profile_complete: boolean;
}

const DoctorProfile: React.FC = () => {
  const { toast } = useToast();

  const getImageUrl = (url: string | null) => {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    if (url.startsWith('/healthportal')) {
      return `https://gosol-adi-data-2026.s3.ap-southeast-2.amazonaws.com${url}`;
    }
    // Fallback if the image is hosted on the API server directly
    return `${import.meta.env.VITE_API_BACKEND_URL || ''}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  const [profile, setProfile] = useState<DoctorProfileData>({
    user_id: 0,
    doctor_name: "",
    clinic_name: "",
    clinic_address: "",
    accreditation: "",
    phone: "",
    website: "",
    email: "",
    brand_color: "#2E86DE",
    logo_url: null,
    signature_url: null,
    credentials: "",
    designation: "",
    profile_complete: false
  });

  const [editForm, setEditForm] = useState({
    clinic_name: "",
    clinic_address: "",
    accreditation: "",
    credentials: "",
    designation: "",
    phone: "",
    website: "",
    email: "",
    brand_color: "#2E86DE"
  });

  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingSignature, setIsUploadingSignature] = useState(false);
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const response = await apiClient.get('/doctor/profile');
        if (response.data) {
          const data = response.data;
          setProfile(data);
          setEditForm({
            clinic_name: data.clinic_name || "",
            clinic_address: data.clinic_address || "",
            accreditation: data.accreditation || "",
            credentials: data.credentials || "",
            designation: data.designation || "",
            phone: data.phone || "",
            website: data.website || "",
            email: data.email || "",
            brand_color: data.brand_color || "#2E86DE"
          });
        }
      } catch (err) {
        console.error("Failed to fetch doctor profile:", err);
        toast({
          title: "Error",
          description: "Failed to load doctor profile.",
          variant: "destructive"
        });
        setProfile(null);
        setEditForm({
          clinic_name: "",
          clinic_address: "",
          accreditation: "",
          credentials: "",
          designation: "",
          phone: "",
          website: "",
          email: "",
          brand_color: "#4f46e5"
        });
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [toast]);

  const handleEditToggle = () => {
    if (!isEditing) {
      setEditForm({
        clinic_name: profile.clinic_name || "",
        clinic_address: profile.clinic_address || "",
        accreditation: profile.accreditation || "",
        credentials: profile.credentials || "",
        designation: profile.designation || "",
        phone: profile.phone || "",
        website: profile.website || "",
        email: profile.email || "",
        brand_color: profile.brand_color || "#2E86DE"
      });
    }
    setIsEditing(!isEditing);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await apiClient.put('/doctor/profile', editForm);
      if (response.data && response.data.success) {
        const updatedProfile = response.data.profile;
        setProfile(prev => ({
          ...prev,
          ...updatedProfile
        }));
        setIsEditing(false);
        toast({
          title: "Profile Updated",
          description: response.data.message || "Your profile has been successfully updated.",
        });
      }
    } catch (err: any) {
      console.error("Failed to update doctor profile:", err);
      toast({
        title: "Error Updating Profile",
        description: err.response?.data?.message || "Failed to save profile changes.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (type: 'logo' | 'signature', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    const isLogo = type === 'logo';
    const endpoint = isLogo ? '/doctor/upload-logo' : '/doctor/upload-signature';
    
    isLogo ? setIsUploadingLogo(true) : setIsUploadingSignature(true);

    try {
      const response = await apiClient.post(endpoint, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data && response.data.success) {
        const url = isLogo ? response.data.logo_url : response.data.signature_url;
        setProfile(prev => ({
          ...prev,
          [isLogo ? 'logo_url' : 'signature_url']: url
        }));
        toast({
          title: "Upload Successful",
          description: response.data.message || `${isLogo ? 'Logo' : 'Signature'} updated successfully.`,
        });
      }
    } catch (err: any) {
      console.error(`Failed to upload ${type}:`, err);
      toast({
        title: "Upload Failed",
        description: err.response?.data?.message || `Failed to upload ${type}.`,
        variant: "destructive"
      });
    } finally {
      isLogo ? setIsUploadingLogo(false) : setIsUploadingSignature(false);
      // Reset input so the same file can be uploaded again if needed
      if (e.target) e.target.value = '';
    }
  };

  const doctorInitials = profile.doctor_name
    ? profile.doctor_name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
    : 'DR';

  const renderProfileField = (icon: React.ReactNode, label: string, value: string) => {
    const brandBgColor = profile.brand_color ? `${profile.brand_color}10` : undefined;
    const brandBorderColor = profile.brand_color ? `${profile.brand_color}20` : undefined;

    return (
      <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/60 hover:bg-white transition-all duration-300 border border-gray-100/80 shadow-sm hover:shadow-md">
        <div 
          className="p-3 rounded-xl border shadow-inner transition-colors duration-500"
          style={{ 
            color: profile.brand_color,
            backgroundColor: brandBgColor,
            borderColor: brandBorderColor
          }}
        >
          {icon}
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">{label}</span>
          <span className={`text-sm font-bold block ${value ? 'text-gray-800' : 'text-gray-400 italic'}`}>
            {value || "Not Provided"}
          </span>
        </div>
      </div>
    );
  };

  const renderEditField = (label: string, fieldName: keyof typeof editForm, type = "text") => {
    if (fieldName === "clinic_address") {
      return (
        <div className="space-y-2 col-span-1 sm:col-span-2">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">{label}</label>
          <textarea
            value={editForm[fieldName]}
            onChange={(e) => setEditForm(prev => ({ ...prev, [fieldName]: e.target.value }))}
            className="w-full p-3 rounded-xl bg-white border border-gray-200 font-bold focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-offset-0 min-h-[80px]"
            placeholder={`Enter ${label.toLowerCase()}`}
          />
        </div>
      );
    }

    if (fieldName === "brand_color") {
      return (
        <div className="space-y-2">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">{label}</label>
          <div className="flex gap-2">
            <Input
              type="color"
              value={editForm[fieldName]}
              onChange={(e) => setEditForm(prev => ({ ...prev, [fieldName]: e.target.value }))}
              className="w-12 h-12 p-1 rounded-xl bg-white border border-gray-200 cursor-pointer shrink-0"
            />
            <Input
              type="text"
              value={editForm[fieldName]}
              onChange={(e) => setEditForm(prev => ({ ...prev, [fieldName]: e.target.value }))}
              className="h-12 rounded-xl bg-white border border-gray-200 font-bold focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-offset-0"
              placeholder="#2E86DE"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">{label}</label>
        <Input
          type={type}
          value={editForm[fieldName]}
          onChange={(e) => setEditForm(prev => ({ ...prev, [fieldName]: e.target.value }))}
          className="h-12 rounded-xl bg-white border border-gray-200 font-bold focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-offset-0"
          placeholder={`Enter ${label.toLowerCase()}`}
        />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#10B981]" />
        <p className="text-sm font-bold text-gray-500">Loading doctor profile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-20 animate-in fade-in duration-700">
      
      {/* Top Banner and Profile Card */}
      <div className="bg-white rounded-[32px] shadow-sm border border-gray-100/80 overflow-hidden hover:shadow-md transition-all duration-300">
        {/* Banner with background color set to doctor's brand color */}
        <div 
          className="h-28 relative transition-colors duration-500"
          style={{ backgroundColor: profile.brand_color }}
        ></div>

        {/* Profile Info Overlay section */}
        <div className="px-6 md:px-8 pb-6 relative flex flex-col md:flex-row md:items-end gap-6 -mt-12">
          
          {/* Avatar with thick white border */}
          <div className="relative z-10 shrink-0 self-center md:self-start">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-white p-1.5 shadow-lg flex items-center justify-center">
              {profile.logo_url ? (
                <img 
                  src={getImageUrl(profile.logo_url)} 
                  alt="Clinic Logo" 
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-[#ECFDF5] flex items-center justify-center text-[#059669] text-2xl md:text-3xl font-extrabold">
                  {doctorInitials}
                </div>
              )}
            </div>
          </div>

          {/* Details layout: Name, Designation and Action button */}
          <div className="flex-1 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full pt-2 md:pt-4">
            
            {/* Name and Designation details */}
            <div className="space-y-1.5 text-center md:text-left">
              <div className="flex flex-col md:flex-row md:items-center justify-center md:justify-start gap-2">
                <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight leading-none">
                  {profile.doctor_name}
                </h2>
                {profile.profile_complete && (
                  <span className="inline-flex items-center gap-1 bg-[#ECFDF5] text-[#059669] text-xs px-3 py-1 rounded-full font-bold border border-[#A7F3D0] w-fit mx-auto md:mx-0 shadow-sm">
                    <ShieldCheck size={14} className="text-[#059669]" />
                    Profile Complete
                  </span>
                )}
              </div>
              
              <p className="text-gray-500 font-bold text-sm md:text-base flex items-center justify-center md:justify-start gap-2">
                <Award size={16} className="text-[#059669]" style={{ color: profile.brand_color }} />
                {profile.designation || "Physician"} • {profile.credentials}
              </p>
            </div>

            {/* Quick Action Button - Rounded Capsule styled */}
            <div className="shrink-0 self-center md:self-end pb-1">
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    onClick={handleEditToggle}
                    className="rounded-full font-bold px-5 py-2 border-gray-200 text-gray-600 hover:bg-gray-50 h-10"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSave} 
                    disabled={isSaving}
                    className="text-white rounded-full font-bold px-6 py-2 flex items-center gap-2 h-10 shadow-md"
                    style={{ backgroundColor: profile.brand_color }}
                  >
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              ) : (
                <Button 
                  onClick={handleEditToggle}
                  className="text-white rounded-full font-bold px-6 py-2 flex items-center gap-2 h-10 shadow-md hover:shadow-lg transition-all duration-300"
                  style={{ backgroundColor: profile.brand_color }}
                >
                  <Edit2 size={16} />
                  Edit Profile
                </Button>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: General Profile Form / Info */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="rounded-3xl border-gray-100 shadow-sm bg-gradient-to-b from-white to-gray-50/30 overflow-hidden">
            <CardHeader className="p-6 md:p-8 pb-4">
              <CardTitle className="text-xl font-black text-gray-800 flex items-center gap-3">
                <Building className="text-emerald-600" style={{ color: profile.brand_color }} />
                Profile Information
              </CardTitle>
              <CardDescription className="font-semibold text-gray-400">
                Verify and update your medical registration, credentials, and clinic information
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 md:p-8 pt-0">
              {isEditing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-left">
                  {renderEditField("Clinic Name", "clinic_name")}
                  {renderEditField("Designation", "designation")}
                  {renderEditField("Credentials", "credentials")}
                  {renderEditField("Accreditation", "accreditation")}
                  {renderEditField("Phone Number", "phone")}
                  {renderEditField("Website", "website")}
                  {renderEditField("Email Address", "email")}
                  {renderEditField("Brand Color", "brand_color")}
                  {renderEditField("Clinic Address", "clinic_address")}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
                  {renderProfileField(<Building size={18} />, "Clinic Name", profile.clinic_name)}
                  {renderProfileField(<User size={18} />, "Designation", profile.designation)}
                  {renderProfileField(<Award size={18} />, "Credentials", profile.credentials)}
                  {renderProfileField(<CheckCircle size={18} />, "Accreditation", profile.accreditation)}
                  {renderProfileField(<Phone size={18} />, "Phone Number", profile.phone)}
                  {renderProfileField(<Globe size={18} />, "Website", profile.website)}
                  {renderProfileField(<Mail size={18} />, "Email Address", profile.email)}
                  
                  <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/60 hover:bg-white transition-all duration-300 border border-gray-100/80 shadow-sm hover:shadow-md">
                    <div 
                      className="p-3 rounded-xl border shadow-inner transition-colors duration-500"
                      style={{ 
                        color: profile.brand_color,
                        backgroundColor: profile.brand_color ? `${profile.brand_color}10` : undefined,
                        borderColor: profile.brand_color ? `${profile.brand_color}20` : undefined
                      }}
                    >
                      <Paintbrush size={18} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Brand Color</span>
                      <div className="flex items-center gap-2 pt-0.5">
                        <span 
                          className="w-4 h-4 rounded-full border border-gray-200"
                          style={{ backgroundColor: profile.brand_color }}
                        ></span>
                        <span className="text-sm font-bold text-gray-800">{profile.brand_color}</span>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2 flex items-start gap-4 p-4 rounded-2xl bg-white/60 hover:bg-white transition-all duration-300 border border-gray-100/80 shadow-sm hover:shadow-md">
                    <div 
                      className="p-3 rounded-xl border shadow-inner transition-colors duration-500"
                      style={{ 
                        color: profile.brand_color,
                        backgroundColor: profile.brand_color ? `${profile.brand_color}10` : undefined,
                        borderColor: profile.brand_color ? `${profile.brand_color}20` : undefined
                      }}
                    >
                      <MapPin size={18} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Clinic Address</span>
                      <span className="text-sm font-bold text-gray-800 block text-left">
                        {profile.clinic_address || "Not Provided"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Branding Assets (Logo & Signature) */}
        <div className="space-y-8 text-left">
          
          {/* Logo Card */}
          <Card className="rounded-3xl border-gray-100 shadow-sm bg-white overflow-hidden relative">
            <CardHeader className="p-6 bg-gradient-to-b from-gray-50/50 to-white border-b border-gray-100/50 flex flex-row items-center justify-between">
              <CardTitle className="text-base font-black text-gray-800 flex items-center gap-3 m-0">
                <Building size={18} className="text-emerald-600" style={{ color: profile.brand_color }} />
                Clinic Logo
              </CardTitle>
              <input 
                type="file" 
                ref={logoInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={(e) => handleFileUpload('logo', e)} 
              />
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => logoInputRef.current?.click()}
                disabled={isUploadingLogo}
                className="rounded-full h-8 px-4 text-xs font-bold bg-white"
              >
                {isUploadingLogo ? <Loader2 className="animate-spin mr-2 h-3 w-3" /> : <Edit2 className="mr-2 h-3 w-3" />}
                {profile.logo_url ? 'Change' : 'Upload'}
              </Button>
            </CardHeader>
            <CardContent className="p-6 flex flex-col items-center justify-center">
              {profile.logo_url ? (
                <div className="relative group overflow-hidden rounded-2xl border border-gray-100 p-2 bg-slate-50/50 flex items-center justify-center w-full aspect-video">
                  <img 
                    src={getImageUrl(profile.logo_url)} 
                    alt="Clinic Logo Asset" 
                    className="max-h-full max-w-full object-contain rounded-xl"
                  />
                  {isUploadingLogo && (
                    <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10">
                      <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full aspect-video rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center p-4 text-center relative overflow-hidden">
                  <Building className="h-10 w-10 text-gray-300 mb-2" />
                  <p className="text-xs font-bold text-gray-400">No logo uploaded yet</p>
                  {isUploadingLogo && (
                    <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10">
                      <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Signature Card */}
          <Card className="rounded-3xl border-gray-100 shadow-sm bg-white overflow-hidden relative">
            <CardHeader className="p-6 bg-gradient-to-b from-gray-50/50 to-white border-b border-gray-100/50 flex flex-row items-center justify-between">
              <CardTitle className="text-base font-black text-gray-800 flex items-center gap-3 m-0">
                <Award size={18} className="text-emerald-600" style={{ color: profile.brand_color }} />
                Doctor Signature
              </CardTitle>
              <input 
                type="file" 
                ref={signatureInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={(e) => handleFileUpload('signature', e)} 
              />
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => signatureInputRef.current?.click()}
                disabled={isUploadingSignature}
                className="rounded-full h-8 px-4 text-xs font-bold bg-white"
              >
                {isUploadingSignature ? <Loader2 className="animate-spin mr-2 h-3 w-3" /> : <Edit2 className="mr-2 h-3 w-3" />}
                {profile.signature_url ? 'Change' : 'Upload'}
              </Button>
            </CardHeader>
            <CardContent className="p-6 flex flex-col items-center justify-center">
              {profile.signature_url ? (
                <div className="relative group overflow-hidden rounded-2xl border border-gray-100 p-2 bg-slate-50/50 flex items-center justify-center w-full aspect-video">
                  <img 
                    src={getImageUrl(profile.signature_url)} 
                    alt="Doctor Signature Asset" 
                    className="max-h-full max-w-full object-contain rounded-xl"
                  />
                  {isUploadingSignature && (
                    <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10">
                      <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full aspect-video rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center p-4 text-center relative overflow-hidden">
                  <Edit2 className="h-10 w-10 text-gray-300 mb-2" />
                  <p className="text-xs font-bold text-gray-400">No signature uploaded yet</p>
                  {isUploadingSignature && (
                    <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center z-10">
                      <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

        </div>

      </div>
    </div>
  );
};

export default DoctorProfile;
