import { prisma } from '../config/prisma';
import { PublicUser } from './auth.service';
import { formatDateTime } from '../utils/http';

export const writeAuditLog = async (
  user: Pick<PublicUser, 'id' | 'name'>,
  action: string,
  details = '',
): Promise<void> => {
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action,
      details,
    },
  });
};

export const getAuditLogs = async () => {
  const logs = await prisma.auditLog.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 100,
  });

  return logs.map((entry) => ({
    id: entry.id,
    time: formatDateTime(entry.createdAt),
    user: entry.userName,
    action: entry.action,
    details: entry.details,
  }));
};
