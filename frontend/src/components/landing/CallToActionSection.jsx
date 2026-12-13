import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const CallToActionSection = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <section className="bg-[#f7f7f5] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="rounded-2xl bg-[#141413] px-6 py-12 text-[#faf9f6] ring-1 ring-inset ring-white/10 sm:px-12 sm:py-14">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-stone-400">
                Start a session
              </p>
              <h2 className="mt-2.5 text-2xl leading-[1.18] font-semibold tracking-[-0.02em] sm:text-3xl">
                Keep your next study session organized from the first question.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-300 sm:text-[15px]">
                Open a main thread, branch into side tabs whenever something needs unpacking,
                and export clean notes when you&apos;re done.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/chat')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#faf9f6] px-5 py-2.5 text-sm font-semibold text-[#141413] transition-colors hover:bg-stone-200"
                >
                  <span>Open workspace</span>
                  <ArrowRight size={15} />
                </button>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#faf9f6] px-5 py-2.5 text-sm font-semibold text-[#141413] transition-colors hover:bg-stone-200"
                  >
                    <span>Create free account</span>
                    <ArrowRight size={15} />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-stone-200 transition-colors hover:border-white/30 hover:bg-white/5"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CallToActionSection;
