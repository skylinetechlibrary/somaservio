import { DiagramTemplate } from '../types';

export const plantCellTemplate: DiagramTemplate = {
  id: 'plant-cell',
  name: 'Plant Cell',
  subject: 'biology',
  level: 'primary',
  category: 'cells',
  viewBox: '0 0 400 300',
  elements: [
    // Cell wall (outer rectangle)
    { type: 'rect', props: { x: 20, y: 20, width: 360, height: 260, rx: 20 }, colorFill: '#e8f5e9', bwFill: '#f5f5f5', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Cell membrane
    { type: 'rect', props: { x: 30, y: 30, width: 340, height: 240, rx: 15 }, colorFill: '#c8e6c9', bwFill: '#eee', colorStroke: '#388e3c', bwStroke: '#555' },
    // Nucleus
    { type: 'ellipse', props: { cx: 200, cy: 150, rx: 50, ry: 40 }, colorFill: '#ffcc80', bwFill: '#ddd', colorStroke: '#ef6c00', bwStroke: '#333' },
    // Nucleolus
    { type: 'circle', props: { cx: 200, cy: 150, r: 15 }, colorFill: '#ff9800', bwFill: '#999', colorStroke: '#e65100', bwStroke: '#333' },
    // Vacuole
    { type: 'ellipse', props: { cx: 120, cy: 180, rx: 60, ry: 70 }, colorFill: '#b3e5fc', bwFill: '#e0e0e0', colorStroke: '#0288d1', bwStroke: '#333' },
    // Chloroplasts
    { type: 'ellipse', props: { cx: 300, cy: 80, rx: 25, ry: 12 }, colorFill: '#66bb6a', bwFill: '#aaa', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'ellipse', props: { cx: 320, cy: 120, rx: 25, ry: 12 }, colorFill: '#66bb6a', bwFill: '#aaa', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'ellipse', props: { cx: 80, cy: 90, rx: 25, ry: 12 }, colorFill: '#66bb6a', bwFill: '#aaa', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Mitochondria
    { type: 'ellipse', props: { cx: 300, cy: 220, rx: 20, ry: 10 }, colorFill: '#ffab91', bwFill: '#ccc', colorStroke: '#d84315', bwStroke: '#333' },
  ],
  labels: [
    { id: 'cell-wall', text: 'Cell Wall', x: 400, y: 30, targetX: 20, targetY: 30 },
    { id: 'cell-membrane', text: 'Cell Membrane', x: 400, y: 60, targetX: 30, targetY: 50 },
    { id: 'nucleus', text: 'Nucleus', x: 280, y: 150, targetX: 250, targetY: 150 },
    { id: 'nucleolus', text: 'Nucleolus', x: 280, y: 180, targetX: 215, targetY: 150 },
    { id: 'vacuole', text: 'Vacuole', x: 50, y: 270, targetX: 120, targetY: 250 },
    { id: 'chloroplast', text: 'Chloroplast', x: 350, y: 80, targetX: 325, targetY: 80 },
    { id: 'mitochondria', text: 'Mitochondria', x: 350, y: 220, targetX: 320, targetY: 220 },
  ]
};

export const animalCellTemplate: DiagramTemplate = {
  id: 'animal-cell',
  name: 'Animal Cell',
  subject: 'biology',
  level: 'primary',
  category: 'cells',
  viewBox: '0 0 400 300',
  elements: [
    // Cell membrane (irregular shape)
    { type: 'ellipse', props: { cx: 200, cy: 150, rx: 170, ry: 120 }, colorFill: '#fff3e0', bwFill: '#f5f5f5', colorStroke: '#ff9800', bwStroke: '#333' },
    // Nucleus
    { type: 'circle', props: { cx: 200, cy: 150, r: 45 }, colorFill: '#e1bee7', bwFill: '#ddd', colorStroke: '#7b1fa2', bwStroke: '#333' },
    // Nucleolus
    { type: 'circle', props: { cx: 200, cy: 150, r: 15 }, colorFill: '#9c27b0', bwFill: '#999', colorStroke: '#4a148c', bwStroke: '#333' },
    // Mitochondria
    { type: 'ellipse', props: { cx: 100, cy: 100, rx: 25, ry: 12 }, colorFill: '#ffab91', bwFill: '#ccc', colorStroke: '#d84315', bwStroke: '#333' },
    { type: 'ellipse', props: { cx: 300, cy: 200, rx: 25, ry: 12 }, colorFill: '#ffab91', bwFill: '#ccc', colorStroke: '#d84315', bwStroke: '#333' },
    // Ribosomes (small dots)
    { type: 'circle', props: { cx: 280, cy: 100, r: 5 }, colorFill: '#90caf9', bwFill: '#888', colorStroke: '#1565c0', bwStroke: '#333' },
    { type: 'circle', props: { cx: 120, cy: 200, r: 5 }, colorFill: '#90caf9', bwFill: '#888', colorStroke: '#1565c0', bwStroke: '#333' },
    { type: 'circle', props: { cx: 150, cy: 80, r: 5 }, colorFill: '#90caf9', bwFill: '#888', colorStroke: '#1565c0', bwStroke: '#333' },
    // Golgi apparatus
    { type: 'path', props: { d: 'M 320 130 Q 340 140 320 150 Q 300 160 320 170' }, colorFill: 'none', bwFill: 'none', colorStroke: '#ffc107', bwStroke: '#666' },
  ],
  labels: [
    { id: 'cell-membrane', text: 'Cell Membrane', x: 380, y: 50, targetX: 350, targetY: 80 },
    { id: 'nucleus', text: 'Nucleus', x: 280, y: 130, targetX: 245, targetY: 150 },
    { id: 'nucleolus', text: 'Nucleolus', x: 280, y: 160, targetX: 215, targetY: 150 },
    { id: 'mitochondria', text: 'Mitochondria', x: 50, y: 70, targetX: 100, targetY: 100 },
    { id: 'ribosomes', text: 'Ribosomes', x: 320, y: 100, targetX: 285, targetY: 100 },
    { id: 'golgi', text: 'Golgi Apparatus', x: 360, y: 150, targetX: 340, targetY: 150 },
  ]
};

export const heartTemplate: DiagramTemplate = {
  id: 'heart',
  name: 'Human Heart',
  subject: 'biology',
  level: 'secondary',
  category: 'organs',
  viewBox: '0 0 400 350',
  elements: [
    // Heart shape
    { type: 'path', props: { d: 'M 200 300 C 100 250 50 180 50 120 C 50 60 100 30 150 30 C 180 30 200 50 200 80 C 200 50 220 30 250 30 C 300 30 350 60 350 120 C 350 180 300 250 200 300 Z' }, colorFill: '#ef5350', bwFill: '#ccc', colorStroke: '#c62828', bwStroke: '#333' },
    // Left atrium
    { type: 'path', props: { d: 'M 100 80 Q 100 50 130 50 Q 160 50 160 80 L 160 120 L 100 120 Z' }, colorFill: '#e57373', bwFill: '#ddd', colorStroke: '#c62828', bwStroke: '#333' },
    // Right atrium
    { type: 'path', props: { d: 'M 240 80 Q 240 50 270 50 Q 300 50 300 80 L 300 120 L 240 120 Z' }, colorFill: '#64b5f6', bwFill: '#bbb', colorStroke: '#1565c0', bwStroke: '#333' },
    // Left ventricle
    { type: 'path', props: { d: 'M 100 130 L 160 130 L 160 220 Q 130 260 100 220 Z' }, colorFill: '#ef5350', bwFill: '#ddd', colorStroke: '#c62828', bwStroke: '#333' },
    // Right ventricle
    { type: 'path', props: { d: 'M 240 130 L 300 130 L 300 220 Q 270 260 240 220 Z' }, colorFill: '#42a5f5', bwFill: '#bbb', colorStroke: '#1565c0', bwStroke: '#333' },
    // Septum
    { type: 'line', props: { x1: 200, y1: 50, x2: 200, y2: 250 }, colorFill: 'none', bwFill: 'none', colorStroke: '#8d6e63', bwStroke: '#555' },
    // Aorta
    { type: 'path', props: { d: 'M 160 60 Q 160 20 200 20 Q 240 20 240 60' }, colorFill: 'none', bwFill: 'none', colorStroke: '#c62828', bwStroke: '#333' },
    // Pulmonary artery
    { type: 'path', props: { d: 'M 260 50 Q 280 30 300 50' }, colorFill: 'none', bwFill: 'none', colorStroke: '#1565c0', bwStroke: '#333' },
  ],
  labels: [
    { id: 'left-atrium', text: 'Left Atrium', x: 30, y: 70, targetX: 100, targetY: 80 },
    { id: 'right-atrium', text: 'Right Atrium', x: 320, y: 70, targetX: 300, targetY: 80 },
    { id: 'left-ventricle', text: 'Left Ventricle', x: 30, y: 180, targetX: 100, targetY: 180 },
    { id: 'right-ventricle', text: 'Right Ventricle', x: 320, y: 180, targetX: 300, targetY: 180 },
    { id: 'septum', text: 'Septum', x: 200, y: 280, targetX: 200, targetY: 200 },
    { id: 'aorta', text: 'Aorta', x: 200, y: 10, targetX: 200, targetY: 20 },
  ]
};

export const leafTemplate: DiagramTemplate = {
  id: 'leaf-structure',
  name: 'Leaf Structure',
  subject: 'biology',
  level: 'primary',
  category: 'plants',
  viewBox: '0 0 400 300',
  elements: [
    // Leaf outline
    { type: 'path', props: { d: 'M 200 280 Q 50 200 80 100 Q 120 20 200 20 Q 280 20 320 100 Q 350 200 200 280 Z' }, colorFill: '#81c784', bwFill: '#ddd', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Midrib
    { type: 'line', props: { x1: 200, y1: 20, x2: 200, y2: 280 }, colorFill: 'none', bwFill: 'none', colorStroke: '#1b5e20', bwStroke: '#333' },
    // Veins
    { type: 'line', props: { x1: 200, y1: 80, x2: 120, y2: 60 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    { type: 'line', props: { x1: 200, y1: 80, x2: 280, y2: 60 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    { type: 'line', props: { x1: 200, y1: 140, x2: 100, y2: 110 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    { type: 'line', props: { x1: 200, y1: 140, x2: 300, y2: 110 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    { type: 'line', props: { x1: 200, y1: 200, x2: 110, y2: 180 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    { type: 'line', props: { x1: 200, y1: 200, x2: 290, y2: 180 }, colorFill: 'none', bwFill: 'none', colorStroke: '#388e3c', bwStroke: '#555' },
    // Petiole
    { type: 'rect', props: { x: 195, y: 275, width: 10, height: 20 }, colorFill: '#8d6e63', bwFill: '#999', colorStroke: '#5d4037', bwStroke: '#333' },
  ],
  labels: [
    { id: 'lamina', text: 'Lamina (Blade)', x: 330, y: 100, targetX: 280, targetY: 100 },
    { id: 'midrib', text: 'Midrib', x: 240, y: 150, targetX: 200, targetY: 150 },
    { id: 'veins', text: 'Veins', x: 60, y: 110, targetX: 100, targetY: 110 },
    { id: 'margin', text: 'Leaf Margin', x: 340, y: 200, targetX: 300, targetY: 180 },
    { id: 'petiole', text: 'Petiole', x: 240, y: 290, targetX: 205, targetY: 285 },
    { id: 'apex', text: 'Apex', x: 200, y: 10, targetX: 200, targetY: 25 },
  ]
};

export const biologyTemplates = [
  plantCellTemplate,
  animalCellTemplate,
  heartTemplate,
  leafTemplate,
];
