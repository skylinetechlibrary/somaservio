import { useEffect, useState } from 'react';

interface FloatingReaction {
  id: string;
  emoji: string;
  x: number;
}

interface ReactionOverlayProps {
  reactions: Array<{
    id: string;
    reaction: 'like' | 'love' | 'clap' | 'fire' | 'question';
    created_at: string;
  }>;
}

const reactionEmojis: Record<string, string> = {
  like: '👍',
  love: '❤️',
  clap: '👏',
  fire: '🔥',
  question: '❓',
};

const ReactionOverlay = ({ reactions }: ReactionOverlayProps) => {
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

  useEffect(() => {
    if (reactions.length === 0) return;

    // Get most recent reaction
    const latestReaction = reactions[0];
    
    // Check if it's a new reaction (within last 2 seconds)
    const reactionTime = new Date(latestReaction.created_at).getTime();
    const now = Date.now();
    if (now - reactionTime > 2000) return;

    // Add floating reaction
    const newFloating: FloatingReaction = {
      id: latestReaction.id,
      emoji: reactionEmojis[latestReaction.reaction] || '👍',
      x: Math.random() * 80 + 10, // 10-90% from left
    };

    setFloatingReactions(prev => {
      // Limit to 10 floating reactions
      const updated = [newFloating, ...prev].slice(0, 10);
      return updated;
    });

    // Remove after animation
    const timeout = setTimeout(() => {
      setFloatingReactions(prev => prev.filter(r => r.id !== newFloating.id));
    }, 2000);

    return () => clearTimeout(timeout);
  }, [reactions]);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {floatingReactions.map((reaction) => (
        <div
          key={reaction.id}
          className="absolute bottom-0 text-2xl animate-float-up"
          style={{ 
            left: `${reaction.x}%`,
            animation: 'floatUp 2s ease-out forwards',
          }}
        >
          {reaction.emoji}
        </div>
      ))}
      
      <style>{`
        @keyframes floatUp {
          0% {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
          100% {
            transform: translateY(-300px) scale(1.5);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};

export default ReactionOverlay;
