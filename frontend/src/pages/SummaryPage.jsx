import { useState, useEffect, useContext, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ChatContext } from '../context/chatContext';
import { AuthContext } from '../context/authContext';
import api from '../utils/api';
import MarkdownRenderer from '../components/MarkdownRenderer';
import QuizModal from '../components/QuizModal';
import { generateSummaryPDFLazy } from '../utils/pdfLazyLoader';
import {
  FiFileText,
  FiDownload,
  FiArrowLeft,
  FiLoader,
  FiMessageSquare,
  FiRefreshCw,
  FiHelpCircle,
} from 'react-icons/fi';

const SummaryPage = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useContext(AuthContext);
  const { getChatSummary, chatSessions } = useContext(ChatContext);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [error, setError] = useState(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  const handleGenerateSummary = useCallback(async () => {
    if (!sessionId) {
      setError('No session ID provided');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await getChatSummary(sessionId);
      setSummaryData(data);
    } catch (err) {
      setError('Failed to generate summary');
      console.error('Summary error:', err);
    } finally {
      setLoading(false);
    }
  }, [sessionId, getChatSummary]);

  // Load summary on component mount
  useEffect(() => {
    if (isAuthenticated && sessionId) {
      handleGenerateSummary();
    }
  }, [isAuthenticated, sessionId, handleGenerateSummary]);

  const handleForceRegenerate = async () => {
    if (!sessionId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      // First invalidate the cached summary
      await api.delete(`/api/chat/summary/${sessionId}`);
      
      // Then generate a new summary
      const data = await getChatSummary(sessionId);
      setSummaryData(data);
    } catch (err) {
      setError('Failed to regenerate summary');
      console.error('Regenerate summary error:', err);
    } finally {
      setLoading(false);
    }
  };
  const handleDownloadSummary = async () => {
    if (!summaryData) return;

    try {
      setDownloading(true);
      const matchedSession = chatSessions?.find((s) => s._id === sessionId);
      const sessionTitle =
        matchedSession?.firstMessage &&
        matchedSession.firstMessage !== 'New conversation'
          ? matchedSession.firstMessage
          : undefined;
      await generateSummaryPDFLazy({
        ...summaryData,
        sessionId: summaryData.sessionId || sessionId,
        sessionTitle,
      });
    } catch (downloadErr) {
      console.error('Download failed:', downloadErr);
      setError('Failed to generate PDF download');
    } finally {
      setDownloading(false);
    }
  };

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link
                to={`/chat/${sessionId}`}
                className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                <FiArrowLeft size={20} />
                <span>Back to Chat</span>
              </Link>
              <div className="flex items-center gap-2">
                <FiFileText className="text-indigo-600" size={24} />
                <h1 className="text-2xl font-bold text-gray-900">Chat Summary</h1>
              </div>
            </div>
            {sessionId && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <FiMessageSquare size={16} />
                <span>Session: {sessionId.substring(0, 8)}...</span>
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="bg-white rounded-lg shadow-sm border">
          {loading && (
            <div className="text-center py-12">
              <FiLoader size={32} className="mx-auto text-indigo-600 animate-spin mb-4" />
              <p className="text-gray-600 text-lg">Generating comprehensive summary...</p>
              <p className="text-gray-500 text-sm mt-2">This may take a few moments</p>
            </div>
          )}

          {error && (
            <div className="text-center py-12">
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6 max-w-md mx-auto">
                <p className="text-red-600 font-medium">Error</p>
                <p className="text-red-500">{error}</p>
              </div>
              <button
                onClick={handleGenerateSummary}
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Try Again
              </button>
            </div>
          )}

          {summaryData && !loading && (
            <div className="p-6 space-y-6">
              {/* Summary Statistics */}
              {typeof summaryData.totalMainMessages === 'number' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-indigo-50/70 border border-indigo-100 p-4 rounded-lg">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-900/70">
                      Main Messages
                    </h3>
                    <p className="text-2xl font-bold text-indigo-600 mt-1">
                      {summaryData.totalMainMessages}
                    </p>
                  </div>
                  <div className="bg-purple-50/70 border border-purple-100 p-4 rounded-lg">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-900/70">
                      Side Chat Messages
                    </h3>
                    <p className="text-2xl font-bold text-purple-600 mt-1">
                      {summaryData.totalSideMessages ?? 0}
                    </p>
                  </div>
                  <div className="bg-amber-50/70 border border-amber-100 p-4 rounded-lg">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-900/70">
                      Threads with Side Chats
                    </h3>
                    <p className="text-2xl font-bold text-amber-600 mt-1">
                      {summaryData.mainThreadsWithSideThreads ?? 0}
                    </p>
                  </div>
                </div>
              )}

              {/* AI Generated Summary */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-gray-900">AI Study Summary</h2>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setQuizOpen(true)}
                      className="flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors"
                      title="Quiz me on this study summary"
                    >
                      <FiHelpCircle size={15} />
                      Quiz Me
                    </button>
                    <button
                      onClick={handleForceRegenerate}
                      disabled={loading}
                      className="flex items-center gap-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 disabled:opacity-50 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors"
                      title="Regenerate study summary"
                    >
                      <FiRefreshCw size={15} />
                      Regenerate
                    </button>
                    <button
                      onClick={handleDownloadSummary}
                      disabled={downloading}
                      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 rounded-lg text-sm font-medium shadow-xs transition-colors"
                      title="Download formatted PDF study summary"
                    >
                      <FiDownload size={16} className={downloading ? 'animate-bounce' : ''} />
                      {downloading ? 'Generating PDF...' : 'Download PDF'}
                    </button>
                  </div>
                </div>
                <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                  <div className="prose max-w-none">
                    <MarkdownRenderer content={summaryData.summary} />
                  </div>
                </div>
              </div>

              {/* Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500 border-t pt-4">
                <p>
                  Session ID:{' '}
                  <code className="ml-1 bg-gray-100 px-2 py-1 rounded text-xs">
                    {sessionId}
                  </code>
                </p>
                {summaryData.generatedAt && (
                  <p>Generated on {new Date(summaryData.generatedAt).toLocaleString()}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <QuizModal
        sessionId={sessionId}
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
      />
    </div>
  );
};

export default SummaryPage;
