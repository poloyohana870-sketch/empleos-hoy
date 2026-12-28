const path = require('path');
const fs = require('fs');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { db, uploadsDir, nowIso } = require('../db');

function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
}

let r2Client = null;
function getR2Client() {
  if (!isR2Configured()) return null;
  if (!r2Client) {
    r2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID.trim(),
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY.trim(),
      },
    });
  }
  return r2Client;
}

function getBucket() {
  return (process.env.R2_BUCKET_NAME || '').trim();
}

function getR2Key(filename) {
  return `cvs/${path.basename(filename)}`;
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function saveCvFile({ userId, filename, mimeType, buffer, previousFilename }) {
  const safeMime = mimeType || 'application/pdf';
  const now = nowIso();

  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: getBucket(),
        Key: getR2Key(filename),
        Body: buffer,
        ContentType: safeMime,
      })
    );

    if (previousFilename && previousFilename !== filename) {
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: getBucket(),
            Key: getR2Key(previousFilename),
          })
        )
        .catch(() => {});
    }

    // Remove any legacy DB copy to keep Neon lightweight
    await db.execute('DELETE FROM cv_files WHERE user_id = ?', [userId]);
    return 'cloudflare-r2';
  }

  // Fallback: persist inside database (SQLite / PostgreSQL)
  const base64 = buffer.toString('base64');
  const existingFile = await db.queryOne('SELECT user_id FROM cv_files WHERE user_id = ?', [
    userId,
  ]);
  if (existingFile) {
    await db.execute(
      'UPDATE cv_files SET filename = ?, mime_type = ?, content_base64 = ?, updated_at = ? WHERE user_id = ?',
      [filename, safeMime, base64, now, userId]
    );
  } else {
    await db.execute(
      'INSERT INTO cv_files (user_id, filename, mime_type, content_base64, updated_at) VALUES (?, ?, ?, ?, ?)',
      [userId, filename, safeMime, base64, now]
    );
  }
  return 'database';
}

async function readCvFile(filename) {
  const safeName = path.basename(filename);

  if (isR2Configured()) {
    try {
      const client = getR2Client();
      const obj = await client.send(
        new GetObjectCommand({
          Bucket: getBucket(),
          Key: getR2Key(safeName),
        })
      );
      if (obj.Body) {
        const buffer = await streamToBuffer(obj.Body);
        return {
          mimeType: obj.ContentType || 'application/pdf',
          buffer,
        };
      }
    } catch {
      // Fallback to DB or local disk if object predates R2
    }
  }

  const dbFile = await db.queryOne(
    'SELECT mime_type, content_base64 FROM cv_files WHERE filename = ?',
    [safeName]
  );
  if (dbFile && dbFile.content_base64) {
    return {
      mimeType: dbFile.mime_type || 'application/pdf',
      buffer: Buffer.from(dbFile.content_base64, 'base64'),
    };
  }

  const filePath = path.join(uploadsDir, safeName);
  if (fs.existsSync(filePath)) {
    return {
      mimeType: 'application/pdf',
      buffer: fs.readFileSync(filePath),
    };
  }

  return null;
}

async function deleteCvFile(userId, filename) {
  if (isR2Configured() && filename) {
    try {
      const client = getR2Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: getBucket(),
          Key: getR2Key(filename),
        })
      );
    } catch {
      // ignore missing key
    }
  }

  if (filename) {
    const oldPath = path.join(uploadsDir, path.basename(filename));
    if (fs.existsSync(oldPath)) {
      fs.unlinkSync(oldPath);
    }
  }
  await db.execute('DELETE FROM cv_files WHERE user_id = ?', [userId]);
}

function getLogoR2Key(filename) {
  return `logos/${path.basename(filename)}`;
}

async function saveCompanyLogoFile({ companyId, filename, mimeType, buffer, previousFilename }) {
  const safeMime = mimeType || 'image/png';
  const now = nowIso();

  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: getBucket(),
        Key: getLogoR2Key(filename),
        Body: buffer,
        ContentType: safeMime,
      })
    );

    if (previousFilename && previousFilename !== filename) {
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: getBucket(),
            Key: getLogoR2Key(previousFilename),
          })
        )
        .catch(() => {});
    }

    await db.execute('DELETE FROM company_logo_files WHERE company_id = ?', [companyId]);
    return 'cloudflare-r2';
  }

  const base64 = buffer.toString('base64');
  const existing = await db.queryOne('SELECT company_id FROM company_logo_files WHERE company_id = ?', [
    companyId,
  ]);
  if (existing) {
    await db.execute(
      'UPDATE company_logo_files SET filename = ?, mime_type = ?, content_base64 = ?, updated_at = ? WHERE company_id = ?',
      [filename, safeMime, base64, now, companyId]
    );
  } else {
    await db.execute(
      'INSERT INTO company_logo_files (company_id, filename, mime_type, content_base64, updated_at) VALUES (?, ?, ?, ?, ?)',
      [companyId, filename, safeMime, base64, now]
    );
  }
  return 'database';
}

async function readCompanyLogoFile(filename) {
  const safeName = path.basename(filename);

  if (isR2Configured()) {
    try {
      const client = getR2Client();
      const obj = await client.send(
        new GetObjectCommand({
          Bucket: getBucket(),
          Key: getLogoR2Key(safeName),
        })
      );
      if (obj.Body) {
        const buffer = await streamToBuffer(obj.Body);
        return {
          mimeType: obj.ContentType || 'image/png',
          buffer,
        };
      }
    } catch {
      // Fallback to DB if object predates R2
    }
  }

  const dbFile = await db.queryOne(
    'SELECT mime_type, content_base64 FROM company_logo_files WHERE filename = ?',
    [safeName]
  );
  if (dbFile && dbFile.content_base64) {
    return {
      mimeType: dbFile.mime_type || 'image/png',
      buffer: Buffer.from(dbFile.content_base64, 'base64'),
    };
  }

  return null;
}

async function deleteCompanyLogoFile(companyId, filename) {
  if (isR2Configured() && filename) {
    try {
      const client = getR2Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: getBucket(),
          Key: getLogoR2Key(filename),
        })
      );
    } catch {
      // ignore missing key
    }
  }
  await db.execute('DELETE FROM company_logo_files WHERE company_id = ?', [companyId]);
}

function getBrandR2Key(filename) {
  return `brand/${path.basename(filename)}`;
}

async function saveBrandLogoFile({ filename, mimeType, buffer, previousFilename }) {
  const safeMime = mimeType || 'image/png';
  const now = nowIso();

  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: getBucket(),
        Key: getBrandR2Key(filename),
        Body: buffer,
        ContentType: safeMime,
      })
    );

    if (previousFilename && previousFilename !== filename) {
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: getBucket(),
            Key: getBrandR2Key(previousFilename),
          })
        )
        .catch(() => {});
    }

    await db.execute("DELETE FROM site_assets WHERE asset_key = 'site_logo'");
    return 'cloudflare-r2';
  }

  const base64 = buffer.toString('base64');
  const existing = await db.queryOne(
    "SELECT asset_key FROM site_assets WHERE asset_key = 'site_logo'"
  );
  if (existing) {
    await db.execute(
      "UPDATE site_assets SET filename = ?, mime_type = ?, content_base64 = ?, updated_at = ? WHERE asset_key = 'site_logo'",
      [filename, safeMime, base64, now]
    );
  } else {
    await db.execute(
      "INSERT INTO site_assets (asset_key, filename, mime_type, content_base64, updated_at) VALUES ('site_logo', ?, ?, ?, ?)",
      [filename, safeMime, base64, now]
    );
  }
  return 'database';
}

async function readBrandLogoFile(filename) {
  const safeName = path.basename(filename);

  if (isR2Configured()) {
    try {
      const client = getR2Client();
      const obj = await client.send(
        new GetObjectCommand({
          Bucket: getBucket(),
          Key: getBrandR2Key(safeName),
        })
      );
      if (obj.Body) {
        const buffer = await streamToBuffer(obj.Body);
        return {
          mimeType: obj.ContentType || 'image/png',
          buffer,
        };
      }
    } catch {
      // Fallback to DB if object predates R2
    }
  }

  const dbFile = await db.queryOne(
    "SELECT mime_type, content_base64 FROM site_assets WHERE asset_key = 'site_logo' AND filename = ?",
    [safeName]
  );
  if (dbFile && dbFile.content_base64) {
    return {
      mimeType: dbFile.mime_type || 'image/png',
      buffer: Buffer.from(dbFile.content_base64, 'base64'),
    };
  }

  return null;
}

async function deleteBrandLogoFile(filename) {
  if (isR2Configured() && filename) {
    try {
      const client = getR2Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: getBucket(),
          Key: getBrandR2Key(filename),
        })
      );
    } catch {
      // ignore missing key
    }
  }
  await db.execute("DELETE FROM site_assets WHERE asset_key = 'site_logo'");
}

module.exports = {
  isR2Configured,
  saveCvFile,
  readCvFile,
  deleteCvFile,
  saveCompanyLogoFile,
  readCompanyLogoFile,
  deleteCompanyLogoFile,
  saveBrandLogoFile,
  readBrandLogoFile,
  deleteBrandLogoFile,
};
