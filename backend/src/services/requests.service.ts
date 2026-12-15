import { prisma } from '../config/prisma';
import { Prisma } from '../generated/prisma/client';
import { RequestPriority, RequestStatus, Role } from '../generated/prisma/enums';
import { createHttpError, parsePositiveInt } from '../utils/http';
import { PublicUser } from './auth.service';

export interface ServiceRequestDto {
  id: number;
  title: string;
  description: string;
  category: string;
  status: RequestStatus;
  priority: RequestPriority;
  adminComment: string | null;
  authorId: number;
  apartmentId: number | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  author: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
  };
  apartment: {
    id: number;
    number: string;
    entrance: number;
    floor: number;
  } | null;
}

export interface RequestListFilters {
  status?: unknown;
  priority?: unknown;
  category?: unknown;
  apartmentId?: unknown;
  authorId?: unknown;
  search?: unknown;
}

export interface CreateRequestInput {
  title?: unknown;
  description?: unknown;
  category?: unknown;
  priority?: unknown;
  apartmentId?: unknown;
}

export interface UpdateRequestInput {
  title?: unknown;
  description?: unknown;
  category?: unknown;
  priority?: unknown;
  status?: unknown;
  adminComment?: unknown;
  apartmentId?: unknown;
}

const REQUEST_DETAIL_SELECT = {
  id: true,
  title: true,
  description: true,
  category: true,
  status: true,
  priority: true,
  adminComment: true,
  authorId: true,
  apartmentId: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
  apartment: {
    select: {
      id: true,
      number: true,
      entrance: true,
      floor: true,
    },
  },
} as const;

type SelectedRequestRow = Prisma.RequestGetPayload<{
  select: typeof REQUEST_DETAIL_SELECT;
}>;

const mapToRequestDto = (row: SelectedRequestRow): ServiceRequestDto => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  status: row.status,
  priority: row.priority,
  adminComment: row.adminComment,
  authorId: row.authorId,
  apartmentId: row.apartmentId,
  resolvedAt: row.resolvedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  author: row.author,
  apartment: row.apartment,
});

const parseRequestStatus = (value: unknown): RequestStatus => {
  if (
    value === RequestStatus.NEW ||
    value === RequestStatus.IN_PROGRESS ||
    value === RequestStatus.RESOLVED ||
    value === RequestStatus.REJECTED
  ) {
    return value;
  }
  throw createHttpError(
    'Некоректний статус заявки (допустимі: NEW, IN_PROGRESS, RESOLVED, REJECTED)',
    400,
  );
};

const parseRequestPriority = (value: unknown): RequestPriority => {
  if (
    value === RequestPriority.LOW ||
    value === RequestPriority.MEDIUM ||
    value === RequestPriority.HIGH ||
    value === RequestPriority.URGENT
  ) {
    return value;
  }
  throw createHttpError(
    'Некоректний пріоритет заявки (допустимі: LOW, MEDIUM, HIGH, URGENT)',
    400,
  );
};

export const listRequests = async (
  actor: PublicUser,
  filters: RequestListFilters,
): Promise<ServiceRequestDto[]> => {
  const where: Prisma.RequestWhereInput = {};

  if (actor.role === Role.RESIDENT) {
    if (filters.authorId !== undefined && filters.authorId !== '') {
      const requestedAuthorId = parsePositiveInt(filters.authorId, 'authorId');
      if (requestedAuthorId !== actor.id) {
        throw createHttpError('Доступ до заявок іншого користувача заборонено', 403);
      }
    }
    if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
      const requestedAptId = parsePositiveInt(filters.apartmentId, 'apartmentId');
      if (actor.apartmentId !== requestedAptId) {
        throw createHttpError('Доступ до заявок чужої квартири заборонено', 403);
      }
    }
    where.authorId = actor.id;
  } else {
    if (filters.authorId !== undefined && filters.authorId !== '') {
      where.authorId = parsePositiveInt(filters.authorId, 'authorId');
    }
    if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
      where.apartmentId = parsePositiveInt(filters.apartmentId, 'apartmentId');
    }
  }

  if (filters.status !== undefined && filters.status !== '') {
    where.status = parseRequestStatus(filters.status);
  }

  if (filters.priority !== undefined && filters.priority !== '') {
    where.priority = parseRequestPriority(filters.priority);
  }

  if (typeof filters.category === 'string' && filters.category.trim()) {
    where.category = filters.category.trim();
  }

  if (typeof filters.search === 'string' && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { title: { contains: q } },
      { description: { contains: q } },
    ];
  }

  const rows = await prisma.request.findMany({
    where,
    select: REQUEST_DETAIL_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  return rows.map(mapToRequestDto);
};

export const getRequestById = async (
  actor: PublicUser,
  requestId: number,
): Promise<ServiceRequestDto> => {
  const row = await prisma.request.findUnique({
    where: { id: requestId },
    select: REQUEST_DETAIL_SELECT,
  });

  if (!row) {
    throw createHttpError(`Заявку з ID ${requestId} не знайдено`, 404);
  }

  if (actor.role === Role.RESIDENT && row.authorId !== actor.id) {
    throw createHttpError('Доступ до чужої заявки заборонено', 403);
  }

  return mapToRequestDto(row);
};

export const createRequest = async (
  actor: PublicUser,
  input: CreateRequestInput,
): Promise<ServiceRequestDto> => {
  if (typeof input.title !== 'string' || input.title.trim().length < 3) {
    throw createHttpError('Заголовок заявки має містити щонайменше 3 символи', 400);
  }
  const title = input.title.trim();
  if (title.length > 200) {
    throw createHttpError('Заголовок заявки не може перевищувати 200 символів', 400);
  }

  if (typeof input.description !== 'string' || input.description.trim().length < 5) {
    throw createHttpError('Опис заявки має містити щонайменше 5 символів', 400);
  }
  const description = input.description.trim();

  let category = 'Загальне';
  if (input.category !== undefined && input.category !== null && input.category !== '') {
    if (typeof input.category !== 'string') {
      throw createHttpError('Некоректний формат категорії', 400);
    }
    category = input.category.trim();
  }

  const priority =
    input.priority !== undefined
      ? parseRequestPriority(input.priority)
      : RequestPriority.MEDIUM;

  let apartmentId: number | null = actor.apartmentId;
  if (input.apartmentId !== undefined && input.apartmentId !== null && input.apartmentId !== '') {
    const requestedAptId = parsePositiveInt(input.apartmentId, 'apartmentId');
    if (actor.role === Role.RESIDENT && requestedAptId !== actor.apartmentId) {
      throw createHttpError('Створення заявки для чужої квартири заборонено', 403);
    }
    const apartment = await prisma.apartment.findUnique({ where: { id: requestedAptId } });
    if (!apartment) {
      throw createHttpError(`Квартиру з ID ${requestedAptId} не знайдено`, 404);
    }
    apartmentId = requestedAptId;
  }

  const created = await prisma.request.create({
    data: {
      title,
      description,
      category,
      priority,
      status: RequestStatus.NEW,
      authorId: actor.id,
      apartmentId,
    },
    select: REQUEST_DETAIL_SELECT,
  });

  return mapToRequestDto(created);
};

export const updateRequest = async (
  actor: PublicUser,
  requestId: number,
  input: UpdateRequestInput,
): Promise<ServiceRequestDto> => {
  const existing = await prisma.request.findUnique({ where: { id: requestId } });
  if (!existing) {
    throw createHttpError(`Заявку з ID ${requestId} не знайдено`, 404);
  }

  if (actor.role === Role.RESIDENT) {
    if (existing.authorId !== actor.id) {
      throw createHttpError('Доступ до чужої заявки заборонено', 403);
    }
    if (input.status !== undefined || input.adminComment !== undefined) {
      throw createHttpError(
        'Змінювати статус заявки або коментар адміністратора може лише ADMIN',
        403,
      );
    }
    if (input.apartmentId !== undefined && input.apartmentId !== actor.apartmentId) {
      throw createHttpError('Зміна прив’язки до чужої квартири заборонена', 403);
    }
    if (existing.status !== RequestStatus.NEW) {
      throw createHttpError('Мешканець може редагувати заявку лише у статусі NEW', 400);
    }
  }

  const data: Prisma.RequestUncheckedUpdateInput = {};

  if (input.title !== undefined) {
    if (typeof input.title !== 'string' || input.title.trim().length < 3) {
      throw createHttpError('Заголовок заявки має містити щонайменше 3 символи', 400);
    }
    const title = input.title.trim();
    if (title.length > 200) {
      throw createHttpError('Заголовок заявки не може перевищувати 200 символів', 400);
    }
    data.title = title;
  }

  if (input.description !== undefined) {
    if (typeof input.description !== 'string' || input.description.trim().length < 5) {
      throw createHttpError('Опис заявки має містити щонайменше 5 символів', 400);
    }
    data.description = input.description.trim();
  }

  if (input.category !== undefined) {
    if (typeof input.category !== 'string' || !input.category.trim()) {
      throw createHttpError('Категорія не може бути порожньою', 400);
    }
    data.category = input.category.trim();
  }

  if (input.priority !== undefined) {
    data.priority = parseRequestPriority(input.priority);
  }

  if (actor.role === Role.ADMIN) {
    if (input.apartmentId !== undefined) {
      if (input.apartmentId === null || input.apartmentId === '') {
        data.apartmentId = null;
      } else {
        const apartmentId = parsePositiveInt(input.apartmentId, 'apartmentId');
        const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
        if (!apartment) {
          throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
        }
        data.apartmentId = apartmentId;
      }
    }

    if (input.adminComment !== undefined) {
      if (input.adminComment === null || input.adminComment === '') {
        data.adminComment = null;
      } else if (typeof input.adminComment === 'string') {
        data.adminComment = input.adminComment.trim();
      } else {
        throw createHttpError('Некоректний формат коментаря адміністратора', 400);
      }
    }

    if (input.status !== undefined) {
      const nextStatus = parseRequestStatus(input.status);
      data.status = nextStatus;

      const isTerminal =
        nextStatus === RequestStatus.RESOLVED || nextStatus === RequestStatus.REJECTED;
      if (isTerminal && !existing.resolvedAt) {
        data.resolvedAt = new Date();
      } else if (!isTerminal) {
        data.resolvedAt = null;
      }
    }
  }

  const updated = await prisma.request.update({
    where: { id: requestId },
    data,
    select: REQUEST_DETAIL_SELECT,
  });

  return mapToRequestDto(updated);
};
