import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Camera, Video, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import type { SchoolMedia } from '../types';

interface SchoolMemoTabProps {
  media: SchoolMedia[];
}

const SchoolMemoTab = ({ media }: SchoolMemoTabProps) => {
  const [selectedMedia, setSelectedMedia] = useState<SchoolMedia | null>(null);
  const [mediaType, setMediaType] = useState<'all' | 'photo' | 'video'>('all');

  const photos = media.filter((m) => m.media_type === 'photo');
  const videos = media.filter((m) => m.media_type === 'video');
  
  const filteredMedia = mediaType === 'all' 
    ? media 
    : media.filter((m) => m.media_type === mediaType);

  // Group by event
  const groupedByEvent = filteredMedia.reduce((acc, item) => {
    const key = item.event_name || 'Other';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {} as Record<string, SchoolMedia[]>);

  if (media.length === 0) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <Camera className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Memories Yet</h3>
        <p className="text-muted-foreground">
          Photo and video memories will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Filter Tabs */}
      <Tabs value={mediaType} onValueChange={(v) => setMediaType(v as any)} className="mb-6">
        <TabsList className="grid grid-cols-3 w-full max-w-sm">
          <TabsTrigger value="all">
            All ({media.length})
          </TabsTrigger>
          <TabsTrigger value="photo">
            <Camera className="h-4 w-4 mr-1" />
            Photos ({photos.length})
          </TabsTrigger>
          <TabsTrigger value="video">
            <Video className="h-4 w-4 mr-1" />
            Videos ({videos.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Media Gallery */}
      <div className="space-y-8">
        {Object.entries(groupedByEvent).map(([eventName, items]) => (
          <div key={eventName}>
            <div className="flex items-center gap-2 mb-3">
              <h3 className="font-semibold">{eventName}</h3>
              {items[0]?.event_date && (
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {format(new Date(items[0].event_date), 'MMMM d, yyyy')}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="relative aspect-square rounded-lg overflow-hidden cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => setSelectedMedia(item)}
                >
                  {item.media_type === 'photo' ? (
                    <img
                      src={item.url}
                      alt={item.title || 'School photo'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <Video className="h-8 w-8 text-muted-foreground" />
                      {item.title && (
                        <span className="absolute bottom-2 left-2 right-2 text-xs text-white bg-black/50 rounded px-2 py-1 truncate">
                          {item.title}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Media Dialog */}
      <Dialog open={!!selectedMedia} onOpenChange={() => setSelectedMedia(null)}>
        <DialogContent className="max-w-4xl p-0">
          {selectedMedia && (
            <div>
              {selectedMedia.media_type === 'photo' ? (
                <img
                  src={selectedMedia.url}
                  alt={selectedMedia.title || 'School photo'}
                  className="w-full max-h-[80vh] object-contain"
                />
              ) : (
                <video
                  src={selectedMedia.url}
                  controls
                  className="w-full max-h-[80vh]"
                />
              )}
              {(selectedMedia.title || selectedMedia.description) && (
                <div className="p-4">
                  {selectedMedia.title && (
                    <h4 className="font-semibold">{selectedMedia.title}</h4>
                  )}
                  {selectedMedia.description && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {selectedMedia.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SchoolMemoTab;
