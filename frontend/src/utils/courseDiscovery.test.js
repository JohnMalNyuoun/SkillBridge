import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterCourses,
  getCourseRating,
  matchesRatingFilter,
  sortCourses
} from './courseDiscovery.js';

const courses = [
  {
    title: 'Advanced Web Design',
    description: 'Build accessible websites.',
    category: 'technology',
    difficultyLevel: 'advanced',
    deliveryMode: 'online',
    filledSlots: 8,
    createdAt: '2026-03-01T00:00:00.000Z',
    engagement: { reactionsCount: 20 }
  },
  {
    title: 'Digital Basics',
    category: 'technology',
    difficultyLevel: 'beginner',
    deliveryMode: 'hybrid',
    filledSlots: 3,
    createdAt: '2026-04-01T00:00:00.000Z',
    reviewSummary: { average: 4.5, reviewCount: 2 }
  },
  {
    title: 'Business Skills',
    category: 'business',
    difficultyLevel: 'intermediate',
    deliveryMode: 'in_person',
    filledSlots: 0,
    createdAt: '2026-05-01T00:00:00.000Z',
    reviewSummary: { average: 5, reviewCount: 0 }
  }
];

test('only valid learner review summaries count as ratings', () => {
  assert.deepEqual(getCourseRating(courses[1]), { average: 4.5, reviewCount: 2 });
  assert.equal(getCourseRating(courses[0]), null);
  assert.equal(getCourseRating(courses[2]), null);
  assert.equal(matchesRatingFilter(courses[0], 'unrated'), true);
  assert.equal(matchesRatingFilter(courses[1], '4'), true);
  assert.equal(matchesRatingFilter(courses[1], '5'), false);
});

test('course discovery filters by search, category, level, format, and real rating', () => {
  assert.deepEqual(
    filterCourses(courses, {
      search: 'accessible',
      category: 'technology',
      level: 'advanced',
      deliveryMode: 'online',
      rating: 'unrated'
    }).map((course) => course.title),
    ['Advanced Web Design']
  );
  assert.deepEqual(
    filterCourses(courses, { rating: '4' }).map((course) => course.title),
    ['Digital Basics']
  );
});

test('course sorting uses filled slots, rating, publication date, and title', () => {
  assert.deepEqual(sortCourses(courses, 'popular').map((course) => course.title), [
    'Advanced Web Design',
    'Digital Basics',
    'Business Skills'
  ]);
  assert.deepEqual(sortCourses(courses, 'highestRated').map((course) => course.title), [
    'Digital Basics',
    'Business Skills',
    'Advanced Web Design'
  ]);
  assert.deepEqual(sortCourses(courses, 'recent').map((course) => course.title), [
    'Business Skills',
    'Digital Basics',
    'Advanced Web Design'
  ]);
  assert.deepEqual(sortCourses(courses, 'az').map((course) => course.title), [
    'Advanced Web Design',
    'Business Skills',
    'Digital Basics'
  ]);
});
