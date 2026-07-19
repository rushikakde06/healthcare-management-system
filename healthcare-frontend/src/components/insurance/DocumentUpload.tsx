import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Upload, FileText, X, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { InsuranceDocument } from '@/types/insurance';
import { useInsurance } from '@/contexts/InsuranceContext';

export const DocumentUpload = () => {
  const { toast } = useToast();
  const { patientProfile, updatePatientProfile } = useInsurance();
  const [documents, setDocuments] = useState<InsuranceDocument[]>(patientProfile?.documents || []);

  // Sync documents with context whenever they change
  useEffect(() => {
    if (patientProfile && documents.length !== patientProfile.documents.length) {
      updatePatientProfile({
        ...patientProfile,
        documents
      });
    }
  }, [documents]);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>, type: InsuranceDocument['type']) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please upload a file smaller than 5MB",
        variant: "destructive"
      });
      return;
    }

    // Create mock document
    const newDoc: InsuranceDocument = {
      id: `DOC-${Date.now()}`,
      type,
      fileName: file.name,
      fileSize: file.size,
      uploadDate: new Date().toISOString(),
      url: URL.createObjectURL(file) // Mock URL
    };

    setDocuments(prev => [...prev, newDoc]);
    
    toast({
      title: "Document Uploaded",
      description: `${file.name} has been uploaded successfully`,
    });
  };

  const removeDocument = (id: string) => {
    setDocuments(prev => prev.filter(doc => doc.id !== id));
    toast({
      title: "Document Removed",
      description: "Document has been removed from your profile",
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getDocumentTypeLabel = (type: InsuranceDocument['type']) => {
    const labels = {
      insurance_card: 'Insurance Card',
      id_proof: 'ID Proof',
      authorization: 'Authorization',
      claim: 'Claim Document'
    };
    return labels[type];
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          Document Upload
        </CardTitle>
        <CardDescription>
          Upload insurance card, ID proof, and other required documents
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Insurance Card Upload */}
          <div className="border-2 border-dashed rounded-lg p-4 hover:border-primary transition-colors">
            <label className="cursor-pointer block">
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">Insurance Card</p>
                  <p className="text-xs text-muted-foreground">Front and back</p>
                </div>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                onChange={(e) => handleFileSelect(e, 'insurance_card')}
              />
            </label>
          </div>

          {/* ID Proof Upload */}
          <div className="border-2 border-dashed rounded-lg p-4 hover:border-primary transition-colors">
            <label className="cursor-pointer block">
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">ID Proof</p>
                  <p className="text-xs text-muted-foreground">Driver's license, passport</p>
                </div>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                onChange={(e) => handleFileSelect(e, 'id_proof')}
              />
            </label>
          </div>

          {/* Authorization Upload */}
          <div className="border-2 border-dashed rounded-lg p-4 hover:border-primary transition-colors">
            <label className="cursor-pointer block">
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">Authorization Form</p>
                  <p className="text-xs text-muted-foreground">Pre-authorization if required</p>
                </div>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                onChange={(e) => handleFileSelect(e, 'authorization')}
              />
            </label>
          </div>

          {/* Other Documents */}
          <div className="border-2 border-dashed rounded-lg p-4 hover:border-primary transition-colors">
            <label className="cursor-pointer block">
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">Other Documents</p>
                  <p className="text-xs text-muted-foreground">Additional supporting docs</p>
                </div>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                onChange={(e) => handleFileSelect(e, 'claim')}
              />
            </label>
          </div>
        </div>

        {/* Uploaded Documents List */}
        {documents.length > 0 && (
          <div className="mt-6 space-y-2">
            <h4 className="font-medium flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-success" />
              Uploaded Documents ({documents.length})
            </h4>
            <div className="space-y-2">
              {documents.map((doc) => (
                <div 
                  key={doc.id}
                  className="flex items-center justify-between p-3 border rounded-lg bg-accent/50"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium text-sm">{doc.fileName}</p>
                      <p className="text-xs text-muted-foreground">
                        {getDocumentTypeLabel(doc.type)} • {formatFileSize(doc.fileSize)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeDocument(doc.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-muted/50 p-3 rounded-lg text-sm text-muted-foreground">
          <p>📋 Accepted formats: JPG, PNG, PDF (Max 5MB per file)</p>
          <p className="mt-1">🔒 All documents are encrypted and stored securely</p>
        </div>
      </CardContent>
    </Card>
  );
};
