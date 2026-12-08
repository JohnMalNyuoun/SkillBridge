import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import skillBridgeLogo from '../../assets/skillbridge logo.jpg';
import {
  createCertificateTemplate,
  updateCertificateTemplate,
  duplicateCertificateTemplate,
  archiveCertificateTemplate,
  getCertificateTemplates,
  uploadCertificateTemplateImage
} from '../../services/certificateService';
import './organisationWorkspace.css';

const defaultDesign = {
  orientation: 'landscape',
  pageSize: 'A4',
  margin: 36,
  backgroundColor: '#FFFFFF',
  primaryColor: '#173B67',
  secondaryColor: '#246BCE',
  accentColor: '#D5A94F',
  headingColor: '#173B67',
  bodyColor: '#172B4D',
  recipientNameColor: '#173B67',
  organisationNameColor: '#173B67',
  borderColor: '#D5A94F',
  borderThickness: 3,
  borderStyle: 'solid',
  cornerDecoration: 'lines',
  organisationLogoAlign: 'left',
  organisationLogoSize: 52,
  organisationLogoUrl: null,
  backgroundImageUrl: null,
  signatureImageOneUrl: null,
  signatureImageTwoUrl: null,
  skillBridgeLogoAlign: 'right',
  skillBridgeLogoSize: 44,
  heading: 'Certificate of Completion',
  subtitle: 'This certificate is proudly presented to',
  recipientNameLabel: '{learner_name}',
  achievementStatement: 'For successfully completing {course_title}.',
  organisationNameLabel: '{organisation_name}',
  signatureLabelOne: 'Authorised Signatory',
  signatureLabelTwo: 'Organisation Representative',
  footerText: 'Verify this certificate using the QR code.',
  headingFontSize: 28,
  bodyFontSize: 13,
  recipientNameFontSize: 24,
  headingFontFamily: 'Helvetica-Bold',
  bodyFontFamily: 'Helvetica',
  recipientNameFontFamily: 'Helvetica-Bold'
};

const colorPresets = [
  {
    name: 'Classic',
    colors: {
      backgroundColor: '#FFFFFF',
      primaryColor: '#173B67',
      secondaryColor: '#246BCE',
      accentColor: '#D5A94F',
      headingColor: '#173B67',
      bodyColor: '#172B4D',
      recipientNameColor: '#173B67',
      organisationNameColor: '#173B67',
      borderColor: '#D5A94F'
    }
  },
  {
    name: 'Forest',
    colors: {
      backgroundColor: '#FFFFFF',
      primaryColor: '#174C3C',
      secondaryColor: '#347A62',
      accentColor: '#A8C6AE',
      headingColor: '#174C3C',
      bodyColor: '#263F35',
      recipientNameColor: '#174C3C',
      organisationNameColor: '#347A62',
      borderColor: '#A8C6AE'
    }
  },
  {
    name: 'Slate',
    colors: {
      backgroundColor: '#F8FAFC',
      primaryColor: '#334155',
      secondaryColor: '#64748B',
      accentColor: '#CBD5E1',
      headingColor: '#1E293B',
      bodyColor: '#334155',
      recipientNameColor: '#1E293B',
      organisationNameColor: '#475569',
      borderColor: '#94A3B8'
    }
  }
];

const A4_PAGE = {
  width: 841.89,
  height: 595.28,
  cssScale: 96 / 72
};

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 3;

const CertificateDesigner = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(Boolean(id));
  const [template, setTemplate] = useState(null);
  const [name, setName] = useState('Professional Certificate');
  const [status, setStatus] = useState('draft');
  const [design, setDesign] = useState(defaultDesign);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fitMode, setFitMode] = useState('screen');
  const [zoom, setZoom] = useState(1);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [mainHeight, setMainHeight] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const editorRef = useRef(null);
  const editorHeaderRef = useRef(null);
  const editorMainRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    if (!id) {
      void Promise.resolve().then(() => setLoading(false));
      return;
    }
    getCertificateTemplates()
      .then((response) => {
        const found = (response.data || []).find((item) => item._id === id);
        if (!found) throw new Error('Certificate template not found');
        setTemplate(found);
        setName(found.name);
        setStatus(found.status);
        setDesign({ ...defaultDesign, ...(found.design || {}) });
      })
      .catch((err) => setError(err?.response?.data?.message || err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useLayoutEffect(() => {
    const measureWorkspace = () => {
      const stage = stageRef.current;
      const main = editorMainRef.current;
      const editor = editorRef.current;
      if (!stage || !main || !editor) return;

      const stageWidth = stage.clientWidth;
      const stageHeight = stage.clientHeight;
      setStageSize((current) => (
        Math.abs(current.width - stageWidth) < 1 && Math.abs(current.height - stageHeight) < 1
          ? current
          : { width: stageWidth, height: stageHeight }
      ));

      const editorRect = editor.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      const mobileNavigation = document.querySelector('.fh-mobile-bottom-nav');
      const hasVisibleMobileNavigation = mobileNavigation
        && window.getComputedStyle(mobileNavigation).display !== 'none';
      const availableBottom = document.fullscreenElement === editor
        ? editorRect.bottom
        : hasVisibleMobileNavigation
          ? mobileNavigation.getBoundingClientRect().top
          : window.innerHeight;
      const nextHeight = Math.max(360, availableBottom - mainRect.top);
      setMainHeight((current) => (
        Math.abs(current - nextHeight) < 1 ? current : nextHeight
      ));
    };

    const stage = stageRef.current;
    const main = editorMainRef.current;
    const header = editorHeaderRef.current;
    if (!stage || !main) return undefined;

    const observer = new ResizeObserver(measureWorkspace);
    observer.observe(stage);
    observer.observe(main);
    if (header) observer.observe(header);
    const handleFullscreenChange = () => {
      const fullscreen = document.fullscreenElement === editorRef.current;
      setIsFullscreen(fullscreen);
      if (fullscreen) setFitMode('screen');
      measureWorkspace();
    };
    window.addEventListener('resize', measureWorkspace);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    measureWorkspace();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureWorkspace);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [loading]);

  const setField = (field, value) => {
    setDesign((current) => ({ ...current, [field]: value }));
  };

  const setColorField = (field, value) => {
    setDesign((current) => ({
      ...current,
      [field]: value,
      ...(field === 'primaryColor'
        ? { headingColor: value, recipientNameColor: value, organisationNameColor: value }
        : {})
    }));
  };

  const handleSave = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payload = { name, status, design };
      const response = template
        ? await updateCertificateTemplate(template._id, payload)
        : await createCertificateTemplate(payload);
      setTemplate(response.data);
      setStatus(response.data.status);
      setNotice(template ? 'Template updated.' : 'Template draft saved.');
      if (!template) navigate(`/org/certificates/designer/${response.data._id}`, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to save certificate template.');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async () => {
    if (!template) return;
    setBusy(true);
    try {
      const response = await duplicateCertificateTemplate(template._id);
      navigate(`/org/certificates/designer/${response.data._id}`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to duplicate template.');
    } finally {
      setBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!template || !window.confirm('Archive this certificate template?')) return;
    setBusy(true);
    try {
      await archiveCertificateTemplate(template._id);
      setStatus('archived');
      setNotice('Template archived.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to archive template.');
    } finally {
      setBusy(false);
    }
  };

  const handleImageUpload = async (event, kind) => {
    const file = event.target.files?.[0];
    if (!file || !template) return;
    setBusy(true);
    setError('');
    try {
      const response = await uploadCertificateTemplateImage(template._id, kind, file);
      setDesign(response.data.template.design);
      setTemplate(response.data.template);
      setNotice(`${kind === 'background' ? 'Background' : 'Organisation logo'} updated.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to upload template image.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  if (loading) return <Loader />;

  const landscape = design.orientation !== 'portrait';
  const pageDimensions = landscape
    ? {
        widthPoints: A4_PAGE.width,
        heightPoints: A4_PAGE.height,
        width: A4_PAGE.width * A4_PAGE.cssScale,
        height: A4_PAGE.height * A4_PAGE.cssScale
      }
    : {
        widthPoints: A4_PAGE.height,
        heightPoints: A4_PAGE.width,
        width: A4_PAGE.height * A4_PAGE.cssScale,
        height: A4_PAGE.width * A4_PAGE.cssScale
      };
  const fitScale = (fitHeight) => {
    if (!stageSize.width || !stageSize.height) return 0.6;
    const availableWidth = Math.max(1, stageSize.width - 48);
    const availableHeight = Math.max(1, stageSize.height - 48);
    const widthScale = availableWidth / pageDimensions.width;
    const heightScale = fitHeight
      ? availableHeight / pageDimensions.height
      : Number.POSITIVE_INFINITY;
    return Math.max(0.1, Math.min(ZOOM_MAX, widthScale, heightScale));
  };
  const effectiveZoom = fitMode === 'screen'
    ? fitScale(true)
    : fitMode === 'width'
      ? fitScale(false)
      : fitMode === 'actual'
        ? 1
        : zoom;
  const scaleLength = (points) => `${points * A4_PAGE.cssScale * effectiveZoom}px`;
  const pointPercent = (points, total) => `${(points / total) * 100}%`;
  const changeZoom = (change) => {
    const nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, effectiveZoom + change));
    setZoom(Math.round(nextZoom * 100) / 100);
    setFitMode('custom');
  };
  const handleFullscreen = async () => {
    setError('');
    if (document.fullscreenElement === editorRef.current) {
      try {
        await document.exitFullscreen();
      } catch (err) {
        setError(err?.message || 'Unable to exit full-screen editing.');
      }
      return;
    }
    if (!editorRef.current?.requestFullscreen) {
      setError('Full-screen editing is not supported by this browser.');
      return;
    }
    try {
      await editorRef.current.requestFullscreen();
      setFitMode('screen');
    } catch (err) {
      setError(err?.message || 'Unable to enter full-screen editing.');
    }
  };
  const canvasStyle = {
    backgroundColor: design.backgroundColor,
    backgroundImage: design.backgroundImageUrl ? `url(${design.backgroundImageUrl})` : undefined,
    backgroundSize: '100% 100%',
    backgroundPosition: 'center',
    borderWidth: `${(Number(design.borderThickness) || 3) * A4_PAGE.cssScale * effectiveZoom}px`,
    borderStyle: 'solid',
    borderColor: design.borderColor,
    width: `${pageDimensions.width * effectiveZoom}px`,
    height: `${pageDimensions.height * effectiveZoom}px`
  };
  const margin = Math.min(54, Math.max(24, Number(design.margin) || 36));
  const headingY = margin + (landscape ? 70 : 105);
  const subtitleY = headingY + 44;
  const recipientY = subtitleY + 38;
  const achievementY = recipientY + 44;
  const organisationY = achievementY + 54;
  const signatureY = pageDimensions.heightPoints - margin - 112;
  const textBox = (y, sideMargin = 20, widthInset = 40, height = 30) => ({
    top: pointPercent(y, pageDimensions.heightPoints),
    left: pointPercent(margin + sideMargin, pageDimensions.widthPoints),
    width: pointPercent(pageDimensions.widthPoints - 2 * margin - widthInset, pageDimensions.widthPoints),
    height: scaleLength(height)
  });
  const logoTop = pointPercent(margin + 12, pageDimensions.heightPoints);
  const logoPosition = (align, size) => ({
    left: align === 'left' ? pointPercent(margin, pageDimensions.widthPoints)
      : align === 'right' ? `calc(100% - ${pointPercent(margin, pageDimensions.widthPoints)} - ${scaledSize(size)})`
        : '50%',
    transform: align === 'center' ? 'translateX(-50%)' : undefined,
    top: logoTop
  });

  const renderTextField = (label, field, type = 'text') => (
    <label className={type === 'textarea' ? 'certificate-form-grid__wide' : undefined}>
      {label}
      {type === 'textarea'
        ? <textarea rows={3} value={design[field] || ''} onChange={(event) => setField(field, event.target.value)} />
        : <input type="text" value={design[field] || ''} onChange={(event) => setField(field, event.target.value)} />}
    </label>
  );

  const renderCanvasField = (field, className, label, options = {}) => {
    const rawValue = design[field] ?? '';
    const displayValue = (options.previewValue ?? rawValue)
      .replaceAll('{learner_name}', 'Learner Name')
      .replaceAll('{course_title}', 'Course Title')
      .replaceAll('{organisation_name}', 'Organisation Name')
      .replaceAll('{completion_date}', 'Completion Date')
      .replaceAll('{issue_date}', 'Issue Date')
      .replaceAll('{certificate_number}', 'SB-2026-EXAMPLE')
      .replaceAll('{instructor_name}', 'Course Instructor')
      .replaceAll('{course_duration}', 'Course Duration');
    const fontSize = Number(options.fontSize) || 13;
    const style = {
      color: options.color || design.bodyColor,
      fontSize: scaleLength(fontSize),
      fontWeight: options.fontWeight || 400,
      ...(options.position || {})
    };
    const handleChange = (event) => {
      setField(field, event.target.value
        .replaceAll('Learner Name', '{learner_name}')
        .replaceAll('Course Title', '{course_title}')
        .replaceAll('Organisation Name', '{organisation_name}')
        .replaceAll('Completion Date', '{completion_date}')
        .replaceAll('Issue Date', '{issue_date}')
        .replaceAll('SB-2026-EXAMPLE', '{certificate_number}')
        .replaceAll('Course Instructor', '{instructor_name}')
        .replaceAll('Course Duration', '{course_duration}'));
    };

    return options.multiline
      ? <textarea className={`certificate-canvas__editable ${className}`} aria-label={label} rows={2} value={displayValue} onChange={handleChange} style={style} />
      : <input className={`certificate-canvas__editable ${className}`} aria-label={label} value={displayValue} onChange={handleChange} style={style} />;
  };

  const logoSize = Number(design.organisationLogoSize) || 52;
  const skillBridgeLogoSize = Number(design.skillBridgeLogoSize) || 44;
  const scaledSize = (size) => scaleLength(size);

  return (
    <div className="fh-page certificate-designer-page" ref={editorRef}>
      <Navbar />
      <header className="certificate-editor-header" ref={editorHeaderRef}>
        <div>
          <p className="org-eyebrow">Certificate designer</p>
          <h1>{name}</h1>
          <p>Adjust your design and preview the complete A4 certificate. SkillBridge branding is protected.</p>
        </div>
        <div className="certificate-editor-header__actions">
          {template && <button type="button" className="org-secondary-button" onClick={handleDuplicate} disabled={busy}>Duplicate</button>}
          {template && <button type="button" className="org-secondary-button" onClick={handleArchive} disabled={busy}>Archive</button>}
          <button type="button" className="org-primary-button" onClick={handleSave} disabled={busy}>{busy ? 'Saving…' : 'Save template'}</button>
        </div>
      </header>
      <main
        className="certificate-editor-main"
        ref={editorMainRef}
        style={mainHeight ? { height: `${mainHeight}px` } : undefined}
      >
        {(error || notice) && (
          <div className="certificate-editor-messages">
            {error && <p className="learning-alert" role="alert">{error}</p>}
            {notice && <p className="learning-preview-notice" role="status">{notice}</p>}
          </div>
        )}
        <div className="certificate-designer">

          <section className="certificate-canvas-shell">
            <div className="certificate-canvas-shell__heading">
              <strong>{design.orientation === 'portrait' ? 'A4 portrait' : 'A4 landscape'} · live preview</strong>
              <span>View zoom does not change the saved design or PDF dimensions.</span>
            </div>
            <div className="certificate-editor-toolbar" role="toolbar" aria-label="Certificate view controls">
              <div className="certificate-editor-toolbar__zoom">
                <button type="button" aria-label="Zoom out" onClick={() => changeZoom(-0.1)} disabled={effectiveZoom <= ZOOM_MIN}>−</button>
                <output aria-live="polite">{Math.round(effectiveZoom * 100)}%</output>
                <button type="button" aria-label="Zoom in" onClick={() => changeZoom(0.1)} disabled={effectiveZoom >= ZOOM_MAX}>+</button>
                <span className="certificate-editor-toolbar__divider" aria-hidden="true" />
                <button type="button" aria-pressed={fitMode === 'screen'} onClick={() => setFitMode('screen')}>Fit to screen</button>
                <button type="button" className="certificate-editor-toolbar__fit-option" aria-pressed={fitMode === 'width'} onClick={() => setFitMode('width')}>Fit to width</button>
                <button type="button" className="certificate-editor-toolbar__fit-option" aria-pressed={fitMode === 'actual'} onClick={() => setFitMode('actual')}>Actual size</button>
              </div>
              <div className="certificate-editor-toolbar__actions">
                <button type="button" className="certificate-editor-toolbar__fullscreen" onClick={handleFullscreen} aria-pressed={isFullscreen}>
                  {isFullscreen ? 'Exit full screen' : 'Full screen'}
                </button>
              </div>
            </div>
            <div className="certificate-canvas-stage" ref={stageRef} tabIndex={0} aria-label="Certificate canvas workspace">
              <div className="certificate-canvas" style={canvasStyle}>
              {design.cornerDecoration !== 'none' && (
                <svg
                  className="certificate-canvas__corners"
                  viewBox={`0 0 ${pageDimensions.widthPoints} ${pageDimensions.heightPoints}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d={`M ${margin} ${margin + 38} L ${margin + 38} ${margin} M ${pageDimensions.widthPoints - margin} ${pageDimensions.heightPoints - margin - 38} L ${pageDimensions.widthPoints - margin - 38} ${pageDimensions.heightPoints - margin}`}
                    fill="none"
                    stroke={design.accentColor}
                    strokeWidth="1"
                  />
                </svg>
              )}
              {design.organisationLogoUrl && (
                <img
                  className="certificate-canvas__logo certificate-canvas__logo--organisation"
                  src={design.organisationLogoUrl}
                  alt="Organisation logo"
                  style={{
                    ...logoPosition(design.organisationLogoAlign, logoSize),
                    width: scaledSize(logoSize),
                    height: scaledSize(logoSize)
                  }}
                />
              )}
              <img
                className="certificate-canvas__logo certificate-canvas__logo--skillbridge"
                src={skillBridgeLogo}
                alt="SkillBridge"
                style={{
                  ...logoPosition(design.skillBridgeLogoAlign, skillBridgeLogoSize),
                  width: scaledSize(skillBridgeLogoSize),
                  height: scaledSize(skillBridgeLogoSize)
                }}
              />
              {renderCanvasField('heading', 'certificate-canvas__heading', 'Certificate heading', {
                color: design.headingColor,
                fontSize: design.headingFontSize,
                fontWeight: 800,
                position: textBox(headingY, 20, 40, 42)
              })}
              {renderCanvasField('subtitle', 'certificate-canvas__subtitle', 'Certificate subtitle', {
                fontSize: design.bodyFontSize,
                position: textBox(subtitleY, 20, 40, 25)
              })}
              {renderCanvasField('recipientNameLabel', 'certificate-canvas__learner', 'Recipient name', {
                color: design.recipientNameColor,
                fontSize: design.recipientNameFontSize,
                fontWeight: 800,
                position: textBox(recipientY, 20, 40, 36)
              })}
              {renderCanvasField('achievementStatement', 'certificate-canvas__achievement', 'Achievement statement', {
                multiline: true,
                fontSize: design.bodyFontSize,
                position: textBox(achievementY, 30, 60, 48)
              })}
              {renderCanvasField('organisationNameLabel', 'certificate-canvas__organisation', 'Organisation name', {
                color: design.organisationNameColor,
                fontSize: 14,
                fontWeight: 800,
                position: textBox(organisationY, 20, 40, 26)
              })}
              <div
                className="certificate-canvas__signatures"
                style={{
                  top: pointPercent(signatureY, pageDimensions.heightPoints),
                  left: pointPercent(pageDimensions.widthPoints / 2 - 150, pageDimensions.widthPoints),
                  width: pointPercent(300, pageDimensions.widthPoints),
                  height: scaledSize(60)
                }}
              >
                <div className="certificate-canvas__signature" style={{ borderTopWidth: scaledSize(1), borderTopColor: design.secondaryColor }}>
                  {design.signatureImageOneUrl && <img src={design.signatureImageOneUrl} alt="First signature" style={{ height: scaledSize(38), marginBottom: scaledSize(4) }} />}
                  {renderCanvasField('signatureLabelOne', 'certificate-canvas__signature-label', 'First signature label', {
                    fontSize: 10,
                    position: { top: scaledSize(8), left: 0, width: '100%', height: scaledSize(28) }
                  })}
                </div>
                <div className="certificate-canvas__signature" style={{ borderTopWidth: scaledSize(1), borderTopColor: design.secondaryColor }}>
                  {design.signatureImageTwoUrl && <img src={design.signatureImageTwoUrl} alt="Second signature" style={{ height: scaledSize(38), marginBottom: scaledSize(4) }} />}
                  {renderCanvasField('signatureLabelTwo', 'certificate-canvas__signature-label', 'Second signature label', {
                    fontSize: 10,
                    position: { top: scaledSize(8), left: 0, width: '100%', height: scaledSize(28) }
                  })}
                </div>
              </div>
              <div
                className="certificate-canvas__number"
                style={{
                  color: design.bodyColor,
                  top: pointPercent(pageDimensions.heightPoints - margin - 48, pageDimensions.heightPoints),
                  left: pointPercent(margin + 18, pageDimensions.widthPoints),
                  width: pointPercent(pageDimensions.widthPoints - 2 * margin - 90, pageDimensions.widthPoints),
                  fontSize: scaledSize(9)
                }}
              >
                Certificate number: SB-2026-EXAMPLE<br />Issue date: Issue Date
              </div>
              <div
                className="certificate-canvas__qr"
                role="img"
                aria-label="Sample QR preview; a certificate-specific QR code is generated when issued"
                style={{
                  top: pointPercent(pageDimensions.heightPoints - margin - 82, pageDimensions.heightPoints),
                  left: pointPercent(pageDimensions.widthPoints - margin - 68, pageDimensions.widthPoints),
                  width: scaledSize(54),
                  height: scaledSize(54),
                  borderWidth: scaledSize(1)
                }}
              >
                <span style={{ borderWidth: scaledSize(1) }} />
              </div>
              {renderCanvasField('footerText', 'certificate-canvas__footer', 'Certificate footer', {
                multiline: true,
                fontSize: 9,
                position: {
                  top: pointPercent(pageDimensions.heightPoints - margin - 16, pageDimensions.heightPoints),
                  left: pointPercent(margin + 18, pageDimensions.widthPoints),
                  width: pointPercent(pageDimensions.widthPoints - 2 * margin - 90, pageDimensions.widthPoints),
                  height: scaledSize(24)
                }
              })}
              </div>
            </div>
          </section>

          <section className="certificate-controls-shell" aria-labelledby="certificate-design-title">
            <div className="certificate-controls-shell__heading">
              <div>
                <p className="org-eyebrow">Customize</p>
                <h2 id="certificate-design-title">Certificate design</h2>
              </div>
              <span>Changes update the preview above as you edit.</span>
            </div>

            <details className="certificate-control-section" open>
              <summary>Colours</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-palette-list" aria-label="Colour presets">
                  {colorPresets.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className="certificate-palette"
                      onClick={() => setDesign((current) => ({ ...current, ...preset.colors }))}
                    >
                      <span className="certificate-palette__swatches" aria-hidden="true">
                        <i style={{ backgroundColor: preset.colors.headingColor }} />
                        <i style={{ backgroundColor: preset.colors.accentColor }} />
                        <i style={{ backgroundColor: preset.colors.backgroundColor }} />
                      </span>
                      {preset.name}
                    </button>
                  ))}
                </div>
                <div className="certificate-form-grid certificate-form-grid--colours">
                  {[
                    ['backgroundColor', 'Background'],
                    ['primaryColor', 'Primary'],
                    ['secondaryColor', 'Secondary'],
                    ['accentColor', 'Accent'],
                    ['headingColor', 'Heading'],
                    ['bodyColor', 'Body'],
                    ['recipientNameColor', 'Recipient'],
                    ['organisationNameColor', 'Organisation'],
                    ['borderColor', 'Border']
                  ].map(([field, label]) => (
                    <label className="certificate-colour-control" key={field}>
                      {label}
                      <div className="certificate-colour-control__inputs">
                        <input
                          type="color"
                          aria-label={`${label} colour picker`}
                          value={/^#[0-9A-Fa-f]{6}$/.test(design[field]) ? design[field] : '#173B67'}
                          onChange={(event) => setColorField(field, event.target.value)}
                        />
                        <input
                          type="text"
                          aria-label={`${label} hex value`}
                          autoComplete="off"
                          maxLength={7}
                          pattern="#[0-9A-Fa-f]{6}"
                          value={design[field]}
                          onChange={(event) => setColorField(field, event.target.value)}
                          onBlur={(event) => {
                            if (!/^#[0-9A-Fa-f]{6}$/.test(event.target.value)) {
                              setColorField(field, defaultDesign[field]);
                            }
                          }}
                        />
                      </div>
                    </label>
                  ))}
                  <label>
                    Border thickness
                    <input type="number" min="1" max="12" value={design.borderThickness} onChange={(event) => setField('borderThickness', Number(event.target.value))} />
                  </label>
                </div>
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Typography</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-form-grid">
                  <label>Heading size<input type="number" min="16" max="44" value={design.headingFontSize} onChange={(event) => setField('headingFontSize', Number(event.target.value))} /></label>
                  <label>Body size<input type="number" min="9" max="22" value={design.bodyFontSize} onChange={(event) => setField('bodyFontSize', Number(event.target.value))} /></label>
                  <label>Recipient size<input type="number" min="14" max="36" value={design.recipientNameFontSize} onChange={(event) => setField('recipientNameFontSize', Number(event.target.value))} /></label>
                </div>
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Branding and logos</summary>
              <div className="certificate-control-section__content">
                <p className="certificate-control-section__note">The official SkillBridge logo remains visible and cannot be replaced or removed.</p>
                {template ? (
                  <div className="certificate-form-grid">
                    <label>Organisation logo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleImageUpload(event, 'organisation')} /></label>
                    <label>Background image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleImageUpload(event, 'background')} /></label>
                    <label>First signature image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleImageUpload(event, 'signatureOne')} /></label>
                    <label>Second signature image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleImageUpload(event, 'signatureTwo')} /></label>
                  </div>
                ) : (
                  <p className="certificate-control-section__note">Save the template first to upload logos, backgrounds, and signature images.</p>
                )}
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Certificate content</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-form-grid">
                  {renderTextField('Heading', 'heading')}
                  {renderTextField('Subtitle', 'subtitle')}
                  {renderTextField('Recipient name text (use {learner_name})', 'recipientNameLabel')}
                  {renderTextField('Achievement statement', 'achievementStatement', 'textarea')}
                  {renderTextField('Organisation name label', 'organisationNameLabel')}
                  {renderTextField('First signature label', 'signatureLabelOne')}
                  {renderTextField('Second signature label', 'signatureLabelTwo')}
                  {renderTextField('Footer', 'footerText', 'textarea')}
                </div>
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Layout and decorations</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-form-grid">
                  <label>
                    Page orientation
                    <select value={design.orientation} onChange={(event) => setField('orientation', event.target.value)}>
                      <option value="landscape">Landscape</option>
                      <option value="portrait">Portrait</option>
                    </select>
                  </label>
                  <label>
                    Page size
                    <select value="A4" disabled><option>A4</option></select>
                  </label>
                  <label>
                    Corner decoration
                    <select value={design.cornerDecoration} onChange={(event) => setField('cornerDecoration', event.target.value)}>
                      <option value="none">None</option><option value="lines">Lines</option><option value="minimal">Minimal</option>
                    </select>
                  </label>
                </div>
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Advanced properties</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-form-grid">
                  <label>Organisation logo size<input type="number" min="32" max="72" value={design.organisationLogoSize} onChange={(event) => setField('organisationLogoSize', Number(event.target.value))} /></label>
                  <label>Organisation logo alignment
                    <select value={design.organisationLogoAlign} onChange={(event) => setField('organisationLogoAlign', event.target.value)}>
                      <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                    </select>
                  </label>
                  <label>SkillBridge logo size<input type="number" min="28" max="68" value={design.skillBridgeLogoSize} onChange={(event) => setField('skillBridgeLogoSize', Number(event.target.value))} /></label>
                  <label>SkillBridge logo alignment
                    <select value={design.skillBridgeLogoAlign} onChange={(event) => setField('skillBridgeLogoAlign', event.target.value)}>
                      <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                    </select>
                  </label>
                </div>
              </div>
            </details>

            <details className="certificate-control-section">
              <summary>Template settings</summary>
              <div className="certificate-control-section__content">
                <div className="certificate-form-grid">
                  <label>Template name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
                  <label>Status
                    <select value={status} onChange={(event) => setStatus(event.target.value)}>
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>
              </div>
            </details>
          </section>
        </div>
      </main>
    </div>
  );
};

export default CertificateDesigner;
