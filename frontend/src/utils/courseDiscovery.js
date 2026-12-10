export const COURSE_LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'all_levels', label: 'All levels' }
];

export const getCourseRating = (course) => {
  const average = course?.reviewSummary?.average;
  const reviewCount = course?.reviewSummary?.reviewCount;
  if (
    !Number.isFinite(average)
    || average < 0
    || average > 5
    || !Number.isInteger(reviewCount)
    || reviewCount < 1
  ) {
    return null;
  }
  return { average, reviewCount };
};

export const matchesRatingFilter = (course, ratingFilter) => {
  if (!ratingFilter || ratingFilter === 'all') return true;
  const rating = getCourseRating(course);
  if (ratingFilter === 'unrated') return !rating;
  return Boolean(rating && rating.average >= Number(ratingFilter));
};

const publishedAt = (course) => new Date(course.createdAt || 0).getTime() || 0;
const filledSlotCount = (course) => Number.isFinite(course.filledSlots) ? course.filledSlots : 0;

export const sortCourses = (courses, sortBy = 'recent') => [...courses].sort((left, right) => {
  if (sortBy === 'popular') {
    return filledSlotCount(right) - filledSlotCount(left) || publishedAt(right) - publishedAt(left);
  }
  if (sortBy === 'highestRated') {
    const leftRating = getCourseRating(left);
    const rightRating = getCourseRating(right);
    if (leftRating && rightRating && leftRating.average !== rightRating.average) {
      return rightRating.average - leftRating.average;
    }
    if (Boolean(leftRating) !== Boolean(rightRating)) return leftRating ? -1 : 1;
    return publishedAt(right) - publishedAt(left);
  }
  if (sortBy === 'az') return (left.title || '').localeCompare(right.title || '');
  return publishedAt(right) - publishedAt(left);
});

export const filterCourses = (courses, filters = {}) => {
  const search = (filters.search || '').trim().toLowerCase();
  return courses.filter((course) => {
    const searchableText = [
      course.title,
      course.description,
      course.location,
      course.organisation?.name,
      course.instructorInformation?.name
    ].filter(Boolean).join(' ').toLowerCase();

    return (
      (!search || searchableText.includes(search))
      && (!filters.category || course.category === filters.category)
      && (!filters.deliveryMode || course.deliveryMode === filters.deliveryMode)
      && (!filters.level || course.difficultyLevel === filters.level)
      && matchesRatingFilter(course, filters.rating)
    );
  });
};
