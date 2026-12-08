import { useEffect, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getYouthCertificates, downloadYouthCertificate } from '../../services/certificateService';
import './learningWorkspace.css';

const LearnerCertificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;
    getYouthCertificates()
      .then((response) => {
        if (active) setCertificates(response.data || []);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load certificates.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async (certificate) => {
    setBusyId(certificate._id);
    setError('');
    try {
      const blob = await downloadYouthCertificate(certificate._id);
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
      setBusyId('');
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Learner dashboard</p>
          <h1>My Certificates</h1>
          <p>View and download certificates issued to your account.</p>
        </header>
        {error && <div className="learning-alert" role="alert">{error}</div>}
        {certificates.length === 0 ? (
          <section className="learning-panel">
            <p className="learning-empty">No certificates have been issued to this account.</p>
          </section>
        ) : (
          <section className="certificate-record-list">
            {certificates.map((certificate) => (
              <article className="learning-panel" key={certificate._id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <h2>{certificate.snapshot?.courseTitle || certificate.course?.title}</h2>
                    <p>{certificate.snapshot?.organisationName || certificate.organisation?.name}</p>
                    <p className="learning-muted">{certificate.certificateNumber}</p>
                    <p className="learning-muted">Issued {new Date(certificate.issueDate).toLocaleDateString()}</p>
                    {certificate.status === 'revoked' && <p className="learning-alert">This certificate has been revoked.</p>}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="learning-button"
                      disabled={busyId === certificate._id || certificate.status !== 'issued'}
                      onClick={() => handleDownload(certificate)}
                    >
                      {busyId === certificate._id ? 'Preparing…' : 'Download PDF'}
                    </button>
                    <button
                      type="button"
                      className="learning-button learning-button--secondary"
                      onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/verify-certificate/${certificate.verificationCode}`)}
                    >
                      Copy verification link
                    </button>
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

export default LearnerCertificates;
