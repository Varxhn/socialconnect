const fs = require('fs');
const path = require('path');
const { v2: cloudinary } = require('cloudinary');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function isVercelBlobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

function getMediaType(mimetype = '') {
  return mimetype.startsWith('video/') ? 'video' : 'image';
}

async function uploadMediaFile(file, folder = 'socialconnect') {
  if (!file) return null;

  const mediaType = getMediaType(file.mimetype);

  if (isCloudinaryConfigured()) {
    const result = await cloudinary.uploader.upload(file.path, {
      folder,
      resource_type: 'auto',
    });
    if (file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    return {
      url: result.secure_url,
      publicId: result.public_id,
      type: result.resource_type === 'video' ? 'video' : mediaType,
    };
  }

  if (isVercelBlobConfigured()) {
    const { put } = require('@vercel/blob');
    const filename = path.basename(file.path);
    const buffer = fs.readFileSync(file.path);
    const blob = await put(`${folder}/${filename}`, buffer, {
      access: 'public',
      contentType: file.mimetype || undefined,
    });
    if (file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    return {
      url: blob.url,
      publicId: blob.url,
      type: mediaType,
    };
  }

  if (process.env.VERCEL === '1') {
    if (file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    const err = new Error(
      'Media uploads require Vercel Blob (BLOB_READ_WRITE_TOKEN) or Cloudinary credentials.'
    );
    err.statusCode = 400;
    throw err;
  }

  const filename = path.basename(file.path);
  return {
    url: `/uploads/${filename}`,
    publicId: filename,
    type: mediaType,
  };
}

async function deleteMediaAsset(publicId, type = 'image') {
  if (!publicId) return;

  if (isCloudinaryConfigured() && !publicId.startsWith('http')) {
    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: type === 'video' ? 'video' : 'image',
      });
    } catch (err) {
      console.warn('Cloudinary asset deletion failed:', err.message);
    }
    return;
  }

  if (isVercelBlobConfigured() && publicId.startsWith('http')) {
    try {
      const { del } = require('@vercel/blob');
      await del(publicId);
    } catch (err) {
      console.warn('Vercel Blob deletion failed:', err.message);
    }
    return;
  }

  const safeName = path.basename(publicId);
  const localPath = path.join(__dirname, '..', 'uploads', safeName);
  if (fs.existsSync(localPath)) {
    fs.unlink(localPath, () => {});
  }
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  isVercelBlobConfigured,
  uploadMediaFile,
  deleteMediaAsset,
};
