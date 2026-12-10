import { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import PublishedCourseCard from '../../components/common/PublishedCourseCard';
import { getAllCourses, addCourseComment } from '../../services/courseService';
import { getMyApplications } from '../../services/applicationService';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../../utils/constants';
import {
  COURSE_LEVEL_OPTIONS,
  filterCourses,
  sortCourses
} from '../../utils/courseDiscovery';
import '../../components/learner/learnerWorkspace.css';

const initialFilters = {
  search: '',
  category: '',
  level: '',
  rating: 'all',
  deliveryMode: ''
};

const Courses = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [appliedCourseIds, setAppliedCourseIds] = useState(new Set());
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentOpen, setCommentOpen] = useState({});
  const [commentingCourseId, setCommentingCourseId] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [sortBy, setSortBy] = useState('recent');
  const [page, setPage] = useState(1);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.search) params.search = filters.search;
      if (filters.category) params.category = filters.category;
      if (filters.deliveryMode) params.deliveryMode = filters.deliveryMode;

      const [coursesRes, appsRes] = await Promise.all([
        getAllCourses(params),
        getMyApplications()
      ]);
      setCourses(coursesRes.data || []);
      setAppliedCourseIds(new Set((appsRes.data || []).map((application) => (
        application.course?._id
      )).filter(Boolean)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters.search, filters.category, filters.deliveryMode]);

  useEffect(() => {
    void Promise.resolve().then(fetchCourses);
  }, [fetchCourses]);

  const handleFilter = (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const updateEngagement = (courseId, updater) => {
    setCourses((current) => current.map((course) => {
      if (course._id !== courseId) return course;
      const engagement = course.engagement || { commentsCount: 0, recentComments: [] };
      return { ...course, engagement: updater(engagement) };
    }));
  };

  const handleSubmitComment = async (courseId) => {
    const text = (commentDrafts[courseId] || '').trim();
    if (!text) return;
    setCommentingCourseId(courseId);
    try {
      const response = await addCourseComment(courseId, text);
      const payload = response.data;
      updateEngagement(courseId, (current) => ({
        ...current,
        commentsCount: payload.commentsCount,
        recentComments: [payload.comment, ...(current.recentComments || [])].slice(0, 3)
      }));
      setCommentDrafts((current) => ({ ...current, [courseId]: '' }));
      setCommentOpen((current) => ({ ...current, [courseId]: true }));
    } catch (err) {
      console.error(err);
    } finally {
      setCommentingCourseId('');
    }
  };

  const matchingCourses = filterCourses(courses, filters);
  const sortedCourses = sortCourses(matchingCourses, sortBy);
  const pageSize = 12;
  const pageCount = Math.max(1, Math.ceil(sortedCourses.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedCourses = sortedCourses.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="fh-page">
      <Navbar />
      <main className="fh-container course-marketplace">
        <header className="course-marketplace-heading">
          <div>
            <p className="public-page__eyebrow">Learning opportunities</p>
            <h1>Explore Courses</h1>
            <p>Discover active courses and learning opportunities from organisations.</p>
          </div>
          <p className="course-marketplace-heading__note">
            Ratings are shown only when learner review data is available.
          </p>
        </header>

        <section className="published-course-controls" aria-label="Course discovery filters">
          <label className="published-course-controls__search">
            Search courses
            <input
              type="search"
              name="search"
              placeholder="Search courses or organisations"
              value={filters.search}
              onChange={handleFilter}
            />
          </label>
          <label>
            Category
            <select name="category" value={filters.category} onChange={handleFilter}>
              <option value="">All categories</option>
              {COURSE_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Course level
            <select name="level" value={filters.level} onChange={handleFilter}>
              <option value="">All levels</option>
              {COURSE_LEVEL_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select name="rating" value={filters.rating} onChange={handleFilter}>
              <option value="all">All ratings</option>
              <option value="4">4.0+ stars</option>
              <option value="3">3.0+ stars</option>
              <option value="unrated">Not yet rated</option>
            </select>
          </label>
          <label>
            Delivery
            <select name="deliveryMode" value={filters.deliveryMode} onChange={handleFilter}>
              <option value="">Any format</option>
              {DELIVERY_MODES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPage(1); }}>
              <option value="popular">Most Popular</option>
              <option value="highestRated">Highest Rated</option>
              <option value="recent">Recently Published</option>
              <option value="az">A–Z</option>
            </select>
          </label>
          <button
            type="button"
            className="published-course-controls__clear"
            onClick={() => { setFilters(initialFilters); setSortBy('recent'); setPage(1); }}
          >
            Clear filters
          </button>
        </section>

        <p className="published-course-count" role="status">
          {sortedCourses.length} course{sortedCourses.length === 1 ? '' : 's'} found
        </p>

        {loading ? <Loader /> : pagedCourses.length === 0 ? (
          <div className="fh-empty">
            {courses.length === 0 ? 'No active courses are available right now.' : 'No courses match these filters.'}
          </div>
        ) : (
          <section className="published-course-grid" aria-label="Available courses">
            {pagedCourses.map((course, index) => {
              const isDeadlinePassed = new Date() > new Date(course.applicationDeadline);
              const isFull = course.filledSlots >= course.totalSlots;
              const alreadyApplied = appliedCourseIds.has(course._id);
              const status = alreadyApplied ? 'Applied' : isFull ? 'Full' : isDeadlinePassed ? 'Closed' : 'Open';
              const engagement = course.engagement || { commentsCount: 0, recentComments: [] };

              return (
                <PublishedCourseCard
                  course={course}
                  eagerImage={index < 4}
                  key={course._id}
                  status={status}
                  expanded={Boolean(commentOpen[course._id])}
                  to={`/courses/${course._id}`}
                >
                  <button
                    type="button"
                    aria-expanded={Boolean(commentOpen[course._id])}
                    onClick={() => setCommentOpen((current) => ({
                      ...current,
                      [course._id]: !current[course._id]
                    }))}
                  >
                    Comments ({engagement.commentsCount})
                  </button>
                  {commentOpen[course._id] && (
                    <div className="published-course-card__comments">
                      <form onSubmit={(event) => { event.preventDefault(); void handleSubmitComment(course._id); }}>
                        <input
                          type="text"
                          aria-label={`Comment on ${course.title}`}
                          value={commentDrafts[course._id] || ''}
                          onChange={(event) => setCommentDrafts((current) => ({
                            ...current,
                            [course._id]: event.target.value
                          }))}
                          placeholder="Write a comment"
                        />
                        <button type="submit" disabled={commentingCourseId === course._id}>
                          Post
                        </button>
                      </form>
                      {(engagement.recentComments || []).length > 0 && (
                        <div className="published-course-card__comments-list">
                          {engagement.recentComments.map((comment) => (
                            <p className="published-course-card__comment" key={comment._id}>
                              <strong>{comment.user?.fullName || 'Learner'}</strong>
                              {comment.text}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </PublishedCourseCard>
              );
            })}
          </section>
        )}

        {pageCount > 1 && (
          <nav className="published-course-pagination" aria-label="Course catalogue pagination">
            <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>Page {currentPage} of {pageCount}</span>
            <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </nav>
        )}
      </main>
    </div>
  );
};

export default Courses;
