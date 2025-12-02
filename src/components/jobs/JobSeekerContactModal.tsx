import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Phone, Mail, MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface JobSeekerContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobSeeker: {
    user_id: string;
    phone?: string | null;
    profile?: {
      first_name?: string;
      last_name?: string;
      email?: string;
    } | null;
  };
}

const JobSeekerContactModal = ({ isOpen, onClose, jobSeeker }: JobSeekerContactModalProps) => {
  const navigate = useNavigate();

  const handleCall = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const handleEmail = (email: string) => {
    window.location.href = `mailto:${email}`;
  };

  const handleMessage = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Please login to send messages");
      navigate("/auth");
      return;
    }

    const { data: conversationId, error } = await supabase
      .rpc('get_or_create_conversation', { other_user_id: jobSeeker.user_id });

    if (error) {
      toast.error("Could not start conversation");
      return;
    }

    navigate(`/messages?conversation=${conversationId}`);
    onClose();
  };

  const hasPhone = !!jobSeeker.phone;
  const hasEmail = !!jobSeeker.profile?.email;
  const noDirectContact = !hasPhone && !hasEmail;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-center text-base sm:text-lg">
            Contact {jobSeeker.profile?.first_name} {jobSeeker.profile?.last_name}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-2">
          {/* Call Section */}
          {hasPhone && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>Call</span>
              </div>
              <Button 
                variant="outline" 
                className="w-full justify-start h-10 text-sm"
                onClick={() => handleCall(jobSeeker.phone!)}
              >
                <Phone className="h-4 w-4 mr-2 shrink-0" />
                <span className="truncate">{jobSeeker.phone}</span>
              </Button>
            </div>
          )}

          {/* Email Section */}
          {hasEmail && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>Email</span>
              </div>
              <Button 
                variant="outline" 
                className="w-full justify-start h-10 text-sm"
                onClick={() => handleEmail(jobSeeker.profile!.email!)}
              >
                <Mail className="h-4 w-4 mr-2 shrink-0" />
                <span className="truncate">{jobSeeker.profile!.email}</span>
              </Button>
            </div>
          )}

          {/* Fallback message when no phone/email */}
          {noDirectContact && (
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg text-center">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-primary" />
              <p className="text-xs sm:text-sm text-muted-foreground">
                This job seeker prefers communication through in-app messaging.
              </p>
            </div>
          )}

          {/* Message Button - Always available */}
          <div className="pt-2 border-t">
            <Button 
              className="w-full h-11"
              onClick={handleMessage}
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Send Message
            </Button>
            <p className="text-xs text-center text-muted-foreground mt-2">
              The job seeker will receive a notification when you message them.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default JobSeekerContactModal;