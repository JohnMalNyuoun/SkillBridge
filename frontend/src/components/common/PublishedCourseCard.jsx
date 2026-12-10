import { Link } from 'react-router-dom';
import { COURSE_CATEGORIES } from '../../utils/constants';
import { getCourseRating } from '../../utils/courseDiscovery';
import { resolveImageUrl } from '../../utils/imageUrl';
import './PublishedCourseCard.css';

const formatDuration = (duration) => (
  Number.isFinite(duration?.value) && duration.value > 0 && duration.unit
    ? `${duration.value} ${duration.unit}`
    : 'Duration not specified'
);

const formatLevel = (level) => (
  {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    all_levels: 'All levels'
  }[level] || 'Level not specified'
);

const CourseStars = ({ average }) => (
  <span className="published-course-rating__stars" aria-hidden="true">
    {Array.from({ length: 5 }, (_, index) => {
      const fill = Math.max(0, Math.min(1, average - index));
      return (
        <span
          className="published-course-rating__star"
          key={index}
          style={{ '--star-fill': `${fill * 100}%` }}
        >
          ★
        </span>
      );
    })}
  </span>
);

const PublishedCourseCard = ({
  course,
  to,
  status,
  eagerImage = false,
  expanded = false,
  children
}) => {
  const image = resolveImageUrl(course.coverImage);
  const category = COURSE_CATEGORIES.find((item) => item.value === course.category)?.label
    || course.category
    || 'Course';
  const instructor = course.instructorInformation?.name
    || course.organisation?.name
    || 'Instructor not specified';
  const rating = getCourseRating(course);

  return (
    <article className={`published-course-card${expanded ? ' published-course-card--expanded' : ''}`}>
      <Link className="published-course-card__cover" to={to} aria-label={`View ${course.title}`}>
        {image ? (
          <>
            <span className="published-course-card__cover-placeholder">Course cover</span>
            <img
              src={image}
              alt={`${course.title} course cover`}
              loading={eagerImage ? 'eager' : 'lazy'}
              decoding="async"
              onError={(event) => { event.currentTarget.style.display = 'none'; }}
            />
          </>
        ) : (
          <span className="published-course-card__cover-placeholder">Course cover</span>
        )}
      </Link>

      <div className="published-course-card__body">
        <h2 className="published-course-card__title">
          <Link to={to}>{course.title || 'Untitled course'}</Link>
        </h2>
        <p className="published-course-card__instructor" title={instructor}>{instructor}</p>

        <div
          className="published-course-rating"
          role="img"
          aria-label={rating
            ? `${rating.average.toFixed(1)} out of 5 from ${rating.reviewCount} reviews`
            : 'Not yet rated'}
        >
          {rating ? (
            <>
              <CourseStars average={rating.average} />
              <strong>{rating.average.toFixed(1)}</strong>
              <span>({rating.reviewCount} {rating.reviewCount === 1 ? 'review' : 'reviews'})</span>
            </>
          ) : (
            <span className="published-course-rating__empty">Not yet rated</span>
          )}
        </div>

        <p className="published-course-card__description">
          {course.description || 'Course details will be shared by the organisation.'}
        </p>

        <div className="published-course-card__metadata">
          <span>{category}</span>
          <span>{formatLevel(course.difficultyLevel)}</span>
          <span>{formatDuration(course.estimatedDuration)}</span>
        </div>

        {status && (
          <div className="published-course-card__bottom">
            <span className={`published-course-card__status published-course-card__status--${status.toLowerCase()}`}>
              {status}
            </span>
          </div>
        )}

        <div className="published-course-card__actions">
          {children && <div className="published-course-card__extra-actions">{children}</div>}
          <Link className="published-course-card__button" to={to}>View Course</Link>
        </div>
      </div>
    </article>
  );
};

export default PublishedCourseCard;
