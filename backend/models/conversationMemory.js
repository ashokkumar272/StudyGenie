const mongoose = require("mongoose");

const ConfusionPointSchema = new mongoose.Schema(
  {
    topic: { type: String, default: "" },
    selectedText: { type: String, default: "" },
    question: { type: String, default: "" },
    clarification: { type: String, default: "" },
    linkedToMessageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Rolling summary of the OLD part of a main chat, plus tracked confusion points
// from side-chat questions so doubts are preserved for tutoring, summaries, and quizzes.
const ConversationMemorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  chatSessionId: { type: String, required: true },
  summary: { type: String, default: "" },
  // Messages with timestamp <= summarizedUpTo are already folded into `summary`
  summarizedUpTo: { type: Date, default: null },
  // Points where the student highlighted text and asked for clarification in side chat
  confusionPoints: { type: [ConfusionPointSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
});

ConversationMemorySchema.index({ userId: 1, chatSessionId: 1 }, { unique: true });

module.exports = mongoose.model("ConversationMemory", ConversationMemorySchema);
