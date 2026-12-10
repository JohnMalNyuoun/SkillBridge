const test = require('node:test');
const assert = require('node:assert/strict');
const { learnerSafeContentBlocks } = require('../controllers/youth/courses');

test('learner classroom content excludes assessment answer keys', () => {
  const blocks = learnerSafeContentBlocks([{
    id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    type: 'assessment',
    content: {
      kind: 'quiz',
      questions: [{
        id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
        prompt: 'Choose the answer.',
        type: 'multiple_choice',
        options: ['A', 'B'],
        correctAnswer: 'B'
      }]
    }
  }]);

  assert.equal(blocks[0].content.questions[0].prompt, 'Choose the answer.');
  assert.equal(blocks[0].content.questions[0].correctAnswer, undefined);
  assert.deepEqual(blocks[0].content.questions[0].options, ['A', 'B']);
});
