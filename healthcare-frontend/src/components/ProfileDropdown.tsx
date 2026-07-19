import React, { useState, useEffect, useRef } from 'react';
import { User, Mail, Calendar, Phone, Edit2, X, Check, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import apiClient from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';

interface ProfileData {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  createdAt?: string;
}

interface ProfileDropdownProps {
  onClose: () => void;
  onProfileUpdate?: (name: string, email: string) => void;
}

const ProfileDropdown: React.FC<ProfileDropdownProps> = ({ onClose, onProfileUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
  });
  const [error, setError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchProfile();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const fetchProfile = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/profile');
      const profileData = response.data.profile || response.data;
      setProfile(profileData);
      if (onProfileUpdate && profileData.name) {
        onProfileUpdate(profileData.name, profileData.email);
      }
      setEditForm({
        name: profileData.name || '',
        email: profileData.email || '',
        phone: profileData.phone || '',
      });
    } catch (err: any) {
      console.error('Failed to fetch profile', err);
      setError('Failed to load profile information');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const response = await apiClient.put('/profile', editForm);
      const updatedProfile = response.data.profile || response.data;
      setProfile(updatedProfile);
      if (onProfileUpdate) {
        onProfileUpdate(updatedProfile.name, updatedProfile.email);
      }
      setIsEditing(false);
      toast({
        title: "Profile Updated",
        description: "Your profile changes have been saved successfully.",
      });
    } catch (err: any) {
      console.error('Failed to update profile', err);
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(date);
    } catch (e) {
      return dateString;
    }
  };

  if (isLoading) {
    return (
      <div ref={dropdownRef} className="absolute right-0 mt-2 w-80 z-50 animate-in fade-in zoom-in duration-200">
        <Card className="shadow-xl border border-gray-100 overflow-hidden">
          <CardContent className="p-8 flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 text-primary animate-spin mb-2" />
            <p className="text-sm text-muted-foreground">Loading profile...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !isEditing) {
    return null;
  }

  return (
    <div ref={dropdownRef} className="absolute right-0 mt-2 w-80 z-50 animate-in fade-in zoom-in duration-200">
      <Card className="shadow-xl border border-gray-100 overflow-hidden">
        <CardHeader className="pb-4 bg-gray-50/50">
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg font-bold">My Profile</CardTitle>
            {!isEditing && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => setIsEditing(true)}
              >
                <Edit2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isEditing ? (
            <div className="p-6 space-y-4">
              {error && <p className="text-xs text-red-500 bg-red-50 p-2 rounded">{error}</p>}
              <div className="space-y-2">
                <Label htmlFor="edit-name" className="text-xs font-bold uppercase tracking-wider text-gray-500">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="edit-name"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="pl-9"
                    placeholder="Enter full name"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-email" className="text-xs font-bold uppercase tracking-wider text-gray-500">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="edit-email"
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="pl-9"
                    placeholder="Enter email"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-phone" className="text-xs font-bold uppercase tracking-wider text-gray-500">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="edit-phone"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="pl-9"
                    placeholder="Enter phone number"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  className="flex-1 bg-success hover:bg-success/90"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
                  Save
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setIsEditing(false);
                    setError(null);
                    setEditForm({
                      name: profile?.name || '',
                      email: profile?.email || '',
                      phone: profile?.phone || '',
                    });
                  }}
                  disabled={isSaving}
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-full bg-primary flex items-center justify-center text-white text-xl font-bold shadow-md uppercase">
                    {profile?.name ? profile.name.split(' ').map(n => n[0]).join('').slice(0, 2) : 'U'}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">{profile?.name}</h3>
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {profile?.email}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {profile?.phone && (
                    <div className="flex items-center gap-3 text-sm text-gray-600">
                      <div className="bg-gray-100 p-2 rounded-lg text-gray-500">
                        <Phone className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-gray-400">Phone</p>
                        <p className="font-medium">{profile.phone}</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="bg-gray-100 p-2 rounded-lg text-gray-500">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-gray-400">Joined On</p>
                      <p className="font-medium">{formatDate(profile?.createdAt)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfileDropdown;
