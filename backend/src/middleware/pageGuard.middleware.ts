import { NextFunction, Request, Response } from 'express';
import { Role } from '../generated/prisma/enums';
import { getActiveUserById, verifyAuthToken } from '../services/auth.service';
import { clearAuthCookie } from '../utils/cookie';
import { extractRequestToken } from './auth.middleware';

const PROTECTED_PAGES: Record<string, { roles: Role[]; canonicalPath: string }> = {
  '/admin.html': { roles: [Role.ADMIN], canonicalPath: '/admin.html' },
  '/admin': { roles: [Role.ADMIN], canonicalPath: '/admin.html' },
  '/staff.html': { roles: [Role.ADMIN], canonicalPath: '/staff.html' },
  '/staff': { roles: [Role.ADMIN], canonicalPath: '/staff.html' },
  '/cabinet.html': { roles: [Role.RESIDENT], canonicalPath: '/cabinet.html' },
  '/cabinet': { roles: [Role.RESIDENT], canonicalPath: '/cabinet.html' },
  '/pay.html': { roles: [Role.RESIDENT], canonicalPath: '/pay.html' },
  '/pay': { roles: [Role.RESIDENT], canonicalPath: '/pay.html' },
  '/meters.html': { roles: [Role.RESIDENT], canonicalPath: '/meters.html' },
  '/meters': { roles: [Role.RESIDENT], canonicalPath: '/meters.html' },
};

const ROLE_DEFAULT_PAGE: Record<Role, string> = {
  [Role.ADMIN]: '/staff.html',
  [Role.RESIDENT]: '/cabinet.html',
};

export const protectFrontendPages = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const normalizedPath = req.path.toLowerCase();
  const rule = PROTECTED_PAGES[normalizedPath];

  if (!rule) {
    next();
    return;
  }

  // Забороняємо кешування захищених HTML-сторінок (захист від кнопки «Назад» після виходу)
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const token = extractRequestToken(req);
  if (!token) {
    res.redirect(302, '/login.html');
    return;
  }

  try {
    const payload = verifyAuthToken(token);
    const user = await getActiveUserById(payload.sub);

    if (!user) {
      clearAuthCookie(res);
      res.redirect(302, '/login.html');
      return;
    }

    if (!rule.roles.includes(user.role)) {
      res.redirect(302, ROLE_DEFAULT_PAGE[user.role] || '/index.html');
      return;
    }

    if (req.path !== rule.canonicalPath) {
      res.redirect(302, rule.canonicalPath);
      return;
    }

    next();
  } catch {
    clearAuthCookie(res);
    res.redirect(302, '/login.html');
  }
};
