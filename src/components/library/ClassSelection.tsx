import { GraduationCap, Users, Baby, School } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CLASS_LEVELS } from "@/lib/constants";
import type { ClassLevel } from "@/lib/constants";

interface ClassSelectionProps {
  onSelectClass: (classLevel: ClassLevel) => void;
}

const ClassSelection = ({ onSelectClass }: ClassSelectionProps) => {
  const getClassIcon = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return <Baby className="h-8 w-8" />;
    }
    if (classId.includes('primary')) {
      return <School className="h-8 w-8" />;
    }
    return <GraduationCap className="h-8 w-8" />;
  };

  const getClassColor = (classId: string) => {
    if (classId.includes('baby') || classId.includes('middle') || classId.includes('top')) {
      return "border-pink-200 hover:border-pink-300 hover:bg-pink-50";
    }
    if (classId.includes('primary')) {
      return "border-blue-200 hover:border-blue-300 hover:bg-blue-50";
    }
    return "border-purple-200 hover:border-purple-300 hover:bg-purple-50";
  };

  const groupClasses = () => {
    const earlyYears = CLASS_LEVELS.filter(c => 
      c.id === 'baby_class' || c.id === 'middle_class' || c.id === 'top_class'
    );
    const primary = CLASS_LEVELS.filter(c => c.id.startsWith('primary_'));
    const secondary = CLASS_LEVELS.filter(c => c.id.startsWith('senior_'));
    
    return { earlyYears, primary, secondary };
  };

  const { earlyYears, primary, secondary } = groupClasses();

  const renderClassGroup = (title: string, classes: Array<typeof CLASS_LEVELS[number]>, icon: React.ReactNode) => (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {classes.map((classLevel) => (
          <Card
            key={classLevel.id}
            className={`cursor-pointer transition-all duration-200 ${getClassColor(classLevel.id)}`}
            onClick={() => onSelectClass(classLevel.id as ClassLevel)}
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-3 text-lg">
                {getClassIcon(classLevel.id)}
                {classLevel.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                View resources for {classLevel.name.toLowerCase()}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-foreground mb-2">Educational Library</h1>
        <p className="text-xl text-muted-foreground">Select a class to browse resources</p>
      </div>

      {renderClassGroup("Early Years", earlyYears, <Baby className="h-6 w-6 text-pink-600" />)}
      {renderClassGroup("Primary School", primary, <School className="h-6 w-6 text-blue-600" />)}
      {renderClassGroup("Secondary School", secondary, <GraduationCap className="h-6 w-6 text-purple-600" />)}
    </div>
  );
};

export default ClassSelection;