import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Download, FileText, Paperclip, Files } from "lucide-react";

export type DownloadChoice = "main" | "attachments" | "both";

export interface DownloadChoiceAttachment {
  id: string;
  title: string;
  attachment_type: string;
  file_path: string;
  file_type: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  resourceTitle: string;
  attachments: DownloadChoiceAttachment[];
  onConfirm: (choice: DownloadChoice) => void;
}

const DownloadChoiceDialog = ({ open, onOpenChange, resourceTitle, attachments, onConfirm }: Props) => {
  const [choice, setChoice] = useState<DownloadChoice>("both");
  useEffect(() => { if (open) setChoice("both"); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Download options
          </DialogTitle>
          <DialogDescription className="truncate">
            "{resourceTitle}" has {attachments.length} attached resource{attachments.length === 1 ? "" : "s"}.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup value={choice} onValueChange={(v) => setChoice(v as DownloadChoice)} className="gap-2">
          <label className="flex items-start gap-2 p-2 rounded-md border cursor-pointer hover:bg-accent">
            <RadioGroupItem value="main" id="dl-main" className="mt-0.5" />
            <div className="flex-1">
              <Label htmlFor="dl-main" className="flex items-center gap-2 cursor-pointer"><FileText className="h-4 w-4" /> Main resource only</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Download just the primary file.</p>
            </div>
          </label>
          <label className="flex items-start gap-2 p-2 rounded-md border cursor-pointer hover:bg-accent">
            <RadioGroupItem value="attachments" id="dl-att" className="mt-0.5" />
            <div className="flex-1">
              <Label htmlFor="dl-att" className="flex items-center gap-2 cursor-pointer"><Paperclip className="h-4 w-4" /> Attached resources only</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                {attachments.slice(0, 3).map(a => a.title).join(", ")}{attachments.length > 3 ? "…" : ""}
              </p>
            </div>
          </label>
          <label className="flex items-start gap-2 p-2 rounded-md border cursor-pointer hover:bg-accent">
            <RadioGroupItem value="both" id="dl-both" className="mt-0.5" />
            <div className="flex-1">
              <Label htmlFor="dl-both" className="flex items-center gap-2 cursor-pointer"><Files className="h-4 w-4" /> Both main + attachments</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Downloads everything ({1 + attachments.length} files).</p>
            </div>
          </label>
        </RadioGroup>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onConfirm(choice); onOpenChange(false); }}>
            <Download className="h-4 w-4 mr-2" /> Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DownloadChoiceDialog;
