import { useState, useEffect, useCallback } from 'react';
import AgoraRTC, {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  ILocalVideoTrack,
} from 'agora-rtc-sdk-ng';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AgoraConfig {
  appId: string;
  token: string;
  channelName: string;
  uid: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: number;
}

export const useAgoraLive = (sessionId: string, isHost: boolean) => {
  const [client, setClient] = useState<IAgoraRTCClient | null>(null);
  const [localVideoTrack, setLocalVideoTrack] = useState<ICameraVideoTrack | null>(null);
  const [localAudioTrack, setLocalAudioTrack] = useState<IMicrophoneAudioTrack | null>(null);
  const [screenTrack, setScreenTrack] = useState<ILocalVideoTrack | null>(null);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [raisedHands, setRaisedHands] = useState<Set<string>>(new Set());
  const [joined, setJoined] = useState(false);
  const { toast } = useToast();

  // Initialize Agora client
  useEffect(() => {
    const agoraClient = AgoraRTC.createClient({ mode: 'live', codec: 'vp8' });
    setClient(agoraClient);

    return () => {
      agoraClient.leave();
    };
  }, []);

  // Join channel
  const joinChannel = useCallback(async (config: AgoraConfig) => {
    if (!client) return;

    try {
      // Set client role
      await client.setClientRole(isHost ? 'host' : 'audience');

      // Join the channel
      await client.join(config.appId, config.channelName, config.token, config.uid);

      if (isHost) {
        // Create and publish local tracks
        const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        const videoTrack = await AgoraRTC.createCameraVideoTrack();

        setLocalAudioTrack(audioTrack);
        setLocalVideoTrack(videoTrack);

        await client.publish([audioTrack, videoTrack]);
      }

      setJoined(true);

      toast({
        title: 'Connected',
        description: isHost ? 'You are now live!' : 'Joined the live session',
      });
    } catch (error) {
      console.error('Error joining channel:', error);
      toast({
        title: 'Connection Error',
        description: 'Failed to join the live session',
        variant: 'destructive',
      });
    }
  }, [client, isHost, toast]);

  // Leave channel
  const leaveChannel = useCallback(async () => {
    if (!client) return;

    try {
      localAudioTrack?.close();
      localVideoTrack?.close();
      screenTrack?.close();

      await client.leave();
      setJoined(false);
      setLocalAudioTrack(null);
      setLocalVideoTrack(null);
      setScreenTrack(null);
    } catch (error) {
      console.error('Error leaving channel:', error);
    }
  }, [client, localAudioTrack, localVideoTrack, screenTrack]);

  // Toggle microphone
  const toggleMicrophone = useCallback(async () => {
    if (!localAudioTrack) return;

    await localAudioTrack.setEnabled(!isMuted);
    setIsMuted(!isMuted);
  }, [localAudioTrack, isMuted]);

  // Toggle camera
  const toggleCamera = useCallback(async () => {
    if (!localVideoTrack) return;

    await localVideoTrack.setEnabled(!isVideoOff);
    setIsVideoOff(!isVideoOff);
  }, [localVideoTrack, isVideoOff]);

  // Toggle screen sharing
  const toggleScreenShare = useCallback(async () => {
    if (!client || !isHost) return;

    try {
      if (!isScreenSharing) {
        // Start screen sharing
        const screenVideoTrack = await AgoraRTC.createScreenVideoTrack({});
        
        if (localVideoTrack) {
          await client.unpublish([localVideoTrack]);
        }

        await client.publish([screenVideoTrack as ILocalVideoTrack]);
        setScreenTrack(screenVideoTrack as ILocalVideoTrack);
        setIsScreenSharing(true);

        toast({
          title: 'Screen Sharing Started',
          description: 'Your screen is now being shared',
        });
      } else {
        // Stop screen sharing
        if (screenTrack) {
          await client.unpublish([screenTrack]);
          screenTrack.close();
          setScreenTrack(null);
        }

        if (localVideoTrack) {
          await client.publish([localVideoTrack]);
        }

        setIsScreenSharing(false);

        toast({
          title: 'Screen Sharing Stopped',
          description: 'You stopped sharing your screen',
        });
      }
    } catch (error) {
      console.error('Error toggling screen share:', error);
      toast({
        title: 'Screen Share Error',
        description: 'Failed to toggle screen sharing',
        variant: 'destructive',
      });
    }
  }, [client, isHost, isScreenSharing, screenTrack, localVideoTrack, toast]);

  // Send chat message
  const sendChatMessage = useCallback(async (message: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', user.id)
      .single();

    const chatMessage: ChatMessage = {
      id: crypto.randomUUID(),
      userId: user.id,
      userName: `${profile?.first_name} ${profile?.last_name}`,
      message,
      timestamp: Date.now(),
    };

    // Broadcast via Supabase channel
    const channel = supabase.channel(`live_chat_${sessionId}`);
    await channel.send({
      type: 'broadcast',
      event: 'chat_message',
      payload: chatMessage,
    });

    setChatMessages(prev => [...prev, chatMessage]);
  }, [sessionId]);

  // Raise hand
  const raiseHand = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const channel = supabase.channel(`live_chat_${sessionId}`);
    await channel.send({
      type: 'broadcast',
      event: 'raise_hand',
      payload: { userId: user.id },
    });

    setRaisedHands(prev => new Set([...prev, user.id]));
  }, [sessionId]);

  // Lower hand
  const lowerHand = useCallback(async (userId: string) => {
    const channel = supabase.channel(`live_chat_${sessionId}`);
    await channel.send({
      type: 'broadcast',
      event: 'lower_hand',
      payload: { userId },
    });

    setRaisedHands(prev => {
      const newSet = new Set(prev);
      newSet.delete(userId);
      return newSet;
    });
  }, [sessionId]);

  // Listen to remote users and chat
  useEffect(() => {
    if (!client) return;

    const handleUserPublished = async (user: IAgoraRTCRemoteUser, mediaType: 'audio' | 'video') => {
      await client.subscribe(user, mediaType);
      setRemoteUsers(prevUsers => {
        const existing = prevUsers.find(u => u.uid === user.uid);
        if (existing) return prevUsers;
        return [...prevUsers, user];
      });
    };

    const handleUserUnpublished = (user: IAgoraRTCRemoteUser) => {
      setRemoteUsers(prevUsers => prevUsers.filter(u => u.uid !== user.uid));
    };

    const handleUserLeft = (user: IAgoraRTCRemoteUser) => {
      setRemoteUsers(prevUsers => prevUsers.filter(u => u.uid !== user.uid));
    };

    client.on('user-published', handleUserPublished);
    client.on('user-unpublished', handleUserUnpublished);
    client.on('user-left', handleUserLeft);

    // Auto reconnection
    client.on('connection-state-change', (curState, prevState) => {
      console.log(`Connection state changed from ${prevState} to ${curState}`);
      
      if (curState === 'DISCONNECTED') {
        toast({
          title: 'Connection Lost',
          description: 'Attempting to reconnect...',
          variant: 'destructive',
        });
      } else if (curState === 'CONNECTED' && prevState === 'RECONNECTING') {
        toast({
          title: 'Reconnected',
          description: 'You are back in the live session',
        });
      }
    });

    return () => {
      client.off('user-published', handleUserPublished);
      client.off('user-unpublished', handleUserUnpublished);
      client.off('user-left', handleUserLeft);
    };
  }, [client, toast]);

  // Listen to chat messages via Supabase
  useEffect(() => {
    const channel = supabase.channel(`live_chat_${sessionId}`);

    channel
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        setChatMessages(prev => [...prev, payload as ChatMessage]);
      })
      .on('broadcast', { event: 'raise_hand' }, ({ payload }) => {
        setRaisedHands(prev => new Set([...prev, payload.userId]));
      })
      .on('broadcast', { event: 'lower_hand' }, ({ payload }) => {
        setRaisedHands(prev => {
          const newSet = new Set(prev);
          newSet.delete(payload.userId);
          return newSet;
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return {
    client,
    localVideoTrack,
    localAudioTrack,
    screenTrack,
    remoteUsers,
    isScreenSharing,
    isMuted,
    isVideoOff,
    chatMessages,
    raisedHands,
    joined,
    joinChannel,
    leaveChannel,
    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
    sendChatMessage,
    raiseHand,
    lowerHand,
  };
};
