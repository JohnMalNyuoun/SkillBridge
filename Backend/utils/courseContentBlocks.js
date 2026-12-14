const { isSafeHttpsUrl } = require('./safeUrl');

const blockTypes = new Set([
  'text',
  'video',
  'document',
  'image',
  'downloadable_resource',
  'external_resource',
  'assessment'
]);

const isRecord = (value) => (
  value !== null
  && typeof value === 'object'
  && !Array.isArray(value)
);

const isOptionalString = (value, maxLength) => (
  value === undefined
  || value === null
  || (typeof value === 'string' && value.length <= maxLength)
);

const validOptionalUrl = (value) => (
  value === undefined
  || value === null
  || value === ''
  || isSafeHttpsUrl(value)
);

const validOptionalSize = (value) => (
  value === undefined
  || (Number.isSafeInteger(value) && value >= 0)
);

const validateAssessment = (assessment) => {
  if (!isRecord(assessment)) return false;
  if (assessment.kind !== undefined && !['quiz', 'assignment'].includes(assessment.kind)) return false;
  if (!isOptionalString(assessment.title, 160)) return false;
  if (!isOptionalString(assessment.instructions, 20000)) return false;
  if (!isOptionalString(assessment.description, 5000)) return false;
  if (
    assessment.learningObjectives !== undefined
    && (!Array.isArray(assessment.learningObjectives)
      || assessment.learningObjectives.length > 50
      || assessment.learningObjectives.some((objective) => typeof objective !== 'string' || objective.length > 500))
  ) return false;
  if (assessment.gradingMethod !== undefined && !['manual', 'automatic', 'mixed'].includes(assessment.gradingMethod)) return false;
  if (assessment.assignedInstructor !== undefined && !isOptionalString(assessment.assignedInstructor, 64)) return false;
  if (assessment.deliveryMode !== undefined && !['online', 'in_person', 'hybrid'].includes(assessment.deliveryMode)) return false;
  if (assessment.audienceScope !== undefined && !['course', 'cohort', 'class'].includes(assessment.audienceScope)) return false;
  if (assessment.cohortId !== undefined && !isOptionalString(assessment.cohortId, 64)) return false;
  if (assessment.classId !== undefined && !isOptionalString(assessment.classId, 64)) return false;
  if (assessment.assignmentType !== undefined && typeof assessment.assignmentType !== 'string') return false;
  if (assessment.maxMarks !== undefined && (!Number.isFinite(assessment.maxMarks) || assessment.maxMarks < 0 || assessment.maxMarks > 100000)) return false;
  if (assessment.passingMarks !== undefined && (!Number.isFinite(assessment.passingMarks) || assessment.passingMarks < 0)) return false;
  if (assessment.dueDate !== undefined && assessment.dueDate !== null && typeof assessment.dueDate !== 'string') return false;
  if (assessment.attempts !== undefined && (!Number.isInteger(assessment.attempts) || assessment.attempts < 1 || assessment.attempts > 20)) return false;
  if (assessment.timeLimitMinutes !== undefined && (!Number.isInteger(assessment.timeLimitMinutes) || assessment.timeLimitMinutes < 1 || assessment.timeLimitMinutes > 1440)) return false;
  if (assessment.allowedFormats !== undefined && (
    !Array.isArray(assessment.allowedFormats)
    || assessment.allowedFormats.length > 20
    || assessment.allowedFormats.some((format) => typeof format !== 'string')
  )) return false;
  if (assessment.rubric !== undefined && (
    !Array.isArray(assessment.rubric)
    || assessment.rubric.length > 100
    || assessment.rubric.some((criterion) => (
      !isRecord(criterion)
      || typeof criterion.title !== 'string'
      || !Number.isFinite(criterion.maximumMarks)
      || criterion.maximumMarks < 0
    ))
  )) return false;
  if (!Array.isArray(assessment.questions) || assessment.questions.length < 1 || assessment.questions.length > 100) {
    return false;
  }

  const validQuestions = assessment.questions.every((question) => {
    if (
      !isRecord(question)
      || (question.id !== undefined && (typeof question.id !== 'string' || !/^[a-f\d]{24}$/i.test(question.id)))
      || typeof question.prompt !== 'string'
      || question.prompt.trim().length === 0
      || question.prompt.length > 4000
      || !['multiple_choice', 'multiple_select', 'true_false', 'short_answer', 'fill_blank', 'practical_assignment'].includes(question.type)
    ) return false;
    if (question.options !== undefined && (
      !Array.isArray(question.options)
      || question.options.length > 100
      || question.options.some((option) => typeof option !== 'string' || !option.trim() || option.length > 1000)
    )) return false;
    if (
      question.correctAnswer !== undefined
      && !(
        typeof question.correctAnswer === 'string'
        && question.correctAnswer.length <= 1000
        || (
          Array.isArray(question.correctAnswer)
          && question.correctAnswer.length <= 100
          && question.correctAnswer.every((answer) => typeof answer === 'string')
        )
      )
    ) return false;
    if (
      question.type === 'multiple_choice'
      && (!Array.isArray(question.options) || question.options.length < 2)
    ) return false;
    if (
      question.correctAnswer !== undefined
      && question.type === 'multiple_choice'
      && question.correctAnswer
      && !question.options.includes(question.correctAnswer)
    ) return false;
    if (
      assessment.kind !== 'assignment'
      && ['multiple_choice', 'true_false'].includes(question.type)
      && (typeof question.correctAnswer !== 'string' || !question.correctAnswer.trim())
    ) return false;
    if (question.points !== undefined && (!Number.isFinite(question.points) || question.points < 0)) return false;
    return true;
  });
  if (!validQuestions) return false;
  const questionIds = assessment.questions.map((question) => question.id).filter(Boolean);
  return new Set(questionIds).size === questionIds.length;
};

const validateBlockContent = (type, content) => {
  if (!isRecord(content)) return false;

  switch (type) {
    case 'text': {
      if (content.document === undefined) return true;
      if (!isRecord(content.document) || content.document.type !== 'doc' || !Array.isArray(content.document.content)) {
        return false;
      }
      return true;
    }
    case 'video':
      return (
        isOptionalString(content.title, 160)
        && isOptionalString(content.description, 2000)
        && isOptionalString(content.transcript, 50000)
        && validOptionalUrl(content.url)
        && validOptionalUrl(content.captionsUrl)
        && isOptionalString(content.assetKey, 512)
        && isOptionalString(content.fileName, 120)
        && isOptionalString(content.mimeType, 120)
        && validOptionalSize(content.sizeBytes)
        && (content.mimeType === undefined || ['video/mp4', 'video/webm'].includes(content.mimeType))
      );
    case 'document':
    case 'downloadable_resource':
      return (
        isOptionalString(content.title, 160)
        && isOptionalString(content.description, 2000)
        && validOptionalUrl(content.url)
        && isOptionalString(content.assetKey, 512)
        && isOptionalString(content.fileName, 120)
        && isOptionalString(content.mimeType, 120)
        && validOptionalSize(content.sizeBytes)
        && (content.mimeType === undefined || content.mimeType === 'application/pdf')
        && (content.downloadAllowed === undefined || typeof content.downloadAllowed === 'boolean')
      );
    case 'image':
      return (
        isOptionalString(content.title, 160)
        && isOptionalString(content.altText, 500)
        && isOptionalString(content.caption, 1000)
        && validOptionalUrl(content.url)
        && isOptionalString(content.assetKey, 512)
        && isOptionalString(content.fileName, 120)
        && isOptionalString(content.mimeType, 120)
        && validOptionalSize(content.sizeBytes)
        && (content.mimeType === undefined || ['image/jpeg', 'image/png', 'image/webp'].includes(content.mimeType))
        && (content.alignment === undefined || ['left', 'center', 'right'].includes(content.alignment))
        && (content.size === undefined || ['small', 'medium', 'large', 'full'].includes(content.size))
      );
    case 'external_resource':
      return (
        isOptionalString(content.title, 160)
        && isOptionalString(content.description, 2000)
        && validOptionalUrl(content.url)
      );
    case 'assessment':
      return validateAssessment(content);
    default:
      return false;
  }
};

const validateContentBlocks = (blocks) => {
  if (!Array.isArray(blocks)) return false;
  let serialized;
  try {
    serialized = JSON.stringify(blocks);
  } catch (err) {
    return false;
  }
  if (Buffer.byteLength(serialized, 'utf8') > 10 * 1024 * 1024) return false;

  const ids = new Set();
  const orders = new Set();
  return blocks.every((block, index) => {
    if (
      !isRecord(block)
      || Object.keys(block).some((key) => !['id', 'order', 'version', 'type', 'content'].includes(key))
      || !blockTypes.has(block.type)
      || (block.id !== undefined && (typeof block.id !== 'string' || !/^[a-f\d]{24}$/i.test(block.id)))
      || (block.order !== undefined && (!Number.isInteger(block.order) || block.order < 0))
      || (block.version !== undefined && block.version !== 1)
      || !validateBlockContent(block.type, block.content)
    ) return false;

    const id = block.id || `new-${index}`;
    const order = block.order ?? index;
    if (ids.has(id) || orders.has(order)) return false;
    ids.add(id);
    orders.add(order);
    return true;
  });
};

module.exports = {
  blockTypes,
  validateBlockContent,
  validateContentBlocks
};
