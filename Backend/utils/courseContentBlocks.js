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

const allowedTextNodes = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'hardBreak',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'table',
  'tableRow',
  'tableHeader',
  'tableCell'
]);
const allowedTextMarks = new Set(['bold', 'italic', 'underline', 'strike', 'code', 'highlight', 'link']);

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

const validateTextNode = (node, depth, state) => {
  if (!isRecord(node) || depth > 30 || !allowedTextNodes.has(node.type)) return false;
  state.count += 1;
  if (state.count > 10000) return false;

  if (node.type === 'text' && (typeof node.text !== 'string' || node.text.length > 20000)) {
    return false;
  }
  if (node.content !== undefined && (
    !Array.isArray(node.content)
    || !node.content.every((child) => validateTextNode(child, depth + 1, state))
  )) {
    return false;
  }
  if (node.marks !== undefined && (
    !Array.isArray(node.marks)
    || node.marks.some((mark) => (
      !isRecord(mark)
      || !allowedTextMarks.has(mark.type)
      || (
        mark.type === 'link'
        && (!isRecord(mark.attrs) || !isSafeHttpsUrl(mark.attrs.href))
      )
    ))
  )) {
    return false;
  }
  if (node.type === 'heading' && ![1, 2, 3].includes(node.attrs?.level)) return false;
  if (node.type === 'codeBlock' && node.attrs?.language !== undefined && !isOptionalString(node.attrs.language, 40)) {
    return false;
  }
  if (['tableCell', 'tableHeader'].includes(node.type)) {
    const colspan = node.attrs?.colspan;
    const rowspan = node.attrs?.rowspan;
    if (
      (colspan !== undefined && (!Number.isInteger(colspan) || colspan < 1 || colspan > 20))
      || (rowspan !== undefined && (!Number.isInteger(rowspan) || rowspan < 1 || rowspan > 20))
    ) return false;
  }
  return true;
};

const validateAssessment = (assessment) => {
  if (!isRecord(assessment)) return false;
  if (assessment.kind !== undefined && !['quiz', 'assignment'].includes(assessment.kind)) return false;
  if (!isOptionalString(assessment.title, 160)) return false;
  if (!isOptionalString(assessment.instructions, 20000)) return false;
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
      || !['multiple_choice', 'true_false', 'short_answer', 'practical_assignment'].includes(question.type)
    ) return false;
    if (question.options !== undefined && (
      !Array.isArray(question.options)
      || question.options.length > 100
      || question.options.some((option) => typeof option !== 'string' || !option.trim() || option.length > 1000)
    )) return false;
    if (!isOptionalString(question.correctAnswer, 1000)) return false;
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
      const state = { count: 0 };
      return content.document.content.every((node) => validateTextNode(node, 1, state));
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
