import PropTypes from "prop-types";
import { useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { ArrowUp, Square } from "lucide-react";

const MAX_HEIGHT = 200; // px – textarea stops growing and scrolls after this

/**
 * Floating, auto-expanding pill input with integrated send / stop button.
 * Enter submits, Shift+Enter inserts a newline.
 */
const ChatInput = ({
  value,
  onChange,
  onSubmit,
  placeholder = "Message StudyGenie…",
  disabled = false,
  loading = false,
  onStop,
  autoFocus = true,
  className = "",
}) => {
  const textareaRef = useRef(null);
  const formRef = useRef(null);

  useEffect(() => {
    if (autoFocus && textareaRef.current) textareaRef.current.focus();
  }, [autoFocus]);

  // Auto-resize to fit content (and re-measure if container width changes)
  const resize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!value) {
      el.style.height = "";
      el.style.overflowY = "hidden";
      return;
    }
    if (el.clientWidth === 0) return;
    el.style.height = "auto";
    const scrollHeight = el.scrollHeight;
    el.style.height = `${Math.min(scrollHeight, MAX_HEIGHT)}px`;
    el.style.overflowY = scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [value]);

  useLayoutEffect(() => {
    resize();
  }, [resize]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let prevWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== prevWidth) {
        prevWidth = el.clientWidth;
        resize();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [resize]);

  const canSend = value.trim().length > 0 && !disabled;
  const showStop = loading && typeof onStop === "function";

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend && !showStop) formRef.current?.requestSubmit();
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={`flex items-end gap-2 rounded-[1.75rem] border border-gray-200 bg-white shadow-[0_2px_12px_rgba(0,0,0,0.05)] py-2 pl-5 pr-2 transition-colors focus-within:border-gray-300 focus-within:bg-white ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="flex-1 min-w-0 resize-none overflow-y-hidden bg-transparent py-2 text-[15px] leading-6 text-gray-900 placeholder:text-gray-400 outline-none focus:outline-none focus-visible:outline-none"
      />
      {showStop ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          title="Stop generating"
          className="mb-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gray-900 text-white transition-colors hover:bg-gray-700"
        >
          <Square size={12} fill="currentColor" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          title="Send"
          className="mb-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gray-900 text-white transition-colors hover:bg-gray-700 disabled:bg-gray-200 disabled:text-gray-400"
        >
          <ArrowUp size={18} strokeWidth={2.25} />
        </button>
      )}
    </form>
  );
};

ChatInput.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  disabled: PropTypes.bool,
  loading: PropTypes.bool,
  onStop: PropTypes.func,
  autoFocus: PropTypes.bool,
  className: PropTypes.string,
};

export default ChatInput;
