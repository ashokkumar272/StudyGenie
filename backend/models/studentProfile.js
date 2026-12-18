const mongoose = require("mongoose");

// Compact cross-session learner profile (~150 tokens max when injected into system prompts).
// Updated incrementally during background context compaction.
const StudentProfileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  level: { type: String, default: "" },
  subjects: { type: [String], default: [] },
  preferredStyle: { type: String, default: "" },
  weakAreas: { type: [String], default: [] },
  masteredTopics: { type: [String], default: [] },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("StudentProfile", StudentProfileSchema);
