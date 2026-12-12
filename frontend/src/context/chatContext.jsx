import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import api from '../utils/api';
import { AuthContext } from './authContext';

export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {
  const { isAuthenticated, token } = useContext(AuthContext);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const abortRef = useRef(null);
  const sideAbortRef = useRef(null);
  const currentSessionIdRef = useRef(null);
  const [error, setError] = useState(null);
  const [chatSessions, setChatSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [sideThreads, setSideThreads] = useState([]); // Store message IDs that have side threads
  const [selectedAIModel, setSelectedAIModel] = useState('gemini'); // Default to Gemini
  // Keep a ref of currentSessionId to avoid stale-closure races during async init
  useEffect(() => {
    currentSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  // Fetch chat history when user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchChatSessions();
    } else {
      setMessages([]);
      setChatSessions([]);
      setSideThreads([]);
      setCurrentSessionId(null);
    }
  }, [isAuthenticated]);
  // Fetch chat sessions
  const fetchChatSessions = async ({ reloadMessages = true } = {}) => {
    try {
      if (reloadMessages) setLoading(true);
      const res = await api.get('/api/chat/sessions');
      
      if (!res.data) {
        throw new Error('Invalid response from server');
      }
      
      setChatSessions(res.data);

      if (!reloadMessages) return;
      
      const activeSessionId = currentSessionIdRef.current;
      // If there are sessions and no current session is selected,
      // select the most recent one
      if (res.data.length > 0 && !activeSessionId) {
        setCurrentSessionId(res.data[0]._id);
        await fetchSessionMessages(res.data[0]._id);
      } else if (activeSessionId) {
        const sessionExists = res.data.some(session => session._id === activeSessionId);
        if (sessionExists) {
          await fetchSessionMessages(activeSessionId);
        } else if (res.data.length > 0) {
          // If current session doesn't exist anymore, select the most recent one
          setCurrentSessionId(res.data[0]._id);
          await fetchSessionMessages(res.data[0]._id);
        } else {
          setMessages([]);
        }
      } else {
        setMessages([]);
      }
    } catch (err) {
      console.error('Fetch chat sessions error:', err);
      if (reloadMessages) setError('Failed to load chat sessions');
    } finally {
      if (reloadMessages) setLoading(false);
    }
  };  // Fetch messages for a specific session
  const fetchSessionMessages = async (sessionId) => {
    if (!sessionId) {
      console.error('No session ID provided');
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      currentSessionIdRef.current = sessionId;
      setCurrentSessionId(sessionId);
      const res = await api.get(`/api/chat/session/${sessionId}`);
      
      if (!res.data) {
        throw new Error('Invalid response from server');
      }
      
      setMessages(res.data);
      
      // Also fetch side threads for this session
      await fetchSideThreads(sessionId);
    } catch (err) {
      console.error('Fetch session messages error:', err);
      setError('Failed to load chat messages');
      // If fetching specific session fails, set empty messages
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch side threads for a main thread
  const fetchSideThreads = async (mainThreadId) => {
    try {
      const res = await api.get(`/api/chat/side-threads/${mainThreadId}`);
      setSideThreads(res.data || []);
    } catch (err) {
      console.error('Fetch side threads error:', err);
      setSideThreads([]);
    }
  };  // Simple hash function to match backend
  const simpleHash = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16).substring(0, 8);
  };

  // Fetch messages for a specific side thread with optional selected text hash
  const fetchSideThreadMessages = async (mainThreadId, linkedToMessageId, selectedText = null) => {
    try {
      let url = `/api/chat/side-thread/${mainThreadId}/${linkedToMessageId}`;
      
      // If selectedText is provided, generate hash and append to URL
      if (selectedText) {
        const hash = simpleHash(selectedText);
        url += `/${hash}`;
      }
      
      const res = await api.get(url);
      return res.data || [];
    } catch (err) {
      console.error('Fetch side thread messages error:', err);
      throw err;
    }
  };

  // Fetch all unique text selections that have side threads for a specific message
  const fetchSideThreadSelections = async (mainThreadId, linkedToMessageId) => {
    try {
      const res = await api.get(`/api/chat/side-thread-selections/${mainThreadId}/${linkedToMessageId}`);
      return res.data || [];
    } catch (err) {
      console.error('Fetch side thread selections error:', err);
      return [];
    }
  };

  // Fetch all chat history
  const fetchChatHistory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/chat/history');
      setMessages(res.data);
    } catch (err) {
      console.error('Fetch chat history error:', err);
      setError('Failed to load chat history');
    } finally {
      setLoading(false);
    }
  };  // Send message to AI
  const sendMessage = async (content) => {
    try {
      // Validate content
      if (!content || content.trim() === '') {
        setError('Message content cannot be empty');
        return false;
      }
      
      setError(null);
      setIsSending(true);
      
      // If no session exists, create a new one
      const sessionId = currentSessionId || Date.now().toString();
      
      if (!currentSessionId) {
        currentSessionIdRef.current = sessionId;
        setCurrentSessionId(sessionId);
      }
      
      // Optimistically update UI with user message
      const userMessage = {
        _id: Date.now().toString(),
        role: 'user',
        content,
        chatSessionId: sessionId,
        timestamp: new Date().toISOString()
      };
      
      setMessages((prev) => [...prev, userMessage]);
        // Send to API
      const controller = new AbortController();
      abortRef.current = controller;
      const res = await api.post('/api/chat', { 
        content, 
        chatSessionId: sessionId,
        aiModel: selectedAIModel
      }, { signal: controller.signal });
      
      if (!res.data || !res.data.message) {
        throw new Error('Invalid response from server');
      }
      
      // Add AI response to messages
      const aiMessage = {
        _id: res.data.messageId || Date.now().toString() + '-ai',
        role: 'assistant',
        content: res.data.message,
        chatSessionId: sessionId,
        aiModel: res.data.aiModel || selectedAIModel,
        timestamp: new Date().toISOString()
      };
      
      setMessages((prev) => [...prev, aiMessage]);
      
      // Refresh chat sessions list in sidebar without reloading messages
      fetchChatSessions({ reloadMessages: false });
      
      return true;
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') {
        return false; // stopped by the user
      }
      console.error('Send message error:', err);
      setError('Failed to send message. Please try again.');
      return false;
    } finally {
      abortRef.current = null;
      setIsSending(false);
    }
  };

  // Stop an in-flight main-chat request
  const stopGeneration = () => {
    if (abortRef.current) abortRef.current.abort();
  };

  // Stop an in-flight side-chat request
  const stopSideThreadGeneration = () => {
    if (sideAbortRef.current) sideAbortRef.current.abort();
  };
  // Clear all chat history
  const clearChatHistory = async () => {
    try {
      setLoading(true);
      await api.delete('/api/chat/history');
      setMessages([]);
      setChatSessions([]);
      setSideThreads([]);
      setError(null);
      currentSessionIdRef.current = null;
      setCurrentSessionId(null);
      return true;
    } catch (err) {
      console.error('Clear chat history error:', err);
      setError('Failed to clear chat history');
      return false;
    } finally {
      setLoading(false);
    }
  };
  // Delete a specific chat session
  const deleteSession = async (sessionId) => {
    if (!sessionId) {
      console.error('No session ID provided for deletion');
      return false;
    }
    
    try {
      await api.delete(`/api/chat/session/${sessionId}`);
      
      // Update sessions list
      const remainingSessions = chatSessions.filter(session => session._id !== sessionId);
      setChatSessions(remainingSessions);
      
      // If the current session was deleted, set to null or select a different one
      if (currentSessionId === sessionId) {
        if (remainingSessions.length > 0) {
          currentSessionIdRef.current = remainingSessions[0]._id;
          setCurrentSessionId(remainingSessions[0]._id);
          await fetchSessionMessages(remainingSessions[0]._id);
        } else {
          currentSessionIdRef.current = null;
          setCurrentSessionId(null);
          setMessages([]);
          setSideThreads([]);
        }
      }
      
      return true;
    } catch (err) {
      console.error('Delete session error:', err);
      setError('Failed to delete chat session');
      return false;
    }
  };

  // Start a new chat session
  const startNewSession = () => {
    try {
      const newSessionId = Date.now().toString();
      currentSessionIdRef.current = newSessionId;
      setCurrentSessionId(newSessionId);
      setMessages([]);
      setSideThreads([]);
      setError(null);
      
      // Add the new session to the chatSessions list
      const newSession = {
        _id: newSessionId,
        firstMessage: "New conversation",
        lastMessageTime: new Date().toISOString(),
        messageCount: 0
      };
      
      setChatSessions(prev => [newSession, ...prev]);
      
      return newSessionId;
    } catch (err) {
      console.error('Start new session error:', err);
      setError('Failed to start new chat session');
      return null;
    }
  };  // Send follow-up question based on selected text
  const sendFollowupQuestion = async ({ selectedText, originalAssistantMessage, userFollowupQuestion }) => {
    try {
      // Validate content
      if (!selectedText || !originalAssistantMessage || !userFollowupQuestion.trim()) {
        setError('Missing information for follow-up question');
        return {
          messageId: Date.now().toString() + '-error',
          message: 'Please provide both selected text and a follow-up question.',
          isError: true
        };
      }
      
      setIsSending(true);
      
      // Use current session or create a new one
      const sessionId = currentSessionId || Date.now().toString();
      
      if (!currentSessionId) {
        setCurrentSessionId(sessionId);
      }
      
      // Optimistically update UI with user follow-up message
      const formattedQuestion = `Regarding: "${selectedText}" - ${userFollowupQuestion}`;
      const userMessageId = Date.now().toString();
      const userMessage = {
        _id: userMessageId,
        role: 'user',
        content: formattedQuestion,
        chatSessionId: sessionId,
        timestamp: new Date().toISOString(),
        selectedText,
        fullAssistantMessage: originalAssistantMessage
      };
      
      setMessages((prev) => [...prev, userMessage]);
      
      try {
        // Send to API
        const res = await api.post('/api/chat/followup', { 
          selectedText, 
          originalAssistantMessage, 
          userFollowupQuestion,
          chatSessionId: sessionId,
          aiModel: selectedAIModel
        });
        
        if (!res.data || !res.data.message) {
          throw new Error('Invalid response from server');
        }
        
        // Add AI response to messages
        const aiMessage = {
          _id: res.data.messageId || Date.now().toString() + '-ai',
          role: 'assistant',
          content: res.data.message,
          chatSessionId: sessionId,
          timestamp: new Date().toISOString(),
          replyToMessageId: userMessageId
        };
        
        setMessages((prev) => [...prev, aiMessage]);
        
        // Refresh chat sessions list
        fetchChatSessions({ reloadMessages: false });
        
        // Return the response data for the side panel
        return {
          messageId: res.data.messageId,
          message: res.data.message
        };
      } catch (apiError) {
        // If API call fails, add error message
        const errorMessage = {
          _id: Date.now().toString() + '-error',
          role: 'assistant',
          content: 'Sorry, I encountered an error processing your question. Please try again.',
          chatSessionId: sessionId,
          timestamp: new Date().toISOString(),
          replyToMessageId: userMessageId
        };
        
        setMessages((prev) => [...prev, errorMessage]);
        
        // Also return the error message for the side panel
        return {
          messageId: errorMessage._id,
          message: errorMessage.content,
          isError: true
        };
      }
    } catch (err) {
      console.error('Send follow-up message error:', err);
      setError('Failed to send follow-up message');
      return false;
    } finally {
      setIsSending(false);
    }
  };  // Send side thread message
  const sendSideThreadMessage = async ({ mainThreadId, linkedToMessageId, selectedText, userQuery }) => {
    try {
      if (!mainThreadId || !linkedToMessageId || !selectedText || !userQuery.trim()) {
        throw new Error('Missing required information for side thread');
      }
      
      const controller = new AbortController();
      sideAbortRef.current = controller;
      const res = await api.post('/api/chat/side-thread', {
        mainThreadId,
        linkedToMessageId,
        selectedText,
        userQuery,
        aiModel: selectedAIModel
      }, { signal: controller.signal });
      
      if (!res.data || !res.data.message) {
        throw new Error('Invalid response from server');
      }
      
      // Refresh side threads list for the main thread
      await fetchSideThreads(mainThreadId);
      
      return {
        messageId: res.data.messageId,
        message: res.data.message,
        sideThreadId: res.data.sideThreadId,
        userMessageId: res.data.userMessageId,
        aiModel: res.data.aiModel || selectedAIModel
      };
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') {
        return { canceled: true };
      }
      console.error('Send side thread message error:', err);
      throw err;
    } finally {
      sideAbortRef.current = null;
    }
  };
  // Get chat summary for a session
  const getChatSummary = async (sessionId) => {
    try {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }
      
      const res = await api.get(`/api/chat/summary/${sessionId}`);
      
      if (!res.data) {
        throw new Error('Invalid response from server');
      }
      
      return res.data;
    } catch (err) {
      console.error('Get chat summary error:', err);
      throw err;
    }
  };
  // Clear error
  const clearError = () => {
    setError(null);
  };  return (
    <ChatContext.Provider
      value={{
        messages,
        loading,
        isSending,
        error,
        chatSessions,
        currentSessionId,
        sideThreads,
        selectedAIModel,
        setSelectedAIModel,
        sendMessage,
        stopGeneration,
        stopSideThreadGeneration,
        sendFollowupQuestion,
        sendSideThreadMessage,
        fetchSideThreadMessages,
        fetchSideThreadSelections,
        clearChatHistory,
        clearError,
        fetchSessionMessages,
        deleteSession,
        startNewSession,
        getChatSummary
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export default ChatContext;