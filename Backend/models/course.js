const mongoose = require('mongoose');

const curriculumLimits = {
  sections: 30,
  lessonsPerSection: 50,
  lessonsTotal: 500,
  resourcesPerLesson: 10,
  resourcesTotal: 1000,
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
    default: [],
    validate: {
      validator: (resources) => (
        Array.isArray(resources)
        && resources.length <= curriculumLimits.resourcesPerLesson
      ),
      message: `Each lesson can contain at most ${curriculumLimits.resourcesPerLesson} resources.`
    }
  }
}, { _id: false });

const courseSectionSchema = new mongoose.Schema({
  ...orderedItemFields,
  lessons: {
    type: [courseLessonSchema],
    default: [],
    validate: {
      validator: (lessons) => (
        Array.isArray(lessons)
        && lessons.length <= curriculumLimits.lessonsPerSection
        && lessons.every(Boolean)
        && hasUniqueValues(lessons, (lesson) => lesson.id)
        && hasUniqueValues(lessons, (lesson) => lesson.order)
      ),
      message: `A section can contain at most ${curriculumLimits.lessonsPerSection} lessons with unique identifiers and order values.`
    }
  }
}, { _id: false });

const isValidCurriculum = (sections) => {
  if (!Array.isArray(sections) || sections.length > curriculumLimits.sections) {
    return false;
  }

  if (!sections.every((section) => (
    section
    && Array.isArray(section.lessons)
    && section.lessons.every((lesson) => (
      lesson && Array.isArray(lesson.resources)
    ))
  ))) {
    return false;
  }

  let lessonCount = 0;
  let resourceCount = 0;
  const lessonIds = [];
  sections.forEach((section) => {
    lessonCount += section.lessons.length;
    section.lessons.forEach((lesson) => {
      resourceCount += lesson.resources.length;
      lessonIds.push(lesson.id);
    });
  });

  return (
    lessonCount <= curriculumLimits.lessonsTotal
    && resourceCount <= curriculumLimits.resourcesTotal
    && hasUniqueValues(sections, (section) => section.id)
    && hasUniqueValues(sections, (section) => section.order)
    && hasUniqueValues(lessonIds, (lessonId) => lessonId)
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
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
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
    required: true
  },

  // Targeting
  targetAudience: {
    type: String,
    enum: ['refugee', 'host_community', 'both'],
    required: true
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
    required: true
  },
  deliveryMode: {
    type: String,
    enum: ['in_person', 'online', 'hybrid'],
    required: true
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  applicationDeadline: { type: Date, required: true },

  // Capacity
  totalSlots: { type: Number, required: true },
  filledSlots: { type: Number, default: 0 },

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
    enum: ['draft', 'published', 'closed', 'cancelled'],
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
    message: 'Curriculum exceeds its section, lesson, or resource limits, or contains duplicate identifiers/order values.'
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