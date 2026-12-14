const test = require('node:test');
const assert = require('node:assert/strict');
const { validateContentBlocks } = require('../utils/courseContentBlocks');
const { safeFileName, sniffFileType } = require('../services/courseMediaStorage');

test('allows rich draft text nodes without restricting their mark formats', () => {
  const blocks = [{
    order: 0,
    version: 1,
    type: 'text',
    content: {
      document: {
        type: 'doc',
        content: [{
          type: 'paragraph',
          content: [{
            type: 'text',
            text: 'Learn safely',
            marks: [{ type: 'link', attrs: { href: 'https://example.org/lesson' } }]
          }]
        }]
      }
    }
  }];

  assert.equal(validateContentBlocks(blocks), true);
  blocks[0].content.document.content[0].content[0].marks[0].attrs.href = 'javascript:alert(1)';
  assert.equal(validateContentBlocks(blocks), true);
});

test('accepts rich draft text with extended headings and formatting nodes', () => {
  const blocks = [{
    order: 0,
    version: 1,
    type: 'text',
    content: {
      document: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 6 },
            content: [{ type: 'text', text: 'Detailed section' }]
          },
          {
            type: 'paragraph',
            content: [{
              type: 'text',
              text: 'Formatted content',
              marks: [{ type: 'textStyle', attrs: { color: '#315f42' } }]
            }]
          },
          {
            type: 'customContentNode',
            content: [{ type: 'text', text: 'Draft content' }]
          }
        ]
      }
    }
  }];

  assert.equal(validateContentBlocks(blocks), true);
});

test('validates assessment question identifiers, prompts, options, and answer keys', () => {
  const questionId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const assessment = [{
    order: 0,
    version: 1,
    type: 'assessment',
    content: {
      kind: 'quiz',
      questions: [{
        id: questionId,
        prompt: 'Which option is correct?',
        type: 'multiple_choice',
        options: ['A', 'B'],
        correctAnswer: 'B'
      }]
    }
  }];

  assert.equal(validateContentBlocks(assessment), true);
  assessment[0].content.questions[0].correctAnswer = 'C';
  assert.equal(validateContentBlocks(assessment), false);
  assessment[0].content.questions[0].correctAnswer = 'B';
  assessment[0].content.questions.push({ ...assessment[0].content.questions[0] });
  assert.equal(validateContentBlocks(assessment), false);
});

test('accepts supported document, image, and video metadata only', () => {
  assert.equal(validateContentBlocks([{
    order: 0,
    version: 1,
    type: 'document',
    content: {
      title: 'Workbook',
      assetKey: 'course-media/org/course/assets/workbook.pdf',
      fileName: 'workbook.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1200
    }
  }]), true);
  assert.equal(validateContentBlocks([{
    order: 0,
    version: 1,
    type: 'video',
    content: { assetKey: 'course-media/org/course/assets/video.exe', mimeType: 'application/x-msdownload' }
  }]), false);
});

test('sanitizes filenames and checks common media file signatures', () => {
  assert.equal(safeFileName('../../My course.pdf'), 'My_course.pdf');
  assert.equal(sniffFileType(Buffer.from('%PDF-1.7'), 'application/pdf'), true);
  assert.equal(sniffFileType(Buffer.from('not a pdf'), 'application/pdf'), false);
  assert.equal(
    sniffFileType(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), 'video/webm'),
    true
  );
});
