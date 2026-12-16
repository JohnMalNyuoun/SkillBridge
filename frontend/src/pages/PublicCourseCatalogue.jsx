import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import PublishedCourseCard from '../components/common/PublishedCourseCard';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { getPublicCourses } from '../services/courseService';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../utils/constants';
import {
  COURSE_LEVEL_OPTIONS,
  filterCourses
} from '../utils/courseDiscovery';
import { queryKeys } from '../lib/queryClient';
import './publicPages.css';

const initialFilters = {
  search: '',
  category: '',
  level: '',
  rating: 'all',
  deliveryMode: '',
  sortBy: 'recent'
};

const PublicCourseCatalogue = () => {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
    }, 350);
    return () => window.clearTimeout(timerId);
  }, [filters.search]);

  const queryParams = useMemo(() => ({
    search: debouncedSearch,
      category: filters.category,
      deliveryMode: filters.deliveryMode,
      difficultyLevel: filters.level,
      sortBy: filters.sortBy,
      page,
      limit: 12
  }), [debouncedSearch, filters, page]);
  const coursesQuery = useQuery({
    queryKey: queryKeys.public.courseCatalogue(queryParams),
    queryFn: ({ signal }) => getPublicCourses(queryParams, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000
  });
  const courses = coursesQuery.data?.data?.courses || [];
  const pagination = coursesQuery.data?.data?.pagination || {
    page,
    pageCount: 1,
    total: 0
  };
  const loading = coursesQuery.isPending;
  const error = coursesQuery.isError
    ? coursesQuery.error?.response?.data?.message || 'Unable to load the course catalogue.'
    : '';

  const visibleCourses = filterCourses(courses, { rating: filters.rating });
  const resultCount = filters.rating === 'all' || filters.rating === 'unrated'
    ? pagination.total
    : visibleCourses.length;

  const updateFilter = (name, value) => {
    setPage(1);
    setFilters((current) => ({ ...current, [name]: value }));
  };

  return (
    <PublicSiteLayout>
      <main className="public-page public-page--catalogue">
        <header className="course-marketplace-heading">
          <div>
            <p className="public-page__eyebrow">Learning opportunities</p>
            <h1>Explore Courses</h1>
            <p>Find practical learning opportunities from organisations in your community.</p>
          </div>
          <p className="course-marketplace-heading__note">
            Ratings are shown only when learner review data is available.
          </p>
        </header>

        <section className="course-marketplace-controls" aria-label="Filter published courses">
          <label className="course-marketplace-controls__search">
            Search courses
            <input
              type="search"
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
              placeholder="Search courses or organisations"
            />
          </label>
          <label>
            Category
            <select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>
              {COURSE_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Course level
            <select value={filters.level} onChange={(event) => updateFilter('level', event.target.value)}>
              <option value="">All levels</option>
              {COURSE_LEVEL_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select value={filters.rating} onChange={(event) => updateFilter('rating', event.target.value)}>
              <option value="all">All ratings</option>
              <option value="4">4.0+ stars</option>
              <option value="3">3.0+ stars</option>
              <option value="unrated">Not yet rated</option>
            </select>
          </label>
          <label>
            Delivery
            <select value={filters.deliveryMode} onChange={(event) => updateFilter('deliveryMode', event.target.value)}>
              <option value="">Any format</option>
              {DELIVERY_MODES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select value={filters.sortBy} onChange={(event) => updateFilter('sortBy', event.target.value)}>
              <option value="popular">Most Popular</option>
              <option value="highestRated">Highest Rated</option>
              <option value="recent">Recently Published</option>
              <option value="az">A–Z</option>
            </select>
          </label>
        </section>

        {!loading && !error && (
          <p className="course-marketplace-count" role="status">
            {resultCount} course{resultCount === 1 ? '' : 's'} found
          </p>
        )}

        {loading ? (
          <p className="public-page__state" role="status">Loading published courses…</p>
        ) : error ? (
          <p className="public-page__state" role="alert">{error}</p>
        ) : visibleCourses.length === 0 ? (
          <p className="public-page__state">
            No published courses match those filters.
          </p>
        ) : (
          <section className="published-course-grid" aria-label="Published course listings">
            {visibleCourses.map((course, index) => (
              <PublishedCourseCard
                course={course}
                eagerImage={index < 4}
                key={course._id}
                to={`/catalogue/${course._id}`}
              />
            ))}
          </section>
        )}

        {!loading && !error && pagination.total > 0 && (
          <nav className="public-pagination" aria-label="Course catalogue pagination">
            <button type="button" disabled={pagination.page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
              Previous
            </button>
            <span>Page {pagination.page} of {pagination.pageCount}</span>
            <button type="button" disabled={pagination.page >= pagination.pageCount} onClick={() => setPage((current) => current + 1)}>
              Next
            </button>
          </nav>
        )}

        <p className="public-page__footnote">
          Sign in with a youth account to submit an application and track its status.
        </p>
        <Link className="public-page__button" to="/login">Sign in</Link>
      </main>
    </PublicSiteLayout>
  );
};

export default PublicCourseCatalogue;
