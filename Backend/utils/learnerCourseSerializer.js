const learnerCourseSummaryFields = [
  '_id',
  'title',
  'subtitle',
  'description',
  'category',
  'targetAudience',
  'gender',
  'location',
  'deliveryMode',
  'startDate',
  'endDate',
  'applicationDeadline',
  'totalSlots',
  'filledSlots',
  'createdAt',
  'estimatedDuration',
  'difficultyLevel',
  'language',
  'coverImage'
];

const learnerCourseDetailFields = [
  ...learnerCourseSummaryFields,
  'learningObjectives',
  'prerequisites',
  'instructorInformation',
  'certificateAvailable',
  'ageMin',
  'ageMax',
  'applicationQuestions',
  'googleFormLink',
  'status'
];

const assessmentFields = [
  'kind',
  'title',
  'instructions',
  'description',
  'learningObjectives',
  'maxMarks',
  'passingMarks',
  'dueDate',
  'attempts',
  'timeLimitMinutes',
  'allowedFormats'
];

const blockContentFields = {
  text: ['document', 'title', 'text', 'html'],
  video: ['title', 'description', 'transcript', 'url', 'captionsUrl', 'assetKey', 'fileName', 'mimeType', 'sizeBytes'],
  document: ['title', 'description', 'url', 'assetKey', 'fileName', 'mimeType', 'sizeBytes', 'downloadAllowed'],
  downloadable_resource: ['title', 'description', 'url', 'assetKey', 'fileName', 'mimeType', 'sizeBytes', 'downloadAllowed'],
  image: ['title', 'altText', 'caption', 'url', 'assetKey', 'fileName', 'mimeType', 'sizeBytes', 'alignment', 'size'],
  external_resource: ['title', 'description', 'url']
};

const pickDefined = (source, fields) => fields.reduce((result, field) => {
  if (source[field] !== undefined) result[field] = source[field];
  return result;
}, {});

const serializeLearnerOrganisation = (organisation) => {
  if (!organisation || typeof organisation !== 'object') return null;
  return pickDefined(organisation, ['_id', 'name', 'type', 'location', 'logo']);
};

const serializeApplicationQuestions = (questions) => (
  (Array.isArray(questions) ? questions : []).map((question) => ({
    question: question.question,
    fieldType: question.fieldType,
    isRequired: question.isRequired,
    options: Array.isArray(question.options) ? question.options : []
  }))
);

const serializeAssessmentContent = (content) => {
  const safeContent = pickDefined(content, assessmentFields);
  safeContent.questions = (Array.isArray(content.questions) ? content.questions : []).map((question) => (
    pickDefined(question, ['id', 'prompt', 'type', 'options', 'points'])
  ));
  return safeContent;
};

const serializeLearnerContentBlocks = (blocks) => {
  const safeBlocks = [];
  for (const block of Array.isArray(blocks) ? blocks : []) {
    if (!block || !block.content) continue;
    const fields = blockContentFields[block.type];
    if (block.type !== 'assessment' && !fields) continue;
    safeBlocks.push({
      ...pickDefined(block, ['id', 'order', 'version', 'type']),
      content: block.type === 'assessment'
        ? serializeAssessmentContent(block.content)
        : pickDefined(block.content, fields)
    });
  }
  return safeBlocks.sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
};

const serializeLearnerCurriculum = (sections, { includeContent = false } = {}) => (
  (Array.isArray(sections) ? sections : [])
    .slice()
    .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
    .map((section) => ({
      ...pickDefined(section, ['id', 'order', 'title', 'description']),
      lessons: (Array.isArray(section.lessons) ? section.lessons : [])
        .slice()
        .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
        .map((lesson) => {
          const safeLesson = pickDefined(lesson, [
            'id',
            'order',
            'itemType',
            'title',
            'description'
          ]);
          if (!includeContent) return safeLesson;
          safeLesson.videoUrl = lesson.videoUrl || null;
          safeLesson.resources = (Array.isArray(lesson.resources) ? lesson.resources : [])
            .map((resource) => pickDefined(resource, ['title', 'url']));
          const contentBlocks = serializeLearnerContentBlocks(lesson.contentBlocks);
          if (contentBlocks.length > 0) safeLesson.contentBlocks = contentBlocks;
          return safeLesson;
        })
    }))
);

const serializeLearnerCourseSummary = (course, engagement) => ({
  ...pickDefined(course, learnerCourseSummaryFields),
  coverImage: course.coverImage || null,
  instructorInformation: course.instructorInformation
    ? pickDefined(course.instructorInformation, ['name', 'title', 'bio'])
    : undefined,
  organisation: serializeLearnerOrganisation(course.organisation),
  ...(engagement ? { engagement } : {})
});

const serializeLearnerCourseDetail = (course) => ({
  ...pickDefined(course, learnerCourseDetailFields),
  coverImage: course.coverImage || null,
  instructorInformation: course.instructorInformation
    ? pickDefined(course.instructorInformation, ['name', 'title', 'bio'])
    : undefined,
  applicationQuestions: serializeApplicationQuestions(course.applicationQuestions),
  organisation: serializeLearnerOrganisation(course.organisation),
  curriculum: serializeLearnerCurriculum(course.curriculum)
});

module.exports = {
  serializeApplicationQuestions,
  serializeLearnerContentBlocks,
  serializeLearnerCurriculum,
  serializeLearnerOrganisation,
  serializeLearnerCourseSummary,
  serializeLearnerCourseDetail
};
