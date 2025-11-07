import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, FileText, Eye, ShoppingCart, BookOpen } from "lucide-react";
import Navigation from "@/components/Navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Exam {
  id: string;
  title: string;
  description: string | null;
  level: string;
  class: string;
  subject: string;
  exam_type: string;
  price: number;
  view_count: number;
  order_count: number;
  exam_board_id: string;
  exam_boards: {
    board_name: string;
    logo_url: string | null;
  } | null;
}

const Exams = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  
  // Order form state
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [orderType, setOrderType] = useState<"softcopy" | "hardcopy">("softcopy");

  useEffect(() => {
    loadExams();
    checkUser();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
    
    if (session?.user) {
      // Pre-fill user info if available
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

  const loadExams = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('exams')
      .select(`
        *,
        exam_boards (
          board_name,
          logo_url
        )
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to load exams.",
        variant: "destructive",
      });
    } else {
      setExams(data || []);
    }
    setLoading(false);
  };

  const handleViewExam = async (exam: Exam) => {
    // Increment view count
    await supabase
      .from('exams')
      .update({ view_count: exam.view_count + 1 })
      .eq('id', exam.id);
    
    setSelectedExam(exam);
  };

  const handleOrderExam = (exam: Exam) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to order exams.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    setSelectedExam(exam);
    setOrderDialogOpen(true);
  };

  const submitOrder = async () => {
    if (!selectedExam || !user) return;

    if (!userName || !userEmail || !phoneNumber) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (orderType === "hardcopy" && !deliveryAddress) {
      toast({
        title: "Missing Address",
        description: "Delivery address is required for hard copy orders.",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase
      .from('exam_orders')
      .insert({
        user_id: user.id,
        exam_id: selectedExam.id,
        exam_board_id: selectedExam.exam_board_id,
        order_type: orderType,
        price: selectedExam.price,
        user_name: userName,
        user_email: userEmail,
        phone_number: phoneNumber,
        delivery_address: orderType === "hardcopy" ? deliveryAddress : null,
      });

    if (error) {
      toast({
        title: "Order Failed",
        description: "Failed to submit order. Please try again.",
        variant: "destructive",
      });
    } else {
      // Increment order count
      await supabase
        .from('exams')
        .update({ order_count: selectedExam.order_count + 1 })
        .eq('id', selectedExam.id);

      toast({
        title: "Order Submitted",
        description: "Your order has been submitted successfully. You will be contacted shortly.",
      });
      setOrderDialogOpen(false);
      loadExams();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-primary-foreground p-6 shadow-elegant">
        <div className="container mx-auto">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/")}
              className="hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Home
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Examinations</h1>
              <p className="text-sm opacity-90">Browse and order past papers and marking schemes</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {exams.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exams Available</h3>
              <p className="text-muted-foreground text-center">
                There are no exams available at the moment. Check back later.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {exams.map((exam) => (
              <Card key={exam.id} className="hover:shadow-card transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-1">{exam.title}</CardTitle>
                      <CardDescription className="text-sm">
                        {exam.exam_boards?.board_name || "Unknown Board"}
                      </CardDescription>
                    </div>
                    <Badge variant="secondary" className="ml-2">
                      TSh {exam.price.toLocaleString()}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{exam.level}</Badge>
                    <Badge variant="outline">{exam.class}</Badge>
                    <Badge variant="outline">{exam.subject}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {exam.description || "No description available"}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
                    <span className="flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {exam.view_count} views
                    </span>
                    <span className="flex items-center gap-1">
                      <ShoppingCart className="h-3 w-3" />
                      {exam.order_count} orders
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleViewExam(exam)}
                        >
                          <FileText className="h-4 w-4 mr-1" />
                          Details
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{exam.title}</DialogTitle>
                          <DialogDescription>
                            {exam.exam_boards?.board_name || "Unknown Board"}
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-semibold mb-2">Exam Details</h4>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <div>
                                <span className="text-muted-foreground">Level:</span>
                                <p className="font-medium">{exam.level}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Class:</span>
                                <p className="font-medium">{exam.class}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Subject:</span>
                                <p className="font-medium">{exam.subject}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Type:</span>
                                <p className="font-medium">{exam.exam_type}</p>
                              </div>
                              <div className="col-span-2">
                                <span className="text-muted-foreground">Price:</span>
                                <p className="font-medium text-lg">TSh {exam.price.toLocaleString()}</p>
                              </div>
                            </div>
                          </div>
                          {exam.description && (
                            <div>
                              <h4 className="font-semibold mb-2">Description</h4>
                              <p className="text-sm text-muted-foreground">{exam.description}</p>
                            </div>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => handleOrderExam(exam)}
                    >
                      <ShoppingCart className="h-4 w-4 mr-1" />
                      Order
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Order Dialog */}
      <Dialog open={orderDialogOpen} onOpenChange={setOrderDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Order Exam</DialogTitle>
            <DialogDescription>
              {selectedExam?.title} - TSh {selectedExam?.price.toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="orderType">Order Type *</Label>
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
            <Button onClick={submitOrder} className="w-full">
              Submit Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Navigation />
    </div>
  );
};

export default Exams;
