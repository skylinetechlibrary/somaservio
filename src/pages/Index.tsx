import { Link } from "react-router-dom";
import { BookOpen, Upload, Search, Users, GraduationCap, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const Index = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  const handleSignOut = async () => {
    try {
      await signOut();
      toast({
        title: "Signed Out",
        description: "You have been successfully signed out.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign out. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" />
              <span className="font-semibold text-primary">Educational Library</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/library">
                <Button variant="ghost">Browse Library</Button>
              </Link>
              {user ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <User className="h-4 w-4" />
                    {user.email}
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleSignOut}>
                    <LogOut className="h-4 w-4 mr-1" />
                    Sign Out
                  </Button>
                </div>
              ) : (
                <Link to="/auth">
                  <Button>Sign In</Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </nav>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
        <div className="container mx-auto px-4 py-20">
          <div className="text-center">
            <BookOpen className="h-16 w-16 mx-auto mb-6" />
            <h1 className="text-5xl font-bold mb-6">Educational Library</h1>
            <p className="text-xl mb-8 max-w-2xl mx-auto">
              Access and share educational resources for all class levels. From Baby Class to Senior Six - 
              find lesson notes, past papers, curriculum materials, and more.
            </p>
            <Link to="/library">
              <Button size="lg" variant="secondary" className="text-lg px-8 py-6">
                <BookOpen className="h-5 w-5 mr-2" />
                Enter Library
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">Everything You Need for Education</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              A comprehensive digital library designed specifically for Ugandan schools and educators
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mb-16">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <Search className="h-6 w-6 text-primary" />
                  Browse Resources
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Easily navigate through class levels and subjects to find exactly what you need. 
                  From early years to advanced level.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <Upload className="h-6 w-6 text-primary" />
                  Share Resources
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Upload and share your own educational materials. Help build a comprehensive 
                  resource bank for all educators.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <Users className="h-6 w-6 text-primary" />
                  Collaborative Learning
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Join a community of educators sharing knowledge and resources to improve 
                  educational outcomes across Uganda.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Class Levels Preview */}
          <div className="text-center mb-12">
            <h3 className="text-2xl font-bold mb-8">All Class Levels Covered</h3>
            <div className="grid md:grid-cols-3 gap-6">
              <Card className="border-pink-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-pink-600">
                    <GraduationCap className="h-6 w-6" />
                    Early Years
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Baby Class, Middle Class, Top Class - Play activities, songs, and stories
                  </p>
                </CardContent>
              </Card>

              <Card className="border-blue-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-blue-600">
                    <GraduationCap className="h-6 w-6" />
                    Primary School
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    P1 - P7 - Complete curriculum coverage including local languages and ICT
                  </p>
                </CardContent>
              </Card>

              <Card className="border-purple-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-purple-600">
                    <GraduationCap className="h-6 w-6" />
                    Secondary School
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    S1 - S6 - Comprehensive subject coverage for O-Level and A-Level
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Call to Action */}
          <div className="text-center">
            {user ? (
              <Link to="/library">
                <Button size="lg" className="text-lg px-8 py-6">
                  <BookOpen className="h-5 w-5 mr-2" />
                  Start Exploring Resources
                </Button>
              </Link>
            ) : (
              <div className="space-x-4">
                <Link to="/auth">
                  <Button size="lg" variant="outline" className="text-lg px-8 py-6">
                    Sign In to Upload
                  </Button>
                </Link>
                <Link to="/library">
                  <Button size="lg" className="text-lg px-8 py-6">
                    <BookOpen className="h-5 w-5 mr-2" />
                    Browse Resources
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;
