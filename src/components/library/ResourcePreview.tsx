import { useState, useEffect, useRef } from "react";
import { X, Download, FileText, Calendar, User, Book, Eye, ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";
import PdfMobileViewer from "@/components/library/pdf/PdfMobileViewer";

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  source_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  created_at: string;
  download_count: number;
}

interface ResourcePreviewProps {
  resource: Resource;
  onClose: () => void;
  onDownload: () => void;
}

const ResourcePreview = ({ resource, onClose, onDownload }: ResourcePreviewProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    loadPreview();
  }, [resource.file_path]);

  const playPageFlipSound = () => {
    // Create a simple page flip sound using Web Audio API
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
    } catch (error) {
      // Fallback if Web Audio API is not supported
      console.log('Audio context not supported');
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(prev => prev + 1);
      playPageFlipSound();
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(prev => prev - 1);
      playPageFlipSound();
    }
  };

  const handlePrint = (printAll: boolean = false) => {
    if (previewUrl) {
      const printWindow = window.open(previewUrl, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          if (!printAll && isPdfFile(resource.file_type)) {
            // For single page PDF printing, we would need additional PDF.js integration
            // For now, open the print dialog normally
          }
          printWindow.print();
        };
      }
    }
  };

  const loadPreview = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const { data, error: downloadError } = await supabase.storage
        .from('library-resources')
        .createSignedUrl(resource.file_path, 3600); // 1 hour expiry

      if (downloadError) {
        throw downloadError;
      }

      setPreviewUrl(data.signedUrl);
      
      // For PDFs, we'll estimate page count (this would need PDF.js for accurate count)
      if (isPdfFile(resource.file_type)) {
        setTotalPages(1);
      }
    } catch (err) {
      console.error('Preview loading error:', err);
      setError('Failed to load preview');
    } finally {
      setLoading(false);
    }
  };

  const isImageFile = (fileType: string) => {
    return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(fileType?.toLowerCase() || '');
  };

  const isPdfFile = (fileType: string) => {
    return fileType?.toLowerCase() === 'pdf';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const renderPreviewContent = () => {
    const previewHeight = isMobile ? "calc(100vh - 140px)" : "75vh";
    const minHeight = isMobile ? "calc(100vh - 140px)" : "560px";
    
    if (loading) {
      return (
        <div className={`flex items-center justify-center bg-muted/10 rounded-lg`} style={{ height: previewHeight, minHeight }}>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-2 text-muted-foreground">Loading preview...</span>
        </div>
      );
    }

    if (error || !previewUrl) {
      return (
        <div className={`flex flex-col items-center justify-center bg-muted/10 rounded-lg`} style={{ height: previewHeight, minHeight }}>
          <FileText className="h-16 w-16 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-2">Preview not available</p>
          <p className="text-sm text-muted-foreground">
            {error || 'This file type cannot be previewed'}
          </p>
          <Button onClick={onDownload} className="mt-4">
            <Download className="h-4 w-4 mr-2" />
            Download to View
          </Button>
        </div>
      );
    }

    if (isImageFile(resource.file_type)) {
      return (
        <div className={`flex justify-center bg-muted/10 rounded-lg p-4 overflow-hidden`} style={{ height: previewHeight, minHeight }}>
          <img 
            src={previewUrl} 
            alt={resource.title}
            className="max-h-full max-w-full object-contain rounded"
            onError={() => setError('Failed to load image')}
          />
        </div>
      );
    }

    if (isPdfFile(resource.file_type)) {
      return (
        <div className="bg-muted/10 rounded-lg relative" style={{ height: previewHeight, minHeight }}>
          {isMobile ? (
            <PdfMobileViewer url={previewUrl} page={currentPage} onPageCount={(n) => setTotalPages(n)} />
          ) : (
            <iframe 
              ref={iframeRef}
              src={`${previewUrl}#page=${currentPage}&toolbar=0&navpanes=0&scrollbar=0&zoom=page-fit`}
              className="w-full h-full rounded-lg"
              title={resource.title}
            />
          )}
          
          {isMobile && (
            <>
              <Button
                onClick={handlePrevPage}
                variant="secondary"
                size="lg"
                disabled={currentPage <= 1}
                className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-background/90 hover:bg-background shadow-lg z-10"
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
              <Button
                onClick={handleNextPage}
                variant="secondary"
                size="lg"
                disabled={currentPage >= totalPages}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-background/90 hover:bg-background shadow-lg z-10"
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
              <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 bg-background/90 px-3 py-1 rounded-full text-sm text-muted-foreground z-10">
                Page {currentPage} of {totalPages}
              </div>
            </>
          )}
        </div>
      );
    }

    // For other file types, show download option
    return (
      <div className={`flex flex-col items-center justify-center bg-muted/10 rounded-lg`} style={{ height: previewHeight, minHeight }}>
        <FileText className="h-16 w-16 text-muted-foreground mb-4" />
        <p className="text-muted-foreground mb-2">Preview not available for this file type</p>
        <p className="text-sm text-muted-foreground mb-4">
          {resource.file_type?.toUpperCase()} files cannot be previewed in browser
        </p>
        <Button onClick={onDownload}>
          <Download className="h-4 w-4 mr-2" />
          Download to View
        </Button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-background z-[60] overflow-auto">
      <div className={`min-h-screen ${isMobile ? 'p-2 pb-24' : 'p-4'}`}>
        <div className={`${isMobile ? 'w-full' : 'max-w-6xl mx-auto'}`}>
          {/* Header */}
          <Card className={`${isMobile ? 'mb-2' : 'mb-4'}`}>
            <CardHeader className={`${isMobile ? 'p-4' : 'p-6'}`}>
              <div className="flex items-start justify-between">
                <div className="space-y-2 flex-1 min-w-0">
                  <CardTitle className={`${isMobile ? 'text-lg' : 'text-2xl'} truncate`}>{resource.title}</CardTitle>
                  {!isMobile && (
                    <>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        <span>Class: {resource.class_level.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                        <span>•</span>
                        <span>Type: {resource.resource_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                        {resource.subject && (
                          <>
                            <span>•</span>
                            <span>Subject: {resource.subject}</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        <span>Uploaded: {formatDate(resource.created_at)}</span>
                        {resource.source_name && (
                          <>
                            <span>•</span>
                            <span>Source: {resource.source_name}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>{resource.download_count} downloads</span>
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="outline">
                    {resource.file_type?.toUpperCase() || 'FILE'}
                  </Badge>
                  {!isMobile && (
                    <span className="text-sm text-muted-foreground">
                      {formatFileSize(resource.file_size || 0)}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* Preview Content */}
          <Card className={`${isMobile ? 'mb-2' : 'mb-4'}`}>
            <CardContent className={`${isMobile ? 'p-2' : 'p-6'}`}>
              <div className="bg-card rounded-lg overflow-hidden">
                {renderPreviewContent()}
              </div>
            </CardContent>
          </Card>

          {/* Navigation and Action Buttons */}
          <div className={`flex ${isMobile ? 'flex-col gap-3 mb-20' : 'items-center justify-between gap-2'}`}>
            {/* Page Navigation - Only show on desktop for PDFs */}
            {isPdfFile(resource.file_type) && !isMobile && (
              <div className="flex items-center gap-2">
                <Button
                  onClick={handlePrevPage}
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-muted-foreground min-w-[80px] text-center">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  onClick={handleNextPage}
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
            
            {/* Action Buttons */}
            <div className={`flex items-center gap-2 ${isMobile ? 'w-full' : ''}`}>
              {!isMobile && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Printer className="h-4 w-4 mr-2" />
                      Print
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => handlePrint(false)}>
                      Print Current Page Only
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handlePrint(true)}>
                      Print All Pages
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              
              <Button
                onClick={onDownload}
                variant="default"
                className={isMobile ? 'flex-1' : ''}
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
              <Button
                onClick={onClose}
                variant="outline"
                className={isMobile ? 'flex-1' : ''}
              >
                <X className="h-4 w-4" />
                {isMobile ? '' : ''}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResourcePreview;