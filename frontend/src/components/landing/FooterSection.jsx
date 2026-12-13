import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import BrandLogo from '../BrandLogo';

const FooterSection = () => {
  const { isAuthenticated } = useAuth();

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="border-t border-stone-200/80 bg-[#f2f1ed] text-stone-600">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          <div className="max-w-xs">
            <BrandLogo size="sm" />
            <p className="mt-3 text-xs leading-relaxed text-stone-500">
              Contextual AI study workspace with anchored side threads, multi-model
              switching, and structured PDF summaries.
            </p>
          </div>

          <div className="flex flex-wrap gap-12 sm:gap-16">
            <div>
              <h3 className="font-mono-code text-[11px] font-medium uppercase tracking-wider text-stone-400">
                Product
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollTo('workspace')}
                    className="cursor-pointer text-stone-600 transition-colors hover:text-[#141413]"
                  >
                    Interactive preview
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollTo('how-it-works')}
                    className="cursor-pointer text-stone-600 transition-colors hover:text-[#141413]"
                  >
                    How it works
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollTo('features')}
                    className="cursor-pointer text-stone-600 transition-colors hover:text-[#141413]"
                  >
                    Capabilities
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollTo('use-cases')}
                    className="cursor-pointer text-stone-600 transition-colors hover:text-[#141413]"
                  >
                    Use cases
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-mono-code text-[11px] font-medium uppercase tracking-wider text-stone-400">
                Workspace
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {isAuthenticated ? (
                  <li>
                    <Link
                      to="/chat"
                      className="text-stone-600 transition-colors hover:text-[#141413]"
                    >
                      Open chat
                    </Link>
                  </li>
                ) : (
                  <>
                    <li>
                      <Link
                        to="/register"
                        className="text-stone-600 transition-colors hover:text-[#141413]"
                      >
                        Create account
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/login"
                        className="text-stone-600 transition-colors hover:text-[#141413]"
                      >
                        Sign in
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-stone-200/80 pt-6 text-xs text-stone-500 sm:flex-row sm:items-center">
          <span>&copy; {new Date().getFullYear()} StudyGenie</span>
          <span>Powered by Gemini 2.5 Flash &amp; GPT-4.1</span>
        </div>
      </div>
    </footer>
  );
};

export default FooterSection;
