import { DiagramTemplate } from '../types';

export const compassTemplate: DiagramTemplate = {
  id: 'compass-directions',
  name: 'Compass Directions',
  subject: 'geography',
  level: 'primary',
  category: 'maps',
  viewBox: '0 0 300 300',
  elements: [
    // Outer circle
    { type: 'circle', props: { cx: 150, cy: 150, r: 120 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#37474f', bwStroke: '#333' },
    // Inner circle
    { type: 'circle', props: { cx: 150, cy: 150, r: 100 }, colorFill: '#eceff1', bwFill: '#f5f5f5', colorStroke: '#546e7a', bwStroke: '#555' },
    // Center circle
    { type: 'circle', props: { cx: 150, cy: 150, r: 15 }, colorFill: '#37474f', bwFill: '#333', colorStroke: '#263238', bwStroke: '#111' },
    
    // North arrow (red)
    { type: 'polygon', props: { points: '150,40 140,150 150,130 160,150' }, colorFill: '#c62828', bwFill: '#666', colorStroke: '#b71c1c', bwStroke: '#333' },
    // South arrow
    { type: 'polygon', props: { points: '150,260 140,150 150,170 160,150' }, colorFill: '#37474f', bwFill: '#999', colorStroke: '#263238', bwStroke: '#333' },
    // East arrow
    { type: 'polygon', props: { points: '260,150 150,140 170,150 150,160' }, colorFill: '#37474f', bwFill: '#999', colorStroke: '#263238', bwStroke: '#333' },
    // West arrow
    { type: 'polygon', props: { points: '40,150 150,140 130,150 150,160' }, colorFill: '#37474f', bwFill: '#999', colorStroke: '#263238', bwStroke: '#333' },
    
    // Diagonal lines
    { type: 'line', props: { x1: 80, y1: 80, x2: 130, y2: 130 }, colorFill: 'none', bwFill: 'none', colorStroke: '#78909c', bwStroke: '#888' },
    { type: 'line', props: { x1: 220, y1: 80, x2: 170, y2: 130 }, colorFill: 'none', bwFill: 'none', colorStroke: '#78909c', bwStroke: '#888' },
    { type: 'line', props: { x1: 80, y1: 220, x2: 130, y2: 170 }, colorFill: 'none', bwFill: 'none', colorStroke: '#78909c', bwStroke: '#888' },
    { type: 'line', props: { x1: 220, y1: 220, x2: 170, y2: 170 }, colorFill: 'none', bwFill: 'none', colorStroke: '#78909c', bwStroke: '#888' },
  ],
  labels: [
    { id: 'north', text: 'N', x: 150, y: 25, targetX: 150, targetY: 35 },
    { id: 'south', text: 'S', x: 150, y: 280, targetX: 150, targetY: 270 },
    { id: 'east', text: 'E', x: 280, y: 150, targetX: 270, targetY: 150 },
    { id: 'west', text: 'W', x: 20, y: 150, targetX: 30, targetY: 150 },
    { id: 'ne', text: 'NE', x: 235, y: 65, targetX: 220, targetY: 80 },
    { id: 'nw', text: 'NW', x: 65, y: 65, targetX: 80, targetY: 80 },
    { id: 'se', text: 'SE', x: 235, y: 235, targetX: 220, targetY: 220 },
    { id: 'sw', text: 'SW', x: 65, y: 235, targetX: 80, targetY: 220 },
  ]
};

export const weatherInstrumentsTemplate: DiagramTemplate = {
  id: 'weather-instruments',
  name: 'Weather Instruments',
  subject: 'geography',
  level: 'primary',
  category: 'weather',
  viewBox: '0 0 500 300',
  elements: [
    // Thermometer
    { type: 'rect', props: { x: 45, y: 30, width: 10, height: 180 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#333', bwStroke: '#333' },
    { type: 'circle', props: { cx: 50, cy: 230, r: 20 }, colorFill: '#ef5350', bwFill: '#999', colorStroke: '#333', bwStroke: '#333' },
    { type: 'rect', props: { x: 47, y: 120, width: 6, height: 110 }, colorFill: '#ef5350', bwFill: '#999', colorStroke: 'none', bwStroke: 'none' },
    // Thermometer scale marks
    { type: 'line', props: { x1: 55, y1: 50, x2: 65, y2: 50 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 55, y1: 100, x2: 65, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 55, y1: 150, x2: 65, y2: 150 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    
    // Rain gauge
    { type: 'path', props: { d: 'M 150 250 L 150 100 L 200 100 L 200 250 Z' }, colorFill: '#e3f2fd', bwFill: '#eee', colorStroke: '#1565c0', bwStroke: '#333' },
    { type: 'rect', props: { x: 150, y: 180, width: 50, height: 70 }, colorFill: '#42a5f5', bwFill: '#bbb', colorStroke: 'none', bwStroke: 'none' },
    // Scale marks
    { type: 'line', props: { x1: 150, y1: 130, x2: 160, y2: 130 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 150, y1: 160, x2: 160, y2: 160 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 150, y1: 190, x2: 160, y2: 190 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 150, y1: 220, x2: 160, y2: 220 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    
    // Wind vane
    { type: 'line', props: { x1: 300, y1: 250, x2: 300, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#5d4037', bwStroke: '#333' },
    { type: 'polygon', props: { points: '300,80 280,120 300,110 320,120' }, colorFill: '#78909c', bwFill: '#aaa', colorStroke: '#455a64', bwStroke: '#333' },
    { type: 'polygon', props: { points: '300,110 290,140 300,130 310,140' }, colorFill: '#90a4ae', bwFill: '#ccc', colorStroke: '#455a64', bwStroke: '#333' },
    
    // Barometer (simple)
    { type: 'circle', props: { cx: 420, cy: 170, r: 60 }, colorFill: '#fff8e1', bwFill: '#eee', colorStroke: '#ff8f00', bwStroke: '#333' },
    { type: 'circle', props: { cx: 420, cy: 170, r: 50 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#ffa000', bwStroke: '#555' },
    // Dial
    { type: 'line', props: { x1: 420, y1: 170, x2: 450, y2: 140 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'circle', props: { cx: 420, cy: 170, r: 5 }, colorFill: '#333', bwFill: '#333', colorStroke: '#111', bwStroke: '#111' },
  ],
  labels: [
    { id: 'thermometer', text: 'Thermometer', x: 50, y: 270, targetX: 50, targetY: 255 },
    { id: 'thermo-use', text: '(Temperature)', x: 50, y: 285, targetX: 50, targetY: 285 },
    { id: 'rain-gauge', text: 'Rain Gauge', x: 175, y: 270, targetX: 175, targetY: 255 },
    { id: 'rain-use', text: '(Rainfall)', x: 175, y: 285, targetX: 175, targetY: 285 },
    { id: 'wind-vane', text: 'Wind Vane', x: 300, y: 270, targetX: 300, targetY: 255 },
    { id: 'wind-use', text: '(Wind Direction)', x: 300, y: 285, targetX: 300, targetY: 285 },
    { id: 'barometer', text: 'Barometer', x: 420, y: 270, targetX: 420, targetY: 255 },
    { id: 'baro-use', text: '(Air Pressure)', x: 420, y: 285, targetX: 420, targetY: 285 },
  ]
};

export const mapSymbolsTemplate: DiagramTemplate = {
  id: 'map-symbols',
  name: 'Map Symbols',
  subject: 'geography',
  level: 'primary',
  category: 'maps',
  viewBox: '0 0 500 350',
  elements: [
    // Road symbol
    { type: 'rect', props: { x: 20, y: 30, width: 80, height: 30 }, colorFill: '#ffcc80', bwFill: '#ddd', colorStroke: '#ef6c00', bwStroke: '#333' },
    { type: 'line', props: { x1: 20, y1: 45, x2: 100, y2: 45 }, colorFill: 'none', bwFill: 'none', colorStroke: '#fff', bwStroke: '#fff' },
    
    // Railway
    { type: 'line', props: { x1: 20, y1: 100, x2: 100, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 30, y1: 95, x2: 30, y2: 105 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 50, y1: 95, x2: 50, y2: 105 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 70, y1: 95, x2: 70, y2: 105 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 90, y1: 95, x2: 90, y2: 105 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    
    // River
    { type: 'path', props: { d: 'M 20 160 Q 40 150 60 160 Q 80 170 100 160' }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
    
    // Church
    { type: 'rect', props: { x: 40, y: 210, width: 40, height: 30 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 60, y1: 195, x2: 60, y2: 210 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    { type: 'line', props: { x1: 55, y1: 200, x2: 65, y2: 200 }, colorFill: 'none', bwFill: 'none', colorStroke: '#333', bwStroke: '#333' },
    
    // Hospital (H in square)
    { type: 'rect', props: { x: 40, y: 280, width: 40, height: 40 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#c62828', bwStroke: '#333' },
    { type: 'line', props: { x1: 50, y1: 290, x2: 50, y2: 310 }, colorFill: 'none', bwFill: 'none', colorStroke: '#c62828', bwStroke: '#333' },
    { type: 'line', props: { x1: 70, y1: 290, x2: 70, y2: 310 }, colorFill: 'none', bwFill: 'none', colorStroke: '#c62828', bwStroke: '#333' },
    { type: 'line', props: { x1: 50, y1: 300, x2: 70, y2: 300 }, colorFill: 'none', bwFill: 'none', colorStroke: '#c62828', bwStroke: '#333' },
    
    // Forest (trees)
    { type: 'circle', props: { cx: 200, cy: 40, r: 15 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'circle', props: { cx: 220, cy: 50, r: 15 }, colorFill: '#66bb6a', bwFill: '#999', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'circle', props: { cx: 240, cy: 40, r: 15 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#2e7d32', bwStroke: '#333' },
    
    // Mountain
    { type: 'polygon', props: { points: '200,130 220,90 240,130' }, colorFill: '#8d6e63', bwFill: '#aaa', colorStroke: '#5d4037', bwStroke: '#333' },
    { type: 'polygon', props: { points: '210,105 220,90 230,105' }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#ccc', bwStroke: '#999' },
    
    // School
    { type: 'rect', props: { x: 190, y: 170, width: 50, height: 35 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#333', bwStroke: '#333' },
    { type: 'polygon', props: { points: '190,170 215,150 240,170' }, colorFill: '#c62828', bwFill: '#888', colorStroke: '#b71c1c', bwStroke: '#333' },
    { type: 'rect', props: { x: 210, y: 185, width: 10, height: 20 }, colorFill: '#8d6e63', bwFill: '#666', colorStroke: '#5d4037', bwStroke: '#333' },
    
    // Bridge
    { type: 'path', props: { d: 'M 180 280 Q 220 260 260 280' }, colorFill: 'none', bwFill: 'none', colorStroke: '#795548', bwStroke: '#333' },
    { type: 'line', props: { x1: 180, y1: 280, x2: 180, y2: 300 }, colorFill: 'none', bwFill: 'none', colorStroke: '#795548', bwStroke: '#333' },
    { type: 'line', props: { x1: 260, y1: 280, x2: 260, y2: 300 }, colorFill: 'none', bwFill: 'none', colorStroke: '#795548', bwStroke: '#333' },
    { type: 'line', props: { x1: 180, y1: 300, x2: 260, y2: 300 }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
  ],
  labels: [
    { id: 'road', text: 'Road', x: 140, y: 45, targetX: 105, targetY: 45 },
    { id: 'railway', text: 'Railway', x: 140, y: 100, targetX: 105, targetY: 100 },
    { id: 'river', text: 'River', x: 140, y: 160, targetX: 105, targetY: 160 },
    { id: 'church', text: 'Church', x: 140, y: 225, targetX: 85, targetY: 225 },
    { id: 'hospital', text: 'Hospital', x: 140, y: 300, targetX: 85, targetY: 300 },
    { id: 'forest', text: 'Forest', x: 300, y: 45, targetX: 260, targetY: 45 },
    { id: 'mountain', text: 'Mountain', x: 300, y: 110, targetX: 245, targetY: 110 },
    { id: 'school', text: 'School', x: 300, y: 185, targetX: 245, targetY: 185 },
    { id: 'bridge', text: 'Bridge', x: 300, y: 290, targetX: 265, targetY: 290 },
  ]
};

export const geographyTemplates = [
  compassTemplate,
  weatherInstrumentsTemplate,
  mapSymbolsTemplate,
];
