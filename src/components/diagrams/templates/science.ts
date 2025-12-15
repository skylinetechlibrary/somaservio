import { DiagramTemplate } from '../types';

export const waterCycleTemplate: DiagramTemplate = {
  id: 'water-cycle',
  name: 'Water Cycle',
  subject: 'science',
  level: 'primary',
  category: 'processes',
  viewBox: '0 0 500 350',
  elements: [
    // Sky background
    { type: 'rect', props: { x: 0, y: 0, width: 500, height: 200 }, colorFill: '#e3f2fd', bwFill: '#f0f0f0', colorStroke: 'none', bwStroke: 'none' },
    // Ground
    { type: 'rect', props: { x: 0, y: 250, width: 500, height: 100 }, colorFill: '#8d6e63', bwFill: '#999', colorStroke: 'none', bwStroke: 'none' },
    // Ocean/Lake
    { type: 'path', props: { d: 'M 0 250 Q 100 230 200 250 Q 300 270 400 250 L 400 350 L 0 350 Z' }, colorFill: '#42a5f5', bwFill: '#bbb', colorStroke: '#1565c0', bwStroke: '#333' },
    // Mountain
    { type: 'polygon', props: { points: '350,250 400,100 450,250' }, colorFill: '#78909c', bwFill: '#888', colorStroke: '#455a64', bwStroke: '#333' },
    // Snow cap
    { type: 'polygon', props: { points: '385,140 400,100 415,140' }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#ccc', bwStroke: '#999' },
    // Sun
    { type: 'circle', props: { cx: 80, cy: 60, r: 35 }, colorFill: '#ffeb3b', bwFill: '#ddd', colorStroke: '#ffc107', bwStroke: '#999' },
    // Cloud 1
    { type: 'ellipse', props: { cx: 250, cy: 60, rx: 50, ry: 25 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#90a4ae', bwStroke: '#999' },
    { type: 'ellipse', props: { cx: 220, cy: 70, rx: 35, ry: 20 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#90a4ae', bwStroke: '#999' },
    { type: 'ellipse', props: { cx: 280, cy: 70, rx: 35, ry: 20 }, colorFill: '#fff', bwFill: '#fff', colorStroke: '#90a4ae', bwStroke: '#999' },
    // Evaporation arrows
    { type: 'path', props: { d: 'M 150 230 L 150 180 L 145 190 M 150 180 L 155 190' }, colorFill: 'none', bwFill: 'none', colorStroke: '#1976d2', bwStroke: '#555' },
    { type: 'path', props: { d: 'M 100 235 L 100 185 L 95 195 M 100 185 L 105 195' }, colorFill: 'none', bwFill: 'none', colorStroke: '#1976d2', bwStroke: '#555' },
    // Rain drops
    { type: 'path', props: { d: 'M 240 100 L 240 140' }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
    { type: 'path', props: { d: 'M 260 100 L 260 150' }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
    { type: 'path', props: { d: 'M 250 95 L 250 160' }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
    // Runoff arrow
    { type: 'path', props: { d: 'M 400 200 Q 350 220 300 250' }, colorFill: 'none', bwFill: 'none', colorStroke: '#4caf50', bwStroke: '#666' },
  ],
  labels: [
    { id: 'evaporation', text: 'Evaporation', x: 70, y: 200, targetX: 120, targetY: 210 },
    { id: 'condensation', text: 'Condensation', x: 280, y: 40, targetX: 250, targetY: 55 },
    { id: 'precipitation', text: 'Precipitation', x: 290, y: 130, targetX: 260, targetY: 130 },
    { id: 'collection', text: 'Collection', x: 120, y: 280, targetX: 180, targetY: 280 },
    { id: 'runoff', text: 'Runoff', x: 370, y: 200, targetX: 350, targetY: 220 },
    { id: 'sun', text: 'Sun (Heat)', x: 80, y: 110, targetX: 80, targetY: 95 },
  ]
};

export const statesOfMatterTemplate: DiagramTemplate = {
  id: 'states-of-matter',
  name: 'States of Matter',
  subject: 'science',
  level: 'primary',
  category: 'matter',
  viewBox: '0 0 500 200',
  elements: [
    // Solid container
    { type: 'rect', props: { x: 20, y: 50, width: 120, height: 120 }, colorFill: '#e3f2fd', bwFill: '#eee', colorStroke: '#1565c0', bwStroke: '#333' },
    // Solid particles (tightly packed)
    { type: 'circle', props: { cx: 50, cy: 80, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 80, cy: 80, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 110, cy: 80, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 50, cy: 110, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 80, cy: 110, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 110, cy: 110, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 50, cy: 140, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 80, cy: 140, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    { type: 'circle', props: { cx: 110, cy: 140, r: 12 }, colorFill: '#1976d2', bwFill: '#666', colorStroke: '#0d47a1', bwStroke: '#333' },
    
    // Liquid container
    { type: 'rect', props: { x: 190, y: 50, width: 120, height: 120 }, colorFill: '#e8f5e9', bwFill: '#eee', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Liquid particles (loosely arranged)
    { type: 'circle', props: { cx: 210, cy: 100, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    { type: 'circle', props: { cx: 240, cy: 85, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    { type: 'circle', props: { cx: 275, cy: 95, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    { type: 'circle', props: { cx: 220, cy: 130, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    { type: 'circle', props: { cx: 255, cy: 140, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    { type: 'circle', props: { cx: 285, cy: 125, r: 12 }, colorFill: '#4caf50', bwFill: '#888', colorStroke: '#1b5e20', bwStroke: '#333' },
    
    // Gas container
    { type: 'rect', props: { x: 360, y: 50, width: 120, height: 120 }, colorFill: '#fce4ec', bwFill: '#eee', colorStroke: '#c2185b', bwStroke: '#333' },
    // Gas particles (spread out)
    { type: 'circle', props: { cx: 380, cy: 70, r: 10 }, colorFill: '#e91e63', bwFill: '#aaa', colorStroke: '#880e4f', bwStroke: '#333' },
    { type: 'circle', props: { cx: 450, cy: 90, r: 10 }, colorFill: '#e91e63', bwFill: '#aaa', colorStroke: '#880e4f', bwStroke: '#333' },
    { type: 'circle', props: { cx: 400, cy: 130, r: 10 }, colorFill: '#e91e63', bwFill: '#aaa', colorStroke: '#880e4f', bwStroke: '#333' },
    { type: 'circle', props: { cx: 460, cy: 150, r: 10 }, colorFill: '#e91e63', bwFill: '#aaa', colorStroke: '#880e4f', bwStroke: '#333' },
    { type: 'circle', props: { cx: 420, cy: 80, r: 10 }, colorFill: '#e91e63', bwFill: '#aaa', colorStroke: '#880e4f', bwStroke: '#333' },
  ],
  labels: [
    { id: 'solid', text: 'SOLID', x: 80, y: 40, targetX: 80, targetY: 50 },
    { id: 'solid-desc', text: 'Fixed shape', x: 80, y: 185, targetX: 80, targetY: 175 },
    { id: 'liquid', text: 'LIQUID', x: 250, y: 40, targetX: 250, targetY: 50 },
    { id: 'liquid-desc', text: 'Takes container shape', x: 250, y: 185, targetX: 250, targetY: 175 },
    { id: 'gas', text: 'GAS', x: 420, y: 40, targetX: 420, targetY: 50 },
    { id: 'gas-desc', text: 'Fills all space', x: 420, y: 185, targetX: 420, targetY: 175 },
  ]
};

export const photosynthesisTemplate: DiagramTemplate = {
  id: 'photosynthesis',
  name: 'Photosynthesis',
  subject: 'science',
  level: 'primary',
  category: 'processes',
  viewBox: '0 0 500 350',
  elements: [
    // Plant pot
    { type: 'path', props: { d: 'M 180 320 L 200 250 L 300 250 L 320 320 Z' }, colorFill: '#8d6e63', bwFill: '#999', colorStroke: '#5d4037', bwStroke: '#333' },
    // Soil
    { type: 'rect', props: { x: 200, y: 250, width: 100, height: 20 }, colorFill: '#5d4037', bwFill: '#666', colorStroke: '#3e2723', bwStroke: '#333' },
    // Stem
    { type: 'rect', props: { x: 245, y: 150, width: 10, height: 100 }, colorFill: '#66bb6a', bwFill: '#888', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Leaves
    { type: 'ellipse', props: { cx: 200, cy: 140, rx: 50, ry: 25, transform: 'rotate(-30 200 140)' }, colorFill: '#81c784', bwFill: '#aaa', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'ellipse', props: { cx: 300, cy: 140, rx: 50, ry: 25, transform: 'rotate(30 300 140)' }, colorFill: '#81c784', bwFill: '#aaa', colorStroke: '#2e7d32', bwStroke: '#333' },
    { type: 'ellipse', props: { cx: 250, cy: 100, rx: 45, ry: 22 }, colorFill: '#66bb6a', bwFill: '#999', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Sun
    { type: 'circle', props: { cx: 80, cy: 60, r: 40 }, colorFill: '#ffeb3b', bwFill: '#ddd', colorStroke: '#ffc107', bwStroke: '#999' },
    // Sun rays
    { type: 'line', props: { x1: 130, y1: 60, x2: 180, y2: 100 }, colorFill: 'none', bwFill: 'none', colorStroke: '#ffc107', bwStroke: '#999' },
    { type: 'line', props: { x1: 120, y1: 90, x2: 170, y2: 120 }, colorFill: 'none', bwFill: 'none', colorStroke: '#ffc107', bwStroke: '#999' },
    // CO2 arrow
    { type: 'path', props: { d: 'M 400 120 L 320 120 L 330 115 M 320 120 L 330 125' }, colorFill: 'none', bwFill: 'none', colorStroke: '#78909c', bwStroke: '#666' },
    // O2 arrow
    { type: 'path', props: { d: 'M 320 80 L 400 80 L 390 75 M 400 80 L 390 85' }, colorFill: 'none', bwFill: 'none', colorStroke: '#42a5f5', bwStroke: '#666' },
    // Water arrow from roots
    { type: 'path', props: { d: 'M 250 280 L 250 260 L 245 265 M 250 260 L 255 265' }, colorFill: 'none', bwFill: 'none', colorStroke: '#2196f3', bwStroke: '#666' },
    // Roots
    { type: 'path', props: { d: 'M 250 270 Q 230 290 220 310' }, colorFill: 'none', bwFill: 'none', colorStroke: '#8d6e63', bwStroke: '#666' },
    { type: 'path', props: { d: 'M 250 270 Q 270 290 280 310' }, colorFill: 'none', bwFill: 'none', colorStroke: '#8d6e63', bwStroke: '#666' },
  ],
  labels: [
    { id: 'sunlight', text: 'Sunlight', x: 80, y: 20, targetX: 80, targetY: 40 },
    { id: 'co2', text: 'Carbon Dioxide (CO₂)', x: 420, y: 120, targetX: 380, targetY: 120 },
    { id: 'o2', text: 'Oxygen (O₂)', x: 420, y: 80, targetX: 380, targetY: 80 },
    { id: 'water', text: 'Water (H₂O)', x: 280, y: 290, targetX: 255, targetY: 280 },
    { id: 'glucose', text: 'Glucose (food)', x: 250, y: 70, targetX: 250, targetY: 90 },
    { id: 'chlorophyll', text: 'Chlorophyll in leaves', x: 140, y: 160, targetX: 200, targetY: 140 },
  ]
};

export const scienceTemplates = [
  waterCycleTemplate,
  statesOfMatterTemplate,
  photosynthesisTemplate,
];
