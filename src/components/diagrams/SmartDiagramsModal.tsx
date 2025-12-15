import React, { useState, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import DiagramSelector from './DiagramSelector';
import DiagramRenderer from './DiagramRenderer';
import DiagramToolbar from './DiagramToolbar';
import { DiagramTemplate } from './types';
import { getTemplateById } from './templates';

interface SmartDiagramsModalProps {
  open: boolean;
  onClose: () => void;
  initialDiagramId?: string;
  suggestedDiagrams?: string[];
}

const SmartDiagramsModal: React.FC<SmartDiagramsModalProps> = ({
  open,
  onClose,
  initialDiagramId,
  suggestedDiagrams = [],
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<DiagramTemplate | null>(
    initialDiagramId ? getTemplateById(initialDiagramId) || null : null
  );
  const [zoom, setZoom] = useState(1);
  const [showLabels, setShowLabels] = useState(true);
  const [colorMode, setColorMode] = useState<'color' | 'bw'>('color');
  const svgContainerRef = useRef<HTMLDivElement>(null);

  const handleSelectDiagram = (template: DiagramTemplate) => {
    setSelectedTemplate(template);
    setZoom(1);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 2));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleResetZoom = () => setZoom(1);
  const handleToggleLabels = () => setShowLabels((s) => !s);
  const handleToggleColor = () => setColorMode((m) => (m === 'color' ? 'bw' : 'color'));

  const getSvgElement = useCallback((): SVGSVGElement | null => {
    if (!svgContainerRef.current) return null;
    return svgContainerRef.current.querySelector('svg');
  }, []);

  const handleDownloadPNG = useCallback(async () => {
    const svg = getSvgElement();
    if (!svg || !selectedTemplate) return;

    try {
      // Clone SVG and set explicit dimensions
      const clonedSvg = svg.cloneNode(true) as SVGSVGElement;
      const viewBox = selectedTemplate.viewBox.split(' ').map(Number);
      const width = viewBox[2] || 800;
      const height = viewBox[3] || 600;
      
      clonedSvg.setAttribute('width', String(width * 2));
      clonedSvg.setAttribute('height', String(height * 2));
      clonedSvg.style.transform = 'none';

      // Serialize SVG
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clonedSvg);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      // Create canvas and draw
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          
          canvas.toBlob((blob) => {
            if (blob) {
              const pngUrl = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = pngUrl;
              a.download = `${selectedTemplate.name.replace(/\s+/g, '_')}.png`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(pngUrl);
            }
          }, 'image/png');
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
      toast.success('Diagram downloaded as PNG');
    } catch (error) {
      toast.error('Failed to download PNG');
    }
  }, [getSvgElement, selectedTemplate]);

  const handleDownloadSVG = useCallback(() => {
    const svg = getSvgElement();
    if (!svg || !selectedTemplate) return;

    try {
      const clonedSvg = svg.cloneNode(true) as SVGSVGElement;
      clonedSvg.style.transform = 'none';
      
      const serializer = new XMLSerializer();
      const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clonedSvg);
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedTemplate.name.replace(/\s+/g, '_')}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Diagram downloaded as SVG');
    } catch (error) {
      toast.error('Failed to download SVG');
    }
  }, [getSvgElement, selectedTemplate]);

  const handlePrint = useCallback(() => {
    const svg = getSvgElement();
    if (!svg || !selectedTemplate) return;

    const clonedSvg = svg.cloneNode(true) as SVGSVGElement;
    clonedSvg.style.transform = 'none';
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>${selectedTemplate.name}</title>
            <style>
              body {
                margin: 0;
                padding: 20px;
                display: flex;
                flex-direction: column;
                align-items: center;
              }
              h1 {
                font-family: Arial, sans-serif;
                font-size: 18px;
                margin-bottom: 20px;
              }
              svg {
                max-width: 100%;
                height: auto;
              }
              @media print {
                body { padding: 0; }
                svg { max-height: 90vh; }
              }
            </style>
          </head>
          <body>
            <h1>${selectedTemplate.name}</h1>
            ${clonedSvg.outerHTML}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  }, [getSvgElement, selectedTemplate]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            📐 Smart Diagrams
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue={selectedTemplate ? 'view' : 'select'} className="flex-1">
          <TabsList className="w-full">
            <TabsTrigger value="select" className="flex-1">
              Select Diagram
            </TabsTrigger>
            <TabsTrigger value="view" className="flex-1" disabled={!selectedTemplate}>
              View & Export
            </TabsTrigger>
          </TabsList>

          <TabsContent value="select" className="mt-4">
            <DiagramSelector
              onSelectDiagram={handleSelectDiagram}
              selectedId={selectedTemplate?.id}
            />
          </TabsContent>

          <TabsContent value="view" className="mt-4">
            {selectedTemplate ? (
              <div className="space-y-4">
                <DiagramToolbar
                  zoom={zoom}
                  onZoomIn={handleZoomIn}
                  onZoomOut={handleZoomOut}
                  onResetZoom={handleResetZoom}
                  showLabels={showLabels}
                  onToggleLabels={handleToggleLabels}
                  colorMode={colorMode}
                  onToggleColor={handleToggleColor}
                  onDownloadPNG={handleDownloadPNG}
                  onDownloadSVG={handleDownloadSVG}
                  onPrint={handlePrint}
                />

                <div
                  ref={svgContainerRef}
                  className="bg-white rounded-lg border overflow-auto"
                  style={{ height: '400px' }}
                >
                  <div className="min-w-full min-h-full flex items-center justify-center p-4">
                    <DiagramRenderer
                      template={selectedTemplate}
                      showLabels={showLabels}
                      colorMode={colorMode}
                      zoom={zoom}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                Select a diagram from the "Select Diagram" tab
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default SmartDiagramsModal;
