const {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client
} = require('@aws-sdk/client-s3');
const { createPresignedPost } = require('@aws-sdk/s3-presigned-post');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');

const MiB = 1024 * 1024;
const allowedTypes = {
  'application/pdf': { extension: 'pdf', maxBytes: 25 * MiB },
  'image/jpeg': { extension: 'jpg', maxBytes: 15 * MiB },
  'image/png': { extension: 'png', maxBytes: 15 * MiB },
  'image/webp': { extension: 'webp', maxBytes: 15 * MiB },
  'video/mp4': { extension: 'mp4', maxBytes: 100 * MiB },
  'video/webm': { extension: 'webm', maxBytes: 100 * MiB }
};

class MediaStorageError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'MediaStorageError';
    this.statusCode = statusCode;
  }
}

const getConfig = () => {
  const bucket = process.env.COURSE_MEDIA_S3_BUCKET;
  if (!bucket) {
    throw new MediaStorageError(
      'Course media storage is not configured. Set COURSE_MEDIA_S3_BUCKET and the S3 connection settings.',
      503
    );
  }

  const endpoint = process.env.COURSE_MEDIA_S3_ENDPOINT || undefined;
  const region = process.env.COURSE_MEDIA_S3_REGION || process.env.AWS_REGION || 'us-east-1';
  if (endpoint) {
    let parsedEndpoint;
    try {
      parsedEndpoint = new URL(endpoint);
    } catch (err) {
      throw new MediaStorageError('COURSE_MEDIA_S3_ENDPOINT must be a valid URL.', 503);
    }
    const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
    if (parsedEndpoint.protocol !== 'https:' && !localHosts.has(parsedEndpoint.hostname)) {
      throw new MediaStorageError('COURSE_MEDIA_S3_ENDPOINT must use HTTPS outside local development.', 503);
    }
  }
  const accessKeyId = process.env.COURSE_MEDIA_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.COURSE_MEDIA_S3_SECRET_ACCESS_KEY;
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new MediaStorageError(
      'Both COURSE_MEDIA_S3_ACCESS_KEY_ID and COURSE_MEDIA_S3_SECRET_ACCESS_KEY must be configured together.',
      503
    );
  }

  return {
    bucket,
    endpoint,
    region,
    clientOptions: {
      region,
      endpoint,
      forcePathStyle: Boolean(endpoint),
      ...(accessKeyId
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {})
    }
  };
};

const createClient = (config) => new S3Client(config.clientOptions);

const getMediaType = (mimeType) => allowedTypes[mimeType] || null;

const safeFileName = (fileName, extension) => {
  const name = typeof fileName === 'string' ? fileName : '';
  const basename = name.split(/[\\/]/).pop() || 'course-media';
  const cleaned = basename
    .normalize('NFKC')
    .replace(/[^\w.-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  const resolvedName = cleaned || 'course-media';
  if (!extension) return resolvedName;
  const stem = resolvedName.replace(/\.[^.]*$/, '') || 'course-media';
  return `${stem}.${extension}`;
};

const sniffFileType = (bytes, mimeType) => {
  if (mimeType === 'application/pdf') return bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/webp') {
    return bytes.subarray(0, 4).toString('ascii') === 'RIFF'
      && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (mimeType === 'video/mp4') return bytes.subarray(4, 8).toString('ascii') === 'ftyp';
  if (mimeType === 'video/webm') return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
};

const assertCourseKey = (key, organisationId, courseId, stage) => {
  const prefix = `course-media/${organisationId}/${courseId}/${stage}/`;
  if (typeof key !== 'string' || !key.startsWith(prefix) || key.includes('..')) {
    throw new MediaStorageError('Media key does not belong to this course.', 400);
  }
  if (
    stage === 'assets'
    && !/^[a-f\d-]{36}\.(pdf|jpg|png|webp|mp4|webm)$/i.test(key.slice(prefix.length))
  ) {
    throw new MediaStorageError('Course media key has an invalid asset name.', 400);
  }
};

const assertStagingKey = (key, organisationId, courseId) => {
  const prefix = `course-media-staging/${organisationId}/${courseId}/`;
  if (
    typeof key !== 'string'
    || !key.startsWith(prefix)
    || !/^[a-f\d-]{36}$/i.test(key.slice(prefix.length))
  ) {
    throw new MediaStorageError('Media key does not belong to this course upload.', 400);
  }
};

const createUploadRequest = async ({ organisationId, courseId, fileName, mimeType, sizeBytes }) => {
  const mediaType = getMediaType(mimeType);
  if (!mediaType) throw new MediaStorageError('This media type is not supported.', 400);
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > mediaType.maxBytes) {
    throw new MediaStorageError(`File size must be between 1 byte and ${mediaType.maxBytes} bytes.`, 400);
  }

  const config = getConfig();
  const client = createClient(config);
  const key = `course-media-staging/${organisationId}/${courseId}/${crypto.randomUUID()}`;
  const upload = await createPresignedPost(client, {
    Bucket: config.bucket,
    Key: key,
    Expires: 300,
    Fields: { 'Content-Type': mimeType },
    Conditions: [
      ['content-length-range', 1, mediaType.maxBytes],
      ['eq', '$Content-Type', mimeType]
    ]
  });

  return {
    ...upload,
    key,
    fileName: safeFileName(fileName, mediaType.extension),
    mimeType,
    sizeBytes
  };
};

const verifyAndPromoteUpload = async ({
  organisationId,
  courseId,
  key,
  fileName,
  mimeType,
  sizeBytes
}) => {
  assertStagingKey(key, organisationId, courseId);
  const mediaType = getMediaType(mimeType);
  if (!mediaType || !Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > mediaType.maxBytes) {
    throw new MediaStorageError('Uploaded media metadata is invalid.', 400);
  }

  const config = getConfig();
  const client = createClient(config);
  const head = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
  if (head.ContentLength !== sizeBytes || head.ContentType !== mimeType) {
    throw new MediaStorageError('Uploaded file size or content type does not match the upload request.', 400);
  }

  const sample = await client.send(new GetObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Range: 'bytes=0-2047'
  }));
  const bytes = await sample.Body.transformToByteArray();
  if (!sniffFileType(Buffer.from(bytes), mimeType)) {
    throw new MediaStorageError('Uploaded file contents do not match the selected file type.', 400);
  }

  const assetKey = `course-media/${organisationId}/${courseId}/assets/${crypto.randomUUID()}.${mediaType.extension}`;
  const copySource = `/${config.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  await client.send(new CopyObjectCommand({
    Bucket: config.bucket,
    Key: assetKey,
    CopySource: copySource,
    ContentType: mimeType,
    MetadataDirective: 'REPLACE'
  }));
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));

  return {
    assetKey,
    fileName: safeFileName(fileName, mediaType.extension),
    mimeType,
    sizeBytes
  };
};

const createDownloadUrl = async ({ assetKey, fileName, mimeType }) => {
  const config = getConfig();
  if (
    typeof assetKey !== 'string'
    || !/^course-media\/[a-f\d]{24}\/[a-f\d]{24}\/assets\/[a-f\d-]{36}\.(pdf|jpg|png|webp|mp4|webm)$/i.test(assetKey)
  ) {
    throw new MediaStorageError('Invalid course media key.', 400);
  }
  const client = createClient(config);
  const head = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: assetKey }));
  if (!getMediaType(mimeType) || head.ContentType !== mimeType) {
    throw new MediaStorageError('Course media asset is unavailable or has an invalid type.', 404);
  }

  const disposition = mimeType.startsWith('image/') || mimeType.startsWith('video/')
    ? 'inline'
    : 'attachment';
  const downloadName = safeFileName(fileName, getMediaType(mimeType).extension);
  return getSignedUrl(client, new GetObjectCommand({
    Bucket: config.bucket,
    Key: assetKey,
    ResponseContentType: mimeType,
    ResponseContentDisposition: `${disposition}; filename="${downloadName}"`
  }), { expiresIn: 300 });
};

const validateCourseAssets = async ({ organisationId, courseId, assets }) => {
  if (!assets.length) return;
  const config = getConfig();
  const client = createClient(config);
  for (const asset of assets) {
    assertCourseKey(asset.assetKey, organisationId, courseId, 'assets');
    if (!getMediaType(asset.mimeType)) {
      throw new MediaStorageError('A course media block has an unsupported file type.', 400);
    }
    const head = await client.send(new HeadObjectCommand({
      Bucket: config.bucket,
      Key: asset.assetKey
    }));
    if (
      head.ContentType !== asset.mimeType
      || head.ContentLength !== asset.sizeBytes
    ) {
      throw new MediaStorageError('A course media asset is missing or has changed.', 400);
    }
    const sample = await client.send(new GetObjectCommand({
      Bucket: config.bucket,
      Key: asset.assetKey,
      Range: 'bytes=0-2047'
    }));
    const bytes = await sample.Body.transformToByteArray();
    if (!sniffFileType(Buffer.from(bytes), asset.mimeType)) {
      throw new MediaStorageError('A course media asset does not match its declared file type.', 400);
    }
  }
};

const deleteAsset = async (assetKey) => {
  const config = getConfig();
  if (
    typeof assetKey !== 'string'
    || !/^course-media\/[a-f\d]{24}\/[a-f\d]{24}\/assets\/[a-f\d-]{36}\.(pdf|jpg|png|webp|mp4|webm)$/i.test(assetKey)
  ) {
    throw new MediaStorageError('Invalid course media key.', 400);
  }
  const client = createClient(config);
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: assetKey }));
};

module.exports = {
  MediaStorageError,
  allowedTypes,
  createDownloadUrl,
  createUploadRequest,
  deleteAsset,
  getMediaType,
  safeFileName,
  sniffFileType,
  validateCourseAssets,
  verifyAndPromoteUpload
};
