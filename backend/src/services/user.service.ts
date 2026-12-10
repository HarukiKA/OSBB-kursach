import { prisma } from '../config/prisma';
import { Role } from '../generated/prisma/enums';
import { PublicUser } from './auth.service';
import { writeAuditLog } from './audit.service';
import { createHttpError, parsePositiveInt } from '../utils/http';

const VALID_ROLES: Role[] = [Role.owner, Role.staff, Role.admin];

export const listUsers = async (): Promise<PublicUser[]> => {
  const users = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      active: true,
    },
  });

  return users;
};

export const updateUserByAdmin = async (
  admin: PublicUser,
  userIdRaw: unknown,
  body: { role?: unknown; active?: unknown },
): Promise<PublicUser> => {
  const userId = parsePositiveInt(userIdRaw, 'користувач');
  const role = body.role as Role;
  const active = Boolean(body.active);

  if (!VALID_ROLES.includes(role)) {
    throw createHttpError('Невірна роль', 400);
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw createHttpError('Користувача не знайдено', 404);
  }

  if (user.id === admin.id && (role !== user.role || !active)) {
    throw createHttpError('Не можна змінити власну роль або заблокувати себе', 400);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { role, active },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      active: true,
    },
  });

  await writeAuditLog(
    admin,
    'Змінено користувача',
    `${updated.email}: ${role}${active ? '' : ', заблоковано'}`,
  );

  return updated;
};
