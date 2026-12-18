import { useState, useRef, useEffect, useContext, useCallback } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { useNavigate, useParams } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import { ChatContext } from "../context/chatContext";
import ChatHistory from "../components/ChatHistory";
import SideChat from "../components/SideChat";
import ChatSummary from "../components/ChatSummary";
import QuizModal from "../components/QuizModal";
import MainChat from "../components/MainChat";
import MobileSidebar from "../components/MobileSidebar";

const Chat = () => {
  const { isAuthenticated } = useContext(AuthContext);
  const {
    sendFollowupQuestion,
    clearChatHistory,
    currentSessionId,
    sideThreads,
    fetchSideThreadMessages,
    fetchSideThreadSelections,
    fetchSessionMessages,
  } = useContext(ChatContext);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const sidePanelRef = useRef(null);
  const lastSideSize = useRef(40); // remembered width (%) of the side chat
  const sideChatRef = useRef(null);
  const mainChatRef = useRef(null);
  const prevSessionParamRef = useRef(undefined);
  const prevActiveSessionRef = useRef(currentSessionId);
  const navigate = useNavigate();
  const { sessionId } = useParams();

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // Handle URL-based session management without resurrecting deleted sessions
  useEffect(() => {
    if (!isAuthenticated) return;
    const urlChanged = prevSessionParamRef.current !== sessionId;
    prevSessionParamRef.current = sessionId;

    if (urlChanged) {
      if (sessionId && sessionId !== currentSessionId) {
        fetchSessionMessages(sessionId);
      }
    } else if (currentSessionId && sessionId !== currentSessionId) {
      navigate(`/chat/${currentSessionId}`, { replace: true });
    } else if (!currentSessionId && sessionId) {
      navigate("/chat", { replace: true });
    }
  }, [
    isAuthenticated,
    sessionId,
    currentSessionId,
    fetchSessionMessages,
    navigate,
  ]);

  // Close the side-chat panel whenever the active session switches
  useEffect(() => {
    if (
      prevActiveSessionRef.current &&
      prevActiveSessionRef.current !== currentSessionId
    ) {
      sideChatRef.current?.closePanel?.();
    }
    prevActiveSessionRef.current = currentSessionId;
  }, [currentSessionId]);
  
  // Handle panel state changes
  const handlePanelStateChange = useCallback((isOpen) => {
    setIsPanelOpen(isOpen);
  }, []);

  // Animate the split pane open / closed when the side chat toggles
  useEffect(() => {
    const panel = sidePanelRef.current;
    if (!panel) return;
    if (isPanelOpen) {
      panel.resize(lastSideSize.current);
    } else if (!panel.isCollapsed()) {
      panel.collapse();
    }
  }, [isPanelOpen]);

  const handleClearChat = async () => {
    if (
      window.confirm("Are you sure you want to clear the conversation history?")
    ) {
      sideChatRef.current?.closePanel?.();
      await clearChatHistory();
      navigate("/chat", { replace: true });
    }
  };

  const handleSummaryOpen = () => {
    setSummaryOpen(true);
  };

  const handleQuizOpen = () => {
    setQuizOpen(true);
  };

  // Check if a message has side threads
  const hasThreads = (messageId) => {
    return sideThreads.includes(messageId);
  }; // Handle thread icon click
  const handleThreadClick = async (message) => {
    if (!sideChatRef.current || !currentSessionId) return;

    try {
      // Fetch all existing selections for this parent message
      const allSelections = await fetchSideThreadSelections(
        currentSessionId,
        message._id
      );

      if (allSelections.length === 0) {
        console.log("No side threads found for this message");
        return;
      }

      // If only one selection, load it directly
      // If multiple selections, load the most recent one and show the selection list
      const latestSelection = allSelections.sort(
        (a, b) => new Date(b.firstMessageTime) - new Date(a.firstMessageTime)
      )[0];
      const existingMessages = await fetchSideThreadMessages(
        currentSessionId,
        message._id,
        latestSelection.selectedText
      );

      // Open the side panel with existing messages
      sideChatRef.current.openWithExistingThread({
        messageId: message._id,
        content: message.content,
        selectedText: latestSelection.selectedText,
        existingMessages: existingMessages.map((msg) => ({
          id: msg._id,
          role: msg.role,
          content: msg.content,
          timestamp: new Date(msg.timestamp),
          aiModel: msg.aiModel,
          isError: Boolean(msg.isError),
        })),
        sideThreadId: latestSelection.sideThreadId,
      });
    } catch (error) {
      console.error("Error loading side thread:", error);
    }
  };
  // Handle follow-up question submission
  const handleFollowupSubmit = async (followupData) => {
    console.log("Follow-up data:", followupData);
    // Create payload for the context
    const payloadForContext = {
      selectedText: followupData.selectedText,
      originalAssistantMessage: followupData.originalMessage,
      userFollowupQuestion: followupData.followupQuestion,
      messageId: followupData.messageId,
    };

    try {
      // Call the API via context
      const response = await sendFollowupQuestion(payloadForContext);

      // Check if response contains error information
      const isError = response?.isError || false;

      // Dispatch a custom event to notify the AskAboutThis component
      const event = new CustomEvent("new-followup-response", {
        detail: {
          type: "new-followup-response",
          messageId: response?.messageId || Date.now().toString(),
          message: response?.message || "Response received",
          isError: isError,
        },
      });

      window.dispatchEvent(event);
    } catch (error) {
      console.error("Error handling followup:", error);
      // Dispatch error event
      const errorEvent = new CustomEvent("new-followup-response", {
        detail: {
          type: "new-followup-response",
          messageId: Date.now().toString() + "-error",
          message:
            "Sorry, there was an error processing your question. Please try again.",
          isError: true,
        },
      });

      window.dispatchEvent(errorEvent);
    }
  };
  return (
    <div className="h-screen supports-[height:100dvh]:h-dvh w-full overflow-hidden">
      <div className="mx-auto flex h-full bg-[#f7f7f5]">
        {/* Resizable chat history sidebar - hidden on mobile */}
        <div className="hidden h-full lg:flex">
          <ChatHistory />
        </div>

        {/* Resizable split: main chat | side chat */}
        <div className="flex-1 min-w-0">
          <PanelGroup
            direction="horizontal"
            className={`chat-panel-group ${isDragging ? "is-dragging" : ""}`}
          >
            <Panel
              id="main-chat"
              order={1}
              defaultSize={100}
              minSize={30}
              className={`chat-panel main-panel ${isPanelOpen ? "side-open" : ""}`}
            >
              <MainChat
                ref={mainChatRef}
                onThreadClick={handleThreadClick}
                hasThreads={hasThreads}
                onClearChat={handleClearChat}
                onSummaryOpen={handleSummaryOpen}
                onQuizOpen={handleQuizOpen}
                onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
              />
            </Panel>

            <PanelResizeHandle
              className={`resize-handle ${isPanelOpen ? "" : "is-hidden"}`}
              onDragging={setIsDragging}
              disabled={!isPanelOpen}
            />

            <Panel
              id="side-chat"
              order={2}
              ref={sidePanelRef}
              defaultSize={0}
              minSize={25}
              maxSize={60}
              collapsible
              collapsedSize={0}
              onResize={(size) => {
                if (size > 0) lastSideSize.current = size;
              }}
              onCollapse={() => sideChatRef.current?.closePanel?.()}
              className={`chat-panel side-panel ${isPanelOpen ? "is-open" : ""}`}
            >
              <SideChat
                ref={sideChatRef}
                onSubmit={handleFollowupSubmit}
                isPanel={true}
                onPanelStateChange={handlePanelStateChange}
              />
            </Panel>
          </PanelGroup>
        </div>
      </div>

      {/* Mobile navigation / chat history drawer */}
      <MobileSidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Chat Summary Modal */}
      <ChatSummary
        sessionId={currentSessionId}
        isOpen={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        onQuizOpen={() => {
          setSummaryOpen(false);
          setQuizOpen(true);
        }}
      />

      {/* Revision Quiz Modal */}
      <QuizModal
        sessionId={currentSessionId}
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
      />
    </div>
  );
};

export default Chat;
