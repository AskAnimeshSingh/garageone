import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import * as path from 'path';
import type { RequestUser } from '../auth/auth.types';
import { isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALLOWED_MEDIA,
  MEDIA_ENTITY_TYPES,
  MEDIA_MAX_FILES_PER_ENTITY,
  MEDIA_SIZE_LIMITS,
  UPLOAD_ROOT_ENV,
  type MediaEntityType,
} from './media.constants';

export type UploadedFileInput = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

@Injectable()
export class MediaService implements OnModuleInit {
  private uploadRoot: string;

  constructor(private readonly prisma: PrismaService) {
    this.uploadRoot =
      process.env[UPLOAD_ROOT_ENV] ||
      path.join(process.cwd(), 'uploads');
  }

  async onModuleInit() {
    await fs.mkdir(this.uploadRoot, { recursive: true });
  }

  private tenantDir(tenantId: string) {
    const safe = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.uploadRoot, safe);
  }

  private resolveStoredPath(tenantId: string, storedName: string) {
    if (
      storedName.includes('..') ||
      storedName.includes('/') ||
      storedName.includes('\\')
    ) {
      throw new BadRequestException('Invalid stored file name');
    }
    const full = path.join(this.tenantDir(tenantId), storedName);
    const root = path.resolve(this.tenantDir(tenantId));
    if (!path.resolve(full).startsWith(root)) {
      throw new ForbiddenException('Invalid media path');
    }
    return full;
  }

  private detectSpec(file: UploadedFileInput) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const byMagic = ALLOWED_MEDIA.find((s) => s.magic(file.buffer));
    if (!byMagic) {
      throw new BadRequestException(
        'Unsupported or unrecognizable file content',
      );
    }
    if (!byMagic.ext.includes(ext)) {
      throw new BadRequestException(
        `Extension ${ext || '(none)'} does not match file content (${byMagic.mime})`,
      );
    }
    // Prefer magic-detected MIME over client-declared MIME
    if (file.mimetype && file.mimetype !== byMagic.mime) {
      // Allow common jpeg alias mismatches only when magic confirms jpeg
      const jpegAlias =
        byMagic.mime === 'image/jpeg' &&
        (file.mimetype === 'image/jpg' || file.mimetype === 'image/pjpeg');
      if (!jpegAlias) {
        throw new BadRequestException(
          `Declared type ${file.mimetype} does not match file content`,
        );
      }
    }
    const limit = MEDIA_SIZE_LIMITS[byMagic.kind];
    if (file.size > limit) {
      throw new BadRequestException(
        `File exceeds ${Math.round(limit / (1024 * 1024))}MB limit for ${byMagic.kind}`,
      );
    }
    if (file.size <= 0) {
      throw new BadRequestException('Empty file rejected');
    }
    return byMagic;
  }

  private assertEntityType(entityType: string): MediaEntityType {
    if (!MEDIA_ENTITY_TYPES.includes(entityType as MediaEntityType)) {
      throw new BadRequestException(`Invalid entityType: ${entityType}`);
    }
    return entityType as MediaEntityType;
  }

  private mapRow(row: {
    id: string;
    entityType: string;
    entityId: string;
    kind: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    checksum: string;
    uploadedBy: string | null;
    createdAt: Date;
  }) {
    return {
      id: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      kind: row.kind,
      originalName: row.originalName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      checksum: row.checksum,
      uploadedBy: row.uploadedBy ?? undefined,
      createdAt: isoDate(row.createdAt),
      url: `/media/${row.id}/content`,
      isImage: row.kind === 'image',
    };
  }

  async list(
    user: RequestUser,
    entityType: string,
    entityId: string,
  ) {
    this.assertEntityType(entityType);
    if (!entityId?.trim()) {
      throw new BadRequestException('entityId is required');
    }
    const rows = await this.prisma.mediaAttachment.findMany({
      where: {
        tenantId: user.tenantId,
        entityType,
        entityId,
      },
      orderBy: { createdAt: 'asc' },
      take: MEDIA_MAX_FILES_PER_ENTITY,
    });
    return rows.map((r) => this.mapRow(r));
  }

  async uploadMany(
    user: RequestUser,
    entityType: string,
    entityId: string,
    files: UploadedFileInput[],
  ) {
    const type = this.assertEntityType(entityType);
    if (!entityId?.trim()) {
      throw new BadRequestException('entityId is required');
    }
    if (!files?.length) {
      throw new BadRequestException('No files provided');
    }
    if (files.length > 10) {
      throw new BadRequestException('Max 10 files per upload request');
    }

    const existing = await this.prisma.mediaAttachment.count({
      where: {
        tenantId: user.tenantId,
        entityType: type,
        entityId,
      },
    });
    if (existing + files.length > MEDIA_MAX_FILES_PER_ENTITY) {
      throw new BadRequestException(
        `Max ${MEDIA_MAX_FILES_PER_ENTITY} attachments per record`,
      );
    }

    await fs.mkdir(this.tenantDir(user.tenantId), { recursive: true });

    const created = [];
    for (const file of files) {
      const spec = this.detectSpec(file);
      const checksum = createHash('sha256').update(file.buffer).digest('hex');
      const storedName = `${randomUUID()}${spec.ext[0]}`;
      const fullPath = this.resolveStoredPath(user.tenantId, storedName);
      await fs.writeFile(fullPath, file.buffer, { flag: 'wx' });

      try {
        const row = await this.prisma.mediaAttachment.create({
          data: {
            tenantId: user.tenantId,
            branchId: user.branchId,
            entityType: type,
            entityId,
            kind: spec.kind,
            originalName: path
              .basename(file.originalname || `file${spec.ext[0]}`)
              .slice(0, 180),
            storedName,
            mimeType: spec.mime,
            sizeBytes: file.size,
            checksum,
            uploadedBy: user.id,
          },
        });
        created.push(this.mapRow(row));
      } catch (err) {
        await fs.unlink(fullPath).catch(() => undefined);
        throw err;
      }
    }
    return created;
  }

  async getForUser(user: RequestUser, id: string) {
    const row = await this.prisma.mediaAttachment.findUnique({ where: { id } });
    if (!row || row.tenantId !== user.tenantId) {
      throw new NotFoundException('Media not found');
    }
    return row;
  }

  async openStream(user: RequestUser, id: string) {
    const row = await this.getForUser(user, id);
    const fullPath = this.resolveStoredPath(row.tenantId, row.storedName);
    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException('Media file missing on disk');
    }
    return {
      stream: createReadStream(fullPath),
      mimeType: row.mimeType,
      originalName: row.originalName,
      sizeBytes: row.sizeBytes,
      kind: row.kind,
    };
  }

  async remove(user: RequestUser, id: string) {
    const row = await this.getForUser(user, id);
    const fullPath = this.resolveStoredPath(row.tenantId, row.storedName);
    await this.prisma.mediaAttachment.delete({ where: { id: row.id } });
    await fs.unlink(fullPath).catch(() => undefined);
    return { ok: true };
  }
}
