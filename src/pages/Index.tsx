import { Link } from "react-router-dom";
import { BookOpen, Upload, Search, Users, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import somaLogo from "@/assets/soma-logo-new.png";
const Index = () => {
  return <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <nav className="border-b bg-gradient-to-r from-primary via-secondary to-accent text-white shadow-lg sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src={somaLogo} alt="SOMA" className="h-10 w-10 bg-white rounded-full border border-muted shadow-sm" />
              <span className="font-semibold text-white drop-shadow-md">SOMA Educational Library</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/jobs">
                <Button variant="ghost" className="text-white hover:bg-white/10">Jobs</Button>
              </Link>
              <Link to="/videos">
                <Button variant="ghost" className="text-white hover:bg-white/10">Videos</Button>
              </Link>
              <Link to="/library">
                <Button variant="secondary" className="shadow-md">Browse Library</Button>
              </Link>
              <Link to="/auth">
                <Button variant="secondary" className="shadow-md">Login</Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary via-secondary to-accent text-primary-foreground relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/90 via-secondary/80 to-accent/90"></div>
        <div className="container relative z-10 py-20 px-4">
          <div className="text-center">
            <img src={somaLogo} alt="SOMA" className="h-20 w-20 bg-white rounded-full border-4 border-white/20 shadow-elegant mx-auto mb-6" />
            <h1 className="text-4xl mb-6 text-white font-bold md:text-6xl drop-shadow-lg">SOMA Educational Library</h1>
            <p className="text-xl mb-8 max-w-3xl mx-auto text-white/90 drop-shadow-md">Access and share educational resources for all class levels. From Baby Class to Senior Six - find lesson notes, past papers and more.</p>
            <Link to="/library">
              <Button size="lg" variant="secondary" className="text-lg px-8 py-6 rounded-xl shadow-elegant hover:shadow-lg transform hover:scale-105 transition-all duration-200">
                <BookOpen className="h-5 w-5 mr-2" />
                Enter Library
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4 text-foreground">Everything You Need for Education</h2>
            <p className="text-xl max-w-2xl mx-auto text-muted-foreground">
              A comprehensive digital library designed specifically for Ugandan schools and educators
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mb-16">
            <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-border/50">
              <CardHeader className="bg-gradient-to-r from-secondary to-secondary/80 text-secondary-foreground rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <Search className="h-6 w-6" />
                  Browse Resources
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <p className="text-muted-foreground text-center">
                  Easily navigate through class levels and subjects to find exactly what you need. 
                  From early years to advanced level.
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-border/50">
              <CardHeader className="bg-gradient-to-r from-accent to-accent/80 text-accent-foreground rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <Upload className="h-6 w-6" />
                  Share Resources
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">
                  Upload and share your own educational materials. Help build a comprehensive 
                  resource bank for all educators.
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-border/50">
              <CardHeader className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-t-lg">
                <CardTitle className="flex items-center gap-3">
                  <Users className="h-6 w-6" />
                  Collaborative Learning
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <p className="text-muted-foreground text-center">
                  Join a community of educators sharing knowledge and resources to improve 
                  educational outcomes across Uganda.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Class Levels Preview */}
          <div className="text-center mb-12">
            <h3 className="text-2xl font-bold mb-8 text-foreground">All Class Levels Covered</h3>
            <div className="grid md:grid-cols-3 gap-6">
              <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-secondary/20">
                <CardHeader className="bg-gradient-to-r from-secondary/20 to-secondary/10 rounded-t-lg">
                  <CardTitle className="flex items-center gap-3 text-foreground">
                    <GraduationCap className="h-6 w-6 text-secondary" />
                    Early Years
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground text-center">
                    Baby Class, Middle Class, Top Class - Play activities, songs, and stories
                  </p>
                </CardContent>
              </Card>

              <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-accent/20">
                <CardHeader className="bg-gradient-to-r from-accent/20 to-accent/10 rounded-t-lg">
                  <CardTitle className="flex items-center gap-3 text-foreground">
                    <GraduationCap className="h-6 w-6 text-accent" />
                    Primary School
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <p className="text-sm text-center text-muted-foreground">
                    P1 - P7 - Complete curriculum coverage including local languages and ICT
                  </p>
                </CardContent>
              </Card>

              <Card className="shadow-card hover:shadow-elegant transition-all duration-300 border-primary/20">
                <CardHeader className="bg-gradient-to-r from-primary/20 to-primary/10 rounded-t-lg">
                  <CardTitle className="flex items-center gap-3 text-foreground">
                    <GraduationCap className="h-6 w-6 text-primary" />
                    Secondary School
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <p className="text-sm text-center text-muted-foreground">
                    S1 - S6 - Comprehensive subject coverage for O-Level and A-Level
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Call to Action */}
          <div className="text-center">
            <Link to="/library">
              <Button size="lg" variant="accent" className="text-lg px-8 py-6 shadow-elegant hover:shadow-lg transform hover:scale-105 transition-all duration-200">
                <BookOpen className="h-5 w-5 mr-2" />
                Start Exploring Resources
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>;
};
export default Index;