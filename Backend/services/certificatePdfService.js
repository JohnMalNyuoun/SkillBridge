const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { GridFSBucket, ObjectId } = require('mongodb');
const { finished } = require('node:stream/promises');

const PDF_BUCKET = 'certificate-pdfs';
let cachedDb;
let cachedBucket;

const getPdfBucket = async () => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connection.asPromise();
  }
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB is not connected.');
  if (db !== cachedDb) {
    cachedDb = db;
    cachedBucket = new GridFSBucket(db, { bucketName: PDF_BUCKET });
  }
  return cachedBucket;
};

const readImageBuffer = async (imageUrl) => {
  if (typeof imageUrl !== 'string') return null;
  const match = imageUrl.match(/^\/api\/images\/([a-f\d]{24})$/i);
  if (!match) return null;
  const db = mongoose.connection.db;
  if (!db) return null;
  const bucket = new GridFSBucket(db, { bucketName: 'images' });
  const stream = bucket.openDownloadStream(new ObjectId(match[1]));
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
};

const hex = (value, fallback) => (
  /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback
);

const replacePlaceholders = (text, values) => String(text || '').replace(
  /\{(learner_name|course_title|organisation_name|completion_date|issue_date|certificate_number|instructor_name|course_duration)\}/g,
  (match, key) => values[key] ?? ''
);

const buildPdfBuffer = async ({
  certificate,
  organisation,
  learner,
  course,
  design
}) => {
  const landscape = design.orientation === 'landscape';
  const doc = new PDFDocument({
    size: design.pageSize === 'A4' ? 'A4' : 'A4',
    layout: landscape ? 'landscape' : 'portrait',
    margin: 0,
    info: {
      Title: `Certificate - ${course.title}`,
      Author: organisation.name,
      Subject: 'SkillBridge certificate'
    }
  });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  const completed = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const width = doc.page.width;
  const height = doc.page.height;
  const margin = Math.min(54, Math.max(24, Number(design.margin) || 36));
  const primary = hex(design.primaryColor, '#173B67');
  const secondary = hex(design.secondaryColor, '#246BCE');
  const accent = hex(design.accentColor, '#D5A94F');
  const headingColor = hex(design.headingColor, primary);
  const bodyColor = hex(design.bodyColor, '#172B4D');
  const recipientColor = hex(design.recipientNameColor, primary);
  const organisationColor = hex(design.organisationNameColor, primary);
  const borderColor = hex(design.borderColor, accent);
  const background = hex(design.backgroundColor, '#FFFFFF');

  doc.rect(0, 0, width, height).fill(background);
  if (design.backgroundImageUrl) {
    const backgroundImage = await readImageBuffer(design.backgroundImageUrl);
    if (backgroundImage) {
      doc.image(backgroundImage, 0, 0, { width, height });
    }
  }
  const borderWidth = Math.min(12, Math.max(1, Number(design.borderThickness) || 2));
  doc.lineWidth(borderWidth).strokeColor(borderColor).rect(
    margin / 2,
    margin / 2,
    width - margin,
    height - margin
  ).stroke();

  if (design.cornerDecoration !== 'none') {
    doc.lineWidth(1).strokeColor(accent);
    doc.moveTo(margin, margin + 38).lineTo(margin + 38, margin).stroke();
    doc.moveTo(width - margin, height - margin - 38).lineTo(width - margin - 38, height - margin).stroke();
  }

  const textValues = {
    learner_name: learner.fullName,
    course_title: course.title,
    organisation_name: organisation.name,
    completion_date: certificate.completionDate
      ? new Date(certificate.completionDate).toLocaleDateString()
      : 'Not specified',
    issue_date: new Date(certificate.issueDate).toLocaleDateString(),
    certificate_number: certificate.certificateNumber,
    instructor_name: certificate.snapshot.instructorName || 'Course instructor',
    course_duration: certificate.snapshot.courseDuration || 'Course duration not specified'
  };

  const organisationLogo = await readImageBuffer(design.organisationLogoUrl || organisation.logo);
  const skillBridgeLogoPath = path.join(__dirname, '..', '..', 'frontend', 'src', 'assets', 'skillbridge logo.jpg');
  let skillBridgeLogo = null;
  if (fs.existsSync(skillBridgeLogoPath)) skillBridgeLogo = fs.readFileSync(skillBridgeLogoPath);

  const logoSize = Math.min(72, Math.max(32, Number(design.organisationLogoSize) || 52));
  if (organisationLogo) {
    const x = design.organisationLogoAlign === 'right'
      ? width - margin - logoSize
      : design.organisationLogoAlign === 'center'
        ? (width - logoSize) / 2
        : margin;
    doc.image(organisationLogo, x, margin + 12, { fit: [logoSize, logoSize], align: 'center', valign: 'center' });
  }
  if (skillBridgeLogo) {
    const skillSize = Math.min(68, Math.max(28, Number(design.skillBridgeLogoSize) || 44));
    const skillAlign = design.skillBridgeLogoAlign === 'left'
      ? margin
      : design.skillBridgeLogoAlign === 'center'
        ? (width - skillSize) / 2
        : width - margin - skillSize;
    doc.image(skillBridgeLogo, skillAlign, margin + 12, { fit: [skillSize, skillSize], align: 'center', valign: 'center' });
  }

  let y = margin + (landscape ? 70 : 105);
  doc.fillColor(headingColor).font('Helvetica-Bold').fontSize(Number(design.headingFontSize) || 28);
  doc.text(replacePlaceholders(design.heading || 'Certificate of Completion', textValues), margin + 20, y, {
    width: width - 2 * margin - 40,
    align: 'center'
  });
  y += 44;

  doc.fillColor(bodyColor).font('Helvetica').fontSize(Number(design.bodyFontSize) || 13);
  doc.text(replacePlaceholders(design.subtitle || 'This certificate is proudly presented to', textValues), margin + 20, y, {
    width: width - 2 * margin - 40,
    align: 'center'
  });
  y += 38;

  doc.fillColor(recipientColor).font('Helvetica-Bold').fontSize(Number(design.recipientNameFontSize) || 24);
  doc.text(replacePlaceholders(design.recipientNameLabel || '{learner_name}', textValues), margin + 20, y, {
    width: width - 2 * margin - 40,
    align: 'center'
  });
  y += 44;

  doc.fillColor(bodyColor).font('Helvetica').fontSize(Number(design.bodyFontSize) || 13);
  doc.text(replacePlaceholders(
    design.achievementStatement || 'For successfully completing {course_title}.',
    textValues
  ), margin + 30, y, {
    width: width - 2 * margin - 60,
    align: 'center'
  });
  y += 54;

  doc.fillColor(organisationColor).font('Helvetica-Bold').fontSize(14);
  doc.text(replacePlaceholders(design.organisationNameLabel || '{organisation_name}', textValues), margin + 20, y, {
    width: width - 2 * margin - 40,
    align: 'center'
  });

  const signY = height - margin - 112;
  doc.strokeColor(secondary).lineWidth(1);
  doc.moveTo(width / 2 - 150, signY).lineTo(width / 2 - 20, signY).stroke();
  doc.moveTo(width / 2 + 20, signY).lineTo(width / 2 + 150, signY).stroke();
  const signatureOne = await readImageBuffer(design.signatureImageOneUrl);
  const signatureTwo = await readImageBuffer(design.signatureImageTwoUrl);
  if (signatureOne) doc.image(signatureOne, width / 2 - 150, signY - 42, { fit: [130, 38] });
  if (signatureTwo) doc.image(signatureTwo, width / 2 + 20, signY - 42, { fit: [130, 38] });
  doc.fillColor(bodyColor).font('Helvetica').fontSize(10);
  doc.text(design.signatureLabelOne || 'Authorised Signatory', width / 2 - 150, signY + 8, { width: 130, align: 'center' });
  doc.text(design.signatureLabelTwo || 'Organisation Representative', width / 2 + 20, signY + 8, { width: 130, align: 'center' });

  doc.fillColor(bodyColor).font('Helvetica').fontSize(9);
  doc.text(`Certificate number: ${certificate.certificateNumber}`, margin + 18, height - margin - 48);
  doc.text(`Issue date: ${textValues.issue_date}`, margin + 18, height - margin - 34);

  const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-certificate/${certificate.verificationCode}`;
  const qrBuffer = await QRCode.toBuffer(verificationUrl, { width: 120, margin: 1 });
  doc.image(qrBuffer, width - margin - 68, height - margin - 82, { fit: [54, 54] });

  doc.text(replacePlaceholders(design.footerText || 'Verify this certificate using the QR code.', textValues), margin + 18, height - margin - 16, {
    width: width - 2 * margin - 90,
    align: 'left'
  });

  doc.end();
  return completed;
};

const storePdf = async (buffer, certificateNumber) => {
  const bucket = await getPdfBucket();
  const id = new ObjectId();
  const stream = bucket.openUploadStreamWithId(id, `certificate-${certificateNumber}.pdf`, {
    contentType: 'application/pdf',
    metadata: { certificateNumber }
  });
  stream.end(buffer);
  await finished(stream);
  return id.toHexString();
};

const openPdf = async (fileId) => {
  if (!/^[a-f\d]{24}$/i.test(String(fileId || ''))) return null;
  const bucket = await getPdfBucket();
  const id = new ObjectId(fileId);
  const file = await bucket.find({ _id: id }).limit(1).next();
  if (!file) return null;
  return {
    contentType: 'application/pdf',
    filename: file.filename,
    stream: bucket.openDownloadStream(id)
  };
};

module.exports = {
  buildPdfBuffer,
  storePdf,
  openPdf
};
