const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  options: [{
    type: String,
    required: true
  }],
  correctIndex: {
    type: Number,
    required: true
  },
  timeLimit: {
    type: Number,
    required: true
  }
}, { _id: false });

const quizSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  questions: [quizQuestionSchema],
  lobbyCountdown: {
    type: Number,
    default: 5
  },
  questionTimeLimit: {
    type: Number,
    default: 20
  },
  resultsDuration: {
    type: Number,
    default: 6
  },
  lastEditedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  collection: 'quizzes'
});

module.exports = mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);
