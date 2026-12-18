import { useState, useEffect, useContext, useCallback } from "react";
import PropTypes from "prop-types";
import { ChatContext } from "../context/chatContext";
import {
  GraduationCap,
  X,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Sparkles,
  Loader2,
} from "lucide-react";

const OPTION_LABELS = ["A", "B", "C", "D"];

const QuizModal = ({ sessionId, isOpen, onClose }) => {
  const { generateSessionQuiz } = useContext(ChatContext);
  const [quiz, setQuiz] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedSessionId, setLoadedSessionId] = useState(null);

  const loadQuiz = useCallback(async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setError(null);
      setSelectedAnswers({});
      const data = await generateSessionQuiz(sessionId, { count: 5 });
      setQuiz(data);
      setLoadedSessionId(sessionId);
    } catch (err) {
      console.error("Quiz load error:", err);
      setError(
        err?.response?.data?.message ||
          "Could not generate quiz right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, generateSessionQuiz]);

  // Reset when session switches
  useEffect(() => {
    if (sessionId !== loadedSessionId) {
      setQuiz(null);
      setSelectedAnswers({});
      setError(null);
    }
  }, [sessionId, loadedSessionId]);

  // Auto-generate when opened if not yet loaded for this session
  useEffect(() => {
    if (isOpen && sessionId && !quiz && !loading && !error) {
      loadQuiz();
    }
  }, [isOpen, sessionId, quiz, loading, error, loadQuiz]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const questions = quiz?.questions || [];
  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = questions.reduce(
    (acc, q) =>
      selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc,
    0
  );
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const handleSelectOption = (questionId, optionIdx) => {
    if (selectedAnswers[questionId] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Revision Quiz"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/80 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <GraduationCap size={19} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-gray-900">
                {quiz?.title || "Quick Revision Quiz"}
              </h2>
              <p className="text-xs text-gray-500">
                {questions.length > 0
                  ? `${answeredCount} of ${questions.length} answered · Score: ${correctCount}/${questions.length}`
                  : "Built from your session memory & side-chat doubts"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {quiz && !loading && (
              <button
                type="button"
                onClick={loadQuiz}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                title="Generate a fresh set of questions"
              >
                <RefreshCw size={13} />
                New Quiz
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-200/60 hover:text-gray-700"
              aria-label="Close quiz"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Loader2 size={28} className="mb-3 animate-spin text-indigo-600" />
              <p className="text-sm font-medium text-gray-700">
                Crafting 5 revision questions from your study session…
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Prioritizing concepts and any side-chat doubts you asked about
              </p>
            </div>
          )}

          {error && !loading && (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
              <button
                type="button"
                onClick={loadQuiz}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && questions.length > 0 && (
            <div className="space-y-5">
              {allAnswered && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-indigo-950">
                      Quiz complete: {correctCount} / {questions.length} correct (
                      {Math.round((correctCount / questions.length) * 100)}%)
                    </p>
                    <p className="text-xs text-indigo-700">
                      {correctCount === questions.length
                        ? "Spot on! You nailed every concept from this session."
                        : "Review the explanations below or try a fresh set to reinforce weak spots."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadQuiz}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
                  >
                    <RefreshCw size={13} />
                    Practice Again
                  </button>
                </div>
              )}

              {questions.map((q, idx) => {
                const chosen = selectedAnswers[q.id];
                const isAnswered = chosen !== undefined;

                return (
                  <div
                    key={q.id || idx}
                    className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="mb-2.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 items-center rounded-md bg-gray-100 px-2 text-xs font-semibold text-gray-700">
                        Q{idx + 1}
                      </span>
                      {q.topic && (
                        <span className="inline-flex h-6 items-center rounded-md bg-indigo-50 px-2 text-xs font-medium text-indigo-700">
                          {q.topic}
                        </span>
                      )}
                      {q.targetsConfusion && (
                        <span className="inline-flex h-6 items-center gap-1 rounded-md bg-amber-50 px-2 text-xs font-medium text-amber-700">
                          <Sparkles size={11} />
                          From your doubts
                        </span>
                      )}
                    </div>

                    <p className="mb-3 text-sm font-medium leading-6 text-gray-900">
                      {q.question}
                    </p>

                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isCorrectOpt = optIdx === q.correctIndex;
                        const isChosenOpt = chosen === optIdx;

                        let optionClasses =
                          "border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-gray-800";
                        if (isAnswered) {
                          if (isCorrectOpt) {
                            optionClasses =
                              "border-emerald-300 bg-emerald-50/80 text-emerald-950";
                          } else if (isChosenOpt) {
                            optionClasses =
                              "border-red-300 bg-red-50/80 text-red-900";
                          } else {
                            optionClasses =
                              "border-gray-100 bg-gray-50/50 text-gray-400";
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={isAnswered}
                            onClick={() => handleSelectOption(q.id, optIdx)}
                            className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${optionClasses}`}
                          >
                            <span className="mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-semibold">
                              {OPTION_LABELS[optIdx] || optIdx + 1}
                            </span>
                            <span className="flex-1 leading-5">{opt}</span>
                            {isAnswered && isCorrectOpt && (
                              <CheckCircle2
                                size={17}
                                className="mt-0.5 flex-shrink-0 text-emerald-600"
                              />
                            )}
                            {isAnswered && isChosenOpt && !isCorrectOpt && (
                              <XCircle
                                size={17}
                                className="mt-0.5 flex-shrink-0 text-red-500"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && q.explanation && (
                      <div className="mt-3 rounded-lg bg-gray-50 px-3.5 py-2.5 text-xs leading-5 text-gray-700">
                        <span className="font-semibold text-gray-900">
                          Explanation:{" "}
                        </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-gray-100 bg-gray-50/80 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200/60 hover:text-gray-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

QuizModal.propTypes = {
  sessionId: PropTypes.string,
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default QuizModal;
