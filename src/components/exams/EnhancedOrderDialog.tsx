import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Minus, Trash2, ShoppingCart, FileText } from "lucide-react";
import { EDUCATION_LEVELS } from "@/lib/constants";

interface OrderItem {
  id: string;
  examId: string;
  level: string;
  class: string;
  subject: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface EnhancedOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examBoardId: string;
  examBoardName: string;
  onSuccess: () => void;
}

export const EnhancedOrderDialog = ({ 
  open, 
  onOpenChange, 
  examBoardId, 
  examBoardName,
  onSuccess 
}: EnhancedOrderDialogProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [availablePrices, setAvailablePrices] = useState<any[]>([]);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [quantity, setQuantity] = useState(1);
  
  // User info
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [orderType, setOrderType] = useState<"softcopy" | "hardcopy">("softcopy");

  useEffect(() => {
    if (open) {
      loadPrices();
      loadUserInfo();
    }
  }, [open, examBoardId]);

  const loadPrices = async () => {
    const { data } = await supabase
      .from('exam_prices')
      .select('*')
      .eq('exam_board_id', examBoardId);
    
    if (data) {
      setAvailablePrices(data);
    }
  };

  const loadUserInfo = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      
      if (profile) {
        setUserName(`${profile.first_name} ${profile.last_name}`);
        setUserEmail(session.user.email || "");
      }
    }
  };

  const getAvailableClasses = () => {
    if (!selectedLevel) return [];
    return [...new Set(availablePrices
      .filter(p => p.level === selectedLevel)
      .map(p => p.class))];
  };

  const getAvailableSubjects = () => {
    if (!selectedLevel || !selectedClass) return [];
    return [...new Set(availablePrices
      .filter(p => p.level === selectedLevel && p.class === selectedClass)
      .map(p => p.subject))];
  };

  const getPrice = () => {
    const price = availablePrices.find(
      p => p.level === selectedLevel && 
           p.class === selectedClass && 
           p.subject === selectedSubject
    );
    return price ? parseFloat(price.price) : 0;
  };

  const addToCart = () => {
    if (!selectedLevel || !selectedClass || !selectedSubject || quantity < 1) {
      toast({
        title: "Missing Information",
        description: "Please select level, class, subject and quantity",
        variant: "destructive",
      });
      return;
    }

    const unitPrice = getPrice();
    if (unitPrice === 0) {
      toast({
        title: "Price Not Available",
        description: "No price configured for this selection",
        variant: "destructive",
      });
      return;
    }

    const newItem: OrderItem = {
      id: `${Date.now()}`,
      examId: examBoardId,
      level: selectedLevel,
      class: selectedClass,
      subject: selectedSubject,
      quantity,
      unitPrice,
      subtotal: unitPrice * quantity,
    };

    setOrderItems([...orderItems, newItem]);
    
    // Reset selection
    setSelectedLevel("");
    setSelectedClass("");
    setSelectedSubject("");
    setQuantity(1);
  };

  const removeItem = (id: string) => {
    setOrderItems(orderItems.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    setOrderItems(orderItems.map(item => 
      item.id === id 
        ? { ...item, quantity: newQuantity, subtotal: item.unitPrice * newQuantity }
        : item
    ));
  };

  const calculateTotal = () => {
    return orderItems.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const submitOrder = async () => {
    if (orderItems.length === 0) {
      toast({
        title: "Empty Cart",
        description: "Please add items to your order",
        variant: "destructive",
      });
      return;
    }

    if (!userName || !userEmail || !phoneNumber) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (orderType === "hardcopy" && !deliveryAddress) {
      toast({
        title: "Missing Address",
        description: "Delivery address is required for hard copy orders",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error("Not authenticated");
      }

      // Get exam ID (create a generic exam for the board if needed)
      const { data: exam } = await supabase
        .from('exams')
        .select('id')
        .eq('exam_board_id', examBoardId)
        .limit(1)
        .single();

      if (!exam) {
        throw new Error("No exams available for this board");
      }

      // Create main order
      const { data: order, error: orderError } = await supabase
        .from('exam_orders')
        .insert({
          user_id: session.user.id,
          exam_id: exam.id,
          exam_board_id: examBoardId,
          order_type: orderType,
          price: calculateTotal(),
          total_amount: calculateTotal(),
          user_name: userName,
          user_email: userEmail,
          phone_number: phoneNumber,
          delivery_address: orderType === "hardcopy" ? deliveryAddress : null,
          order_status: 'pending',
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // Create order items
      const orderItemsData = orderItems.map(item => ({
        order_id: order.id,
        exam_id: exam.id,
        level: item.level,
        class: item.class,
        subject: item.subject,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        subtotal: item.subtotal,
      }));

      const { error: itemsError } = await supabase
        .from('exam_order_items')
        .insert(orderItemsData);

      if (itemsError) throw itemsError;

      toast({
        title: "Order Submitted",
        description: `Your order for UGX ${calculateTotal().toLocaleString()} has been submitted successfully.`,
      });

      onSuccess();
      onOpenChange(false);
      
      // Reset form
      setOrderItems([]);
      setUserName("");
      setUserEmail("");
      setPhoneNumber("");
      setDeliveryAddress("");
      setOrderType("softcopy");
    } catch (error: any) {
      toast({
        title: "Order Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const grandTotal = calculateTotal();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Order from {examBoardName}</DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Left: Item Selection */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Select Exams</h3>
            
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="selection">
                <AccordionTrigger>Add Items to Cart</AccordionTrigger>
                <AccordionContent className="space-y-4 pt-4">
                  <div>
                    <Label>Level *</Label>
                    <select
                      className="w-full p-2 border rounded-md"
                      value={selectedLevel}
                      onChange={(e) => {
                        setSelectedLevel(e.target.value);
                        setSelectedClass("");
                        setSelectedSubject("");
                      }}
                    >
                      <option value="">Select Level</option>
                      {EDUCATION_LEVELS.map(level => (
                        <option key={level.id} value={level.id}>{level.name}</option>
                      ))}
                    </select>
                  </div>

                  {selectedLevel && (
                    <div>
                      <Label>Class *</Label>
                      <select
                        className="w-full p-2 border rounded-md"
                        value={selectedClass}
                        onChange={(e) => {
                          setSelectedClass(e.target.value);
                          setSelectedSubject("");
                        }}
                      >
                        <option value="">Select Class</option>
                        {getAvailableClasses().map(cls => (
                          <option key={cls} value={cls}>{cls}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedClass && (
                    <div>
                      <Label>Subject *</Label>
                      <select
                        className="w-full p-2 border rounded-md"
                        value={selectedSubject}
                        onChange={(e) => setSelectedSubject(e.target.value)}
                      >
                        <option value="">Select Subject</option>
                        {getAvailableSubjects().map(subj => (
                          <option key={subj} value={subj}>{subj}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedSubject && (
                    <>
                      <div>
                        <Label>Quantity *</Label>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            value={quantity}
                            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-20 text-center"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setQuantity(quantity + 1)}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="p-3 bg-muted rounded-md">
                        <p className="text-sm text-muted-foreground">Price per copy</p>
                        <p className="text-lg font-bold">UGX {getPrice().toLocaleString()}</p>
                        <p className="text-sm font-medium mt-1">
                          Subtotal: UGX {(getPrice() * quantity).toLocaleString()}
                        </p>
                      </div>

                      <Button onClick={addToCart} className="w-full">
                        <Plus className="h-4 w-4 mr-2" />
                        Add to Cart
                      </Button>
                    </>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            {/* Cart Items */}
            <Card>
              <CardContent className="p-4">
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4" />
                  Cart ({orderItems.length})
                </h4>
                {orderItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No items in cart</p>
                ) : (
                  <div className="space-y-2">
                    {orderItems.map(item => (
                      <div key={item.id} className="flex justify-between items-center p-2 bg-muted rounded-md">
                        <div className="flex-1">
                          <p className="text-sm font-medium">{item.level} - {item.class}</p>
                          <p className="text-xs text-muted-foreground">{item.subject}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="h-6 w-6 p-0"
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="text-xs">{item.quantity}x</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="h-6 w-6 p-0"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold">UGX {item.subtotal.toLocaleString()}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeItem(item.id)}
                            className="h-6 p-1 mt-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="pt-2 border-t">
                      <div className="flex justify-between items-center">
                        <span className="font-bold">Grand Total:</span>
                        <span className="text-xl font-bold text-primary">
                          UGX {grandTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Customer Info */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Delivery Information</h3>
            
            <div>
              <Label>Order Type *</Label>
              <div className="flex gap-2 mt-2">
                <Button
                  type="button"
                  variant={orderType === "softcopy" ? "default" : "outline"}
                  onClick={() => setOrderType("softcopy")}
                  className="flex-1"
                >
                  Soft Copy
                </Button>
                <Button
                  type="button"
                  variant={orderType === "hardcopy" ? "default" : "outline"}
                  onClick={() => setOrderType("hardcopy")}
                  className="flex-1"
                >
                  Hard Copy
                </Button>
              </div>
            </div>

            <div>
              <Label htmlFor="userName">Full Name *</Label>
              <Input
                id="userName"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your full name"
              />
            </div>

            <div>
              <Label htmlFor="userEmail">Email *</Label>
              <Input
                id="userEmail"
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="Enter your email"
              />
            </div>

            <div>
              <Label htmlFor="phoneNumber">Phone Number *</Label>
              <Input
                id="phoneNumber"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Enter your phone number"
              />
            </div>

            {orderType === "hardcopy" && (
              <div>
                <Label htmlFor="deliveryAddress">Delivery Address *</Label>
                <Textarea
                  id="deliveryAddress"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter delivery address"
                  rows={3}
                />
              </div>
            )}

            <Button 
              onClick={submitOrder} 
              className="w-full" 
              disabled={loading || orderItems.length === 0}
            >
              {loading ? "Processing..." : `Submit Order - UGX ${grandTotal.toLocaleString()}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};