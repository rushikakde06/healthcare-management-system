import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Shield, CheckCircle, XCircle, Loader2, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useInsurance } from '@/contexts/InsuranceContext';
import { InsuranceProvider } from '@/types/insurance';

export const InsuranceForm = () => {
  const { toast } = useToast();
  const { patientProfile, updatePatientProfile, validateInsurance } = useInsurance();
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  
  const [personalInfo, setPersonalInfo] = useState({
    firstName: patientProfile?.firstName || '',
    lastName: patientProfile?.lastName || '',
    dateOfBirth: patientProfile?.dateOfBirth || '',
    phone: patientProfile?.phone || '',
    street: patientProfile?.address?.street || '',
    city: patientProfile?.address?.city || '',
    state: patientProfile?.address?.state || '',
    zipCode: patientProfile?.address?.zipCode || ''
  });
  
  const [formData, setFormData] = useState<InsuranceProvider>({
    id: `INS-${Date.now()}`,
    name: patientProfile?.insurance?.name || '',
    policyNumber: patientProfile?.insurance?.policyNumber || '',
    groupNumber: patientProfile?.insurance?.groupNumber || '',
    startDate: patientProfile?.insurance?.startDate || '',
    endDate: patientProfile?.insurance?.endDate || '',
    status: patientProfile?.insurance?.status || 'pending',
    coverageType: patientProfile?.insurance?.coverageType || 'PPO'
  });

  const savePersonalInfo = () => {
    if (!personalInfo.firstName || !personalInfo.lastName || !personalInfo.dateOfBirth || !personalInfo.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required personal information fields",
        variant: "destructive"
      });
      return;
    }

    const updatedProfile = {
      ...patientProfile!,
      firstName: personalInfo.firstName,
      lastName: personalInfo.lastName,
      dateOfBirth: personalInfo.dateOfBirth,
      phone: personalInfo.phone,
      address: {
        street: personalInfo.street,
        city: personalInfo.city,
        state: personalInfo.state,
        zipCode: personalInfo.zipCode
      }
    };
    
    updatePatientProfile(updatedProfile);
    
    toast({
      title: "Profile Updated",
      description: "Your personal information has been saved",
    });
  };

  const handleValidate = async () => {
    if (!formData.name || !formData.policyNumber || !formData.groupNumber) {
      toast({
        title: "Missing Information",
        description: "Please fill in insurance provider, policy number, and group number",
        variant: "destructive"
      });
      return;
    }

    setIsValidating(true);
    try {
      const result = await validateInsurance(formData.policyNumber);
      setValidationResult(result);
      
      if (result.isValid) {
        const updatedInsurance = { ...formData, status: 'active' as const };
        const updatedProfile = {
          ...patientProfile!,
          insurance: updatedInsurance
        };
        updatePatientProfile(updatedProfile);
        setFormData(updatedInsurance); // Update local state to reflect active status
        
        toast({
          title: "Insurance Verified",
          description: result.message,
        });
      } else {
        const failedInsurance = { ...formData, status: 'pending' as const };
        setFormData(failedInsurance);
        toast({
          title: "Verification Failed",
          description: result.message,
          variant: "destructive"
        });
      }
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Personal Information Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Personal Information
          </CardTitle>
          <CardDescription>
            Complete your profile information
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                placeholder="Enter first name"
                value={personalInfo.firstName}
                onChange={(e) => setPersonalInfo({ ...personalInfo, firstName: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                placeholder="Enter last name"
                value={personalInfo.lastName}
                onChange={(e) => setPersonalInfo({ ...personalInfo, lastName: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">Date of Birth *</Label>
              <Input
                id="dateOfBirth"
                type="date"
                value={personalInfo.dateOfBirth}
                onChange={(e) => setPersonalInfo({ ...personalInfo, dateOfBirth: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number *</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="Enter phone number"
                value={personalInfo.phone}
                onChange={(e) => setPersonalInfo({ ...personalInfo, phone: e.target.value })}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="street">Street Address *</Label>
              <Input
                id="street"
                placeholder="Enter street address"
                value={personalInfo.street}
                onChange={(e) => setPersonalInfo({ ...personalInfo, street: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">City *</Label>
              <Input
                id="city"
                placeholder="Enter city"
                value={personalInfo.city}
                onChange={(e) => setPersonalInfo({ ...personalInfo, city: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="state">State *</Label>
              <Input
                id="state"
                placeholder="Enter state"
                value={personalInfo.state}
                onChange={(e) => setPersonalInfo({ ...personalInfo, state: e.target.value })}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="zipCode">Zip Code *</Label>
              <Input
                id="zipCode"
                placeholder="Enter zip code"
                value={personalInfo.zipCode}
                onChange={(e) => setPersonalInfo({ ...personalInfo, zipCode: e.target.value })}
              />
            </div>
          </div>

          <Button onClick={savePersonalInfo} className="w-full">
            Save Personal Information
          </Button>
        </CardContent>
      </Card>

      {/* Insurance Information Card */}
      <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Insurance Information
        </CardTitle>
        <CardDescription>
          Enter your insurance details for verification and claims
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="provider">Insurance Provider</Label>
            <Input
              id="provider"
              placeholder="e.g., Blue Cross, Aetna"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="policyNumber">Policy Number *</Label>
            <Input
              id="policyNumber"
              placeholder="Enter policy number"
              value={formData.policyNumber}
              onChange={(e) => setFormData({ ...formData, policyNumber: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="groupNumber">Group Number</Label>
            <Input
              id="groupNumber"
              placeholder="Optional"
              value={formData.groupNumber}
              onChange={(e) => setFormData({ ...formData, groupNumber: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="coverageType">Coverage Type</Label>
            <Select value={formData.coverageType} onValueChange={(value: any) => setFormData({ ...formData, coverageType: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HMO">HMO</SelectItem>
                <SelectItem value="PPO">PPO</SelectItem>
                <SelectItem value="EPO">EPO</SelectItem>
                <SelectItem value="POS">POS</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="startDate">Coverage Start Date</Label>
            <Input
              id="startDate"
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="endDate">Coverage End Date</Label>
            <Input
              id="endDate"
              type="date"
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            />
          </div>
        </div>

        <Button 
          onClick={handleValidate} 
          className="w-full"
          disabled={isValidating}
        >
          {isValidating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Validating Insurance...
            </>
          ) : (
            <>
              <Shield className="h-4 w-4 mr-2" />
              Verify Insurance
            </>
          )}
        </Button>

        {validationResult && (
          <div className={`p-4 rounded-lg border ${
            validationResult.isValid 
              ? 'bg-success/10 border-success' 
              : 'bg-destructive/10 border-destructive'
          }`}>
            <div className="flex items-start gap-3">
              {validationResult.isValid ? (
                <CheckCircle className="h-5 w-5 text-success mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 text-destructive mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-medium mb-1">
                  {validationResult.isValid ? 'Insurance Verified' : 'Verification Failed'}
                </p>
                <p className="text-sm text-muted-foreground mb-3">
                  {validationResult.message}
                </p>
                {validationResult.isValid && (
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Coverage:</span>
                      <span className="font-medium ml-2">{validationResult.coverage}%</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Copay:</span>
                      <span className="font-medium ml-2">${validationResult.copay}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Deductible:</span>
                      <span className="font-medium ml-2">${validationResult.deductible}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Met:</span>
                      <span className="font-medium ml-2">${validationResult.deductibleMet}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
      </Card>
    </div>
  );
};
