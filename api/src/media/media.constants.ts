export const MEDIA_ENTITY_TYPES = [
  'inspection',
  'repair_order',
  'vehicle',
  'customer',
  'campaign',
  'employee',
  'technician',
  'invoice',
  'booking',
  'estimation',
  'system',
] as const;

export type MediaEntityType = (typeof MEDIA_ENTITY_TYPES)[number];

export const MEDIA_MAX_FILES_PER_ENTITY = 20;

/** Per-file size caps by kind (bytes). */
export const MEDIA_SIZE_LIMITS = {
  image: 5 * 1024 * 1024,
  video: 25 * 1024 * 1024,
  document: 10 * 1024 * 1024,
} as const;

export type AllowedMediaSpec = {
  mime: string;
  ext: string[];
  kind: 'image' | 'video' | 'document';
  magic: (buf: Buffer) => boolean;
};

export const ALLOWED_MEDIA: AllowedMediaSpec[] = [
  {
    mime: 'image/jpeg',
    ext: ['.jpg', '.jpeg'],
    kind: 'image',
    magic: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: 'image/png',
    ext: ['.png'],
    kind: 'image',
    magic: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47,
  },
  {
    mime: 'image/webp',
    ext: ['.webp'],
    kind: 'image',
    magic: (b) =>
      b.length >= 12 &&
      b.toString('ascii', 0, 4) === 'RIFF' &&
      b.toString('ascii', 8, 12) === 'WEBP',
  },
  {
    mime: 'image/gif',
    ext: ['.gif'],
    kind: 'image',
    magic: (b) => b.length >= 4 && b.toString('ascii', 0, 3) === 'GIF',
  },
  {
    mime: 'application/pdf',
    ext: ['.pdf'],
    kind: 'document',
    magic: (b) => b.length >= 5 && b.toString('ascii', 0, 5) === '%PDF-',
  },
  {
    mime: 'video/mp4',
    ext: ['.mp4', '.m4v'],
    kind: 'video',
    magic: (b) =>
      b.length >= 12 && b.toString('ascii', 4, 8) === 'ftyp',
  },
  {
    mime: 'video/webm',
    ext: ['.webm'],
    kind: 'video',
    magic: (b) =>
      b.length >= 4 &&
      b[0] === 0x1a &&
      b[1] === 0x45 &&
      b[2] === 0xdf &&
      b[3] === 0xa3,
  },
];

export const UPLOAD_ROOT_ENV = 'MEDIA_UPLOAD_DIR';
