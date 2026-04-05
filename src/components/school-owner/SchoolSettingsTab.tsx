import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, KeyRound, School, Globe, Mail, Phone, MapPin } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  school: {
    id: string;
    name: string;
    school_code?: string;
    slug: string;
    category: string;
    district: string;
    curriculum: string;
    email?: string;
    phone?: string;
    website?: string;
    is_verified: boolean;
    is_active: boolean;
  };
}

export const SchoolSettingsTab = ({ school }: Props) => {
  const code = school.school_code || 'N/A';

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    toast.success('School code copied!');
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* School Code - Prominent */}
      <Card className="border-2 border-primary/30">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            School Code
          </CardTitle>
          <CardDescription>
            Share this code with learners and teachers so they can log in via School Access
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <div className="bg-muted rounded-xl px-6 py-4 font-mono text-3xl font-bold tracking-[0.2em] text-primary select-all">
              {code}
            </div>
            <Button variant="outline" size="icon" onClick={copyCode} className="h-12 w-12">
              <Copy className="h-5 w-5" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Learners use: <span className="font-medium">School Code + Learner ID + Secret Code</span><br />
            Teachers use: <span className="font-medium">School Code + Teacher ID + Secret Code</span>
          </p>
        </CardContent>
      </Card>

      {/* School Info Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <School className="h-5 w-5" />
            School Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">School Name</p>
              <p className="font-medium text-sm">{school.name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Category</p>
              <Badge variant="secondary" className="capitalize">{school.category}</Badge>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">District</p>
              <p className="font-medium text-sm flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                {school.district}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Curriculum</p>
              <Badge variant="outline" className="capitalize">{school.curriculum}</Badge>
            </div>
            {school.email && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-medium text-sm flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  {school.email}
                </p>
              </div>
            )}
            {school.phone && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="font-medium text-sm flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {school.phone}
                </p>
              </div>
            )}
            {school.website && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Website</p>
                <p className="font-medium text-sm flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                  {school.website}
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Badge variant={school.is_verified ? 'default' : 'secondary'}>
              {school.is_verified ? '✓ Verified' : 'Not Verified'}
            </Badge>
            <Badge variant={school.is_active ? 'default' : 'destructive'}>
              {school.is_active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Access Portal Link */}
      <Card>
        <CardHeader>
          <CardTitle>School Access Portal</CardTitle>
          <CardDescription>Direct link for learners and teachers to log in</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-muted px-3 py-2 rounded-md text-sm break-all">
              {window.location.origin}/school-access
            </code>
            <Button variant="outline" size="sm" onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/school-access`);
              toast.success('Link copied!');
            }}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
