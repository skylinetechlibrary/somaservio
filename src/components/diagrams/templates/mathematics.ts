import { DiagramTemplate } from '../types';

export const shapesTemplate: DiagramTemplate = {
  id: 'basic-shapes',
  name: 'Basic 2D Shapes',
  subject: 'mathematics',
  level: 'primary',
  category: 'geometry',
  viewBox: '0 0 500 300',
  elements: [
    // Triangle
    { type: 'polygon', props: { points: '80,180 140,50 200,180' }, colorFill: '#ffcdd2', bwFill: '#ddd', colorStroke: '#c62828', bwStroke: '#333' },
    // Square
    { type: 'rect', props: { x: 230, y: 50, width: 130, height: 130 }, colorFill: '#c8e6c9', bwFill: '#ddd', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Circle
    { type: 'circle', props: { cx: 440, cy: 115, r: 65 }, colorFill: '#bbdefb', bwFill: '#ddd', colorStroke: '#1565c0', bwStroke: '#333' },
    // Pentagon
    { type: 'polygon', props: { points: '80,280 50,240 65,200 95,200 110,240' }, colorFill: '#fff9c4', bwFill: '#eee', colorStroke: '#f9a825', bwStroke: '#333' },
    // Hexagon
    { type: 'polygon', props: { points: '230,250 260,220 310,220 340,250 310,280 260,280' }, colorFill: '#e1bee7', bwFill: '#eee', colorStroke: '#7b1fa2', bwStroke: '#333' },
    // Rectangle
    { type: 'rect', props: { x: 380, y: 210, width: 100, height: 60 }, colorFill: '#ffe0b2', bwFill: '#eee', colorStroke: '#ef6c00', bwStroke: '#333' },
  ],
  labels: [
    { id: 'triangle', text: 'Triangle', x: 140, y: 195, targetX: 140, targetY: 180 },
    { id: 'triangle-sides', text: '3 sides', x: 140, y: 210, targetX: 140, targetY: 200 },
    { id: 'square', text: 'Square', x: 295, y: 195, targetX: 295, targetY: 180 },
    { id: 'square-sides', text: '4 equal sides', x: 295, y: 210, targetX: 295, targetY: 200 },
    { id: 'circle', text: 'Circle', x: 440, y: 195, targetX: 440, targetY: 180 },
    { id: 'pentagon', text: 'Pentagon', x: 80, y: 295, targetX: 80, targetY: 285 },
    { id: 'hexagon', text: 'Hexagon', x: 285, y: 295, targetX: 285, targetY: 285 },
    { id: 'rectangle', text: 'Rectangle', x: 430, y: 285, targetX: 430, targetY: 275 },
  ]
};

export const anglesTemplate: DiagramTemplate = {
  id: 'types-of-angles',
  name: 'Types of Angles',
  subject: 'mathematics',
  level: 'primary',
  category: 'geometry',
  viewBox: '0 0 500 250',
  elements: [
    // Acute angle
    { type: 'line', props: { x1: 30, y1: 180, x2: 130, y2: 180 }, colorFill: 'none', bwFill: 'none', colorStroke: '#1976d2', bwStroke: '#333' },
    { type: 'line', props: { x1: 30, y1: 180, x2: 90, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#1976d2', bwStroke: '#333' },
    { type: 'path', props: { d: 'M 50 180 A 20 20 0 0 1 42 168' }, colorFill: 'none', bwFill: 'none', colorStroke: '#f44336', bwStroke: '#666' },
    
    // Right angle
    { type: 'line', props: { x1: 180, y1: 180, x2: 280, y2: 180 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#333' },
    { type: 'line', props: { x1: 180, y1: 180, x2: 180, y2: 80 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#333' },
    { type: 'rect', props: { x: 180, y: 160, width: 20, height: 20 }, colorFill: 'none', bwFill: 'none', colorStroke: '#f44336', bwStroke: '#666' },
    
    // Obtuse angle
    { type: 'line', props: { x1: 330, y1: 180, x2: 430, y2: 180 }, colorFill: 'none', bwFill: 'none', colorStroke: '#7b1fa2', bwStroke: '#333' },
    { type: 'line', props: { x1: 330, y1: 180, x2: 280, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#7b1fa2', bwStroke: '#333' },
    { type: 'path', props: { d: 'M 355 180 A 25 25 0 0 1 320 155' }, colorFill: 'none', bwFill: 'none', colorStroke: '#f44336', bwStroke: '#666' },
  ],
  labels: [
    { id: 'acute', text: 'Acute Angle', x: 80, y: 50, targetX: 60, targetY: 130 },
    { id: 'acute-deg', text: 'Less than 90°', x: 80, y: 70, targetX: 80, targetY: 70 },
    { id: 'right', text: 'Right Angle', x: 230, y: 50, targetX: 200, targetY: 130 },
    { id: 'right-deg', text: 'Exactly 90°', x: 230, y: 70, targetX: 230, targetY: 70 },
    { id: 'obtuse', text: 'Obtuse Angle', x: 380, y: 50, targetX: 320, targetY: 130 },
    { id: 'obtuse-deg', text: 'More than 90°', x: 380, y: 70, targetX: 380, targetY: 70 },
  ]
};

export const fractionsTemplate: DiagramTemplate = {
  id: 'fractions',
  name: 'Understanding Fractions',
  subject: 'mathematics',
  level: 'primary',
  category: 'numbers',
  viewBox: '0 0 500 300',
  elements: [
    // Whole circle
    { type: 'circle', props: { cx: 80, cy: 80, r: 50 }, colorFill: '#ffcdd2', bwFill: '#ddd', colorStroke: '#c62828', bwStroke: '#333' },
    
    // Half circle
    { type: 'circle', props: { cx: 200, cy: 80, r: 50 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#1565c0', bwStroke: '#333' },
    { type: 'path', props: { d: 'M 200 30 A 50 50 0 0 1 200 130 Z' }, colorFill: '#bbdefb', bwFill: '#ccc', colorStroke: '#1565c0', bwStroke: '#333' },
    { type: 'line', props: { x1: 200, y1: 30, x2: 200, y2: 130 }, colorFill: 'none', bwFill: 'none', colorStroke: '#1565c0', bwStroke: '#333' },
    
    // Quarter circle
    { type: 'circle', props: { cx: 320, cy: 80, r: 50 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#388e3c', bwStroke: '#333' },
    { type: 'path', props: { d: 'M 320 30 A 50 50 0 0 1 370 80 L 320 80 Z' }, colorFill: '#c8e6c9', bwFill: '#ccc', colorStroke: '#388e3c', bwStroke: '#333' },
    { type: 'line', props: { x1: 320, y1: 30, x2: 320, y2: 130 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#333' },
    { type: 'line', props: { x1: 270, y1: 80, x2: 370, y2: 80 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#333' },
    
    // Third circle
    { type: 'circle', props: { cx: 440, cy: 80, r: 50 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#7b1fa2', bwStroke: '#333' },
    { type: 'path', props: { d: 'M 440 30 A 50 50 0 0 1 483 105 L 440 80 Z' }, colorFill: '#e1bee7', bwFill: '#ccc', colorStroke: '#7b1fa2', bwStroke: '#333' },
    
    // Bar fractions
    { type: 'rect', props: { x: 30, y: 180, width: 200, height: 40 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#ef6c00', bwStroke: '#333' },
    { type: 'rect', props: { x: 30, y: 180, width: 100, height: 40 }, colorFill: '#ffe0b2', bwFill: '#ccc', colorStroke: '#ef6c00', bwStroke: '#333' },
    { type: 'line', props: { x1: 130, y1: 180, x2: 130, y2: 220 }, colorFill: 'none', bwFill: 'none', colorStroke: '#ef6c00', bwStroke: '#333' },
    
    // 3/4 bar
    { type: 'rect', props: { x: 270, y: 180, width: 200, height: 40 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#00796b', bwStroke: '#333' },
    { type: 'rect', props: { x: 270, y: 180, width: 150, height: 40 }, colorFill: '#b2dfdb', bwFill: '#ccc', colorStroke: '#00796b', bwStroke: '#333' },
    { type: 'line', props: { x1: 320, y1: 180, x2: 320, y2: 220 }, colorFill: 'none', bwFill: 'none', colorStroke: '#00796b', bwStroke: '#333' },
    { type: 'line', props: { x1: 370, y1: 180, x2: 370, y2: 220 }, colorFill: 'none', bwFill: 'none', colorStroke: '#00796b', bwStroke: '#333' },
    { type: 'line', props: { x1: 420, y1: 180, x2: 420, y2: 220 }, colorFill: 'none', bwFill: 'none', colorStroke: '#00796b', bwStroke: '#333' },
  ],
  labels: [
    { id: 'whole', text: '1 (Whole)', x: 80, y: 145, targetX: 80, targetY: 130 },
    { id: 'half', text: '1/2 (Half)', x: 200, y: 145, targetX: 200, targetY: 130 },
    { id: 'quarter', text: '1/4 (Quarter)', x: 320, y: 145, targetX: 320, targetY: 130 },
    { id: 'third', text: '1/3 (Third)', x: 440, y: 145, targetX: 440, targetY: 130 },
    { id: 'bar-half', text: '1/2', x: 130, y: 250, targetX: 130, targetY: 240 },
    { id: 'bar-three-quarters', text: '3/4', x: 370, y: 250, targetX: 370, targetY: 240 },
  ]
};

export const coordinatePlaneTemplate: DiagramTemplate = {
  id: 'coordinate-plane',
  name: 'Coordinate Plane',
  subject: 'mathematics',
  level: 'secondary',
  category: 'algebra',
  viewBox: '0 0 400 400',
  elements: [
    // Grid lines (vertical)
    { type: 'line', props: { x1: 50, y1: 50, x2: 50, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 100, y1: 50, x2: 100, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 150, y1: 50, x2: 150, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 250, y1: 50, x2: 250, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 300, y1: 50, x2: 300, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 350, y1: 50, x2: 350, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    // Grid lines (horizontal)
    { type: 'line', props: { x1: 50, y1: 50, x2: 350, y2: 50 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 50, y1: 100, x2: 350, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 50, y1: 150, x2: 350, y2: 150 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 50, y1: 250, x2: 350, y2: 250 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 50, y1: 300, x2: 350, y2: 300 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    { type: 'line', props: { x1: 50, y1: 350, x2: 350, y2: 350 }, colorFill: 'none', bwFill: 'none', colorStroke: '#e0e0e0', bwStroke: '#ddd' },
    // X-axis
    { type: 'line', props: { x1: 30, y1: 200, x2: 370, y2: 200 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    // Y-axis
    { type: 'line', props: { x1: 200, y1: 30, x2: 200, y2: 370 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    // Arrow heads
    { type: 'polygon', props: { points: '370,200 360,195 360,205' }, colorFill: '#333', bwFill: '#333', colorStroke: '#333', bwStroke: '#333' },
    { type: 'polygon', props: { points: '200,30 195,40 205,40' }, colorFill: '#333', bwFill: '#333', colorStroke: '#333', bwStroke: '#333' },
    // Sample point
    { type: 'circle', props: { cx: 300, cy: 100, r: 6 }, colorFill: '#e91e63', bwFill: '#666', colorStroke: '#880e4f', bwStroke: '#333' },
  ],
  labels: [
    { id: 'x-axis', text: 'X-axis', x: 370, y: 220, targetX: 350, targetY: 210 },
    { id: 'y-axis', text: 'Y-axis', x: 220, y: 30, targetX: 210, targetY: 40 },
    { id: 'origin', text: 'Origin (0,0)', x: 160, y: 220, targetX: 200, targetY: 200 },
    { id: 'point', text: 'Point (2,2)', x: 320, y: 90, targetX: 306, targetY: 100 },
    { id: 'quadrant1', text: 'Quadrant I (+,+)', x: 280, y: 140, targetX: 280, targetY: 140 },
    { id: 'quadrant2', text: 'Quadrant II (-,+)', x: 100, y: 140, targetX: 100, targetY: 140 },
  ]
};

export const mathematicsTemplates = [
  shapesTemplate,
  anglesTemplate,
  fractionsTemplate,
  coordinatePlaneTemplate,
];
