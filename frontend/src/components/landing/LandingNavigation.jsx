import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import BrandLogo from '../BrandLogo';

const LandingNavigation = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    if (isMenuOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsMenuOpen(false);
  };

  const navItems = [
    { label: 'Workspace', id: 'workspace' },
    { label: 'How it works', id: 'how-it-works' },
    { label: 'Capabilities', id: 'features' },
    { label: 'Use cases', id: 'use-cases' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#f7f7f5]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-6">
        <div className="flex items-center gap-6">
          <BrandLogo size="sm" />
          <span className="hidden h-4 w-px bg-stone-200 md:block" aria-hidden="true" />
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="cursor-pointer text-[13.5px] font-medium text-stone-600 transition-colors hover:text-[#141413]"
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {!isAuthenticated ? (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-[13.5px] font-medium text-stone-600 transition-colors hover:bg-stone-200/50 hover:text-[#141413]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-1.5 text-[13.5px] font-medium text-[#faf9f6] shadow-xs transition-colors hover:bg-stone-800"
              >
                <span>Get started</span>
                <ArrowRight size={14} />
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-1.5 text-[13.5px] font-medium text-[#faf9f6] shadow-xs transition-colors hover:bg-stone-800"
            >
              <span>Open workspace</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-200/60 hover:text-[#141413] md:hidden"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-expanded={isMenuOpen}
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {isMenuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {isMenuOpen && (
        <div className="border-t border-stone-200/80 bg-[#f7f7f5] px-5 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="rounded-lg px-2.5 py-2 text-left text-sm font-medium text-stone-700 transition-colors hover:bg-stone-200/60 hover:text-[#141413]"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-stone-200/80 pt-3">
            {!isAuthenticated ? (
              <>
                <Link
                  to="/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-center text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-sm font-medium text-[#faf9f6] transition-colors hover:bg-stone-800"
                >
                  <span>Create free account</span>
                  <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate('/chat');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-sm font-medium text-[#faf9f6]"
              >
                <span>Open workspace</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default LandingNavigation;
