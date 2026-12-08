import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getOrgCourses } from '../../services/courseService';
import {
  getCertificateTemplates,
  getCertificateEligibility,
  getOrganisationCertificates,
  issueCertificate,
  batchIssueCertificates,
  revokeCertificate,
  downloadOrganisationCertificate
} from '../../services/certificateService';
import './organisationWorkspace.css';

const Certificates = () => {
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [metrics, setMetrics] = useState({ issued: 0, revoked: 0, total: 0 });
  const [tab, setTab] = useState('overview');
  const [courseId, setCourseId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [eligibility, setEligibility] = useState(null);
  const [selectedApplications, setSelectedApplications] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [courseResponse, templateResponse, certificateResponse] = await Promise.all([
        getOrgCourses(),
        getCertificateTemplates(),
        getOrganisationCertificates()
      ]);
      setCourses(courseResponse.data || []);
      setTemplates(templateResponse.data || []);
      setCertificates(certificateResponse.data.certificates || []);
      setMetrics(certificateResponse.data.metrics || { issued: 0, revoked: 0, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load certificate management.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  useEffect(() => {
    if (!courseId) {
      void Promise.resolve().then(() => {
        setEligibility(null);
        setSelectedApplications([]);
      });
      return;
    }
    getCertificateEligibility(courseId)
      .then((response) => setEligibility(response.data))
      .catch((err) => setError(err?.response?.data?.message || 'Unable to check certificate eligibility.'));
  }, [courseId]);

  const activeTemplates = useMemo(
    () => templates.filter((template) => template.status === 'active'),
    [templates]
  );

  const toggleApplication = (applicationId) => {
    setSelectedApplications((current) => (
      current.includes(applicationId)
        ? current.filter((id) => id !== applicationId)
        : [...current, applicationId]
    ));
  };

  const handleBatchIssue = async () => {
    if (!courseId || !templateId || selectedApplications.length === 0) {
      setError('Select a course, active template, and eligible learner.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await batchIssueCertificates({
        courseId,
        templateId,
        applicationIds: selectedApplications
      });
      setNotice(`${response.data.successes.length} certificate(s) issued; ${response.data.failures.length} unsuccessful.`);
      await load();
      setSelectedApplications([]);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to issue certificates.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueOne = async (applicationId) => {
    if (!courseId || !templateId) {
      setError('Select an active certificate template.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await issueCertificate({ courseId, applicationId, templateId });
      setNotice('Certificate issued.');
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to issue certificate.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (certificate) => {
    const reason = window.prompt('Enter the certificate revocation reason.');
    if (!reason?.trim()) return;
    setBusy(true);
    setError('');
    try {
      await revokeCertificate(certificate._id, reason.trim());
      setNotice('Certificate revoked.');
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to revoke certificate.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (certificate) => {
    setBusy(true);
    setError('');
    try {
      const blob = await downloadOrganisationCertificate(certificate._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${certificate.certificateNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to download certificate.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="fh-page">
      <Navbar />
      <header className="org-page-header">
        <div>
          <p className="org-eyebrow">Organisation certificates</p>
          <h1>Certificates</h1>
          <p>Design templates, verify learner eligibility, issue certificates, and manage revocations.</p>
        </div>
        <div className="org-page-header__actions">
          <Link className="org-primary-button" to="/org/certificates/designer">Open designer</Link>
        </div>
      </header>
      <main className="fh-container">
        {error && <p className="learning-alert" role="alert">{error}</p>}
        {notice && <p className="learning-preview-notice" role="status">{notice}</p>}

        <nav className="certificate-tabs" aria-label="Certificate sections">
          {[
            ['overview', 'Overview'],
            ['templates', 'Templates'],
            ['issue', 'Issue certificates'],
            ['history', 'Issuance history']
          ].map(([key, label]) => (
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <section className="org-stats-grid" aria-label="Certificate metrics">
            <article className="org-stat-card"><span className="org-stat-card__label">Issued</span><strong className="org-stat-card__value">{metrics.issued}</strong></article>
            <article className="org-stat-card"><span className="org-stat-card__label">Revoked</span><strong className="org-stat-card__value">{metrics.revoked}</strong></article>
            <article className="org-stat-card"><span className="org-stat-card__label">Total records</span><strong className="org-stat-card__value">{metrics.total}</strong></article>
            <article className="org-stat-card"><span className="org-stat-card__label">Active templates</span><strong className="org-stat-card__value">{activeTemplates.length}</strong></article>
          </section>
        )}

        {tab === 'templates' && (
          <section className="certificate-record-list">
            {templates.length === 0 ? (
              <div className="org-empty-state">
                <h2>No certificate templates</h2>
                <p>Create a professional template before issuing certificates.</p>
                <Link className="org-primary-button" to="/org/certificates/designer">Create template</Link>
              </div>
            ) : templates.map((template) => (
              <article className="org-record-card" key={template._id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <h2>{template.name}</h2>
                    <p>{template.status} · Version {template.version}</p>
                  </div>
                  <Link className="org-secondary-button" to={`/org/certificates/designer/${template._id}`}>Edit</Link>
                </div>
              </article>
            ))}
          </section>
        )}

        {tab === 'issue' && (
          <section>
            <div className="org-controls">
              <label>
                Course
                <select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                  <option value="">Select course</option>
                  {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
                </select>
              </label>
              <label>
                Active template
                <select value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                  <option value="">Select template</option>
                  {activeTemplates.map((template) => <option key={template._id} value={template._id}>{template.name}</option>)}
                </select>
              </label>
              <button type="button" className="org-primary-button" disabled={busy} onClick={handleBatchIssue}>
                {busy ? 'Issuing…' : 'Issue selected'}
              </button>
            </div>
            {eligibility && (
              <section className="certificate-record-list" aria-label="Certificate eligibility">
                {eligibility.learners.map((learner) => (
                  <article className="org-record-card" key={learner.applicationId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <h2>{learner.youth?.fullName || 'Learner unavailable'}</h2>
                        <p>{learner.eligible ? 'Eligible' : learner.reasons.join('; ')}</p>
                      </div>
                      {learner.eligible && (
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <label>
                            <input
                              type="checkbox"
                              checked={selectedApplications.includes(learner.applicationId)}
                              onChange={() => toggleApplication(learner.applicationId)}
                            />
                            {' '}Select
                          </label>
                          <button type="button" className="org-secondary-button" disabled={busy} onClick={() => handleIssueOne(learner.applicationId)}>
                            Issue
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </section>
            )}
          </section>
        )}

        {tab === 'history' && (
          <section className="certificate-record-list">
            {certificates.length === 0 ? (
              <div className="org-empty-state"><h2>No certificate records</h2><p>Issued and revoked certificates will appear here.</p></div>
            ) : certificates.map((certificate) => (
              <article className="org-record-card" key={certificate._id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <h2>{certificate.snapshot?.learnerName}</h2>
                    <p>{certificate.snapshot?.courseTitle} · {certificate.certificateNumber}</p>
                    <p>{certificate.status} · {new Date(certificate.issueDate).toLocaleDateString()}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {certificate.pdfFileId && (
                      <button type="button" className="org-secondary-button" disabled={busy} onClick={() => handleDownload(certificate)}>Download</button>
                    )}
                    {certificate.status === 'issued' && (
                      <button type="button" className="org-secondary-button" disabled={busy} onClick={() => handleRevoke(certificate)}>Revoke</button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default Certificates;
