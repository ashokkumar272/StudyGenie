import { useState } from "react";
import PropTypes from "prop-types";
import { Copy, Check, MessagesSquare } from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";

const ChatMessage = ({
  message,
  onThreadClick,
  hasThreads = false,
  showThreadIcon = false,
  isLoading = false,
  isError = false,
  variant = "main",
}) => {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const isPanel = variant === "panel";

  const formatTime = (timestamp) =>
    new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error("Failed to copy message:", err);
    }
  };

  // Shared centered reading column
  const column = `w-full mx-auto px-4 ${isPanel ? "" : "max-w-3xl"}`;

  const actionBtn =
    "inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-200/60 hover:text-gray-700";

  if (isUser) {
    return (
      <div className={`${column} flex justify-end py-2`}>
        <div
          className="max-w-[85%] min-w-0 whitespace-pre-wrap break-words rounded-3xl bg-indigo-50 px-4 py-2.5 text-[15px] leading-6 text-gray-900"
          data-role="user"
          data-message-id={message._id || message.id}
        >
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`group ${column} py-3`}>
      <div
        className="relative min-w-0 break-words"
        data-role="assistant"
        data-message-id={message._id || message.id}
        data-content={message.content}
      >
        {isLoading ? (
          <p className="text-sm text-gray-500 animate-pulse">Thinking…</p>
        ) : isError || message.isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {message.content}
          </div>
        ) : (
          <div className="selectable-text w-full min-w-0">
            <MarkdownRenderer content={message.content} variant={variant} />
          </div>
        )}
      </div>

      {/* Action bar – revealed on hover/focus; thread shortcut stays visible */}
      {!isLoading && (
        <div className="mt-1 flex h-7 items-center gap-0.5 -ml-1.5">
          <div className="flex items-center gap-0.5 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              className={actionBtn}
              title={copied ? "Copied" : "Copy"}
              aria-label="Copy response"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <span className="ml-1 text-xs text-gray-400 select-none">
              {formatTime(message.timestamp)}
              {message.aiModel &&
                ` · ${message.aiModel === "azure-openai" ? "GPT-4.1" : "Gemini"}`}
            </span>
          </div>
          {!isPanel && showThreadIcon && hasThreads && (
            <button
              type="button"
              onClick={() => onThreadClick && onThreadClick(message)}
              className="ml-1 inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-indigo-600 transition-colors hover:bg-indigo-50"
              title="View side thread"
            >
              <MessagesSquare size={14} />
              Side chat
            </button>
          )}
        </div>
      )}
    </div>
  );
};

ChatMessage.propTypes = {
  message: PropTypes.shape({
    _id: PropTypes.string,
    id: PropTypes.string,
    role: PropTypes.oneOf(["user", "assistant"]).isRequired,
    content: PropTypes.string.isRequired,
    timestamp: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.instanceOf(Date),
    ]).isRequired,
    aiModel: PropTypes.string,
    isError: PropTypes.bool,
  }).isRequired,
  onThreadClick: PropTypes.func,
  hasThreads: PropTypes.bool,
  showThreadIcon: PropTypes.bool,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  variant: PropTypes.oneOf(["main", "panel"]),
};

export default ChatMessage;
