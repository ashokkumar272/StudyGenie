const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    chatSessionId: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['user', 'assistant'],
        required: true
    },
    content: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    // Chat type: main for regular chat, side for follow-up threads
    chatType: {
        type: String,
        enum: ['main', 'side'],
        default: 'main'
    },
    // For side threads, reference to the main thread
    mainThreadId: {
        type: String,
        default: null
    },
    // Parent message for replies
    parentMessageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    // Which main message this side thread is linked to
    linkedToMessageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    // Selected text for side threads
    selectedText: {
        type: String,
        default: null
    },
    // AI model used for generating the response
    aiModel: {
        type: String,
        enum: ['gemini', 'azure-openai'],
        default: null // null for user messages
    },
    // Marks fallback/error assistant replies so they are excluded from LLM context
    isError: {
        type: Boolean,
        default: false
    },
    // Legacy fields for backward compatibility
    fullAssistantMessage: {
        type: String,
        default: null
    },
    replyToMessageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    }
});

// Compound indexes for main-chat window/compaction queries and side-thread lookups
MessageSchema.index({ userId: 1, chatSessionId: 1, chatType: 1, timestamp: 1 });
MessageSchema.index({ userId: 1, mainThreadId: 1, linkedToMessageId: 1, chatType: 1, timestamp: 1 });

module.exports = mongoose.model('Message', MessageSchema);
