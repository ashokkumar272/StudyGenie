import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  FileText,
  MessageSquare,
  MessageSquarePlus,
  MessagesSquare,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const SIDE_THREADS = [
  {
    id: 'quorum',
    snippet: 'strict majority quorum',
    time: '14:08',
    question: 'What happens if a 4-node cluster splits evenly 2 and 2?',
    answer:
      'With N = 4, a majority requires floor(4/2) + 1 = 3 votes. Neither 2-node partition can collect 3 votes, so no leader is elected until the partition heals. Raft sacrifices availability temporarily so two sides can never commit conflicting entries.',
  },
  {
    id: 'term',
    snippet: 'monotonic term numbers',
    time: '14:11',
    question: 'Is a term tied to wall-clock time or NTP?',
    answer:
      'No—terms are purely logical counters. A new term starts only when a follower times out and calls an election. If an old leader reconnects and sees a higher term on any RPC, it immediately steps down to follower, regardless of clock skew.',
  },
  {
    id: 'restriction',
    snippet: 'up-to-date log check',
    time: '14:14',
    question: 'How does a voter decide which log is more up-to-date?',
    answer:
      'Voters compare the last entry of each log: higher lastLogTerm wins first; if the terms match, the longer log (higher lastLogIndex) wins. That guarantees any elected leader already holds every previously committed entry.',
  },
];

const HeroSection = () => {
  const [activeThreadId, setActiveThreadId] = useState('quorum');
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const activeThread =
    SIDE_THREADS.find((thread) => thread.id === activeThreadId) || SIDE_THREADS[0];

  const renderHighlight = (id, text) => {
    const isSelected = activeThreadId === id;
    return (
      <span className="relative inline-block">
        <button
          type="button"
          onClick={() => setActiveThreadId(id)}
          className={`inline-block cursor-pointer whitespace-nowrap rounded px-1.5 py-0.5 text-left font-medium leading-snug transition-all ${
            isSelected
              ? 'bg-indigo-100/95 text-indigo-950 ring-1 ring-indigo-300'
              : 'bg-stone-200/65 text-stone-900 decoration-indigo-400/70 underline decoration-dotted underline-offset-4 hover:bg-indigo-50'
          }`}
        >
          {text}
        </button>
        {isSelected && (
          <span
            aria-hidden="true"
            className="pointer-events-none -top-7 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-[#111827] px-2.5 py-1 text-[11px] font-medium text-white shadow-md sm:absolute sm:inline-flex"
          >
            <MessageSquarePlus size={11} />
            <span>Ask about this</span>
          </span>
        )}
      </span>
    );
  };

  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        {/* Asymmetric editorial hero header */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-7">
            <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-stone-500">
              Contextual AI study workspace
            </p>
            <h1 className="mt-3 text-[2.25rem] leading-[1.08] font-semibold tracking-[-0.03em] text-[#141413] sm:text-5xl lg:text-[3.4rem]">
              Follow every tangent{' '}
              <span className="font-editorial italic font-normal text-stone-700">
                without losing
              </span>{' '}
              your main thread.
            </h1>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-[15.5px] leading-relaxed text-stone-600 sm:text-base">
              Linear AI chats fall apart the moment you ask three clarifying questions.
              Highlight any unfamiliar term, formula, or line of code to branch into an
              anchored side chat—then compile everything into clean PDF study notes.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/chat')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-sm font-medium text-[#faf9f6] shadow-xs transition-colors hover:bg-stone-800"
                >
                  <span>Open workspace</span>
                  <ArrowRight size={15} />
                </button>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-sm font-medium text-[#faf9f6] shadow-xs transition-colors hover:bg-stone-800"
                  >
                    <span>Start studying free</span>
                    <ArrowRight size={15} />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center rounded-xl border border-stone-200/90 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50"
                  >
                    How it works
                  </a>
                </>
              )}
            </div>

            <p className="mt-3.5 text-xs text-stone-500">
              Switch between Gemini 2.5 Flash &amp; GPT-4.1 · Export structured PDFs
            </p>
          </div>
        </div>

        {/* Interactive live replica of the StudyGenie workspace */}
        <div id="workspace" className="mt-12 scroll-mt-20 sm:mt-14">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="font-mono-code text-[11.5px] text-stone-500">
              Interactive preview — click any highlighted phrase in the response
            </span>
            <div className="flex items-center gap-1.5">
              {SIDE_THREADS.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveThreadId(thread.id)}
                  className={`cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
                    activeThreadId === thread.id
                      ? 'bg-[#141413] text-[#faf9f6]'
                      : 'bg-stone-200/70 text-stone-600 hover:bg-stone-300/70 hover:text-stone-900'
                  }`}
                >
                  &ldquo;{thread.snippet}&rdquo;
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-[#f7f7f5] shadow-[0_24px_60px_-20px_rgba(20,20,19,0.12),0_2px_10px_rgba(20,20,19,0.04)]">
            {/* Subtle window top strip */}
            <div className="flex h-9 items-center justify-between border-b border-stone-200/80 bg-[#f2f1ed] px-3.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
              </div>
              <span className="font-mono-code text-[11px] text-stone-500">
                studygenie / session / distributed-systems-raft
              </span>
              <span className="text-[11px] font-medium text-stone-500">3 side threads</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Sidebar (Recents) */}
              <div className="hidden border-r border-stone-200/80 bg-[#f9f9f8] p-3 lg:col-span-3 lg:flex lg:flex-col">
                <div className="flex items-center justify-between px-1.5 py-1">
                  <span className="text-xs font-semibold tracking-tight text-stone-900">
                    StudyGenie
                  </span>
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md text-stone-500">
                    <Plus size={14} />
                  </span>
                </div>

                <div className="mt-3 px-1.5 text-[10.5px] font-medium uppercase tracking-wider text-stone-400">
                  Recents
                </div>
                <div className="mt-1.5 space-y-1">
                  {[
                    {
                      title: 'Raft consensus & split-brain',
                      meta: 'Today, 14:06 · 3 threads',
                      active: true,
                    },
                    {
                      title: 'SN1 vs SN2 solvent effects',
                      meta: 'Yesterday · Summary saved',
                      active: false,
                    },
                    {
                      title: 'SVD & low-rank approximation',
                      meta: 'Oct 18 · PDF exported',
                      active: false,
                    },
                    {
                      title: 'Keynesian IS-LM liquidity trap',
                      meta: 'Oct 14 · 2 threads',
                      active: false,
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className={`flex items-start gap-2 rounded-lg px-2 py-2 ${
                        item.active
                          ? 'bg-stone-200/75 text-stone-950'
                          : 'text-stone-600'
                      }`}
                    >
                      <MessageSquare
                        size={13}
                        className="mt-0.5 flex-shrink-0 text-stone-400"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{item.title}</p>
                        <p className="truncate text-[10.5px] text-stone-400">{item.meta}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Center Main Chat Pane */}
              <div className="flex flex-col border-b border-stone-200/80 bg-[#f7f7f5] lg:col-span-5 lg:border-r lg:border-b-0">
                {/* Main chat header */}
                <div className="flex h-11 items-center justify-between border-b border-stone-200/70 px-3.5">
                  <div className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-stone-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                    <span>Gemini 2.5 Flash</span>
                    <ChevronDown size={13} className="text-stone-400" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                    <FileText size={14} />
                    <span>Summary</span>
                  </div>
                </div>

                {/* Main chat messages */}
                <div className="flex-1 space-y-4 p-4 sm:p-5">
                  <div className="flex justify-end">
                    <div className="max-w-[88%] rounded-2xl bg-indigo-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-stone-900">
                      How does Raft prevent two leaders from committing different values
                      during a network partition?
                    </div>
                  </div>

                  <div className="space-y-3 text-[13.5px] leading-[1.68] text-stone-800">
                    <p>
                      Raft guarantees election safety and log matching through three
                      interlocking rules whenever a cluster splits:
                    </p>
                    <ol className="list-decimal space-y-2.5 pl-4">
                      <li>
                        <strong className="font-semibold text-stone-950">
                          Quorum intersection:
                        </strong>{' '}
                        A candidate must win votes from a{' '}
                        {renderHighlight('quorum', 'strict majority quorum')} of the
                        cluster. Two disjoint partitions cannot both hold a majority.
                      </li>
                      <li>
                        <strong className="font-semibold text-stone-950">
                          Logical epochs:
                        </strong>{' '}
                        Every election advances{' '}
                        {renderHighlight('term', 'monotonic term numbers')}. Stale
                        leaders step down the instant they observe a higher term.
                      </li>
                      <li>
                        <strong className="font-semibold text-stone-950">
                          Voter filtering:
                        </strong>{' '}
                        Followers reject vote requests that fail the{' '}
                        {renderHighlight('restriction', 'up-to-date log check')}, keeping
                        committed entries intact.
                      </li>
                    </ol>

                    <div className="flex items-center gap-2 pt-1 text-[11.5px] text-stone-400">
                      <MessagesSquare size={13} className="text-indigo-600" />
                      <span>3 anchored side threads on this answer</span>
                    </div>
                  </div>
                </div>

                {/* Main chat input pill */}
                <div className="px-4 pb-4 pt-1">
                  <div className="flex items-center justify-between rounded-full border border-stone-200 bg-white py-1.5 pr-1.5 pl-4 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
                    <span className="text-xs text-stone-400">
                      Continue main topic on log replication…
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-200 text-stone-400">
                      <ArrowUp size={14} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Anchored Side Chat Pane */}
              <div className="flex flex-col bg-[#f7f7f5] lg:col-span-4">
                {/* Selection tabs header matching SideChat.jsx */}
                <div className="flex h-11 items-center justify-between border-b border-stone-200/80 px-2">
                  <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                    {SIDE_THREADS.map((thread) => {
                      const isActive = thread.id === activeThreadId;
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          onClick={() => setActiveThreadId(thread.id)}
                          className={`flex-shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-left transition-colors ${
                            isActive
                              ? 'bg-white text-stone-950 shadow-[inset_0_0_0_1px_#e5e5e0]'
                              : 'text-stone-500 hover:bg-stone-200/50 hover:text-stone-800'
                          }`}
                        >
                          <div className="max-w-[115px] truncate text-[11px] font-medium">
                            &ldquo;{thread.snippet}&rdquo;
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <span
                    className="ml-1 inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded text-stone-400"
                    aria-hidden="true"
                  >
                    <X size={13} />
                  </span>
                </div>

                {/* Side chat body */}
                <div className="flex-1 space-y-3.5 p-4">
                  {/* Quoted selection callout matching .ask-about-this-selection */}
                  <div className="rounded-xl border border-stone-200 border-l-[3px] border-l-indigo-500 bg-white px-3 py-2 text-xs italic text-stone-600">
                    &ldquo;{activeThread.snippet}&rdquo;
                    <span className="ml-2 not-italic text-[10.5px] text-stone-400">
                      {activeThread.time}
                    </span>
                  </div>

                  {/* Student follow-up */}
                  <div className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl bg-indigo-50 px-3.5 py-2 text-[13px] leading-relaxed text-stone-900">
                      {activeThread.question}
                    </div>
                  </div>

                  {/* Side-thread AI answer */}
                  <div className="rounded-xl border border-stone-200/80 bg-white p-3.5 text-[13px] leading-relaxed text-stone-700 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                    {activeThread.answer}
                  </div>
                </div>

                {/* Side chat input */}
                <div className="px-4 pb-4 pt-1">
                  <div className="flex items-center justify-between rounded-full border border-stone-200 bg-white py-1.5 pr-1.5 pl-4 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
                    <span className="text-xs text-stone-400">
                      Ask another question on &ldquo;{activeThread.snippet}&rdquo;…
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141413] text-white">
                      <ArrowUp size={14} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
