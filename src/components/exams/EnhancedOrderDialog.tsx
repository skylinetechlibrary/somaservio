import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, ShoppingCart, ArrowLeft, Pencil } from "lucide-react";

interface PriceRow {
  id: string;
  level: string;
  class: string;
  subject: string;
  price: number;
}

interface ClassOrderLine {
  subject: string;
  unitPrice: number;
  copies: number;
  subtotal: number;
}

interface SavedClassOrder {
  level: string;
  class: string;
  lines: ClassOrderLine[];
  totalCopies: number;
  totalAmount: number;
}

interface EnhancedOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examBoardId: string;
  examBoardName: string;
  onSuccess: () => void;
}

type View = "builder" | "review";

export const EnhancedOrderDialog = ({
  open,
  onOpenChange,
  examBoardId,
  examBoardName,
  onSuccess,
}: EnhancedOrderDialogProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [savedClasses, setSavedClasses] = useState<SavedClassOrder[]>([]);
  const [view, setView] = useState<View>("builder");

  // Builder state
  const [activeKey, setActiveKey] = useState<string>(""); // "level||class"
  const [copiesByKey, setCopiesByKey] = useState<Record<string, number>>({});

  // Customer info
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [orderType, setOrderType] = useState<"softcopy" | "hardcopy">("softcopy");

  useEffect(() => {
    if (open) {
      loadPrices();
      loadUserInfo();
      // Reset
      setSavedClasses([]);
      setActiveKey("");
      setCopiesByKey({});
      setView("builder");
    }
  }, [open, examBoardId]);

  const loadPrices = async () => {
    const { data } = await supabase
      .from("exam_prices")
      .select("id, level, class, subject, price")
      .eq("exam_board_id", examBoardId);
    if (data) {
      setPrices(
        data.map((p: any) => ({
          ...p,
          price: parseFloat(String(p.price)),
        })),
      );
    }
  };

  const loadUserInfo = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name")
        .eq("id", session.user.id)
        .single();
      if (profile) {
        setUserName(`${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim());
      }
      setUserEmail(session.user.email || "");
    }
  };

  // Unique level||class combinations available from prices
  const allClassOptions = useMemo(() => {
    const map = new Map<string, { level: string; class: string }>();
    for (const p of prices) {
      const key = `${p.level}||${p.class}`;
      if (!map.has(key)) map.set(key, { level: p.level, class: p.class });
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => a.class.localeCompare(b.class));
  }, [prices]);

  const savedKeys = useMemo(
    () => new Set(savedClasses.map((c) => `${c.level}||${c.class}`)),
    [savedClasses],
  );

  const availableClassOptions = useMemo(
    () => allClassOptions.filter((o) => !savedKeys.has(o.key) && o.key !== activeKey),
    [allClassOptions, savedKeys, activeKey],
  );

  // Subjects for the active class
  const activeSubjects = useMemo(() => {
    if (!activeKey) return [];
    const [level, cls] = activeKey.split("||");
    return prices
      .filter((p) => p.level === level && p.class === cls)
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [activeKey, prices]);

  const activeClassLabel = useMemo(() => {
    if (!activeKey) return "";
    return activeKey.split("||")[1];
  }, [activeKey]);

  const activeTotals = useMemo(() => {
    let totalCopies = 0;
    let totalAmount = 0;
    for (const p of activeSubjects) {
      const copies = copiesByKey[`${activeKey}::${p.subject}`] || 0;
      totalCopies += copies;
      totalAmount += copies * p.price;
    }
    return { totalCopies, totalAmount };
  }, [activeSubjects, copiesByKey, activeKey]);

  const handleSelectClass = (key: string) => {
    setActiveKey(key);
    // Initialize copies to empty
    const seed: Record<string, number> = { ...copiesByKey };
    const [level, cls] = key.split("||");
    prices
      .filter((p) => p.level === level && p.class === cls)
      .forEach((p) => {
        const k = `${key}::${p.subject}`;
        if (!(k in seed)) seed[k] = 0;
      });
    setCopiesByKey(seed);
  };

  const handleSaveClass = () => {
    if (!activeKey) return;
    const [level, cls] = activeKey.split("||");
    const lines: ClassOrderLine[] = activeSubjects
      .map((p) => {
        const copies = copiesByKey[`${activeKey}::${p.subject}`] || 0;
        return {
          subject: p.subject,
          unitPrice: p.price,
          copies,
          subtotal: copies * p.price,
        };
      })
      .filter((l) => l.copies > 0);

    if (lines.length === 0) {
      toast({
        title: "Empty class order",
        description: "Enter copies for at least one subject before saving.",
        variant: "destructive",
      });
      return;
    }

    const totalCopies = lines.reduce((s, l) => s + l.copies, 0);
    const totalAmount = lines.reduce((s, l) => s + l.subtotal, 0);

    setSavedClasses((prev) => [
      ...prev.filter((c) => !(c.level === level && c.class === cls)),
      { level, class: cls, lines, totalCopies, totalAmount },
    ]);

    // Clear active builder
    setActiveKey("");
    toast({
      title: `${cls} saved`,
      description: `UGX ${totalAmount.toLocaleString()} • ${totalCopies} copies`,
    });
  };

  const handleEditSaved = (cls: SavedClassOrder) => {
    const key = `${cls.level}||${cls.class}`;
    // Pre-fill copies from saved
    const seed: Record<string, number> = { ...copiesByKey };
    cls.lines.forEach((l) => {
      seed[`${key}::${l.subject}`] = l.copies;
    });
    setCopiesByKey(seed);
    setSavedClasses((prev) => prev.filter((c) => !(c.level === cls.level && c.class === cls.class)));
    setActiveKey(key);
    setView("builder");
  };

  const handleRemoveSaved = (cls: SavedClassOrder) => {
    setSavedClasses((prev) => prev.filter((c) => !(c.level === cls.level && c.class === cls.class)));
  };

  const grandTotal = useMemo(
    () => savedClasses.reduce((s, c) => s + c.totalAmount, 0),
    [savedClasses],
  );
  const grandCopies = useMemo(
    () => savedClasses.reduce((s, c) => s + c.totalCopies, 0),
    [savedClasses],
  );

  const handleMakeOrder = () => {
    if (savedClasses.length === 0) {
      toast({
        title: "No saved classes",
        description: "Add and save at least one class order first.",
        variant: "destructive",
      });
      return;
    }
    setView("review");
  };

  const submitOrder = async () => {
    if (!userName || !userEmail || !phoneNumber) {
      toast({
        title: "Missing information",
        description: "Please fill in name, email and phone number.",
        variant: "destructive",
      });
      return;
    }
    if (orderType === "hardcopy" && !deliveryAddress) {
      toast({
        title: "Missing address",
        description: "Delivery address is required for hard copy orders.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error("Not authenticated");

      const { data: exam } = await supabase
        .from("exams")
        .select("id")
        .eq("exam_board_id", examBoardId)
        .limit(1)
        .single();
      if (!exam) throw new Error("No exams available for this board");

      const { data: order, error: orderError } = await supabase
        .from("exam_orders")
        .insert({
          user_id: session.user.id,
          exam_id: exam.id,
          exam_board_id: examBoardId,
          order_type: orderType,
          price: grandTotal,
          total_amount: grandTotal,
          quantity: grandCopies,
          user_name: userName,
          user_email: userEmail,
          phone_number: phoneNumber,
          delivery_address: orderType === "hardcopy" ? deliveryAddress : null,
          order_status: "pending",
        })
        .select()
        .single();
      if (orderError) throw orderError;

      const items = savedClasses.flatMap((c) =>
        c.lines.map((l) => ({
          order_id: order.id,
          exam_id: exam.id,
          level: c.level,
          class: c.class,
          subject: l.subject,
          quantity: l.copies,
          unit_price: l.unitPrice,
          subtotal: l.subtotal,
        })),
      );

      const { error: itemsError } = await supabase.from("exam_order_items").insert(items);
      if (itemsError) throw itemsError;

      toast({
        title: "Order submitted",
        description: `Total UGX ${grandTotal.toLocaleString()} sent to ${examBoardName}.`,
      });
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Order failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-lg sm:text-xl">
              {view === "review" ? "Review Order" : `Order from ${examBoardName}`}
            </DialogTitle>
            {view === "builder" && (
              <Button
                size="sm"
                onClick={handleMakeOrder}
                disabled={savedClasses.length === 0}
                className="shrink-0"
              >
                <ShoppingCart className="h-4 w-4 mr-1.5" />
                Make Order ({savedClasses.length})
              </Button>
            )}
            {view === "review" && (
              <Button size="sm" variant="outline" onClick={() => setView("builder")}>
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Back
              </Button>
            )}
          </div>
        </DialogHeader>

        {view === "builder" && (
          <div className="space-y-4">
            {/* Saved class summary chips */}
            {savedClasses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {savedClasses.map((c) => (
                  <Badge
                    key={`${c.level}-${c.class}`}
                    variant="secondary"
                    className="gap-1.5 py-1 pl-2 pr-1"
                  >
                    <span className="font-medium">{c.class}</span>
                    <span className="text-muted-foreground">
                      • UGX {c.totalAmount.toLocaleString()}
                    </span>
                    <button
                      onClick={() => handleEditSaved(c)}
                      className="ml-1 p-0.5 rounded hover:bg-background"
                      title="Edit"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => handleRemoveSaved(c)}
                      className="p-0.5 rounded hover:bg-background"
                      title="Remove"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Class selector */}
            {!activeKey && (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <Label>Select Class</Label>
                  {availableClassOptions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {allClassOptions.length === 0
                        ? "No prices configured for this board yet."
                        : "All available classes have been added."}
                    </p>
                  ) : (
                    <Select onValueChange={handleSelectClass}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a class..." />
                      </SelectTrigger>
                      <SelectContent>
                        {availableClassOptions.map((o) => (
                          <SelectItem key={o.key} value={o.key}>
                            {o.class}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Active class table */}
            {activeKey && (
              <Card>
                <CardContent className="p-3 sm:p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Class: {activeClassLabel}</h3>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setActiveKey("")}
                    >
                      Cancel
                    </Button>
                  </div>

                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">SUB</th>
                          <th className="text-center px-3 py-2 font-medium w-24">COPIES</th>
                          <th className="text-right px-3 py-2 font-medium w-32">SUBTOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeSubjects.map((p) => {
                          const k = `${activeKey}::${p.subject}`;
                          const copies = copiesByKey[k] || 0;
                          const subtotal = copies * p.price;
                          return (
                            <tr key={p.id} className="border-t">
                              <td className="px-3 py-2">
                                <div className="font-medium">{p.subject}</div>
                                <div className="text-xs text-muted-foreground">
                                  UGX {p.price.toLocaleString()}/copy
                                </div>
                              </td>
                              <td className="px-2 py-2">
                                <Input
                                  type="number"
                                  min={0}
                                  inputMode="numeric"
                                  value={copies || ""}
                                  onChange={(e) => {
                                    const v = Math.max(0, parseInt(e.target.value) || 0);
                                    setCopiesByKey((prev) => ({ ...prev, [k]: v }));
                                  }}
                                  className="h-9 text-center"
                                  placeholder="0"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-medium">
                                {subtotal > 0 ? `UGX ${subtotal.toLocaleString()}` : "—"}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="border-t bg-muted/50 font-semibold">
                          <td className="px-3 py-2">TOTAL ({activeClassLabel})</td>
                          <td className="px-3 py-2 text-center">{activeTotals.totalCopies}</td>
                          <td className="px-3 py-2 text-right">
                            UGX {activeTotals.totalAmount.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <Button
                    onClick={handleSaveClass}
                    className="w-full"
                    disabled={activeTotals.totalCopies === 0}
                  >
                    Save {activeClassLabel}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Add class button when something is saved and no active builder */}
            {!activeKey && savedClasses.length > 0 && availableClassOptions.length > 0 && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  /* selector already visible */
                }}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add Class (use selector above)
              </Button>
            )}

            {/* Grand total summary */}
            {savedClasses.length > 0 && (
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">Grand Total</p>
                    <p className="text-xl font-bold text-primary">
                      UGX {grandTotal.toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{grandCopies} copies</p>
                    <p className="text-xs">{savedClasses.length} class(es)</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {view === "review" && (
          <div className="space-y-4">
            {savedClasses.map((c) => (
              <Card key={`${c.level}-${c.class}`}>
                <CardContent className="p-3 sm:p-4">
                  <h4 className="font-semibold mb-2">Class: {c.class}</h4>
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left px-3 py-2">SUB</th>
                          <th className="text-center px-3 py-2 w-20">COPIES</th>
                          <th className="text-right px-3 py-2 w-32">SUBTOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.lines.map((l) => (
                          <tr key={l.subject} className="border-t">
                            <td className="px-3 py-2">
                              {l.subject}{" "}
                              <span className="text-xs text-muted-foreground">
                                ({l.unitPrice.toLocaleString()})
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center">{l.copies}</td>
                            <td className="px-3 py-2 text-right">
                              UGX {l.subtotal.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        <tr className="border-t bg-muted/50 font-semibold">
                          <td className="px-3 py-2">TOTAL ({c.class})</td>
                          <td className="px-3 py-2 text-center">{c.totalCopies}</td>
                          <td className="px-3 py-2 text-right">
                            UGX {c.totalAmount.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ))}

            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4 flex items-center justify-between">
                <span className="font-bold">GRAND TOTAL</span>
                <span className="text-2xl font-bold text-primary">
                  UGX {grandTotal.toLocaleString()}
                </span>
              </CardContent>
            </Card>

            {/* Customer info */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <h4 className="font-semibold">Delivery Information</h4>

                <div>
                  <Label>Order Type *</Label>
                  <div className="flex gap-2 mt-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={orderType === "softcopy" ? "default" : "outline"}
                      onClick={() => setOrderType("softcopy")}
                      className="flex-1"
                    >
                      Soft Copy
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={orderType === "hardcopy" ? "default" : "outline"}
                      onClick={() => setOrderType("hardcopy")}
                      className="flex-1"
                    >
                      Hard Copy
                    </Button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="userName">Full Name *</Label>
                    <Input
                      id="userName"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="userEmail">Email *</Label>
                    <Input
                      id="userEmail"
                      type="email"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="phoneNumber">Phone Number *</Label>
                  <Input
                    id="phoneNumber"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>

                {orderType === "hardcopy" && (
                  <div>
                    <Label htmlFor="deliveryAddress">Delivery Address *</Label>
                    <Textarea
                      id="deliveryAddress"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      rows={2}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Button
              onClick={submitOrder}
              className="w-full"
              size="lg"
              disabled={loading}
            >
              {loading
                ? "Submitting..."
                : `Confirm Order — UGX ${grandTotal.toLocaleString()}`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
