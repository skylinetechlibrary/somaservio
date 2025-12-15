import { biologyTemplates } from './biology';
import { scienceTemplates } from './science';
import { mathematicsTemplates } from './mathematics';
import { flowchartTemplates } from './flowcharts';
import { geographyTemplates } from './geography';
import { DiagramTemplate, DiagramCategory } from '../types';

export const allTemplates: DiagramTemplate[] = [
  ...biologyTemplates,
  ...scienceTemplates,
  ...mathematicsTemplates,
  ...flowchartTemplates,
  ...geographyTemplates,
];

export const categories: DiagramCategory[] = [
  {
    id: 'biology',
    name: 'Biology',
    subject: 'biology',
    diagrams: biologyTemplates.map(t => t.id),
  },
  {
    id: 'science',
    name: 'Science',
    subject: 'science',
    diagrams: scienceTemplates.map(t => t.id),
  },
  {
    id: 'geography',
    name: 'Geography & SST',
    subject: 'geography',
    diagrams: geographyTemplates.map(t => t.id),
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    subject: 'mathematics',
    diagrams: mathematicsTemplates.map(t => t.id),
  },
  {
    id: 'flowcharts',
    name: 'Flowcharts & Cycles',
    subject: 'flowcharts',
    diagrams: flowchartTemplates.map(t => t.id),
  },
];

export const getTemplateById = (id: string): DiagramTemplate | undefined => {
  return allTemplates.find(t => t.id === id);
};

export const getTemplatesBySubject = (subject: string): DiagramTemplate[] => {
  return allTemplates.filter(t => t.subject === subject);
};

export const getTemplatesByLevel = (level: string): DiagramTemplate[] => {
  return allTemplates.filter(t => t.level === level);
};

export { biologyTemplates, scienceTemplates, mathematicsTemplates, flowchartTemplates, geographyTemplates };
