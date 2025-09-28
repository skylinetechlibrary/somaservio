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
              <Link to="/library">
                <Button variant="secondary" className="shadow-md">Browse Library</Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground bg-gray-200">
        <div className="container md:py-20 mx-0 my-0 px-0 py-0 bg-slate-500">
          <div className="text-center bg-gray-50 rounded-md py-[10px] px-0 my-[5px] mx-0">
            <img src={somaLogo} alt="SOMA" className="h-16 w-16 bg-white rounded-full border border-muted shadow-sm mx-auto mb-4" />
            <h1 className="text-3xl mb-6 text-blue-700 font-bold md:text-5xl">SOMA Educational Library</h1>
            <p className="text-xl mb-8 max-w-2xl mx-auto text-purple-500">Access and share educational resources for all class levels. From Baby Class to Senior Six - find lesson notes, past papers and more.</p>
            <Link to="/library">
              <Button size="lg" variant="secondary" className="text-lg px-8 py-6 rounded-xl text-gray-800 bg-amber-400 hover:bg-amber-300">
                <BookOpen className="h-5 w-5 mr-2" />
                Enter Library
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 mx-0 bg-slate-500">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">Everything You Need for Education</h2>
            <p className="text-xl max-w-2xl mx-auto text-white">
              A comprehensive digital library designed specifically for Ugandan schools and educators
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mb-16">
            <Card>
              <CardHeader className="bg-lime-400">
                <CardTitle className="flex items-center gap-3">
                  <Search className="h-6 w-6 text-primary" />
                  Browse Resources
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-black text-center">
                  Easily navigate through class levels and subjects to find exactly what you need. 
                  From early years to advanced level.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="bg-cyan-400">
                <CardTitle className="flex items-center gap-3">
                  <Upload className="h-6 w-6 text-primary" />
                  Share Resources
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-center text-black">
                  Upload and share your own educational materials. Help build a comprehensive 
                  resource bank for all educators.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="bg-green-300">
                <CardTitle className="flex items-center gap-3">
                  <Users className="h-6 w-6 text-primary" />
                  Collaborative Learning
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-black">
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
                <CardHeader className="bg-cyan-400">
                  <CardTitle className="flex items-center gap-3 text-pink-600">
                    <GraduationCap className="h-6 w-6" />
                    Early Years
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-black">
                    Baby Class, Middle Class, Top Class - Play activities, songs, and stories
                  </p>
                </CardContent>
              </Card>

              <Card className="border-blue-200">
                <CardHeader className="bg-green-300">
                  <CardTitle className="flex items-center gap-3 text-blue-600">
                    <GraduationCap className="h-6 w-6" />
                    Primary School
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-center text-black">
                    P1 - P7 - Complete curriculum coverage including local languages and ICT
                  </p>
                </CardContent>
              </Card>

              <Card className="border-purple-200">
                <CardHeader className="bg-lime-400">
                  <CardTitle className="flex items-center gap-3 text-purple-600">
                    <GraduationCap className="h-6 w-6" />
                    Secondary School
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-center text-black">
                    S1 - S6 - Comprehensive subject coverage for O-Level and A-Level
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Call to Action */}
          <div className="text-center">
            <Link to="/library">
              <Button size="lg" className="text-lg px-8 py-6">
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