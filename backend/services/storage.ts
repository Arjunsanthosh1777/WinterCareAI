import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { awsConfig, s3Client } from '../config/aws.ts';

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export async function saveDonationImage(file: Express.Multer.File): Promise<{
  url: string;
  storage: 's3' | 'local';
}> {
  const ext = ALLOWED_MIME_EXT[file.mimetype];
  if (!ext) {
    throw new Error('Only JPG, PNG, and WebP images are permitted.');
  }

  const safeFilename = `donation-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  if (s3Client && awsConfig.s3Bucket) {
    try {
      const key = `donations/${safeFilename}`;
      await s3Client.send(
        new PutObjectCommand({
          Bucket: awsConfig.s3Bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );
      return {
        url: `https://${awsConfig.s3Bucket}.s3.${awsConfig.region}.amazonaws.com/${key}`,
        storage: 's3',
      };
    } catch (err) {
      console.warn('S3 upload failed, falling back to local storage:', (err as Error).message);
    }
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, safeFilename);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }

  fs.writeFileSync(resolvedPath, file.buffer);
  return {
    url: `/uploads/${safeFilename}`,
    storage: 'local',
  };
}
