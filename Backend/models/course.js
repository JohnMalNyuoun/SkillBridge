const mongoose = require('mongoose');
const { validateContentBlocks } = require('../utils/courseContentBlocks');

const curriculumLimits = {
  serializedBytes: 10 * 1024 * 1024,
  titleLength: 160,
  descriptionLength: 2000,
  resourceUrlLength: 2048,
  resourceTitleLength: 160
};

const isHttpsUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch (err) {
    return false;
  }
};

const hasUniqueValues = (items, getValue) => (
  new Set(items.map(getValue)).size === items.length
);

const orderedItemFields = {
  id: {
    type: String,
    required: true,
    default: () => new mongoose.Types.ObjectId().toString(),
    trim: true,
    immutable: true,
    match: /^[a-f\d]{24}$/i
  },
  order: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Order must be a non-negative integer.'
    }
  },
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: curriculumLimits.titleLength
  },
  description: {
    type: String,
    trim: true,
    maxlength: curriculumLimits.descriptionLength
  }
};

const courseResourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: curriculumLimits.resourceTitleLength
  },
  url: {
    type: String,
    required: true,
    trim: true,
    maxlength: curriculumLimits.resourceUrlLength,
    validate: {
      validator: isHttpsUrl,
      message: 'Learning resource URLs must use HTTPS and cannot include credentials.'
    }
  }
}, { _id: false });

const courseContentBlockSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    default: () => new mongoose.Types.ObjectId().toString(),
    trim: true,
    immutable: true,
    match: /^[a-f\d]{24}$/i
  },
  order: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Content block order must be a non-negative integer.'
    }
  },
  version: {
    type: Number,
    required: true,
    default: 1,
    enum: [1]
  },
  type: {
    type: String,
    required: true,
    enum: ['text', 'video', 'document', 'image', 'downloadable_resource', 'external_resource', 'assessment']
  },
  content: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    validate: {
      validator(value) {
        return validateContentBlocks([{
          id: this.id,
          order: this.order,
          version: this.version,
          type: this.type,
          content: value
        }]);
      },
      message: 'Content block has an invalid type-specific payload.'
    }
  }
}, { _id: false });

const courseLessonSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    default: () => new mongoose.Types.ObjectId().toString(),
    trim: true,
    immutable: true,
    match: /^[a-f\d]{24}$/i
  },
  order: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Order must be a non-negative integer.'
    }
  },
  itemType: {
    type: String,
    enum: ['lesson', 'assignment', 'quiz', 'reading', 'video', 'resource'],
    default: 'lesson'
  },
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: curriculumLimits.titleLength
  },
  description: {
    type: String,
    trim: true,
    maxlength: curriculumLimits.descriptionLength
  },
  videoUrl: {
    type: String,
    trim: true,
    maxlength: curriculumLimits.resourceUrlLength,
    validate: {
      validator: (value) => (
        value === undefined
        || value === null
        || value === ''
        || isHttpsUrl(value)
      ),
      message: 'Video URLs must use HTTPS and cannot include credentials.'
    }
  },
  resources: {
    type: [courseResourceSchema],
    default: []
  },
  contentBlocks: {
    type: [courseContentBlockSchema],
    default: []
  }
}, { _id: false });

const courseSectionSchema = new mongoose.Schema({
  ...orderedItemFields,
  lessons: {
    type: [courseLessonSchema],
    default: []
  }
}, { _id: false });

const isValidCurriculum = (sections) => {
  if (!Array.isArray(sections)) return false;
  let serialized;
  try {
    serialized = JSON.stringify(sections);
  } catch (err) {
    return false;
  }
  if (Buffer.byteLength(serialized, 'utf8') > curriculumLimits.serializedBytes) return false;

  const allLessons = [];
  const allBlocks = [];
  for (const section of sections) {
    if (!section || !Array.isArray(section.lessons)) return false;
    allLessons.push(...section.lessons);
    for (const lesson of section.lessons) {
      if (!lesson || !Array.isArray(lesson.resources)) return false;
      if (lesson.contentBlocks !== undefined) {
        const contentBlocks = lesson.contentBlocks.map((block) => (
          typeof block.toObject === 'function'
            ? block.toObject({ depopulate: true })
            : block
        ));
        if (!validateContentBlocks(contentBlocks)) return false;
        allBlocks.push(...contentBlocks);
      }
    }
  }
  return (
    hasUniqueValues(sections, (section) => section.id)
    && hasUniqueValues(sections, (section) => section.order)
    && hasUniqueValues(allLessons, (lesson) => lesson.id)
    && sections.every((section) => hasUniqueValues(section.lessons, (lesson) => lesson.order))
    && allBlocks.length === new Set(allBlocks.map((block) => block.id)).size
  );
};

const courseSchema = new mongoose.Schema({
  // Ownership
  organisation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organisation',
    required: true
  },
  assignedInstructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  enrolledStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  groupChatId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GroupChat'
  },

  // Basic Info
  title: {
    type: String,
    required() {
      return this.status === 'published';
    },
    trim: true
  },
  subtitle: {
    type: String,
    trim: true,
    maxlength: 240,
    default: ''
  },
  description: {
    type: String,
    required() {
      return this.status === 'published';
    },
    default: ''
  },
  learningObjectives: {
    type: [String],
    default: []
  },
  prerequisites: {
    type: [String],
    default: []
  },
  estimatedDuration: {
    value: { type: Number, min: 1 },
    unit: { type: String, enum: ['minutes', 'hours', 'days', 'weeks'] }
  },
  difficultyLevel: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'all_levels']
  },
  language: {
    type: String,
    trim: true,
    maxlength: 20,
    default: 'en'
  },
  instructorInformation: {
    name: { type: String, trim: true, maxlength: 160 },
    title: { type: String, trim: true, maxlength: 160 },
    bio: { type: String, trim: true, maxlength: 4000 }
  },
  certificateAvailable: {
    type: Boolean,
    default: false
  },
  visibility: {
    type: String,
    enum: ['public', 'unlisted', 'private'],
    default: 'public'
  },
  category: {
    type: String,
    enum: [
      'technology',
      'business',
      'health',
      'education',
      'vocational',
      'language',
      'leadership',
      'other'
    ],
    required() {
      return this.status === 'published';
    }
  },

  // Targeting
  targetAudience: {
    type: String,
    enum: ['refugee', 'host_community', 'both'],
    required() {
      return this.status === 'published';
    }
  },
  ageMin: { type: Number },
  ageMax: { type: Number },
  gender: {
    type: String,
    enum: ['male', 'female', 'both'],
    default: 'both'
  },

  // Logistics
  location: {
    type: String,
    required() {
      return this.status === 'published';
    },
    default: ''
  },
  deliveryMode: {
    type: String,
    enum: ['in_person', 'online', 'hybrid'],
    required() {
      return this.status === 'published';
    }
  },
  startDate: {
    type: Date,
    required() {
      return this.status === 'published';
    }
  },
  endDate: {
    type: Date,
    required() {
      return this.status === 'published';
    }
  },
  applicationDeadline: {
    type: Date,
    required() {
      return this.status === 'published';
    }
  },

  // Capacity
  totalSlots: {
    type: Number,
    required() {
      return this.status === 'published';
    },
    min: [1, 'Total slots must be at least 1']
  },
  filledSlots: {
    type: Number,
    default: 0,
    min: [0, 'Filled slots cannot be negative']
  },

  // Application Questions
  applicationQuestions: [
    {
      question: { type: String, required: true },
      fieldType: {
        type: String,
        enum: ['text', 'textarea', 'select', 'yes_no', 'number', 'date'],
        default: 'textarea'
      },
      options: [String],
      isRequired: { type: Boolean, default: true }
    }
  ],

  googleFormLink: {
    type: String,
    default: null
  },

  // Media
  coverImage: { type: String },

  // Status
  status: {
    type: String,
    enum: ['draft', 'published', 'closed', 'archived', 'cancelled'],
    default: 'draft'
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  outcomeQuestions: [
  {
    question: { type: String, required: true },
    fieldType: {
      type: String,
      enum: ['text', 'textarea', 'select', 'yes_no', 'number', 'date'],
      default: 'textarea'
    },
    options: [String],
    isRequired: { type: Boolean, default: true }
  }
],
outcomeQuestionsAdded: {
  type: Boolean,
  default: false
},

// Optional online curriculum; array order is also preserved for existing clients.
curriculum: {
  type: [courseSectionSchema],
  default: undefined,
  validate: {
    validator: isValidCurriculum,
    message: 'Curriculum exceeds the serialized size limit or contains invalid identifiers, content blocks, or ordering.'
  }
}

}, { timestamps: true });

// Virtuals
courseSchema.virtual('availableSlots').get(function () {
  return this.totalSlots - this.filledSlots;
});

courseSchema.virtual('isFull').get(function () {
  return this.filledSlots >= this.totalSlots;
});

module.exports = mongoose.model('Course', courseSchema);