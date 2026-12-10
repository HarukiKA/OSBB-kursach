import { prisma } from '../config/prisma';
import { RequestStatus, Role } from '../generated/prisma/enums';
import { PublicUser } from './auth.service';
import { writeAuditLog } from './audit.service';
import {
  apartmentLabel,
  createHttpError,
  formatDateOnly,
  parsePositiveInt,
} from '../utils/http';

const VALID_STATUSES: RequestStatus[] = [
  RequestStatus.new,
  RequestStatus.in_progress,
  RequestStatus.done,
];

export const listRequests = async (actor: PublicUser) => {
  const requests = await prisma.request.findMany({
    where: actor.role === Role.owner ? { userId: actor.id } : undefined,
    include: {
      apartment: { select: { building: true, number: true } },
      user: { select: { name: true } },
      comments: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { id: 'desc' },
  });

  return requests.map((req) => ({
    id: req.id,
    title: req.title,
    description: req.description,
    status: req.status,
    date: formatDateOnly(req.createdAt),
    apartment: apartmentLabel(req.apartment),
    author: req.user.name,
    comments: req.comments.map((c) => ({
      id: c.id,
      author: c.author.name,
      text: c.text,
      date: formatDateOnly(c.createdAt),
    })),
  }));
};

export const createRequest = async (
  actor: PublicUser,
  body: { apartmentId?: unknown; title?: unknown; description?: unknown },
) => {
  const apartmentId = parsePositiveInt(body.apartmentId, 'квартира');
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';

  if (title.length < 3) {
    throw createHttpError('Вкажіть тему заявки (щонайменше 3 символи)', 400);
  }

  const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
  if (!apartment || apartment.ownerId !== actor.id) {
    throw createHttpError('Оберіть свою квартиру', 403);
  }

  const created = await prisma.request.create({
    data: {
      userId: actor.id,
      apartmentId,
      title,
      description,
      status: RequestStatus.new,
    },
  });

  await writeAuditLog(actor, 'Створено заявку', title);

  return {
    id: created.id,
    title: created.title,
    description: created.description,
    status: created.status,
    date: formatDateOnly(created.createdAt),
    apartment: apartmentLabel(apartment),
    author: actor.name,
    comments: [],
  };
};

export const updateRequest = async (
  actor: PublicUser,
  requestIdRaw: unknown,
  body: { status?: unknown; comment?: unknown },
) => {
  const requestId = parsePositiveInt(requestIdRaw, 'номер заявки');
  const status = body.status as RequestStatus;
  const commentText = typeof body.comment === 'string' ? body.comment.trim() : '';

  if (!VALID_STATUSES.includes(status)) {
    throw createHttpError('Невірний статус', 400);
  }

  const existing = await prisma.request.findUnique({ where: { id: requestId } });
  if (!existing) {
    throw createHttpError('Заявку не знайдено', 404);
  }

  await prisma.$transaction(async (tx) => {
    await tx.request.update({
      where: { id: requestId },
      data: { status },
    });

    if (commentText) {
      await tx.requestComment.create({
        data: {
          requestId,
          authorId: actor.id,
          text: commentText,
        },
      });
    }
  });

  await writeAuditLog(actor, `Оновлено заявку №${requestId}`, status);

  return { id: requestId, status };
};
