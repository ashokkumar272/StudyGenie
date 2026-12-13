import { CornerDownRight, GitBranch, ArrowDown } from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Ask the broad question first',
    description:
      'Start a session on a lecture topic, proof, or code snippet. Work through the core explanation in a clean, distraction-free reading column.',
  },
  {
    step: '02',
    title: 'Highlight to branch in place',
    description:
      'Select any unfamiliar term, notation, or line of code in an assistant reply and click Ask about this. Follow-ups open in a resizable side pane anchored to that exact passage.',
  },
  {
    step: '03',
    title: 'Synthesize into a study sheet',
    description:
      'Generate a structured summary at any point. StudyGenie reconciles your main thread and side-thread clarifications into one printable, shareable PDF.',
  },
];

const HowItWorksSection = () => {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-14 border-y border-stone-200/80 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        {/* Top split: Editorial explanation + structural comparison */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-stone-500">
              Why side-threading matters
            </p>
            <h2 className="mt-3 text-3xl leading-[1.15] font-semibold tracking-[-0.025em] text-[#141413] sm:text-4xl">
              Curiosity shouldn&apos;t derail{' '}
              <span className="font-editorial italic font-normal text-stone-700">
                comprehension.
              </span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-stone-600">
              When you study a dense subject in a single chat stream, every quick
              &ldquo;wait, what does that symbol mean?&rdquo; pushes your original
              explanation off-screen. Within ten minutes, you&apos;re scrolling through a
              wall of tangents trying to remember where you left off.
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-stone-600">
              StudyGenie treats side questions like margin notes in a textbook: always
              attached to the sentence that sparked them, never interrupting the main
              argument.
            </p>
          </div>

          {/* Structural diagram comparing linear chat vs StudyGenie */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {/* Linear Chat */}
            <div className="rounded-2xl border border-stone-200/90 bg-[#f9f9f8] p-5">
              <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
                <span className="text-xs font-semibold text-stone-500">
                  Single-stream chat
                </span>
                <span className="font-mono-code text-[11px] text-stone-400">
                  Context lost
                </span>
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 font-medium text-stone-800">
                  1. Main topic: Navier–Stokes equations
                </div>
                <div className="flex justify-center text-stone-300">
                  <ArrowDown size={13} />
                </div>
                <div className="rounded-lg border border-stone-200/80 bg-stone-100 px-3 py-2 text-stone-500">
                  2. Tangent: What does the nabla operator mean?
                </div>
                <div className="flex justify-center text-stone-300">
                  <ArrowDown size={13} />
                </div>
                <div className="rounded-lg border border-stone-200/80 bg-stone-100 px-3 py-2 text-stone-500">
                  3. Sub-tangent: Dot product vs divergence?
                </div>
                <div className="flex justify-center text-stone-300">
                  <ArrowDown size={13} />
                </div>
                <div className="rounded-lg border border-dashed border-stone-300 px-3 py-2 text-stone-400">
                  4. &ldquo;Scroll up 80 lines to resume Step 1…&rdquo;
                </div>
              </div>
            </div>

            {/* Branched StudyGenie */}
            <div className="rounded-2xl border border-stone-300/90 bg-[#f7f7f5] p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
              <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                  <GitBranch size={13} className="text-indigo-600" />
                  <span>StudyGenie workspace</span>
                </span>
                <span className="font-mono-code text-[11px] text-indigo-700">
                  Anchored
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 font-medium text-stone-900">
                  1. Main topic: Navier–Stokes equations
                </div>

                {/* Anchored side branches */}
                <div className="ml-3 space-y-1.5 border-l-2 border-indigo-400 pl-3">
                  <div className="flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-[11.5px] text-stone-700 ring-1 ring-stone-200/80">
                    <CornerDownRight size={12} className="flex-shrink-0 text-indigo-600" />
                    <span className="truncate">
                      Side tab: <span className="font-medium">&ldquo; convective acceleration &rdquo;</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-[11.5px] text-stone-700 ring-1 ring-stone-200/80">
                    <CornerDownRight size={12} className="flex-shrink-0 text-indigo-600" />
                    <span className="truncate">
                      Side tab: <span className="font-medium">&ldquo; incompressibility ∇·u = 0 &rdquo;</span>
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 font-medium text-stone-900">
                  2. Main topic continues: Boundary conditions
                </div>

                <div className="rounded-lg bg-[#141413] px-3 py-2 text-[11.5px] font-medium text-[#faf9f6]">
                  Compiled into 1 structured PDF summary
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3-column numbered workflow strip */}
        <div className="mt-16 grid grid-cols-1 gap-8 border-t border-stone-200/80 pt-12 md:grid-cols-3 md:gap-10">
          {WORKFLOW_STEPS.map((item) => (
            <div key={item.step}>
              <span className="font-mono-code text-xs font-medium text-stone-400">
                {item.step}
              </span>
              <h3 className="mt-2 text-lg font-semibold tracking-[-0.015em] text-[#141413]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
