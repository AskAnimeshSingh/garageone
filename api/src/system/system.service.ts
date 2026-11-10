import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import * as path from 'path';
import nodemailer from 'nodemailer';
import type { RequestUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOWED_MEDIA } from '../media/media.constants';

const LOGO_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

@Injectable()
export class SystemService implements OnModuleInit {
  private uploadRoot: string;

  constructor(private readonly prisma: PrismaService) {
    this.uploadRoot =
      process.env.MEDIA_UPLOAD_DIR || path.join(process.cwd(), 'uploads');
  }

  async onModuleInit() {
    await fs.mkdir(path.join(this.uploadRoot, '_system'), {
      recursive: true,
    });
  }

  private async ensureConfig(tenantId: string) {
    const existing = await this.prisma.systemConfig.findUnique({
      where: { tenantId },
    });
    if (existing) return existing;
    return this.prisma.systemConfig.create({
      data: {
        tenantId,
        appName: 'GarageOne',
        mailFromName: 'GarageOne',
      },
    });
  }

  /** Public branding — never includes SMTP secrets. */
  async getBranding(tenantId?: string) {
    const tenant =
      tenantId ||
      (
        await this.prisma.tenant.findFirst({
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        })
      )?.id;
    if (!tenant) {
      return {
        appName: 'GarageOne',
        tagline: 'Smarter Garage Management',
        primaryColor: '#f59e0b',
        logoSidebarUrl: null as string | null,
        logoLoginUrl: null as string | null,
        faviconUrl: null as string | null,
        loginHeroUrl: null as string | null,
        sloganWorkshop:
          'GarageOne Workshop App: Smarter Garage Management.',
        sloganCustomer:
          'GarageOne Customer App: Book . Track . Manage and explore offers.',
        maintenanceMode: false,
        maintenanceMessage: '',
        cacheVersion: 1,
        supportEmail: '',
        supportPhone: '',
      };
    }
    const cfg = await this.ensureConfig(tenant);
    return {
      appName: cfg.appName,
      tagline: cfg.tagline,
      primaryColor: cfg.primaryColor,
      logoSidebarUrl: cfg.logoSidebarPath
        ? `/system/branding/logo/sidebar`
        : null,
      logoLoginUrl: cfg.logoLoginPath ? `/system/branding/logo/login` : null,
      faviconUrl: cfg.faviconPath ? `/system/branding/logo/favicon` : null,
      loginHeroUrl: cfg.loginHeroPath
        ? `/system/branding/logo/hero`
        : null,
      sloganWorkshop: cfg.sloganWorkshop,
      sloganCustomer: cfg.sloganCustomer,
      maintenanceMode: cfg.maintenanceMode,
      maintenanceMessage: cfg.maintenanceMessage,
      cacheVersion: cfg.cacheVersion,
      supportEmail: cfg.supportEmail,
      supportPhone: cfg.supportPhone,
      defaultLanguage: cfg.defaultLanguage,
      currency: cfg.currency,
      timezone: cfg.timezone,
    };
  }

  async getSettings(user: RequestUser) {
    const cfg = await this.ensureConfig(user.tenantId);
    return this.toAdminDto(cfg);
  }

  private toAdminDto(cfg: Awaited<ReturnType<SystemService['ensureConfig']>>) {
    return {
      id: cfg.id,
      tenantId: cfg.tenantId,
      appName: cfg.appName,
      tagline: cfg.tagline,
      primaryColor: cfg.primaryColor,
      logoSidebarUrl: cfg.logoSidebarPath
        ? `/system/branding/logo/sidebar`
        : null,
      logoLoginUrl: cfg.logoLoginPath ? `/system/branding/logo/login` : null,
      faviconUrl: cfg.faviconPath ? `/system/branding/logo/favicon` : null,
      loginHeroUrl: cfg.loginHeroPath
        ? `/system/branding/logo/hero`
        : null,
      hasLogoSidebar: Boolean(cfg.logoSidebarPath),
      hasLogoLogin: Boolean(cfg.logoLoginPath),
      hasFavicon: Boolean(cfg.faviconPath),
      hasLoginHero: Boolean(cfg.loginHeroPath),
      sloganWorkshop: cfg.sloganWorkshop,
      sloganCustomer: cfg.sloganCustomer,
      supportEmail: cfg.supportEmail,
      supportPhone: cfg.supportPhone,
      companyAddress: cfg.companyAddress,
      timezone: cfg.timezone,
      defaultLanguage: cfg.defaultLanguage,
      currency: cfg.currency,
      maintenanceMode: cfg.maintenanceMode,
      maintenanceMessage: cfg.maintenanceMessage,
      allowRegistration: cfg.allowRegistration,
      sessionTimeoutMin: cfg.sessionTimeoutMin,
      cacheVersion: cfg.cacheVersion,
      mailMailer: cfg.mailMailer,
      mailHost: cfg.mailHost,
      mailPort: cfg.mailPort,
      mailUsername: cfg.mailUsername,
      mailPasswordSet: Boolean(cfg.mailPassword),
      mailPasswordMasked: cfg.mailPassword ? '••••••••••••' : '',
      mailEncryption: cfg.mailEncryption,
      mailFromAddress: cfg.mailFromAddress,
      mailFromName: cfg.mailFromName,
      updatedAt: cfg.updatedAt.toISOString(),
    };
  }

  async updateSettings(
    user: RequestUser,
    data: Partial<{
      appName: string;
      tagline: string;
      primaryColor: string;
      sloganWorkshop: string;
      sloganCustomer: string;
      supportEmail: string;
      supportPhone: string;
      companyAddress: string;
      timezone: string;
      defaultLanguage: string;
      currency: string;
      maintenanceMode: boolean;
      maintenanceMessage: string;
      allowRegistration: boolean;
      sessionTimeoutMin: number;
      mailMailer: string;
      mailHost: string;
      mailPort: number;
      mailUsername: string;
      mailPassword: string;
      mailEncryption: string;
      mailFromAddress: string;
      mailFromName: string;
    }>,
  ) {
    await this.ensureConfig(user.tenantId);
    const {
      mailPassword,
      mailPort,
      sessionTimeoutMin,
      maintenanceMode,
      allowRegistration,
      ...rest
    } = data;

    const update: Record<string, unknown> = { ...rest };
    if (mailPort != null) update.mailPort = Number(mailPort);
    if (sessionTimeoutMin != null)
      update.sessionTimeoutMin = Number(sessionTimeoutMin);
    if (maintenanceMode != null) update.maintenanceMode = Boolean(maintenanceMode);
    if (allowRegistration != null)
      update.allowRegistration = Boolean(allowRegistration);
    // Only update password when a new non-empty value is provided
    if (typeof mailPassword === 'string' && mailPassword.trim() !== '') {
      update.mailPassword = mailPassword.trim();
    }

    const cfg = await this.prisma.systemConfig.update({
      where: { tenantId: user.tenantId },
      data: update as never,
    });

    // Keep tenant branding fields loosely in sync
    await this.prisma.tenant.update({
      where: { id: user.tenantId },
      data: {
        name: cfg.appName || undefined,
        brandingPrimary: cfg.primaryColor || undefined,
        currency: cfg.currency || undefined,
        language: cfg.defaultLanguage || undefined,
        timezone: cfg.timezone || undefined,
      },
    }).catch(() => undefined);

    return this.toAdminDto(cfg);
  }

  async uploadLogo(
    user: RequestUser,
    slot: 'sidebar' | 'login' | 'both' | 'favicon' | 'hero',
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('No file');
    const maxBytes = slot === 'hero' ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new BadRequestException(
        slot === 'hero'
          ? 'Login image must be under 5MB'
          : 'Image must be under 2MB',
      );
    }
    const spec = ALLOWED_MEDIA.find((s) => s.magic(file.buffer));
    if (!spec || !LOGO_MIMES.has(spec.mime)) {
      throw new BadRequestException('Image must be JPG, PNG, WebP, or GIF');
    }

    const dir = path.join(this.uploadRoot, '_system', user.tenantId);
    await fs.mkdir(dir, { recursive: true });
    const stored = `${slot === 'both' ? 'brand' : slot}-${randomUUID()}${spec.ext[0]}`;
    const full = path.join(dir, stored);
    await fs.writeFile(full, file.buffer, { flag: 'wx' });

    const relative = path.join('_system', user.tenantId, stored).replace(/\\/g, '/');
    await this.ensureConfig(user.tenantId);

    const data: {
      logoSidebarPath?: string;
      logoLoginPath?: string;
      faviconPath?: string;
      loginHeroPath?: string;
    } = {};
    if (slot === 'favicon') data.faviconPath = relative;
    if (slot === 'hero') data.loginHeroPath = relative;
    if (slot === 'sidebar' || slot === 'both') data.logoSidebarPath = relative;
    if (slot === 'login' || slot === 'both') data.logoLoginPath = relative;

    const cfg = await this.prisma.systemConfig.update({
      where: { tenantId: user.tenantId },
      data,
    });
    return this.toAdminDto(cfg);
  }

  async clearLogo(
    user: RequestUser,
    slot: 'sidebar' | 'login' | 'both' | 'favicon' | 'hero',
  ) {
    await this.ensureConfig(user.tenantId);
    const data: {
      logoSidebarPath?: string;
      logoLoginPath?: string;
      faviconPath?: string;
      loginHeroPath?: string;
    } = {};
    if (slot === 'favicon') data.faviconPath = '';
    if (slot === 'hero') data.loginHeroPath = '';
    if (slot === 'sidebar' || slot === 'both') data.logoSidebarPath = '';
    if (slot === 'login' || slot === 'both') data.logoLoginPath = '';
    const cfg = await this.prisma.systemConfig.update({
      where: { tenantId: user.tenantId },
      data,
    });
    return this.toAdminDto(cfg);
  }

  async openLogoStream(
    slot: 'sidebar' | 'login' | 'favicon' | 'hero',
    tenantId?: string,
  ) {
    const tenant =
      tenantId ||
      (
        await this.prisma.tenant.findFirst({
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        })
      )?.id;
    if (!tenant) throw new NotFoundException('No logo');
    const cfg = await this.ensureConfig(tenant);
    const rel =
      slot === 'sidebar'
        ? cfg.logoSidebarPath
        : slot === 'login'
          ? cfg.logoLoginPath
          : slot === 'favicon'
            ? cfg.faviconPath
            : cfg.loginHeroPath;
    if (!rel) throw new NotFoundException('Logo not set');
    if (rel.includes('..')) throw new BadRequestException('Invalid logo path');
    const full = path.join(this.uploadRoot, rel);
    await fs.access(full);
    const ext = path.extname(full).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';
    return { stream: createReadStream(full), mimeType: mime };
  }

  async sendMail(input: {
    tenantId: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }) {
    const cfg = await this.ensureConfig(input.tenantId);
    if (!cfg.mailHost || !cfg.mailFromAddress) {
      throw new BadRequestException(
        'Configure SMTP host and from address in System settings',
      );
    }
    if (!input.to?.trim()) {
      throw new BadRequestException('Recipient email is required');
    }

    const transporter = nodemailer.createTransport({
      host: cfg.mailHost,
      port: cfg.mailPort || 587,
      secure: cfg.mailEncryption === 'ssl',
      auth:
        cfg.mailUsername
          ? {
              user: cfg.mailUsername,
              pass: cfg.mailPassword,
            }
          : undefined,
      tls:
        cfg.mailEncryption === 'tls'
          ? { rejectUnauthorized: false }
          : undefined,
    });

    await transporter.verify();
    const info = await transporter.sendMail({
      from: `"${cfg.mailFromName || cfg.appName}" <${cfg.mailFromAddress}>`,
      to: input.to.trim(),
      subject: input.subject,
      text: input.text,
      html: input.html,
    });

    return {
      ok: true as const,
      messageId: info.messageId,
      to: input.to.trim(),
      fromName: cfg.mailFromName || cfg.appName,
      appName: cfg.appName,
      supportEmail: cfg.supportEmail,
      supportPhone: cfg.supportPhone,
      companyAddress: cfg.companyAddress,
      currency: cfg.currency || 'SAR',
      primaryColor: cfg.primaryColor || '#f59e0b',
    };
  }

  async testMail(user: RequestUser, to?: string) {
    const cfg = await this.ensureConfig(user.tenantId);
    const recipient =
      to || cfg.supportEmail || cfg.mailFromAddress || user.email;
    const result = await this.sendMail({
      tenantId: user.tenantId,
      to: recipient,
      subject: `${cfg.appName} — SMTP test`,
      text: `This is a test email from ${cfg.appName} system settings.\nSent at ${new Date().toISOString()}`,
      html: `<p>This is a test email from <strong>${cfg.appName}</strong> system settings.</p><p>Sent at ${new Date().toISOString()}</p>`,
    });
    return {
      ok: true,
      messageId: result.messageId,
      to: result.to,
      message: `Test email sent to ${result.to}`,
    };
  }

  async clearCache(user: RequestUser) {
    const cfg = await this.ensureConfig(user.tenantId);
    const updated = await this.prisma.systemConfig.update({
      where: { tenantId: user.tenantId },
      data: { cacheVersion: cfg.cacheVersion + 1 },
    });
    return {
      ok: true,
      cacheVersion: updated.cacheVersion,
      clearedAt: new Date().toISOString(),
      message:
        'Server cache version bumped. Client should clear React Query / local caches.',
      checksum: createHash('sha256')
        .update(`${user.tenantId}:${updated.cacheVersion}`)
        .digest('hex')
        .slice(0, 12),
    };
  }
}
