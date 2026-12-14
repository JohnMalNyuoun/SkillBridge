const mongoose = require('mongoose');

const completedLessonSchema = new mongoose.Schema({
  lessonId: {
    type: String,
    required: true,
    trim: true,
    match: /^[a-f\d]{24}$/i
  },
  completedAt: {
    type: Date,
    required: true
  }
}, { _id: false });

const learningProgressSchema = new mongoose.Schema({
  completedLessons: {
    type: [completedLessonSchema],
    default: [],
    validate: {
      validator: (completedLessons) => (
        Array.isArray(completedLessons)
        && completedLessons.every(Boolean)
        && new Set(completedLessons.map((lesson) => lesson.lessonId)).size === completedLessons.length
      ),
      message: 'Learning progress must contain unique completed lesson IDs.'
    }
  },
  currentLessonId: {
    type: String,
    trim: true,
    match: /^[a-f\d]{24}$/i
  },
  lastAccessedAt: {
    type: Date
  },
  updatedAt: {
    type: Date,
    required: true,
    default: Date.now
  }
}, { _id: false });

const assessmentAnswerSchema = new mongoose.Schema({
  questionId: {
    type: String,
    required: true,
    trim: true,
    match: /^[a-f\d]{24}$/i
  },
  answer: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  }
}, { _id: false });

const assessmentSubmissionSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    default: () => new mongoose.Types.ObjectId().toString(),
    trim: true,
    immutable: true,
    match: /^[a-f\d]{24}$/i
  },
  lessonId: {
    type: String,
    required: true,
    trim: true,
    match: /^[a-f\d]{24}$/i
  },
  blockId: {
    type: String,
    required: true,
    trim: true,
    match: /^[a-f\d]{24}$/i
  },
  answers: {
    type: [assessmentAnswerSchema],
    default: []
  },
  writtenAnswer: {
    type: String,
    maxlength: 50000,
    default: ''
  },
  comment: {
    type: String,
    maxlength: 10000,
    default: ''
  },
  files: [{
    name: { type: String, maxlength: 120 },
    mimeType: { type: String, maxlength: 120 },
    sizeBytes: { type: Number, min: 0 },
    url: { type: String, maxlength: 2048 },
    assetKey: { type: String, maxlength: 512 }
  }],
  status: {
    type: String,
    enum: ['draft', 'submitted', 'under_review', 'graded', 'returned', 'overdue'],
    default: 'submitted'
  },
  attempt: {
    type: Number,
    min: 1,
    default: 1
  },
  submissionMethod: {
    type: String,
    enum: ['digital', 'instructor_recorded'],
    default: 'digital'
  },
  instructorRecordedAt: Date,
  evidence: {
    type: String,
    maxlength: 10000,
    default: ''
  },
  score: {
    type: Number,
    min: 0,
    max: 100
  },
  maxMarks: {
    type: Number,
    min: 0,
    max: 100000
  },
  rubricResults: [{
    criterion: { type: String, maxlength: 500 },
    marks: { type: Number, min: 0 },
    maximumMarks: { type: Number, min: 0 }
  }],
  gradeDraft: {
    type: mongoose.Schema.Types.Mixed,
    default: undefined
  },
  gradePublished: {
    type: Boolean,
    default: false
  },
  feedback: {
    type: String,
    trim: true,
    maxlength: 10000
  },
  revisionHistory: [{
    previousScore: Number,
    previousFeedback: { type: String, maxlength: 10000 },
    reason: { type: String, maxlength: 2000 },
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    correctedAt: { type: Date, default: Date.now }
  }],
  submittedAt: {
    type: Date,
    required: true,
    default: Date.now
  },
  gradedAt: {
    type: Date
  },
  gradedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  publishedAt: Date
}, { _id: false });

const applicationSchema = new mongoose.Schema({
  youth: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true
  },
  organisation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organisation',
    required: true
  },
  answers: [
    {
      question: { type: String },
      answer: { type: String }
    }
  ],
  status: {
    type: String,
    enum: [
      'submitted',
      'under_review',
      'shortlisted',
      'accepted',
      'rejected',
      'withdrawn'
    ],
    default: 'submitted'
  },
  rejectionReason: {
    type: String
  },
  shortlistedAt: {
    type: Date
  },
  shortlistNote: {
    type: String
  },
  nextStep: {
    type: {
      type: String,
      enum: ['in_person', 'online']
    },
    location: { type: String },
    scheduledAt: { type: Date }
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organisation'
  },
  reviewedAt: {
    type: Date
  },
  timeline: [
    {
      status: { type: String },
      timestamp: { type: Date, default: Date.now },
      message: { type: String }
    }
  ],
  completionStatus: {
    type: String,
    enum: ['enrolled', 'completed', 'dropped_out', 'not_attended'],
    default: null
  },
  completionMarkedAt: {
    type: Date
  },
  completionMarkedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organisation'
  },
  outcomeAnswers: [
    {
      question: { type: String },
      answer: { type: String }
    }
  ],
  outcomeSubmittedAt: {
    type: Date
  },
  outcomeSubmitted: {
    type: Boolean,
    default: false
  },
  learningProgress: {
    type: learningProgressSchema,
    default: undefined
  },
  assessmentSubmissions: {
    type: [assessmentSubmissionSchema],
    default: []
  }
}, { timestamps: true });

// One application per youth per course
applicationSchema.index(
  { youth: 1, course: 1 },
  { unique: true }
);

module.exports = mongoose.model('Application', applicationSchema);