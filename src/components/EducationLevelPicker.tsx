import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EDUCATION_LEVELS } from "@/lib/constants";
import type { EducationLevel } from "@/lib/constants";
import { GraduationCap } from "lucide-react";

interface EducationLevelPickerProps {
  onSelect: (level: EducationLevel) => void;
  loading?: boolean;
}

const EducationLevelPicker = ({ onSelect, loading }: EducationLevelPickerProps) => {
  const [selected, setSelected] = useState<EducationLevel | null>(null);

  return (
    <div className="space-y-6 max-w-md mx-auto">
      <div className="text-center space-y-2">
        <GraduationCap className="h-12 w-12 mx-auto text-primary" />
        <h2 className="text-xl font-bold text-foreground">Choose Your Education Level</h2>
        <p className="text-sm text-muted-foreground">This helps us show you relevant resources</p>
      </div>

      <div className="grid gap-2">
        {EDUCATION_LEVELS.map((level) => (
          <Card
            key={level.id}
            className={`cursor-pointer p-4 transition-all border-2 ${
              selected === level.id
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
            onClick={() => setSelected(level.id as EducationLevel)}
          >
            <p className="font-medium text-foreground">{level.name}</p>
          </Card>
        ))}
      </div>

      <Button
        className="w-full"
        disabled={!selected || loading}
        onClick={() => selected && onSelect(selected)}
      >
        {loading ? "Saving..." : "Continue"}
      </Button>
    </div>
  );
};

export default EducationLevelPicker;
