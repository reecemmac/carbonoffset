import { useState, useEffect } from "react";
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
  Leaf,
  Globe2,
  Building2
} from "lucide-react";
import RotatingGlobe from "@/components/rotating-globe";

export default function Landing() {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const TAX_RATE_PER_TON = Number.parseFloat((import.meta as any).env?.VITE_TAX_RATE_PER_TON ?? '236');
  const CREDIT_RATE = 170;
  const POTENTIAL_SAVINGS = Math.max(0, TAX_RATE_PER_TON - CREDIT_RATE);

  // Auto-open login modal if redirected here with ?login=true
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('login') === 'true') {
        setShowAuthModal(true);
        // Clean the URL to avoid persisting the modal trigger
        params.delete('login');
        const newSearch = params.toString();
        const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '') + window.location.hash;
        window.history.replaceState({}, '', newUrl);
      }
    } catch {
      // no-op
    }
  }, []);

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
            <div className="mt-16 h-64 sm:h-80 md:h-96">
              <RotatingGlobe />
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="py-20 bg-white" id="use-cases">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Use Cases for South African Corporations</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">How leading companies use our platform for compliance and sustainability.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-6">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Carbon Tax Compliance</h3>
                <p className="text-gray-600 mb-4">Meet your Phase 2 carbon tax obligations with verified offset certificates that qualify for SARS allowances.</p>
                <ul className="space-y-2 text-gray-700 text-sm">
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Reduce carbon tax liability</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Regulatory compliance</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Cost-effective offsetting</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center mb-6">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Corporate ESG Reporting</h3>
                <p className="text-gray-600 mb-4">Demonstrate environmental leadership with credible carbon neutrality claims backed by verified offsets.</p>
                <ul className="space-y-2 text-gray-700 text-sm">
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> ESG reporting support</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Brand differentiation</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Stakeholder confidence</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-accent rounded-lg flex items-center justify-center mb-6">
                  <BarChart3 className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Supply Chain Decarbonization</h3>
                <p className="text-gray-600 mb-4">Offset scope 3 emissions from suppliers and logistics with transparent, traceable carbon credits.</p>
                <ul className="space-y-2 text-gray-700 text-sm">
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Supply chain transparency</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Emissions reduction</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Customer requirements</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="p-8 border-0 shadow-sm bg-gray-50">
              <CardContent className="p-0">
                <div className="w-12 h-12 bg-warning rounded-lg flex items-center justify-center mb-6">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">Event & Project Offsetting</h3>
                <p className="text-gray-600 mb-4">Make corporate events, construction projects, and business travel carbon neutral with immediate certificates.</p>
                <ul className="space-y-2 text-gray-700 text-sm">
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Event sustainability</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Project compliance</li>
                  <li className="flex items-center"><CheckCircle className="w-4 h-4 text-accent mr-2" /> Marketing support</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* COAS Compliance Section */}
      <section className="py-20 bg-gradient-to-r from-gray-900 to-gray-800 text-white" id="compliance">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Official COAS Integration</h2>
            <p className="text-xl opacity-90 max-w-3xl mx-auto">Direct integration with South Africa's Carbon Offset Administration System (COAS) — we handle sourcing, transfer, retirement and the audit pack so you can claim the tax relief.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 items-start">
            <div>
              <h3 className="text-2xl font-bold mb-6">How we solve your COAS and carbon tax workflow</h3>
              <div className="space-y-6 text-gray-100">
                <div>
                  <h4 className="font-semibold">1. Calculate Liability</h4>
                  <ul className="list-disc ml-5 mt-2 text-sm">
                    <li>We review your company emissions and carbon tax return.</li>
                    <li>We calculate how much tax you owe and how much may legally be offset (typically 5–10%).</li>
                  </ul>
                  <div className="mt-2 text-accent font-medium">👉 “You owe R100m in carbon tax, you can legally knock off R7m if you buy COAS credits.”</div>
                </div>

                <div>
                  <h4 className="font-semibold">2. Source COAS-Eligible Credits</h4>
                  <ul className="list-disc ml-5 mt-2 text-sm">
                    <li>We source COAS-compliant credits from exchanges and reputable developers (Green Asset Exchange, JSE, project developers).</li>
                    <li>We prioritise credits already approved under CDM, Verra (VCS) or Gold Standard and with an Extended Letter of Approval (ELoA) where applicable.</li>
                  </ul>
                  <div className="mt-2 text-accent font-medium">👉 “We secure X tonnes of eligible credits for you at the best price.”</div>
                </div>

                <div>
                  <h4 className="font-semibold">3. Transfer & Retire in COAS</h4>
                  <ul className="list-disc ml-5 mt-2 text-sm">
                    <li>We transfer credits into your official COAS account (or act as your authorised agent).</li>
                    <li>We retire them within COAS so they can no longer be traded — locking them against your tax liability.</li>
                  </ul>
                  <div className="mt-2 text-accent font-medium">👉 “Credits are cancelled permanently in the government system and tied to your company.”</div>
                </div>

                <div>
                  <h4 className="font-semibold">4. Generate the Audit Pack</h4>
                  <p className="mt-2 text-sm">We assemble a SARS-ready PDF pack that includes:</p>
                  <ul className="list-disc ml-5 mt-2 text-sm">
                    <li>Official COAS retirement certificate</li>
                    <li>Proof of transfer and ownership</li>
                    <li>Extended Letter of Approval (ELoA) from DMRE</li>
                    <li>Invoice and payment proof</li>
                    <li>Reconciliation table: “X tonnes retired = RY tax offset”</li>
                  </ul>
                  <div className="mt-2 text-accent font-medium">👉 “This is the exact file SARS and your auditors need to sign off.”</div>
                </div>

                <div>
                  <h4 className="font-semibold">5. Support Filing</h4>
                  <ul className="list-disc ml-5 mt-2 text-sm">
                    <li>Submit your return with the retirement certificate + audit pack.</li>
                    <li>We remain on call to respond to SARS or auditor queries until the matter is closed.</li>
                  </ul>
                  <div className="mt-2 text-accent font-medium">👉 “We don’t just give you credits — we make sure SARS accepts them.”</div>
                </div>
              </div>
            </div>

            <Card className="text-gray-900">
              <CardContent className="p-8">
                <h4 className="text-lg font-semibold mb-4">Current Market Rates (2025)</h4>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>COAS Credits</span>
                    <span className="font-semibold">~R{CREDIT_RATE}/tonne</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Carbon Tax Rate (2025)</span>
                    <span className="font-semibold">R{TAX_RATE_PER_TON}/tonne</span>
                  </div>
                  <div className="border-t pt-3 flex justify-between text-accent font-bold">
                    <span>Potential Savings</span>
                    <span>R{POTENTIAL_SAVINGS}/tonne</span>
                  </div>
                </div>
                <p className="text-sm text-gray-600 mt-4">Note: these are illustrative values — pricing should be sourced live from the JSE carbon market or exchange feeds for production use.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 bg-white" id="pricing">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900">Pricing — market-relevant and transparent</h2>
            <p className="text-gray-600 max-w-2xl mx-auto mt-3">We source market prices from the JSE carbon market and reputable exchange listings so your purchase reflects current market conditions.</p>
          </div>

          <div className="max-w-3xl mx-auto">
            <Card className="p-6 border-0 shadow-sm">
              <CardContent className="p-0">
                <h4 className="text-lg font-semibold mb-3">How pricing works</h4>
                <ul className="list-disc ml-5 text-sm text-gray-700 space-y-2">
                  <li>We prioritise JSE-listed prices where available (primary market) and supplement with exchange/developer quotes where liquidity is limited.</li>
                  <li>Final price depends on vintage, registry, and any broker/dealer fees — we always show a reconciliation before purchase.</li>
                  <li>For real-time rates, integrate a market feed or an API that provides JSE carbon market ticks — see developer note below.</li>
                </ul>

                <div className="mt-4 text-sm text-gray-600">
                  <strong>Developer note:</strong> this UI currently displays illustrative values. To show live JSE prices implement a backend job or microservice that either:
                  <ol className="list-decimal ml-6 mt-2">
                    <li>Consumes an authenticated JSE market data API (if available), or</li>
                    <li>Pulls verified exchange listings / broker quotes via a licensed data provider, or</li>
                    <li>Manually uploads verified daily price CSVs which the system ingests.</li>
                  </ol>
                  After implementing a data source, expose an internal endpoint (e.g. <code>/api/market/prices</code>) and replace the placeholder values with the returned feed.
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="py-12 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mb-2">
                <Leaf className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-xl font-bold text-gray-900">150+</div>
              <div className="text-sm text-gray-600">Verified Projects</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mb-2">
                <Globe2 className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-xl font-bold text-gray-900">2M+</div>
              <div className="text-sm text-gray-600">Tonnes Available</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mb-2">
                <Building2 className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-xl font-bold text-gray-900">500+</div>
              <div className="text-sm text-gray-600">Corporate Clients</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mb-2">
                <ShieldCheck className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-xl font-bold text-gray-900">100%</div>
              <div className="text-sm text-gray-600">SARS Compliant</div>
            </div>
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
