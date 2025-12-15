import React from 'react';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import {
  ZoomIn,
  ZoomOut,
  Tag,
  Palette,
  Download,
  Printer,
  RotateCcw,
} from 'lucide-react';

interface DiagramToolbarProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  colorMode: 'color' | 'bw';
  onToggleColor: () => void;
  onDownloadPNG: () => void;
  onDownloadSVG: () => void;
  onPrint: () => void;
}

const DiagramToolbar: React.FC<DiagramToolbarProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  showLabels,
  onToggleLabels,
  colorMode,
  onToggleColor,
  onDownloadPNG,
  onDownloadSVG,
  onPrint,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2 p-2 bg-muted/50 rounded-lg border">
      {/* Zoom controls */}
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          onClick={onZoomOut}
          disabled={zoom <= 0.5}
          title="Zoom out"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium w-12 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={onZoomIn}
          disabled={zoom >= 2}
          title="Zoom in"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onResetZoom}
          title="Reset zoom"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>

      <div className="w-px h-6 bg-border" />

      {/* Toggle controls */}
      <Toggle
        pressed={showLabels}
        onPressedChange={onToggleLabels}
        aria-label="Toggle labels"
        title="Toggle labels"
      >
        <Tag className="h-4 w-4 mr-1" />
        Labels
      </Toggle>

      <Toggle
        pressed={colorMode === 'color'}
        onPressedChange={onToggleColor}
        aria-label="Toggle color mode"
        title="Toggle color/B&W"
      >
        <Palette className="h-4 w-4 mr-1" />
        {colorMode === 'color' ? 'Color' : 'B&W'}
      </Toggle>

      <div className="w-px h-6 bg-border" />

      {/* Export controls */}
      <Button
        variant="outline"
        size="sm"
        onClick={onDownloadPNG}
        title="Download as PNG"
      >
        <Download className="h-4 w-4 mr-1" />
        PNG
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={onDownloadSVG}
        title="Download as SVG"
      >
        <Download className="h-4 w-4 mr-1" />
        SVG
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={onPrint}
        title="Print diagram"
      >
        <Printer className="h-4 w-4 mr-1" />
        Print
      </Button>
    </div>
  );
};

export default DiagramToolbar;
