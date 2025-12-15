import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { categories, getTemplatesBySubject, allTemplates } from './templates';
import { DiagramTemplate, DiagramSubject } from './types';
import {
  Leaf,
  FlaskConical,
  Globe,
  Calculator,
  GitBranch,
} from 'lucide-react';

interface DiagramSelectorProps {
  onSelectDiagram: (template: DiagramTemplate) => void;
  selectedId?: string;
}

const subjectIcons: Record<DiagramSubject, React.ReactNode> = {
  biology: <Leaf className="h-4 w-4" />,
  science: <FlaskConical className="h-4 w-4" />,
  geography: <Globe className="h-4 w-4" />,
  mathematics: <Calculator className="h-4 w-4" />,
  flowcharts: <GitBranch className="h-4 w-4" />,
};

const DiagramSelector: React.FC<DiagramSelectorProps> = ({
  onSelectDiagram,
  selectedId,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');

  const filteredTemplates = allTemplates.filter((template) => {
    const matchesSubject = selectedSubject === 'all' || template.subject === selectedSubject;
    const matchesLevel = selectedLevel === 'all' || template.level === selectedLevel;
    return matchesSubject && matchesLevel;
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.subject}>
                <div className="flex items-center gap-2">
                  {subjectIcons[cat.subject]}
                  {cat.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedLevel} onValueChange={setSelectedLevel}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="primary">Primary</SelectItem>
            <SelectItem value="secondary">Secondary</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Subject tabs */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={selectedSubject === 'all' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setSelectedSubject('all')}
        >
          All
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat.id}
            variant={selectedSubject === cat.subject ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedSubject(cat.subject)}
            className="gap-1"
          >
            {subjectIcons[cat.subject]}
            {cat.name}
          </Button>
        ))}
      </div>

      {/* Diagram grid */}
      <ScrollArea className="h-[300px]">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pr-4">
          {filteredTemplates.map((template) => (
            <Card
              key={template.id}
              className={`cursor-pointer transition-all hover:shadow-md ${
                selectedId === template.id
                  ? 'ring-2 ring-primary border-primary'
                  : 'hover:border-primary/50'
              }`}
              onClick={() => onSelectDiagram(template)}
            >
              <CardContent className="p-3">
                <div className="aspect-square bg-muted rounded-md mb-2 flex items-center justify-center overflow-hidden">
                  {/* Mini preview */}
                  <svg viewBox={template.viewBox} className="w-full h-full p-2">
                    {template.elements.slice(0, 5).map((el, i) => {
                      const props = {
                        key: i,
                        fill: el.colorFill || 'none',
                        stroke: el.colorStroke || '#333',
                        strokeWidth: 1,
                      };
                      switch (el.type) {
                        case 'rect': return <rect {...props} {...el.props} />;
                        case 'circle': return <circle {...props} {...el.props} />;
                        case 'ellipse': return <ellipse {...props} {...el.props} />;
                        case 'polygon': return <polygon {...props} {...el.props} />;
                        case 'path': return <path {...props} {...el.props} />;
                        default: return null;
                      }
                    })}
                  </svg>
                </div>
                <h4 className="text-sm font-medium truncate">{template.name}</h4>
                <div className="flex gap-1 mt-1">
                  <Badge variant="secondary" className="text-xs">
                    {template.subject}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {template.level}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No diagrams found for the selected filters.
        </div>
      )}
    </div>
  );
};

export default DiagramSelector;
