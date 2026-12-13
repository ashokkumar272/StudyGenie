import LandingNavigation from '../components/landing/LandingNavigation';
import HeroSection from '../components/landing/HeroSection';
import HowItWorksSection from '../components/landing/HowItWorksSection';
import FeaturesSection from '../components/landing/FeaturesSection';
import TestimonialsSection from '../components/landing/TestimonialsSection';
import CallToActionSection from '../components/landing/CallToActionSection';
import FooterSection from '../components/landing/FooterSection';

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#141413] selection:bg-indigo-100 selection:text-indigo-950">
      <LandingNavigation />
      <main>
        <HeroSection />
        <HowItWorksSection />
        <FeaturesSection />
        <TestimonialsSection />
        <CallToActionSection />
      </main>
      <FooterSection />
    </div>
  );
};

export default LandingPage;
