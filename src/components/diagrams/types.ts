export interface DiagramLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface DiagramTemplate {
  id: string;
  name: string;
  subject: string;
  level: string;
  category: string;
  viewBox: string;
  elements: DiagramElement[];
  labels: DiagramLabel[];
}

export interface DiagramElement {
  type: 'path' | 'circle' | 'rect' | 'ellipse' | 'polygon' | 'line' | 'text';
  props: Record<string, string | number>;
  colorFill?: string;
  bwFill?: string;
  colorStroke?: string;
  bwStroke?: string;
}

export type DiagramSubject = 'biology' | 'science' | 'geography' | 'mathematics' | 'flowcharts';

export interface DiagramCategory {
  id: string;
  name: string;
  subject: DiagramSubject;
  diagrams: string[];
}
