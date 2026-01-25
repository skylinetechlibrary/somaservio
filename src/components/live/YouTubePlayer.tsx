import { useEffect, useRef } from 'react';
import { AspectRatio } from '@/components/ui/aspect-ratio';

interface YouTubePlayerProps {
  videoId: string;
  className?: string;
  autoplay?: boolean;
}

const YouTubePlayer = ({ videoId, className = '', autoplay = true }: YouTubePlayerProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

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

  return (
    <div className={`w-full bg-black ${className}`}>
      <AspectRatio ratio={16 / 9}>
        <iframe
          ref={iframeRef}
          src={embedUrl}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          title="YouTube Live Player"
        />
      </AspectRatio>
    </div>
  );
};

export default YouTubePlayer;
