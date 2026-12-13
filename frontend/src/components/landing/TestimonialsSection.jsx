const STUDY_BLUEPRINTS = [
  {
    discipline: 'Computer Science & Systems',
    topic: 'Reading unfamiliar code & distributed protocols',
    mainPrompt:
      'Walk through this Socket.io server setup and explain how room broadcasts differ from namespace emits.',
    sideBranches: [
      {
        highlight: 'socket.broadcast.emit()',
        question: 'Does this exclude only the sender socket, or all tabs opened by the same user?',
      },
      {
        highlight: 'acknowledgment callbacks',
        question: 'What happens on timeout if the client disconnects mid-ack?',
      },
    ],
    output: 'Clean reference PDF with annotated code blocks and edge-case notes.',
  },
  {
    discipline: 'STEM & Quantitative Coursework',
    topic: 'Unpacking derivations step by step',
    mainPrompt:
      'Derive the singular value decomposition A = UΣVᵀ and explain its geometric meaning.',
    sideBranches: [
      {
        highlight: 'orthogonal eigenvectors of AᵀA',
        question: 'Why is AᵀA guaranteed to have non-negative real eigenvalues?',
      },
      {
        highlight: 'rank-k Eckart–Young approximation',
        question: 'Show a 2×2 numerical example of zeroing the smallest singular value.',
      },
    ],
    output: 'Main proof stays linear and readable while algebraic detours live in tabs.',
  },
  {
    discipline: 'Research Papers & Exam Prep',
    topic: 'Synthesizing dense terminology before exams',
    mainPrompt:
      'Summarize the renal countercurrent multiplier mechanism in the loop of Henle.',
    sideBranches: [
      {
        highlight: 'thick ascending limb impermeability',
        question: 'Which specific cotransporter drives active Na⁺/K⁺/2Cl⁻ reabsorption here?',
      },
      {
        highlight: 'vasa recta countercurrent exchange',
        question: 'Why doesn’t blood flow wash out the medullary osmotic gradient?',
      },
    ],
    output: 'One consolidated study guide combining physiology overview and transporter details.',
  },
];

const TestimonialsSection = () => {
  return (
    <section
      id="use-cases"
      className="scroll-mt-14 border-t border-stone-200/80 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-stone-500">
              In practice
            </p>
            <h2 className="mt-3 text-3xl leading-[1.15] font-semibold tracking-[-0.025em] text-[#141413] sm:text-4xl">
              Built for subjects with{' '}
              <span className="font-editorial italic font-normal text-stone-700">
                layers
              </span>{' '}
              of detail.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-stone-600">
            How learners structure real sessions across technical, quantitative, and
            terminology-heavy material.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {STUDY_BLUEPRINTS.map((item) => (
            <article
              key={item.discipline}
              className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-[#f9f9f8] p-6"
            >
              <div>
                <p className="font-mono-code text-[11px] font-medium uppercase tracking-wider text-stone-500">
                  {item.discipline}
                </p>
                <h3 className="mt-1.5 text-base font-semibold text-[#141413]">
                  {item.topic}
                </h3>

                {/* Main prompt specimen */}
                <div className="mt-5">
                  <span className="text-[11px] font-medium text-stone-400">
                    Main thread
                  </span>
                  <div className="mt-1 rounded-xl border border-stone-200 bg-white p-3 text-xs leading-relaxed text-stone-800">
                    &ldquo;{item.mainPrompt}&rdquo;
                  </div>
                </div>

                {/* Branched side threads specimen */}
                <div className="mt-4">
                  <span className="text-[11px] font-medium text-stone-400">
                    Highlighted side threads
                  </span>
                  <div className="mt-1.5 space-y-2">
                    {item.sideBranches.map((branch) => (
                      <div
                        key={branch.highlight}
                        className="rounded-xl border border-stone-200/80 border-l-[3px] border-l-indigo-500 bg-white px-3 py-2.5"
                      >
                        <p className="font-mono-code text-[11px] font-medium text-indigo-900">
                          &ldquo;{branch.highlight}&rdquo;
                        </p>
                        <p className="mt-1 text-xs leading-snug text-stone-600">
                          {branch.question}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-stone-200/80 pt-3.5">
                <p className="text-xs leading-relaxed text-stone-600">
                  <span className="font-semibold text-stone-900">Result: </span>
                  {item.output}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
