import { DiagramTemplate } from '../types';

export const scientificMethodTemplate: DiagramTemplate = {
  id: 'scientific-method',
  name: 'Scientific Method',
  subject: 'flowcharts',
  level: 'primary',
  category: 'procedures',
  viewBox: '0 0 300 450',
  elements: [
    // Step 1: Question
    { type: 'rect', props: { x: 75, y: 20, width: 150, height: 50, rx: 10 }, colorFill: '#ffcdd2', bwFill: '#eee', colorStroke: '#c62828', bwStroke: '#333' },
    // Arrow 1
    { type: 'line', props: { x1: 150, y1: 70, x2: 150, y2: 90 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '150,95 145,85 155,85' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Step 2: Research
    { type: 'rect', props: { x: 75, y: 100, width: 150, height: 50, rx: 10 }, colorFill: '#ffe0b2', bwFill: '#eee', colorStroke: '#ef6c00', bwStroke: '#333' },
    // Arrow 2
    { type: 'line', props: { x1: 150, y1: 150, x2: 150, y2: 170 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '150,175 145,165 155,165' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Step 3: Hypothesis
    { type: 'rect', props: { x: 75, y: 180, width: 150, height: 50, rx: 10 }, colorFill: '#fff9c4', bwFill: '#eee', colorStroke: '#f9a825', bwStroke: '#333' },
    // Arrow 3
    { type: 'line', props: { x1: 150, y1: 230, x2: 150, y2: 250 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '150,255 145,245 155,245' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Step 4: Experiment
    { type: 'rect', props: { x: 75, y: 260, width: 150, height: 50, rx: 10 }, colorFill: '#c8e6c9', bwFill: '#eee', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Arrow 4
    { type: 'line', props: { x1: 150, y1: 310, x2: 150, y2: 330 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '150,335 145,325 155,325' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Step 5: Conclusion
    { type: 'rect', props: { x: 75, y: 340, width: 150, height: 50, rx: 10 }, colorFill: '#bbdefb', bwFill: '#eee', colorStroke: '#1565c0', bwStroke: '#333' },
    // Feedback arrow
    { type: 'path', props: { d: 'M 60 365 L 40 365 L 40 125 L 75 125' }, colorFill: 'none', bwFill: 'none', colorStroke: '#9e9e9e', bwStroke: '#999' },
    { type: 'polygon', props: { points: '75,125 65,120 65,130' }, colorFill: '#9e9e9e', bwFill: '#999', colorStroke: '#9e9e9e', bwStroke: '#999' },
  ],
  labels: [
    { id: 'step1', text: '1. Ask a Question', x: 150, y: 45, targetX: 150, targetY: 45 },
    { id: 'step2', text: '2. Do Research', x: 150, y: 125, targetX: 150, targetY: 125 },
    { id: 'step3', text: '3. Make Hypothesis', x: 150, y: 205, targetX: 150, targetY: 205 },
    { id: 'step4', text: '4. Experiment', x: 150, y: 285, targetX: 150, targetY: 285 },
    { id: 'step5', text: '5. Conclusion', x: 150, y: 365, targetX: 150, targetY: 365 },
    { id: 'feedback', text: 'Try Again', x: 25, y: 240, targetX: 40, targetY: 240 },
  ]
};

export const decisionFlowTemplate: DiagramTemplate = {
  id: 'decision-flow',
  name: 'Decision Making',
  subject: 'flowcharts',
  level: 'primary',
  category: 'procedures',
  viewBox: '0 0 400 350',
  elements: [
    // Start (oval)
    { type: 'ellipse', props: { cx: 200, cy: 30, rx: 50, ry: 25 }, colorFill: '#c8e6c9', bwFill: '#ddd', colorStroke: '#2e7d32', bwStroke: '#333' },
    // Arrow to decision
    { type: 'line', props: { x1: 200, y1: 55, x2: 200, y2: 80 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '200,85 195,75 205,75' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Decision diamond
    { type: 'polygon', props: { points: '200,90 280,150 200,210 120,150' }, colorFill: '#fff9c4', bwFill: '#eee', colorStroke: '#f9a825', bwStroke: '#333' },
    
    // Yes path (right)
    { type: 'line', props: { x1: 280, y1: 150, x2: 320, y2: 150 }, colorFill: 'none', bwFill: 'none', colorStroke: '#2e7d32', bwStroke: '#666' },
    { type: 'polygon', props: { points: '325,150 315,145 315,155' }, colorFill: '#2e7d32', bwFill: '#666', colorStroke: '#2e7d32', bwStroke: '#666' },
    // Yes action
    { type: 'rect', props: { x: 300, y: 125, width: 80, height: 50, rx: 5 }, colorFill: '#c8e6c9', bwFill: '#ddd', colorStroke: '#2e7d32', bwStroke: '#333' },
    
    // No path (left)
    { type: 'line', props: { x1: 120, y1: 150, x2: 80, y2: 150 }, colorFill: 'none', bwFill: 'none', colorStroke: '#c62828', bwStroke: '#666' },
    { type: 'polygon', props: { points: '75,150 85,145 85,155' }, colorFill: '#c62828', bwFill: '#666', colorStroke: '#c62828', bwStroke: '#666' },
    // No action
    { type: 'rect', props: { x: 20, y: 125, width: 80, height: 50, rx: 5 }, colorFill: '#ffcdd2', bwFill: '#ddd', colorStroke: '#c62828', bwStroke: '#333' },
    
    // Down arrow from decision
    { type: 'line', props: { x1: 200, y1: 210, x2: 200, y2: 240 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '200,245 195,235 205,235' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    // Process box
    { type: 'rect', props: { x: 125, y: 250, width: 150, height: 50, rx: 5 }, colorFill: '#bbdefb', bwFill: '#ddd', colorStroke: '#1565c0', bwStroke: '#333' },
    
    // End (oval)
    { type: 'ellipse', props: { cx: 200, cy: 330, rx: 50, ry: 20 }, colorFill: '#e1bee7', bwFill: '#ddd', colorStroke: '#7b1fa2', bwStroke: '#333' },
    // Arrow to end
    { type: 'line', props: { x1: 200, y1: 300, x2: 200, y2: 310 }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
  ],
  labels: [
    { id: 'start', text: 'START', x: 200, y: 30, targetX: 200, targetY: 30 },
    { id: 'decision', text: 'Decision?', x: 200, y: 150, targetX: 200, targetY: 150 },
    { id: 'yes', text: 'YES', x: 300, y: 135, targetX: 295, targetY: 140 },
    { id: 'yes-action', text: 'Action A', x: 340, y: 150, targetX: 340, targetY: 150 },
    { id: 'no', text: 'NO', x: 100, y: 135, targetX: 105, targetY: 140 },
    { id: 'no-action', text: 'Action B', x: 60, y: 150, targetX: 60, targetY: 150 },
    { id: 'process', text: 'Continue Process', x: 200, y: 275, targetX: 200, targetY: 275 },
    { id: 'end', text: 'END', x: 200, y: 330, targetX: 200, targetY: 330 },
  ]
};

export const lifecycleTemplate: DiagramTemplate = {
  id: 'lifecycle',
  name: 'Life Cycle',
  subject: 'flowcharts',
  level: 'primary',
  category: 'cycles',
  viewBox: '0 0 400 400',
  elements: [
    // Central circle
    { type: 'circle', props: { cx: 200, cy: 200, r: 120 }, colorFill: 'none', bwFill: 'none', colorStroke: '#90a4ae', bwStroke: '#999' },
    
    // Stage 1 (top) - Egg
    { type: 'ellipse', props: { cx: 200, cy: 70, rx: 40, ry: 30 }, colorFill: '#fff9c4', bwFill: '#eee', colorStroke: '#f9a825', bwStroke: '#333' },
    
    // Stage 2 (right) - Larva
    { type: 'ellipse', props: { cx: 330, cy: 200, rx: 40, ry: 25 }, colorFill: '#c8e6c9', bwFill: '#ddd', colorStroke: '#2e7d32', bwStroke: '#333' },
    
    // Stage 3 (bottom) - Pupa
    { type: 'ellipse', props: { cx: 200, cy: 330, rx: 35, ry: 30 }, colorFill: '#d7ccc8', bwFill: '#ccc', colorStroke: '#795548', bwStroke: '#333' },
    
    // Stage 4 (left) - Adult
    { type: 'ellipse', props: { cx: 70, cy: 200, rx: 45, ry: 30 }, colorFill: '#bbdefb', bwFill: '#ddd', colorStroke: '#1565c0', bwStroke: '#333' },
    
    // Arrows (curved)
    { type: 'path', props: { d: 'M 230 85 Q 300 120 315 170' }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '320,175 310,165 325,165' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    { type: 'path', props: { d: 'M 315 230 Q 280 300 230 315' }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '225,320 235,310 235,325' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    { type: 'path', props: { d: 'M 170 315 Q 120 280 90 230' }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '85,225 95,235 80,235' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
    
    { type: 'path', props: { d: 'M 90 170 Q 120 100 170 85' }, colorFill: 'none', bwFill: 'none', colorStroke: '#666', bwStroke: '#666' },
    { type: 'polygon', props: { points: '175,80 165,90 165,75' }, colorFill: '#666', bwFill: '#666', colorStroke: '#666', bwStroke: '#666' },
  ],
  labels: [
    { id: 'stage1', text: '1. Egg', x: 200, y: 70, targetX: 200, targetY: 70 },
    { id: 'stage2', text: '2. Larva', x: 330, y: 200, targetX: 330, targetY: 200 },
    { id: 'stage3', text: '3. Pupa', x: 200, y: 330, targetX: 200, targetY: 330 },
    { id: 'stage4', text: '4. Adult', x: 70, y: 200, targetX: 70, targetY: 200 },
    { id: 'title', text: 'Life Cycle', x: 200, y: 200, targetX: 200, targetY: 200 },
  ]
};

export const flowchartTemplates = [
  scientificMethodTemplate,
  decisionFlowTemplate,
  lifecycleTemplate,
];
