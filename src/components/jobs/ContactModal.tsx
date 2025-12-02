import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Phone, Mail, MessageSquare, Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: {
    user_id: string;
    phone_numbers?: string[] | null;
    emails?: string[] | null;
    contact_instructions?: string | null;
    contact?: string | null;
    profiles?: {
      first_name?: string;
      last_name?: string;
    } | null;
  };
}

const ContactModal = ({ isOpen, onClose, job }: ContactModalProps) => {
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
      .rpc('get_or_create_conversation', { other_user_id: job.user_id });

    if (error) {
      toast.error("Could not start conversation");
      return;
    }

    navigate(`/messages?conversation=${conversationId}`);
    onClose();
  };

  const hasPhones = job.phone_numbers && job.phone_numbers.length > 0;
  const hasEmails = job.emails && job.emails.length > 0;
  const hasLegacyContact = job.contact && !hasPhones && !hasEmails;
  const hasContactInstructions = job.contact_instructions;
  const noDirectContact = !hasPhones && !hasEmails && !hasLegacyContact && !hasContactInstructions;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-center text-base sm:text-lg">Contact Employer</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-2">
          {/* Call Section */}
          {hasPhones && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>Call</span>
              </div>
              <div className="flex flex-col gap-2">
                {job.phone_numbers?.map((phone, idx) => (
                  <Button 
                    key={idx}
                    variant="outline" 
                    className="w-full justify-start h-10 text-sm"
                    onClick={() => handleCall(phone)}
                  >
                    <Phone className="h-4 w-4 mr-2 shrink-0" />
                    <span className="truncate">{phone}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Email Section */}
          {hasEmails && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>Email</span>
              </div>
              <div className="flex flex-col gap-2">
                {job.emails?.map((email, idx) => (
                  <Button 
                    key={idx}
                    variant="outline" 
                    className="w-full justify-start h-10 text-sm"
                    onClick={() => handleEmail(email)}
                  >
                    <Mail className="h-4 w-4 mr-2 shrink-0" />
                    <span className="truncate">{email}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Legacy contact field */}
          {hasLegacyContact && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Info className="h-4 w-4" />
                <span>Contact Information</span>
              </div>
              <div className="p-3 bg-muted rounded-lg text-xs sm:text-sm break-words">
                {job.contact}
              </div>
            </div>
          )}

          {/* Contact Instructions */}
          {hasContactInstructions && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
                <Info className="h-4 w-4" />
                <span>Contact Instructions</span>
              </div>
              <div className="p-3 bg-muted rounded-lg text-xs sm:text-sm break-words">
                {job.contact_instructions}
              </div>
            </div>
          )}

          {/* Fallback message when no phone/email */}
          {noDirectContact && (
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg text-center">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-primary" />
              <p className="text-xs sm:text-sm text-muted-foreground">
                This employer prefers communication through in-app messaging.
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ContactModal;