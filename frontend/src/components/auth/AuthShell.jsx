import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, GitBranch, Layers } from 'lucide-react';
import BrandLogo from '../BrandLogo';

const AuthShell = ({
  title,
  subtitle,
  alternatePrompt,
  alternateLabel,
  alternateTo,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#141413] lg:grid lg:grid-cols-12">
      {/* Left / Form Column */}
      <div className="flex min-h-screen flex-col justify-between bg-white px-5 py-6 sm:px-10 lg:col-span-6 lg:border-r lg:border-stone-200/80 xl:px-16">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <BrandLogo size="sm" />
          <p className="text-[13px] text-stone-500">
            <span className="hidden sm:inline">{alternatePrompt} </span>
            <Link
              to={alternateTo}
              className="font-semibold text-[#141413] underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-stone-900"
            >
              {alternateLabel}
            </Link>
          </p>
        </div>

        {/* Form card container */}
        <div className="mx-auto my-10 w-full max-w-[380px]">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#141413] sm:text-[1.65rem]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm leading-relaxed text-stone-500">
                {subtitle}
              </p>
            )}
          </div>

          <div className="mt-7">{children}</div>
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between text-xs text-stone-400">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-stone-500 transition-colors hover:text-[#141413]"
          >
            <ArrowLeft size={13} />
            <span>Back to overview</span>
          </Link>
          <span>StudyGenie</span>
        </div>
      </div>

      {/* Right / Quiet Workspace Specimen Column (Desktop) */}
      <div className="hidden bg-[#f2f1ed] p-12 lg:col-span-6 lg:flex lg:flex-col lg:justify-center xl:p-16">
        <div className="mx-auto w-full max-w-md">
          <p className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-stone-500">
            Inside your workspace
          </p>
          <h2 className="mt-2.5 text-2xl leading-[1.2] font-semibold tracking-[-0.02em] text-[#141413]">
            Keep every tangent anchored to{' '}
            <span className="font-editorial italic font-normal text-stone-700">
              where it started.
            </span>
          </h2>

          {/* Realistic Study Specimen Card */}
          <div className="mt-7 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_32px_-12px_rgba(20,20,19,0.08)]">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <span className="font-mono-code text-[11px] text-stone-500">
                Algorithms · Dynamic Programming
              </span>
              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10.5px] font-medium text-stone-600">
                GPT-4.1
              </span>
            </div>

            <p className="mt-3.5 text-[13px] leading-relaxed text-stone-700">
              Memoization caches top-down recursive calls on demand, whereas tabulation
              fills a table bottom-up whenever a problem exhibits{' '}
              <span className="rounded bg-indigo-100/90 px-1 py-0.5 font-medium text-indigo-950 ring-1 ring-indigo-300/80">
                optimal substructure
              </span>{' '}
              and overlapping subproblems.
            </p>

            {/* Anchored side thread excerpt */}
            <div className="mt-4 rounded-xl border border-stone-200/90 border-l-[3px] border-l-indigo-500 bg-[#f9f9f8] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-[10.5px] font-medium text-indigo-900">
                  Side thread · &ldquo;optimal substructure&rdquo;
                </span>
                <span className="text-[10px] text-stone-400">Anchored</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                <strong className="font-medium text-stone-800">Q:</strong> Give an
                example where optimal substructure fails.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                <strong className="font-medium text-stone-800">A:</strong> Longest
                simple path in an unweighted graph with cycles—combining two sub-paths
                can revisit vertices and stop being simple.
              </p>
            </div>
          </div>

          {/* Factual capability list */}
          <dl className="mt-7 space-y-3.5 border-t border-stone-300/60 pt-6 text-xs">
            <div className="flex items-start gap-3">
              <GitBranch size={15} className="mt-0.5 flex-shrink-0 text-stone-700" />
              <div>
                <dt className="font-semibold text-stone-900">
                  Non-destructive side chats
                </dt>
                <dd className="mt-0.5 text-stone-600">
                  Highlight any phrase to ask follow-ups without cluttering your main
                  syllabus.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Layers size={15} className="mt-0.5 flex-shrink-0 text-stone-700" />
              <div>
                <dt className="font-semibold text-stone-900">
                  Gemini 2.5 Flash &amp; GPT-4.1
                </dt>
                <dd className="mt-0.5 text-stone-600">
                  Switch models mid-thread while keeping full conversation context.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText size={15} className="mt-0.5 flex-shrink-0 text-stone-700" />
              <div>
                <dt className="font-semibold text-stone-900">
                  Consolidated PDF study notes
                </dt>
                <dd className="mt-0.5 text-stone-600">
                  Compile main answers and side clarifications into one printable document.
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
};

AuthShell.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  alternatePrompt: PropTypes.string.isRequired,
  alternateLabel: PropTypes.string.isRequired,
  alternateTo: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

export default AuthShell;
