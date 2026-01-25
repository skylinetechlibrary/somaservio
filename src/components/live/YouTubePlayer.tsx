import { useRef, useEffect, useState } from 'react';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Loader2 } from 'lucide-react';

interface YouTubePlayerProps {
  videoId: string;
  className?: string;
  autoplay?: boolean;
  onError?: () => void;
}

const YouTubePlayer = ({ videoId, className = '', autoplay = true, onError }: YouTubePlayerProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Extract video ID from various YouTube URL formats
  const extractVideoId = (input: string): string => {
    if (!input) return '';
    
    // If it's already just an ID (11 chars, alphanumeric + dash/underscore)
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
      return input;
    }

    // Try to extract from URL
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
    ];

    for (const pattern of patterns) {
      const match = input.match(pattern);
      if (match) return match[1];
    }

    return input;
  };

  const actualVideoId = extractVideoId(videoId);

  const embedUrl = `https://www.youtube.com/embed/${actualVideoId}?autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`;

  const handleLoad = () => {
    setIsLoading(false);
  };

  const handleError = () => {
    setIsLoading(false);
    onError?.();
  };

  // Reset loading state when video ID changes
  useEffect(() => {
    setIsLoading(true);
  }, [actualVideoId]);

  if (!actualVideoId) {
    return (
      <div className={`w-full bg-black flex items-center justify-center ${className}`}>
        <p className="text-white/50">No video ID provided</p>
      </div>
    );
  }

  return (
    <div className={`w-full bg-black ${className}`}>
      <AspectRatio ratio={16 / 9}>
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black z-10">
            <Loader2 className="h-8 w-8 animate-spin text-white/50" />
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={embedUrl}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          title="YouTube Live Player"
          onLoad={handleLoad}
          onError={handleError}
        />
      </AspectRatio>
    </div>
  );
};

export default YouTubePlayer;
