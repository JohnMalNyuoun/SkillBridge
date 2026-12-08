import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { verifyCertificate } from '../services/certificateService';
import './publicPages.css';
import '../components/organisation/orgWorkspace.css';
import './organisation/organisationWorkspace.css';

const PublicCertificateVerification = () => {
  const { code } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    verifyCertificate(code)
      .then((response) => {
        if (active) setResult(response.data);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Certificate verification failed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <PublicSiteLayout>
      <main className="public-page public-page--narrow">
        <section className="certificate-verification" aria-live="polite">
          {loading ? (
            <p className="learning-empty">Verifying certificate…</p>
          ) : error ? (
            <>
              <span className="certificate-verification__status certificate-verification__status--invalid">Invalid or not found</span>
              <p>{error}</p>
            </>
          ) : result ? (
            <>
              <span className={`certificate-verification__status certificate-verification__status--${result.valid ? 'valid' : 'revoked'}`}>
                {result.valid ? 'Valid certificate' : 'Revoked certificate'}
              </span>
              <h1>{result.learnerName}</h1>
              <p>{result.courseTitle}</p>
              <p><strong>{result.organisationName}</strong></p>
              <dl className="public-detail-list">
                <div><dt>Certificate number</dt><dd>{result.certificateNumber}</dd></div>
                <div><dt>Issue date</dt><dd>{result.issueDate ? new Date(result.issueDate).toLocaleDateString() : '—'}</dd></div>
                <div><dt>Completion date</dt><dd>{result.completionDate ? new Date(result.completionDate).toLocaleDateString() : 'Not specified'}</dd></div>
              </dl>
              {result.status === 'revoked' && (
                <p className="learning-alert" role="alert">
                  Revoked on {result.revokedAt ? new Date(result.revokedAt).toLocaleDateString() : 'an unknown date'}.
                  {result.revocationReason ? ` Reason: ${result.revocationReason}` : ''}
                </p>
              )}
            </>
          ) : null}
        </section>
      </main>
    </PublicSiteLayout>
  );
};

export default PublicCertificateVerification;
