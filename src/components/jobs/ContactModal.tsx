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

    // Get or create conversation with the job poster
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
  const hasContactInstructions = job.contact_instructions && !hasPhones && !hasEmails;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center">Contact Employer</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {/* Call Section */}
          {hasPhones && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>Call</span>
              </div>
              <div className="space-y-2">
                {job.phone_numbers?.map((phone, idx) => (
                  <Button 
                    key={idx}
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => handleCall(phone)}
                  >
                    <Phone className="h-4 w-4 mr-2" />
                    {phone}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Email Section */}
          {hasEmails && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>Email</span>
              </div>
              <div className="space-y-2">
                {job.emails?.map((email, idx) => (
                  <Button 
                    key={idx}
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => handleEmail(email)}
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    {email}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Legacy contact field */}
          {hasLegacyContact && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Info className="h-4 w-4" />
                <span>Contact Information</span>
              </div>
              <div className="p-3 bg-muted rounded-lg text-sm">
                {job.contact}
              </div>
            </div>
          )}

          {/* Contact Instructions */}
          {hasContactInstructions && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Info className="h-4 w-4" />
                <span>Contact Instructions</span>
              </div>
              <div className="p-3 bg-muted rounded-lg text-sm">
                {job.contact_instructions}
              </div>
            </div>
          )}

          {/* Message Button - Always available */}
          <div className="pt-2 border-t">
            <Button 
              className="w-full"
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
