import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Shield } from "lucide-react";

export function CopyrightGate({ onChange }: { onChange: (allAccepted: boolean) => void }) {
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  const [c, setC] = useState(false);

  const update = (na: boolean, nb: boolean, nc: boolean) => {
    setA(na); setB(nb); setC(nc);
    onChange(na && nb && nc);
  };

  return (
    <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Shield className="h-4 w-4 text-primary" />
        Copyright acknowledgement
      </div>
      <label className="flex items-start gap-2 text-sm cursor-pointer">
        <Checkbox checked={a} onCheckedChange={(v) => update(!!v, b, c)} />
        <span>I own this content, or I have permission to publish it.</span>
      </label>
      <label className="flex items-start gap-2 text-sm cursor-pointer">
        <Checkbox checked={b} onCheckedChange={(v) => update(a, !!v, c)} />
        <span>This content does not infringe any third-party copyright.</span>
      </label>
      <label className="flex items-start gap-2 text-sm cursor-pointer">
        <Checkbox checked={c} onCheckedChange={(v) => update(a, b, !!v)} />
        <span>I understand SOMA KONNECT's copyright policy and accept responsibility.</span>
      </label>
    </div>
  );
}
