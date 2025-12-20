import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, FileText, Download, GraduationCap } from 'lucide-react';
import type { SchoolAcademics, School } from '../types';

interface SchoolAcademicsTabProps {
  academics: SchoolAcademics | null;
  school: School;
}

const SchoolAcademicsTab = ({ academics, school }: SchoolAcademicsTabProps) => {
  const curriculumDescriptions = {
    local: 'Uganda National Curriculum (UNEB)',
    cambridge: 'Cambridge International Curriculum',
    international: 'International Baccalaureate (IB)',
    mixed: 'Multiple curriculum options available',
  };

  if (!academics && !school.curriculum) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <BookOpen className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">Academic Information Coming Soon</h3>
        <p className="text-muted-foreground">
          This school hasn't added their academic details yet.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Curriculum */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5" />
            Curriculum
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Badge variant="secondary" className="text-sm">
            {school.curriculum.charAt(0).toUpperCase() + school.curriculum.slice(1)} Curriculum
          </Badge>
          <p className="text-sm text-muted-foreground mt-2">
            {curriculumDescriptions[school.curriculum]}
          </p>
        </CardContent>
      </Card>

      {/* Academic Performance */}
      {academics?.performance_summary && (
        <Card>
          <CardHeader>
            <CardTitle>Academic Performance</CardTitle>
            {academics.academic_year && (
              <CardDescription>Year: {academics.academic_year}</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-line">
              {academics.performance_summary}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Subjects Offered */}
      {academics?.subjects_offered && academics.subjects_offered.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Subjects Offered
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {academics.subjects_offered.map((subject, index) => (
                <Badge key={index} variant="outline">
                  {subject}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Admission Requirements */}
      {academics?.admission_requirements && (
        <Card>
          <CardHeader>
            <CardTitle>Admission Requirements</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-line">
              {academics.admission_requirements}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Fees Structure */}
      {academics?.fees_structure_url && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Fees Structure
            </CardTitle>
          </CardHeader>
          <CardContent>
            <a 
              href={academics.fees_structure_url} 
              target="_blank" 
              rel="noopener noreferrer"
            >
              <Button variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Download Fees Structure
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* Current Circulars */}
      {academics?.circulars && academics.circulars.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Circulars & Notices</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {academics.circulars.map((circular, index) => (
                <li key={index} className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{circular}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SchoolAcademicsTab;
