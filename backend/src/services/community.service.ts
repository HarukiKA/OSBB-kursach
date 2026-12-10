import { prisma } from '../config/prisma';
import { PublicUser } from './auth.service';
import { writeAuditLog } from './audit.service';
import {
  createHttpError,
  formatDateOnly,
  parsePositiveInt,
  todayDateOnly,
} from '../utils/http';

export const listAnnouncements = async () => {
  const items = await prisma.announcement.findMany({
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });

  return items.map((item) => ({
    id: item.id,
    title: item.title,
    text: item.text,
    date: formatDateOnly(item.publishedAt),
  }));
};

export const createAnnouncement = async (
  actor: PublicUser,
  body: { title?: unknown; text?: unknown },
) => {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';

  if (title.length < 3 || !text) {
    throw createHttpError('Заповніть заголовок і текст оголошення', 400);
  }

  const created = await prisma.announcement.create({
    data: {
      title,
      text,
      authorId: actor.id,
    },
  });

  await writeAuditLog(actor, 'Опубліковано оголошення', title);

  return {
    id: created.id,
    title: created.title,
    text: created.text,
    date: formatDateOnly(created.publishedAt),
  };
};

export const listPolls = async (actor: PublicUser) => {
  const polls = await prisma.poll.findMany({
    include: {
      options: { orderBy: { id: 'asc' } },
      votes: true,
    },
    orderBy: { id: 'desc' },
  });

  const today = todayDateOnly();

  return polls.map((poll) => {
    const closesAt = formatDateOnly(poll.closesAt);
    const myVote = poll.votes.find((v) => v.userId === actor.id);

    return {
      id: poll.id,
      question: poll.question,
      closesAt,
      closed: closesAt < today,
      options: poll.options.map((opt) => ({
        id: opt.id,
        text: opt.text,
        votes: poll.votes.filter((v) => v.optionId === opt.id).length,
      })),
      total: poll.votes.length,
      myVote: myVote ? myVote.optionId : 0,
    };
  });
};

export const createPoll = async (
  actor: PublicUser,
  body: { question?: unknown; options?: unknown; closesAt?: unknown },
) => {
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (question.length < 5) {
    throw createHttpError('Сформулюйте питання (щонайменше 5 символів)', 400);
  }

  let optionTexts: string[] = [];
  if (Array.isArray(body.options)) {
    optionTexts = body.options
      .filter((o): o is string => typeof o === 'string')
      .map((o) => o.trim())
      .filter(Boolean);
  } else if (typeof body.options === 'string') {
    optionTexts = body.options
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }

  if (optionTexts.length < 2) {
    throw createHttpError('Потрібно щонайменше два варіанти відповіді', 400);
  }

  let closesAtDate: Date;
  const rawClosesAt = typeof body.closesAt === 'string' ? body.closesAt.trim() : '';
  if (rawClosesAt) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawClosesAt)) {
      throw createHttpError('Некоректна дата завершення опитування', 400);
    }
    closesAtDate = new Date(`${rawClosesAt}T00:00:00.000Z`);
  } else {
    closesAtDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    closesAtDate.setUTCHours(0, 0, 0, 0);
  }

  const created = await prisma.poll.create({
    data: {
      question,
      closesAt: closesAtDate,
      authorId: actor.id,
      options: {
        create: optionTexts.map((text) => ({ text })),
      },
    },
    include: { options: true },
  });

  await writeAuditLog(actor, 'Створено опитування', question);

  return {
    id: created.id,
    question: created.question,
    closesAt: formatDateOnly(created.closesAt),
    closed: formatDateOnly(created.closesAt) < todayDateOnly(),
    options: created.options.map((o) => ({ id: o.id, text: o.text, votes: 0 })),
    total: 0,
    myVote: 0,
  };
};

export const voteInPoll = async (
  actor: PublicUser,
  pollIdRaw: unknown,
  optionIdRaw: unknown,
) => {
  const pollId = parsePositiveInt(pollIdRaw, 'опитування');
  const optionId = parsePositiveInt(optionIdRaw, 'варіант відповіді');

  const poll = await prisma.poll.findUnique({
    where: { id: pollId },
    include: { options: true },
  });
  if (!poll) {
    throw createHttpError('Опитування не знайдено', 404);
  }
  if (formatDateOnly(poll.closesAt) < todayDateOnly()) {
    throw createHttpError('Опитування завершено', 400);
  }

  const option = poll.options.find((o) => o.id === optionId);
  if (!option) {
    throw createHttpError('Оберіть варіант відповіді', 400);
  }

  const existingVote = await prisma.pollVote.findUnique({
    where: { pollId_userId: { pollId, userId: actor.id } },
  });
  if (existingVote) {
    throw createHttpError('Ви вже проголосували', 409);
  }

  await prisma.pollVote.create({
    data: { pollId, optionId, userId: actor.id },
  });

  await writeAuditLog(actor, 'Голосування', poll.question);

  return { pollId, optionId };
};
