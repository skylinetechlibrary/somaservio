import React from 'react';
import { DiagramTemplate, DiagramElement } from './types';

interface DiagramRendererProps {
  template: DiagramTemplate;
  showLabels: boolean;
  colorMode: 'color' | 'bw';
  zoom: number;
}

const DiagramRenderer: React.FC<DiagramRendererProps> = ({
  template,
  showLabels,
  colorMode,
  zoom,
}) => {
  const renderElement = (element: DiagramElement, index: number) => {
    const fill = colorMode === 'color' ? element.colorFill : element.bwFill;
    const stroke = colorMode === 'color' ? element.colorStroke : element.bwStroke;
    
    const baseProps = {
      key: index,
      fill: fill || 'none',
      stroke: stroke || '#333',
      strokeWidth: element.type === 'line' || element.type === 'path' ? 2 : 1.5,
    };

    switch (element.type) {
      case 'rect':
        return <rect {...baseProps} {...element.props} />;
      case 'circle':
        return <circle {...baseProps} {...element.props} />;
      case 'ellipse':
        return <ellipse {...baseProps} {...element.props} />;
      case 'line':
        return <line {...baseProps} {...element.props} />;
      case 'polygon':
        return <polygon {...baseProps} {...element.props} />;
      case 'path':
        return <path {...baseProps} {...element.props} />;
      case 'text':
        return <text {...baseProps} {...element.props} />;
      default:
        return null;
    }
  };

  const renderLabels = () => {
    if (!showLabels) return null;

    return template.labels.map((label, index) => (
      <g key={`label-${index}`}>
        {/* Line from label to target */}
        <line
          x1={label.x}
          y1={label.y}
          x2={label.targetX}
          y2={label.targetY}
          stroke={colorMode === 'color' ? '#666' : '#888'}
          strokeWidth={1}
          strokeDasharray="3,3"
        />
        {/* Label background */}
        <rect
          x={label.x - (label.text.length * 4)}
          y={label.y - 10}
          width={label.text.length * 8}
          height={16}
          fill="white"
          stroke="none"
          rx={3}
        />
        {/* Label text */}
        <text
          x={label.x}
          y={label.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="11"
          fontFamily="Arial, sans-serif"
          fill={colorMode === 'color' ? '#333' : '#111'}
          fontWeight="500"
        >
          {label.text}
        </text>
      </g>
    ));
  };

  return (
    <svg
      viewBox={template.viewBox}
      className="w-full h-full"
      style={{
        transform: `scale(${zoom})`,
        transformOrigin: 'center center',
      }}
    >
      {/* Background */}
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        fill="white"
      />
      
      {/* Diagram elements */}
      {template.elements.map((element, index) => renderElement(element, index))}
      
      {/* Labels */}
      {renderLabels()}
      
      {/* Title */}
      <text
        x="50%"
        y="15"
        textAnchor="middle"
        fontSize="14"
        fontFamily="Arial, sans-serif"
        fontWeight="bold"
        fill={colorMode === 'color' ? '#1a1a1a' : '#000'}
      >
        {template.name}
      </text>
    </svg>
  );
};

export default DiagramRenderer;
