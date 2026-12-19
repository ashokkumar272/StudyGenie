import React, { useState, useRef, useEffect, useContext, useCallback } from "react";
import PropTypes from "prop-types";
import { ChatContext } from "../context/chatContext";
import ChatMessageList from "./ChatMessageList";
import ChatInput from "./ChatInput";
import { X, MessageSquarePlus } from "lucide-react";

// Simple hash function to match backend
const simpleHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).substring(0, 8);
};

const SideChat = React.forwardRef(
  ({ onSubmit, isPanel = false, onPanelStateChange }, ref) => {
    const {
      currentSessionId,
      sendSideThreadMessage,
      stopSideThreadGeneration,
      fetchSideThreadMessages,
      fetchSideThreadSelections,
    } = useContext(ChatContext);

    const [selection, setSelection] = useState(null);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [showButton, setShowButton] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [followupQuestion, setFollowupQuestion] = useState("");
    const [panelMessages, setPanelMessages] = useState([]);
    const [sideThreadSelections, setSideThreadSelections] = useState([]);
    const [currentSelectionHash, setCurrentSelectionHash] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    const modalRef = useRef(null);
    const buttonRef = useRef(null);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const selectionTabsRef = useRef(null);

    // Handle text selection in main-chat assistant messages
    const handleTextSelection = useCallback((event) => {
      // Clicking the floating button itself shouldn't dismiss it before onClick runs
      if (buttonRef.current && buttonRef.current.contains(event?.target)) {
        return;
      }

      const browserSelection = window.getSelection();
      const selectedString = browserSelection ? browserSelection.toString().trim() : "";

      if (!browserSelection || selectedString.length === 0 || browserSelection.rangeCount === 0) {
        setShowButton(false);
        return;
      }

      // Walk up from anchorNode to find a main-chat assistant message
      let node = browserSelection.anchorNode;
      let assistantMessage = null;

      while (node && node !== document.body) {
        if (
          node.nodeType === 1 &&
          node.hasAttribute &&
          node.getAttribute("data-role") === "assistant"
        ) {
          assistantMessage = node;
          break;
        }
        node = node.parentNode;
      }

      // Ignore selections outside assistant messages or inside the side-chat panel itself
      if (!assistantMessage || assistantMessage.closest(".ask-about-this-panel")) {
        setShowButton(false);
        return;
      }

      const range = browserSelection.getRangeAt(0);
      const clientRects = range.getClientRects();
      const targetRect =
        clientRects.length > 0
          ? clientRects[clientRects.length - 1]
          : range.getBoundingClientRect();

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const buttonWidth = 148;
      const headerOffset = 48;

      // Anchor near the end of the selection in viewport coordinates (position: fixed)
      let xPos = targetRect.right + 8;
      if (xPos + buttonWidth > viewportWidth - 12) {
        xPos = Math.max(12, Math.min(targetRect.left, viewportWidth - buttonWidth - 12));
      }

      let yPos = targetRect.top - 6;
      if (yPos < headerOffset + 8) {
        yPos = Math.min(viewportHeight - 28, targetRect.bottom + 20);
      }

      setPosition({ x: xPos, y: yPos });
      setSelection({
        text: browserSelection.toString(),
        assistantMessage: assistantMessage.getAttribute("data-content"),
        messageId: assistantMessage.getAttribute("data-message-id"),
      });
      setShowButton(true);
    }, []);

    // Handle clicking the "Ask about this" button
    const handleAskClick = async () => {
      setShowButton(false);

      if (isPanel) {
        setIsPanelOpen(true);

        if (selection && currentSessionId) {
          const currentHash = simpleHash(selection.text);
          setCurrentSelectionHash(currentHash);

          try {
            const allSelections = await fetchSideThreadSelections(
              currentSessionId,
              selection.messageId
            );
            setSideThreadSelections(allSelections);

            const existingSelection = allSelections.find(
              (s) => s.selectedTextHash === currentHash
            );
            if (existingSelection) {
              const existingMessages = await fetchSideThreadMessages(
                currentSessionId,
                selection.messageId,
                selection.text
              );
              setPanelMessages(
                existingMessages.map((msg) => ({
                  id: msg._id,
                  role: msg.role,
                  content: msg.content,
                  timestamp: new Date(msg.timestamp),
                  aiModel: msg.aiModel,
                  isError: Boolean(msg.isError),
                }))
              );
            } else {
              setPanelMessages([]);
            }
          } catch (error) {
            console.error("Error loading side thread data:", error);
            setPanelMessages([]);
            setSideThreadSelections([]);
          }
        }
      } else {
        setShowModal(true);
      }
    };

    // Scroll to bottom when panel messages change
    useEffect(() => {
      if (messagesEndRef.current && isPanelOpen) {
        messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
      }
    }, [panelMessages, isLoading, isPanelOpen]);

    // Notify parent of panel state changes
    useEffect(() => {
      if (onPanelStateChange) {
        onPanelStateChange(isPanelOpen);
      }
    }, [isPanelOpen, onPanelStateChange]);

    // Handle submitting a follow-up question
    const handleModalSubmit = async (event) => {
      event.preventDefault();
      const query = followupQuestion.trim();
      if (!selection || !query || isLoading) return;

      if (isPanel && currentSessionId) {
        setFollowupQuestion(""); // Clear input immediately on send
        setIsLoading(true);

        const activeSelection = selection;
        const tempUserId = Date.now().toString();
        const tempAiId = `${tempUserId}-ai`;
        let hasStreamedChunk = false;

        const userMessage = {
          id: tempUserId,
          role: "user",
          content: query,
          timestamp: new Date(),
        };
        setPanelMessages((prev) => [...prev, userMessage]);

        try {
          const response = await sendSideThreadMessage({
            mainThreadId: currentSessionId,
            linkedToMessageId: activeSelection.messageId,
            selectedText: activeSelection.text,
            userQuery: query,
            onChunk: (_delta, accumulatedText) => {
              if (!hasStreamedChunk) {
                hasStreamedChunk = true;
                setPanelMessages((prev) => [
                  ...prev,
                  {
                    id: tempAiId,
                    role: "assistant",
                    content: accumulatedText,
                    timestamp: new Date(),
                    isError: false,
                  },
                ]);
              } else {
                setPanelMessages((prev) =>
                  prev.map((m) =>
                    m.id === tempAiId ? { ...m, content: accumulatedText } : m
                  )
                );
              }
            },
          });

          if (response?.canceled) {
            if (hasStreamedChunk) {
              const updatedSelections = await fetchSideThreadSelections(
                currentSessionId,
                activeSelection.messageId
              );
              setSideThreadSelections(updatedSelections);
            }
            return;
          }

          const finalId = response.messageId || tempAiId;
          if (!hasStreamedChunk) {
            setPanelMessages((prev) => [
              ...prev,
              {
                id: finalId,
                role: "assistant",
                content: response.message,
                timestamp: new Date(),
                aiModel: response.aiModel,
                isError: Boolean(response.isError),
              },
            ]);
          } else {
            setPanelMessages((prev) =>
              prev.map((m) =>
                m.id === tempAiId
                  ? {
                      ...m,
                      id: finalId,
                      content: response.message,
                      aiModel: response.aiModel,
                      isError: Boolean(response.isError),
                    }
                  : m
              )
            );
          }

          // Refresh tabs so newly created selection threads appear immediately
          const updatedSelections = await fetchSideThreadSelections(
            currentSessionId,
            activeSelection.messageId
          );
          setSideThreadSelections(updatedSelections);
        } catch (error) {
          console.error("Error sending side thread message:", error);
          const errBubble = {
            id: `${Date.now()}-error`,
            role: "assistant",
            content:
              "Sorry, there was an error processing your question. Please try again.",
            timestamp: new Date(),
            isError: true,
          };
          setPanelMessages((prev) =>
            hasStreamedChunk
              ? prev.map((m) => (m.id === tempAiId ? errBubble : m))
              : [...prev, errBubble]
          );
        } finally {
          setIsLoading(false);
        }
      } else {
        onSubmit({
          selectedText: selection.text,
          originalMessage: selection.assistantMessage,
          messageId: selection.messageId,
          followupQuestion: query,
        });
        setShowModal(false);
        setFollowupQuestion("");
      }
    };

    // Switch to a different text selection thread
    const switchToSelection = async (selectionData) => {
      if (!selection) return;
      try {
        setSelection((prev) => ({
          text: selectionData.selectedText,
          assistantMessage: prev?.assistantMessage || "",
          messageId: prev?.messageId,
        }));
        setCurrentSelectionHash(selectionData.selectedTextHash);

        const existingMessages = await fetchSideThreadMessages(
          currentSessionId,
          selection.messageId,
          selectionData.selectedText
        );
        setPanelMessages(
          existingMessages.map((msg) => ({
            id: msg._id,
            role: msg.role,
            content: msg.content,
            timestamp: new Date(msg.timestamp),
            aiModel: msg.aiModel,
            isError: Boolean(msg.isError),
          }))
        );
      } catch (error) {
        console.error("Error switching to selection:", error);
      }
    };

    // Close the panel
    const closePanel = useCallback(() => {
      stopSideThreadGeneration?.();
      setIsLoading(false);
      setIsPanelOpen(false);
      setSelection(null);
      setFollowupQuestion("");
      setSideThreadSelections([]);
      setCurrentSelectionHash(null);
    }, [stopSideThreadGeneration]);

    const handleKeyDown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (followupQuestion.trim() && selection) {
          handleModalSubmit(e);
        }
      }
    };

    const handleInputChange = (e) => {
      setFollowupQuestion(e.target.value);
    };

    // Method to open panel with existing thread (called from parent)
    const openWithExistingThread = async ({
      messageId,
      content,
      selectedText,
      existingMessages,
    }) => {
      setSelection({
        text: selectedText || "View conversation thread",
        assistantMessage: content,
        messageId,
      });

      try {
        const allSelections = await fetchSideThreadSelections(
          currentSessionId,
          messageId
        );
        setSideThreadSelections(allSelections);

        if (selectedText) {
          setCurrentSelectionHash(simpleHash(selectedText));
        }
      } catch (error) {
        console.error("Error loading selections:", error);
        setSideThreadSelections([]);
      }

      setPanelMessages(existingMessages || []);
      setIsPanelOpen(true);
    };

    React.useImperativeHandle(ref, () => ({
      openWithExistingThread,
      closePanel,
      isPanelOpen,
    }));

    // Document listeners for selection, outside clicks, scroll, and Escape
    useEffect(() => {
      const handleClickOutside = (event) => {
        if (
          modalRef.current &&
          !modalRef.current.contains(event.target) &&
          (!buttonRef.current || !buttonRef.current.contains(event.target))
        ) {
          setShowModal(false);
        }
      };

      const handleScroll = () => {
        setShowButton((visible) => (visible ? false : visible));
      };

      const handleEscape = (e) => {
        if (e.key === "Escape") {
          setShowButton(false);
          setShowModal(false);
        }
      };

      document.addEventListener("mouseup", handleTextSelection);
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
      window.addEventListener("scroll", handleScroll, { capture: true, passive: true });

      return () => {
        document.removeEventListener("mouseup", handleTextSelection);
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleEscape);
        window.removeEventListener("scroll", handleScroll, { capture: true });
      };
    }, [handleTextSelection]);

    // Horizontal scrolling with mouse wheel for selection tabs
    useEffect(() => {
      const selectionTabsElement = selectionTabsRef.current;
      const handleWheelScroll = (e) => {
        if (e.deltaY !== 0) {
          e.preventDefault();
          selectionTabsElement.scrollLeft += e.deltaY;
        }
      };

      if (selectionTabsElement) {
        selectionTabsElement.addEventListener("wheel", handleWheelScroll, { passive: false });
        return () => {
          selectionTabsElement.removeEventListener("wheel", handleWheelScroll);
        };
      }
    }, [isPanelOpen, sideThreadSelections]);

    // Close a specific text selection tab
    const closeSelectionTab = async (selectionHash, event) => {
      event.stopPropagation();

      const updatedSelections = sideThreadSelections.filter(
        (sel) => sel.selectedTextHash !== selectionHash
      );
      setSideThreadSelections(updatedSelections);

      if (currentSelectionHash === selectionHash) {
        if (updatedSelections.length > 0) {
          await switchToSelection(updatedSelections[0]);
        } else {
          setPanelMessages([]);
          setCurrentSelectionHash(null);
          setSelection(null);
        }
      }
    };

    const hasDraftSelection =
      Boolean(selection && currentSelectionHash) &&
      !sideThreadSelections.some((s) => s.selectedTextHash === currentSelectionHash);

    return (
      <>
        {/* Floating "Ask about this" pill when text is selected in an assistant response */}
        {showButton && (
          <button
            type="button"
            ref={buttonRef}
            className="ask-button"
            style={{
              top: `${position.y}px`,
              left: `${position.x}px`,
              transform: "translate(0, -50%)",
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAskClick}
          >
            <MessageSquarePlus size={13} />
            <span>Ask about this</span>
          </button>
        )}

        {/* Side panel */}
        {isPanel && isPanelOpen && (
          <div className="ask-about-this-panel flex flex-col h-full">
            {/* Header with selection tabs */}
            <div className="ask-about-this-header p-0">
              <div className="flex items-center">
                <div ref={selectionTabsRef} className="selection-tabs flex-1 min-w-0">
                  {sideThreadSelections.map((selectionData) => (
                    <div
                      key={selectionData.selectedTextHash}
                      className={`selection-tab ${
                        currentSelectionHash === selectionData.selectedTextHash ? "active" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => switchToSelection(selectionData)}
                        className="selection-tab-content text-left"
                        title={selectionData.selectedText}
                      >
                        <div className="selection-tab-text">
                          &ldquo;{selectionData.selectedText.substring(0, 30)}
                          {selectionData.selectedText.length > 30 ? "…" : ""}&rdquo;
                        </div>
                        <div className="selection-tab-time">
                          {new Date(selectionData.firstMessageTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </button>
                      {(sideThreadSelections.length > 1 || hasDraftSelection) && (
                        <button
                          type="button"
                          onClick={(e) => closeSelectionTab(selectionData.selectedTextHash, e)}
                          className="selection-tab-close hover:text-gray-600"
                          aria-label="Close tab"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  ))}

                  {hasDraftSelection && (
                    <div className="selection-tab active">
                      <div
                        className="selection-tab-content text-left"
                        title={selection.text}
                      >
                        <div className="selection-tab-text">
                          &ldquo;{selection.text.substring(0, 30)}
                          {selection.text.length > 30 ? "…" : ""}&rdquo;
                        </div>
                        <div className="selection-tab-time">New thread</div>
                      </div>
                    </div>
                  )}

                  {sideThreadSelections.length === 0 && !hasDraftSelection && (
                    <div className="new-selection-tab">Side chat</div>
                  )}
                </div>

                {/* Close panel button */}
                <button
                  type="button"
                  onClick={closePanel}
                  className="mx-2 my-auto inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                  title="Close side chat"
                  aria-label="Close side chat"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0 min-w-0">
              {/* Single scrollable messages container */}
              <div className="flex-1 chat-content-area overflow-y-auto min-h-0">
                {selection?.text && (
                  <div className="ask-about-this-selection" title={selection.text}>
                    <span className="line-clamp-3 italic">
                      &ldquo;{selection.text}&rdquo;
                    </span>
                  </div>
                )}

                <ChatMessageList messages={panelMessages} variant="panel" />

                {isLoading &&
                  panelMessages[panelMessages.length - 1]?.role !== "assistant" && (
                    <div className="flex items-center gap-2 px-4 py-3 text-sm text-gray-500">
                      <span className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.3s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.15s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" />
                      </span>
                      Thinking…
                    </div>
                  )}
                <div ref={messagesEndRef} className="h-2" />
              </div>

              {/* Floating pill input */}
              <div className="flex-shrink-0 px-3 pb-3 pt-2">
                <ChatInput
                  value={followupQuestion}
                  onChange={handleInputChange}
                  onSubmit={handleModalSubmit}
                  loading={isLoading}
                  onStop={stopSideThreadGeneration}
                  disabled={!selection}
                  placeholder="Ask a follow-up…"
                  autoFocus={false}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* Legacy modal fallback when isPanel is false */}
        {!isPanel && showModal && (
          <div className="ask-modal">
            <div
              ref={modalRef}
              className="bg-white rounded-xl shadow-xl w-full max-w-md mx-2 p-4"
            >
              <h3 className="text-lg font-semibold mb-3 text-gray-900">
                Ask about this selection
              </h3>

              <div className="mb-4 bg-indigo-50 p-3 rounded-lg text-sm text-gray-700 line-clamp-4">
                &ldquo;{selection && selection.text}&rdquo;
              </div>

              <form onSubmit={handleModalSubmit}>
                <textarea
                  ref={inputRef}
                  className="w-full bg-white border border-gray-200 rounded-lg p-2.5 mb-3 min-h-[100px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={followupQuestion}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask for clarification or follow-up questions..."
                  required
                />
                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-800"
                  >
                    Submit
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </>
    );
  }
);

SideChat.displayName = "SideChat";

SideChat.propTypes = {
  onSubmit: PropTypes.func.isRequired,
  isPanel: PropTypes.bool,
  onPanelStateChange: PropTypes.func,
};

export default SideChat;
