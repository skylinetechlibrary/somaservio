import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Image, Paperclip, Mic, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2, type R2Bucket } from '@/lib/r2';
import { toast } from 'sonner';
import { sendTypingIndicator } from '@/hooks/useTypingIndicator';

interface MessageInputProps {
  conversationId: string;
  onSend: (
    content: string,
    type?: 'text' | 'image' | 'voice' | 'file',
    mediaUrl?: string,
    fileName?: string,
    fileSize?: number,
    voiceDuration?: number
  ) => Promise<void>;
}

export const MessageInput = ({ conversationId, onSend }: MessageInputProps) => {
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingStartTime = useRef<number>(0);

  const handleSend = async () => {
    if (!message.trim()) return;

    await onSend(message.trim());
    setMessage('');
    await sendTypingIndicator(conversationId, false);
  };

  const handleTyping = (value: string) => {
    setMessage(value);
    if (value.length > 0) {
      sendTypingIndicator(conversationId, true);
    } else {
      sendTypingIndicator(conversationId, false);
    }
  };

  const uploadFile = async (file: File, bucket: string): Promise<string | null> => {
    try {
      setUploading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError, data } = await supabase.storage
        .from(bucket)
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload file');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    const url = await uploadFile(file, 'message-images');
    if (url) {
      await onSend('', 'image', url, file.name, file.size);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = await uploadFile(file, 'message-files');
    if (url) {
      await onSend('', 'file', url, file.name, file.size);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      recordingStartTime.current = Date.now();

      mediaRecorder.ondataavailable = (e) => {
        audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const duration = Math.floor((Date.now() - recordingStartTime.current) / 1000);

        const file = new File([audioBlob], `voice-${Date.now()}.webm`, {
          type: 'audio/webm',
        });

        const url = await uploadFile(file, 'message-voice');
        if (url) {
          await onSend('Voice message', 'voice', url, file.name, file.size, duration);
        }

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast.success('Recording started');
    } catch (error) {
      console.error('Recording error:', error);
      toast.error('Failed to start recording');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      toast.success('Recording stopped');
    }
  };

  return (
    <div className="border-t bg-background p-4">
      <div className="flex items-center gap-2">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileUpload}
        />

        <Button
          size="icon"
          variant="ghost"
          onClick={() => imageInputRef.current?.click()}
          disabled={uploading}
        >
          <Image className="h-5 w-5" />
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Paperclip className="h-5 w-5" />
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={isRecording ? stopRecording : startRecording}
          className={isRecording ? 'text-destructive' : ''}
        >
          {isRecording ? <X className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>

        <Input
          value={message}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Type a message..."
          className="flex-1"
          disabled={uploading || isRecording}
        />

        <Button
          size="icon"
          onClick={handleSend}
          disabled={!message.trim() || uploading || isRecording}
        >
          <Send className="h-5 w-5" />
        </Button>
      </div>

      {uploading && (
        <p className="text-xs text-muted-foreground mt-2">Uploading file...</p>
      )}

      {isRecording && (
        <p className="text-xs text-destructive mt-2 animate-pulse">Recording... Click X to stop</p>
      )}
    </div>
  );
};
