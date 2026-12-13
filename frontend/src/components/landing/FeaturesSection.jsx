import { Check, Download, ExternalLink, FileText, MessagesSquare } from 'lucide-react';

const FeaturesSection = () => {
  return (
    <section id="features" className="scroll-mt-14 bg-[#f7f7f5] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-stone-500">
            Workspace capabilities
          </p>
          <h2 className="mt-3 text-3xl leading-[1.15] font-semibold tracking-[-0.025em] text-[#141413] sm:text-4xl">
            Designed around how people actually read, question, and retain.
          </h2>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Card 1: Multi-tab side threads (7 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 lg:col-span-7">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-indigo-700">
                <MessagesSquare size={14} />
                <span>Selection-anchored threads</span>
              </div>
              <h3 className="mt-2.5 text-xl font-semibold tracking-[-0.015em] text-[#141413]">
                Multiple side tabs on a single explanation
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
                A dense answer often introduces three new concepts at once. Open a separate
                tab for each highlighted excerpt, flip between them horizontally, and reopen
                any thread later directly from the message indicator.
              </p>
            </div>

            {/* UI Specimen: Selection tabs + quote */}
            <div className="mt-6 overflow-hidden rounded-xl border border-stone-200/90 bg-[#f7f7f5]">
              <div className="flex items-center gap-1.5 border-b border-stone-200/80 px-2.5 py-2 overflow-x-auto">
                <div className="rounded-lg bg-white px-3 py-1.5 shadow-[inset_0_0_0_1px_#e5e5e0]">
                  <p className="text-[11px] font-medium text-stone-900">
                    &ldquo;Jacobian matrix J_f&rdquo;
                  </p>
                  <p className="text-[10px] text-stone-400">10:24 AM</p>
                </div>
                <div className="rounded-lg px-3 py-1.5 text-stone-500">
                  <p className="text-[11px] font-medium">&ldquo;chain rule composition&rdquo;</p>
                  <p className="text-[10px] text-stone-400">10:27 AM</p>
                </div>
                <div className="rounded-lg px-3 py-1.5 text-stone-500">
                  <p className="text-[11px] font-medium">&ldquo;vanishing gradients&rdquo;</p>
                  <p className="text-[10px] text-stone-400">10:31 AM</p>
                </div>
              </div>
              <div className="p-3.5">
                <div className="rounded-lg border border-stone-200 border-l-[3px] border-l-indigo-500 bg-white px-3 py-2 text-xs italic text-stone-600">
                  &ldquo;…where the Jacobian matrix J_f collects all first-order partial
                  derivatives of the layer output with respect to its inputs.&rdquo;
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Model Switching (5 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 lg:col-span-5">
            <div>
              <span className="font-mono-code text-[11px] uppercase tracking-wider text-stone-400">
                Multi-model session
              </span>
              <h3 className="mt-2.5 text-xl font-semibold tracking-[-0.015em] text-[#141413]">
                Switch models mid-conversation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Use Gemini 2.5 Flash for fast concept mapping and broad overviews, then
                switch to GPT-4.1 inside the exact same thread when you need rigorous code
                review or step-by-step derivations.
              </p>
            </div>

            {/* UI Specimen: Model selector dropdown */}
            <div className="mt-6 rounded-xl border border-stone-200/90 bg-[#f9f9f8] p-3">
              <div className="space-y-1 rounded-lg border border-stone-200/80 bg-white p-1.5 shadow-xs">
                <div className="flex items-start justify-between rounded-md bg-stone-50 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-stone-900">
                      Gemini 2.5 Flash
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Fast synthesis &amp; responsive follow-ups
                    </p>
                  </div>
                  <Check size={14} className="mt-0.5 text-indigo-600" />
                </div>
                <div className="flex items-start justify-between rounded-md px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-stone-900">GPT-4.1</p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Dense code analysis &amp; formal proofs
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Session Summaries & PDF Export (7 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 lg:col-span-7">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
                <FileText size={14} className="text-indigo-600" />
                <span>Summaries &amp; PDF export</span>
              </div>
              <h3 className="mt-2.5 text-xl font-semibold tracking-[-0.015em] text-[#141413]">
                Turn messy Q&amp;A into structured review notes
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
                Generate a session summary whenever you finish a topic. StudyGenie pulls key
                definitions, code blocks, and resolved side-thread questions into a clean
                document you can view on its own page or download as a typeset PDF.
              </p>
            </div>

            {/* UI Specimen: Study Sheet PDF preview */}
            <div className="mt-6 rounded-xl border border-stone-200/90 bg-[#f2f1ed] p-4">
              <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <p className="font-mono-code text-[10.5px] text-stone-400">
                      SESSION SUMMARY · PDF READY
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-stone-900">
                      Backpropagation &amp; Matrix Calculus Notes
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2 py-1 text-[11px] font-medium text-stone-600">
                      <ExternalLink size={11} />
                      <span>Share link</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#141413] px-2.5 py-1 text-[11px] font-medium text-white">
                      <Download size={11} />
                      <span>Export PDF</span>
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-stone-800">Core Takeaways</p>
                    <ul className="mt-1 space-y-1 text-stone-600">
                      <li>• Reverse-mode autodiff computes gradients in one backward pass</li>
                      <li>• Intermediate activations are cached during forward evaluation</li>
                    </ul>
                  </div>
                  <div className="rounded-md bg-[#f9f9f8] p-2.5 ring-1 ring-stone-200/70">
                    <p className="font-semibold text-stone-800">
                      From your side threads (3)
                    </p>
                    <p className="mt-1 text-stone-600">
                      Clarified Jacobian transpose shapes and why ReLU avoids saturation for
                      positive pre-activations.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: Resizable Split Workspace & Persistent History (5 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 lg:col-span-5">
            <div>
              <span className="font-mono-code text-[11px] uppercase tracking-wider text-stone-400">
                Built for long sessions
              </span>
              <h3 className="mt-2.5 text-xl font-semibold tracking-[-0.015em] text-[#141413]">
                Resizable panes &amp; persistent archive
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Drag the divider between your main reading column and side thread to match
                your screen, collapse the history rail when focusing, and pick up any past
                session right where you stopped.
              </p>
            </div>

            {/* UI Specimen: Split ratio visual + markdown support */}
            <div className="mt-6 space-y-2.5 rounded-xl border border-stone-200/90 bg-[#f9f9f8] p-4">
              <div className="flex items-center gap-1.5">
                <div className="flex h-16 flex-[3] flex-col justify-between rounded-lg border border-stone-200 bg-white p-2.5">
                  <span className="font-mono-code text-[10px] text-stone-400">
                    MAIN · 60%
                  </span>
                  <span className="h-1.5 w-3/4 rounded-full bg-stone-200" />
                </div>
                <div className="h-10 w-1 rounded-full bg-indigo-500" />
                <div className="flex h-16 flex-[2] flex-col justify-between rounded-lg border border-stone-200 bg-white p-2.5">
                  <span className="font-mono-code text-[10px] text-indigo-600">
                    SIDE · 40%
                  </span>
                  <span className="h-1.5 w-2/3 rounded-full bg-indigo-100" />
                </div>
              </div>
              <div className="flex items-center justify-between px-0.5 text-[11.5px] text-stone-500">
                <span>Syntax-highlighted code &amp; GFM tables</span>
                <span className="font-mono-code text-[11px] text-stone-400">
                  Desktop &amp; Mobile
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
