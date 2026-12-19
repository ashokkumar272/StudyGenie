import React, { useState, useRef, useEffect, useContext } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import { ChatContext } from "../context/chatContext";
import {
  Trash2,
  FileText,
  GraduationCap,
  AlertCircle,
  X,
  MoreVertical,
  LogOut,
  User,
  Menu,
} from "lucide-react";
import ChatMessageList from "./ChatMessageList";
import ChatInput from "./ChatInput";
import ModelSelector from "./ModelSelector";

const iconBtnBase =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors disabled:pointer-events-none disabled:opacity-40";

const MainChat = React.forwardRef(
  (
    {
      onThreadClick,
      hasThreads,
      onClearChat,
      onSummaryOpen,
      onQuizOpen,
      onOpenMobileSidebar,
    },
    ref
  ) => {
    const { user, logout } = useContext(AuthContext);
    const {
      messages,
      chatSessions,
      loading,
      isSending,
      error,
      clearError,
      sendMessage,
      stopGeneration,
      currentSessionId,
      selectedAIModel,
      setSelectedAIModel,
    } = useContext(ChatContext);

    const [newMessage, setNewMessage] = useState("");
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const messagesEndRef = useRef(null);
    const menuRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isSending]);

    // Close 3-dot menu on outside click or Escape
    useEffect(() => {
      if (!isMenuOpen) return;

      const handleClickOutside = (e) => {
        if (menuRef.current && !menuRef.current.contains(e.target)) {
          setIsMenuOpen(false);
        }
      };

      const handleKeyDown = (e) => {
        if (e.key === "Escape") {
          setIsMenuOpen(false);
        }
      };

      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }, [isMenuOpen]);

    const handleSubmit = async (e) => {
      e.preventDefault();
      const text = newMessage;
      if (!text.trim() || isSending) return;
      setNewMessage("");
      await sendMessage(text);
    };

    const handleLogout = () => {
      setIsMenuOpen(false);
      logout();
      navigate("/login");
    };

    React.useImperativeHandle(ref, () => ({
      clearInput: () => setNewMessage(""),
      focusInput: () => {},
    }));

    const userInitial = (user?.name?.[0] || user?.email?.[0] || "").toUpperCase();

    return (
      <div className="flex h-full min-w-0 flex-col bg-[#f7f7f5]">
        {/* Header – model selector, chat actions, and 3-dot user menu */}
        <div className="flex h-12 flex-shrink-0 items-center justify-between px-3">
          <div className="flex min-w-0 items-center gap-1">
            {onOpenMobileSidebar && (
              <button
                type="button"
                onClick={onOpenMobileSidebar}
                className={`${iconBtnBase} lg:hidden hover:bg-gray-200/60 hover:text-gray-900`}
                title="Open menu"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
            )}
            <ModelSelector
              selectedModel={selectedAIModel}
              onModelChange={setSelectedAIModel}
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onQuizOpen && onQuizOpen()}
              className={`${iconBtnBase} hover:bg-indigo-50 hover:text-indigo-600`}
              title="Quiz me on this session"
              aria-label="Quiz me on this session"
              disabled={!currentSessionId || messages.length === 0}
            >
              <GraduationCap size={18} />
            </button>
            <button
              type="button"
              onClick={() => onSummaryOpen && onSummaryOpen()}
              className={`${iconBtnBase} hover:bg-gray-200/60 hover:text-gray-900`}
              title="Chat summary"
              aria-label="Chat summary"
              disabled={!currentSessionId || messages.length === 0}
            >
              <FileText size={18} />
            </button>
            <button
              type="button"
              onClick={onClearChat}
              className={`${iconBtnBase} hover:bg-red-50 hover:text-red-600`}
              title="Clear conversation history"
              aria-label="Clear conversation history"
              disabled={isSending || (messages.length === 0 && chatSessions.length === 0)}
            >
              <Trash2 size={18} />
            </button>

            {/* 3-dot user & logout menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className={`${iconBtnBase} hover:bg-gray-200/60 hover:text-gray-900 ${
                  isMenuOpen ? "bg-gray-200/60 text-gray-900" : ""
                }`}
                title="Account menu"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
              >
                <MoreVertical size={18} />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  aria-label="User menu"
                  className="absolute right-0 top-full z-30 mt-1.5 w-60 overflow-hidden rounded-xl border border-gray-200 bg-white py-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.08)]"
                >
                  <div className="flex items-center gap-2.5 border-b border-gray-100 px-3.5 py-2.5">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">
                      {userInitial || <User size={15} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">
                        {user?.name || "Account"}
                      </p>
                      {user?.email && (
                        <p className="truncate text-xs text-gray-500">
                          {user.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-1.5 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                      <LogOut size={16} className="flex-shrink-0" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable conversation */}
        <div className="chat-content-area min-h-0 flex-1 overflow-y-auto">
          {loading && messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-400">
              Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <h2 className="mb-2 text-3xl font-semibold tracking-tight text-gray-900">
                What can I help you study?
              </h2>
              <p className="text-gray-500">
                Ask anything. Select any part of an answer to dig deeper in a side chat.
              </p>
            </div>
          ) : (
            <>
              <ChatMessageList
                messages={messages}
                onThreadClick={onThreadClick}
                hasThreads={hasThreads}
                showThreadIcon={true}
                variant="main"
              />
              {isSending &&
                messages[messages.length - 1]?.role !== "assistant" && (
                  <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 py-3 text-sm text-gray-500">
                    <span className="flex gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" />
                    </span>
                    Thinking…
                  </div>
                )}
            </>
          )}
          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* Floating input + dismissible error alert */}
        <div className="flex-shrink-0 bg-gradient-to-t from-[#f7f7f5] via-[#f7f7f5] to-[#f7f7f5]/0 px-4 pb-4 pt-2">
          <div className="mx-auto w-full max-w-3xl">
            {error && (
              <div
                role="alert"
                className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span className="truncate">{error}</span>
                </div>
                <button
                  type="button"
                  onClick={clearError}
                  className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-red-500 hover:bg-red-100 hover:text-red-700"
                  aria-label="Dismiss error"
                >
                  <X size={13} />
                </button>
              </div>
            )}
            <ChatInput
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onSubmit={handleSubmit}
              loading={isSending}
              onStop={stopGeneration}
              placeholder="Message StudyGenie…"
            />
          </div>
        </div>
      </div>
    );
  }
);

MainChat.propTypes = {
  onThreadClick: PropTypes.func,
  hasThreads: PropTypes.func,
  onClearChat: PropTypes.func.isRequired,
  onSummaryOpen: PropTypes.func,
  onQuizOpen: PropTypes.func,
  onOpenMobileSidebar: PropTypes.func,
};

MainChat.displayName = "MainChat";

export default MainChat;
