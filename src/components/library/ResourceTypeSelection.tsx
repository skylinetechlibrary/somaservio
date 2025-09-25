import { FileText, Calendar, ClipboardList, BookOpen, Scroll, BarChart3, Clock, Book } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RESOURCE_TYPES } from "@/lib/constants";
import type { ClassLevel, ResourceType } from "@/lib/constants";

interface ResourceTypeSelectionProps {
  classLevel: ClassLevel;
  onSelectResourceType: (resourceType: ResourceType) => void;
}

const ResourceTypeSelection = ({ onSelectResourceType }: ResourceTypeSelectionProps) => {
  const getResourceTypeIcon = (typeId: string) => {
    switch (typeId) {
      case 'lesson_notes':
        return <FileText className="h-8 w-8" />;
      case 'schemes_of_work':
        return <ClipboardList className="h-8 w-8" />;
      case 'past_papers':
        return <Scroll className="h-8 w-8" />;
      case 'work_books':
        return <BookOpen className="h-8 w-8" />;
      case 'curriculum':
        return <Book className="h-8 w-8" />;
      case 'uneb_reports':
        return <BarChart3 className="h-8 w-8" />;
      case 'uneb_timetables':
        return <Clock className="h-8 w-8" />;
      case 'reading_books':
        return <Book className="h-8 w-8" />;
      default:
        return <FileText className="h-8 w-8" />;
    }
  };

  const getResourceTypeDescription = (typeId: string) => {
    switch (typeId) {
      case 'lesson_notes':
        return 'Teacher preparation notes and lesson plans';
      case 'schemes_of_work':
        return 'Comprehensive curriculum planning documents';
      case 'past_papers':
        return 'Previous examination papers and tests';
      case 'work_books':
        return 'Student exercise books and practice materials';
      case 'curriculum':
        return 'Official curriculum documents and guidelines';
      case 'uneb_reports':
        return 'Uganda National Examinations Board reports';
      case 'uneb_timetables':
        return 'Official examination timetables';
      case 'reading_books':
        return 'Books for reading and literacy development';
      default:
        return 'Educational resources and materials';
    }
  };

  const getResourceTypeColor = (typeId: string) => {
    const colors = {
      lesson_notes: "border-green-200 hover:border-green-300 hover:bg-green-50",
      schemes_of_work: "border-blue-200 hover:border-blue-300 hover:bg-blue-50",
      past_papers: "border-orange-200 hover:border-orange-300 hover:bg-orange-50",
      work_books: "border-purple-200 hover:border-purple-300 hover:bg-purple-50",
      curriculum: "border-red-200 hover:border-red-300 hover:bg-red-50",
      uneb_reports: "border-yellow-200 hover:border-yellow-300 hover:bg-yellow-50",
      uneb_timetables: "border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50",
      reading_books: "border-pink-200 hover:border-pink-300 hover:bg-pink-50",
    };
    return colors[typeId as keyof typeof colors] || "border-gray-200 hover:border-gray-300 hover:bg-gray-50";
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-foreground mb-2">Select Resource Type</h2>
        <p className="text-lg text-muted-foreground">Choose the type of educational material you're looking for</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {RESOURCE_TYPES.map((resourceType) => (
          <Card
            key={resourceType.id}
            className={`cursor-pointer transition-all duration-200 ${getResourceTypeColor(resourceType.id)}`}
            onClick={() => onSelectResourceType(resourceType.id as ResourceType)}
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-3 text-lg">
                {getResourceTypeIcon(resourceType.id)}
                {resourceType.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {getResourceTypeDescription(resourceType.id)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default ResourceTypeSelection;