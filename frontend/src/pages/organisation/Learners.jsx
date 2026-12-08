import { useEffect, useMemo, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getOrgApplications } from '../../services/applicationService';
import {
  OrgPageHeader,
  OrgStatCard,
  OrgStatusBadge,
  OrgFilters,
  OrgPagination,
  OrgEmptyState
} from '../../components/organisation/OrgComponents';
import '../../components/organisation/orgWorkspace.css';

const Learners = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [course, setCourse] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    getOrgApplications()
      .then((response) => {
        if (active) setApplications(response.data || []);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load learner applications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleApplications = useMemo(() => {
    const search = query.trim().toLowerCase();
    return applications.filter((application) => (
      (!status || application.status === status)
      && (!course || String(application.course?._id || application.course || '') === course)
      && (!search || [
        application.youth?.fullName,
        application.youth?.email,
        application.course?.title
      ].some((value) => value?.toLowerCase().includes(search)))
    ));
  }, [applications, course, query, status]);

  if (loading) return <Loader />;

  const accepted = applications.filter((application) => application.status === 'accepted');
  const completed = applications.filter((application) => application.completionStatus === 'completed');
  const courses = [...new Map(applications
    .filter((application) => application.course?._id)
    .map((application) => [application.course._id, application.course])).values()];
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visibleApplications.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedApplications = visibleApplications.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="fh-page">
      <Navbar />
      <OrgPageHeader
        eyebrow="Programme management"
        title="Learners"
        description="Learners and application records connected to this organisation."
      />
      <main className="fh-container">
        {error ? (
          <p className="learning-alert" role="alert">{error}</p>
        ) : (
          <>
            <section className="org-stats-grid" aria-label="Learner summary">
              <OrgStatCard label="Application records" value={applications.length} to="/org/applications" />
              <OrgStatCard label="Accepted learners" value={accepted.length} />
              <OrgStatCard label="Completion records" value={completed.length} to="/org/impact" />
              <OrgStatCard label="Matching records" value={visibleApplications.length} />
            </section>
            <OrgFilters>
              <label>
                Search learners
                <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Name, email or course" />
              </label>
              <label>
                Application status
                <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="under_review">Under review</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </label>
              <label>
                Course
                <select value={course} onChange={(event) => { setCourse(event.target.value); setPage(1); }}>
                  <option value="">All courses</option>
                  {courses.map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => { setQuery(''); setStatus(''); setCourse(''); setPage(1); }}>Clear</button>
            </OrgFilters>

            {pagedApplications.length === 0 ? (
              <OrgEmptyState
                title="No learner records found"
                description="Try changing the search or application filters."
                to="/org/applications"
                actionLabel="Open Applications"
              />
            ) : (
              <section className="org-record-list" aria-label="Learner application records">
                {pagedApplications.map((application) => (
                  <article className="org-record-card" key={application._id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <h2>{application.youth?.fullName || 'Learner'}</h2>
                        <p>{application.youth?.email || 'Email unavailable'}</p>
                        <p>{application.course?.title || 'Course unavailable'}</p>
                        {application.completionStatus && (
                          <p>Completion: {application.completionStatus.replace(/_/g, ' ')}</p>
                        )}
                      </div>
                      <OrgStatusBadge status={application.status} />
                    </div>
                  </article>
                ))}
              </section>
            )}
            <OrgPagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
          </>
        )}
      </main>
    </div>
  );
};

export default Learners;
