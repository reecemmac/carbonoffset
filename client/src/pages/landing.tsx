import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import NavigationHeader from "@/components/navigation-header";
import AuthModal from "@/components/auth-modal";
import { 
  ShieldCheck, 
  TrendingUp, 
  FileText, 
  Users, 
  Zap, 
  BarChart3,
  CheckCircle,
  ArrowRight,
  Leaf
} from "lucide-react";

export default function Landing() {
  const [showAuthModal, setShowAuthModal] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      <NavigationHeader onShowAuth={() => setShowAuthModal(true)} />
      
      {/* Hero Section */}
      <section className="bg-gradient-to-r from-primary to-accent text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              Streamline Your Carbon Tax Compliance
            </h1>
            <p className="text-xl md:text-2xl mb-8 max-w-3xl mx-auto opacity-90">
              Purchase SARS-compliant carbon offsets, get COAS retirement certificates, and reduce your carbon tax liability through our integrated platform.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                size="lg" 
                className="bg-white text-primary hover:bg-gray-50 text-lg px-8 py-4 h-auto"
                onClick={() => setShowAuthModal(true)}
                data-testid="button-get-started"
              >
                Start Buying Offsets
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              <Button 
                size="lg" 
                variant="outline" 
                className="border-2 border-white text-white hover:bg-white hover:text-primary text-lg px-8 py-4 h-auto"
                data-testid="button-learn-more"
              >
                Learn More
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white" id="features">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Complete Carbon Offset Management</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">Integrated with South Africa's COAS system for seamless compliance and tax offset processing.</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-6">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Instant Pricing & Purchase</h3>
                <p className="text-gray-600">Get real-time pricing on verified South African carbon credits with transparent fees and instant purchase capabilities.</p>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center mb-6">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">SARS-Compliant Certificates</h3>
                <p className="text-gray-600">Automatic generation of COAS retirement certificates recognized by SARS for carbon tax offset claims.</p>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-accent rounded-lg flex items-center justify-center mb-6">
                  <BarChart3 className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Complete Audit Trail</h3>
                <p className="text-gray-600">Immutable transaction records, dual-control approvals, and comprehensive reporting for full compliance auditing.</p>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-warning rounded-lg flex items-center justify-center mb-6">
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Role-Based Access</h3>
                <p className="text-gray-600">Secure multi-user access with CFO, Operations, and Admin roles. MFA and enterprise-grade security included.</p>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-6">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Automated Retirement</h3>
                <p className="text-gray-600">Streamlined retirement workflow with dual approvals and automatic COAS registry integration for efficient processing.</p>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center mb-6">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Real-Time Inventory</h3>
                <p className="text-gray-600">Live tracking of credit allocations, retirement status, and available inventory across Verra, Gold Standard, and CDM projects.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* COAS Compliance Section */}
      <section className="py-20 bg-gradient-to-r from-gray-900 to-gray-800 text-white" id="compliance">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Official COAS Integration</h2>
            <p className="text-xl opacity-90 max-w-3xl mx-auto">Direct integration with South Africa's Carbon Offset Administration System (COAS) for seamless compliance.</p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h3 className="text-2xl font-bold mb-6">Recognized Standards</h3>
              <div className="space-y-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center mr-4">
                    <CheckCircle className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-lg">Clean Development Mechanism (CDM)</span>
                </div>
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center mr-4">
                    <CheckCircle className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-lg">Verra Verified Carbon Standard (VCS)</span>
                </div>
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center mr-4">
                    <CheckCircle className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-lg">Gold Standard</span>
                </div>
              </div>
            </div>
            
            <Card className="text-gray-900">
              <CardContent className="p-8">
                <h4 className="text-lg font-semibold mb-4">Current Market Rates (March 2025)</h4>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>COAS Credits</span>
                    <span className="font-semibold">~R170/tonne</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Carbon Tax Rate (2025)</span>
                    <span className="font-semibold">R375/tonne</span>
                  </div>
                  <div className="border-t pt-3 flex justify-between text-accent font-bold">
                    <span>Potential Savings</span>
                    <span>R205/tonne</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary text-white">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <Leaf className="w-16 h-16 mx-auto mb-6 opacity-80" />
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Reduce Your Carbon Tax?
          </h2>
          <p className="text-xl mb-8 opacity-90">
            Join leading South African companies using CarbonSync to manage their carbon offset compliance efficiently.
          </p>
          <Button 
            size="lg" 
            className="bg-white text-primary hover:bg-gray-50 text-lg px-8 py-4 h-auto"
            onClick={() => setShowAuthModal(true)}
            data-testid="button-cta-signup"
          >
            Get Started Today
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </div>
      </section>

      <AuthModal 
        isOpen={showAuthModal} 
        onClose={() => setShowAuthModal(false)} 
      />
    </div>
  );
}
