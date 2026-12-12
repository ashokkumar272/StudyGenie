import { useState, useContext, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChatContext } from '../context/chatContext';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  MessageSquare,
  Trash2,
  FileText,
} from 'lucide-react';
import BrandLogo from './BrandLogo';

const COLLAPSED_WIDTH = 56;
const MIN_WIDTH = 180;
const MAX_WIDTH = 480;
const DEFAULT_WIDTH = 260;
const COLLAPSE_SNAP_WIDTH = 115;
const STORAGE_WIDTH_KEY = 'studygenie.sidebarWidth';
const STORAGE_COLLAPSED_KEY = 'studygenie.sidebarCollapsed';

const getMaxAllowedWidth = () => {
  if (typeof window === 'undefined') return MAX_WIDTH;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(window.innerWidth * 0.45)));
};

const readInitialWidth = () => {
  try {
    const raw = Number(localStorage.getItem(STORAGE_WIDTH_KEY));
    if (Number.isFinite(raw) && raw >= MIN_WIDTH && raw <= MAX_WIDTH) {
      return Math.round(raw);
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_WIDTH;
};

const readInitialCollapsed = () => {
  try {
    return localStorage.getItem(STORAGE_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
};

const ChatHistory = () => {
  const [sidebarWidth, setSidebarWidth] = useState(readInitialWidth);
  const [isCollapsed, setIsCollapsed] = useState(readInitialCollapsed);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef(null);
  const cleanupDragRef = useRef(null);

  const navigate = useNavigate();
  const {
    chatSessions,
    currentSessionId,
    deleteSession,
    startNewSession,
  } = useContext(ChatContext);

  // Persist user's width and collapsed preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WIDTH_KEY, String(sidebarWidth));
      localStorage.setItem(STORAGE_COLLAPSED_KEY, String(isCollapsed));
    } catch {
      // Ignore storage write errors
    }
  }, [sidebarWidth, isCollapsed]);

  // Clamp width if browser viewport shrinks while on desktop
  useEffect(() => {
    const handleWindowResize = () => {
      if (window.innerWidth < 1024) return;
      const maxAllowed = getMaxAllowedWidth();
      setSidebarWidth((prev) => (prev > maxAllowed ? maxAllowed : prev));
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  // Ensure any active drag listeners / body styles clean up on unmount
  useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
    };
  }, []);

  const handleResizePointerDown = useCallback((e) => {
    if (e.button !== 0) return;
    e.preventDefault();

    const containerLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handlePointerMove = (moveEvent) => {
      const rawWidth = moveEvent.clientX - containerLeft;
      const maxAllowed = getMaxAllowedWidth();

      if (rawWidth < COLLAPSE_SNAP_WIDTH) {
        setIsCollapsed(true);
      } else {
        setIsCollapsed(false);
        const nextWidth = Math.min(maxAllowed, Math.max(MIN_WIDTH, Math.round(rawWidth)));
        setSidebarWidth(nextWidth);
      }
    };

    const stopResizing = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResizing);
      window.removeEventListener('pointercancel', stopResizing);
      cleanupDragRef.current = null;
    };

    cleanupDragRef.current = stopResizing;
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResizing);
    window.addEventListener('pointercancel', stopResizing);
  }, []);

  const handleResizeDoubleClick = useCallback(() => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setSidebarWidth((prev) =>
        Math.min(getMaxAllowedWidth(), Math.max(MIN_WIDTH, prev || DEFAULT_WIDTH))
      );
    } else {
      setSidebarWidth(Math.min(getMaxAllowedWidth(), DEFAULT_WIDTH));
    }
  }, [isCollapsed]);

  const handleResizeKeyDown = useCallback(
    (e) => {
      const step = 16;
      const maxAllowed = getMaxAllowedWidth();

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isCollapsed) {
          setIsCollapsed(false);
          setSidebarWidth(MIN_WIDTH);
        } else {
          setSidebarWidth((prev) => Math.min(maxAllowed, prev + step));
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!isCollapsed) {
          if (sidebarWidth - step < MIN_WIDTH) {
            setIsCollapsed(true);
          } else {
            setSidebarWidth((prev) => Math.max(MIN_WIDTH, prev - step));
          }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsCollapsed((prev) => !prev);
      }
    },
    [isCollapsed, sidebarWidth]
  );

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getMessagePreview = (content) => {
    if (!content) return 'New conversation';
    return content.replace(/\s+/g, ' ').trim();
  };

  const handleNewChat = () => {
    const newSessionId = startNewSession();
    if (newSessionId) {
      navigate(`/chat/${newSessionId}`);
    }
  };

  const currentWidth = isCollapsed ? COLLAPSED_WIDTH : sidebarWidth;

  return (
    <aside
      ref={sidebarRef}
      style={{ width: `${currentWidth}px` }}
      className={`relative flex h-full flex-shrink-0 flex-col bg-[#f9f9f8] ${
        isResizing ? '' : 'transition-[width] duration-200 ease-out'
      }`}
      aria-label="Chat sidebar"
    >
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {isCollapsed ? (
          <>
            {/* Logo mark pinned at top */}
            <div className="flex h-12 flex-shrink-0 items-center justify-center">
              <BrandLogo showText={false} />
            </div>

            <div className="flex flex-col items-center gap-1 px-2 pt-0.5">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen size={18} />
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                title="New chat"
                aria-label="New chat"
              >
                <Plus size={18} />
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Top header: StudyGenie logo + collapse toggle */}
            <div className="flex h-12 flex-shrink-0 items-center justify-between gap-1 px-3">
              <BrandLogo showText={true} className="min-w-0 py-1" />
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose size={18} />
              </button>
            </div>

            {/* New chat action */}
            <div className="flex-shrink-0 px-2 pb-2 pt-0.5">
              <button
                type="button"
                onClick={handleNewChat}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                title="New chat"
              >
                <Plus size={16} className="flex-shrink-0" />
                <span className="truncate">New chat</span>
              </button>
            </div>

            {/* Scrollable conversation history */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 pb-3">
              <div className="px-2 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-wider text-gray-400">
                Recents
              </div>
              {chatSessions.length === 0 ? (
                <p className="px-2 py-2 text-xs text-gray-400">No conversations yet.</p>
              ) : (
                <div className="space-y-0.5">
                  {chatSessions.map((session) => {
                    const isActive = currentSessionId === session._id;
                    const titleText = getMessagePreview(session.firstMessage);
                    return (
                      <div
                        key={session._id}
                        onClick={() => navigate(`/chat/${session._id}`)}
                        title={titleText}
                        className={`group flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                          isActive
                            ? 'bg-gray-200/80 text-gray-900'
                            : 'text-gray-700 hover:bg-gray-200/50'
                        }`}
                      >
                        <MessageSquare size={14} className="flex-shrink-0 text-gray-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{titleText}</p>
                          <p className="truncate text-[11px] text-gray-400">
                            {formatDate(session.lastMessageTime)}
                          </p>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/summary/${session._id}`);
                            }}
                            className="rounded p-1 text-gray-400 transition-colors hover:bg-white/70 hover:text-gray-700"
                            title="View summary"
                            aria-label="View summary"
                          >
                            <FileText size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (
                                window.confirm(
                                  'Are you sure you want to delete this conversation?'
                                )
                              ) {
                                deleteSession(session._id);
                              }
                            }}
                            className="rounded p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            title="Delete conversation"
                            aria-label="Delete conversation"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Interactive drag-resize divider on the right edge */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuenow={currentWidth}
        aria-valuemin={COLLAPSED_WIDTH}
        aria-valuemax={MAX_WIDTH}
        tabIndex={0}
        onPointerDown={handleResizePointerDown}
        onDoubleClick={handleResizeDoubleClick}
        onKeyDown={handleResizeKeyDown}
        title="Drag to resize sidebar (double-click to reset)"
        className={` absolute top-0 right-0 bottom-0 z-20 w-px cursor-col-resize outline-none transition-colors ${
          isResizing
            ? 'bg-indigo-500 shadow-[0_0_0_0.5px_#6366f1]'
            : 'bg-gray-200 hover:bg-indigo-500 hover:shadow-[0_0_0_0.5px_#6366f1] focus-visible:bg-indigo-500 focus-visible:shadow-[0_0_0_1px_#6366f1]'
        }`}
      >
        <div className="absolute inset-y-0 -left-1.5 -right-1.5" />
      </div>
    </aside>
  );
};

export default ChatHistory;
