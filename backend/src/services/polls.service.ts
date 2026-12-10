import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser } from '../types';
import { badRequest, conflict, notFound } from '../utils/errors';
import {
  formatDateOnly,
  isValidDateString,
  parsePositiveInt,
  requireString,
  todayDateString,
} from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface PollOptionResult {
  id: number;
  text: string;
  votes: number;
}

export interface PollItem {
  id: number;
  question: string;
  closesAt: string;
  closed: boolean;
  options: PollOptionResult[];
  total: number;
  myVote: number;
}

interface PollRow extends RowDataPacket {
  id: number;
  question: string;
  closes_at: Date | string;
}

interface PollOptionRow extends RowDataPacket {
  id: number;
  poll_id: number;
  text: string;
  votes: number | string;
}

interface UserVoteRow extends RowDataPacket {
  poll_id: number;
  option_id: number;
}

const defaultClosesAt = (): string =>
  new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const parseOptionsInput = (rawOptions: unknown): string[] => {
  if (Array.isArray(rawOptions)) {
    return rawOptions
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  if (typeof rawOptions === 'string') {
    return rawOptions
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  return [];
};

export const listPolls = async (actor: AuthUser): Promise<PollItem[]> => {
  const [pollRows] = await pool.execute<PollRow[]>(
    'SELECT id, question, closes_at FROM polls ORDER BY id DESC',
  );
  if (pollRows.length === 0) {
    return [];
  }

  const pollIds = pollRows.map((p) => p.id);
  const placeholders = pollIds.map(() => '?').join(', ');

  const [optionRows] = await pool.query<PollOptionRow[]>(
    `
      SELECT
        po.id,
        po.poll_id,
        po.text,
        COUNT(pv.id) AS votes
      FROM poll_options po
      LEFT JOIN poll_votes pv ON pv.option_id = po.id
      WHERE po.poll_id IN (${placeholders})
      GROUP BY po.id, po.poll_id, po.text
      ORDER BY po.id ASC
    `,
    pollIds,
  );

  const [myVoteRows] = await pool.query<UserVoteRow[]>(
    `
      SELECT poll_id, option_id
      FROM poll_votes
      WHERE user_id = ? AND poll_id IN (${placeholders})
    `,
    [actor.id, ...pollIds],
  );

  const optionsByPoll = new Map<number, PollOptionResult[]>();
  for (const row of optionRows) {
    const list = optionsByPoll.get(row.poll_id) ?? [];
    list.push({
      id: row.id,
      text: row.text,
      votes: Number(row.votes),
    });
    optionsByPoll.set(row.poll_id, list);
  }

  const myVoteByPoll = new Map<number, number>();
  for (const row of myVoteRows) {
    myVoteByPoll.set(row.poll_id, row.option_id);
  }

  const today = todayDateString();

  return pollRows.map((poll) => {
    const options = optionsByPoll.get(poll.id) ?? [];
    const total = options.reduce((sum, opt) => sum + opt.votes, 0);
    const closesAt = formatDateOnly(poll.closes_at);

    return {
      id: poll.id,
      question: poll.question,
      closesAt,
      closed: closesAt < today,
      options,
      total,
      myVote: myVoteByPoll.get(poll.id) ?? 0,
    };
  });
};

export const createPoll = async (
  actor: AuthUser,
  payload: { question?: unknown; options?: unknown; closesAt?: unknown },
): Promise<PollItem> => {
  const question = requireString(
    payload.question,
    'Сформулюйте питання (щонайменше 5 символів)',
    5,
  );
  const options = parseOptionsInput(payload.options);
  if (options.length < 2) {
    throw badRequest('Потрібно щонайменше два варіанти відповіді');
  }

  let closesAt = defaultClosesAt();
  if (typeof payload.closesAt === 'string' && payload.closesAt.trim() !== '') {
    const candidate = payload.closesAt.trim();
    if (!isValidDateString(candidate)) {
      throw badRequest('Некоректна дата завершення опитування (YYYY-MM-DD)');
    }
    closesAt = candidate;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [pollResult] = await connection.execute<ResultSetHeader>(
      'INSERT INTO polls (question, closes_at, author_id) VALUES (?, ?, ?)',
      [question, closesAt, actor.id],
    );
    const pollId = pollResult.insertId;

    const createdOptions: PollOptionResult[] = [];
    for (const optionText of options) {
      const [optResult] = await connection.execute<ResultSetHeader>(
        'INSERT INTO poll_options (poll_id, text) VALUES (?, ?)',
        [pollId, optionText],
      );
      createdOptions.push({
        id: optResult.insertId,
        text: optionText,
        votes: 0,
      });
    }

    await recordAuditLog(actor.id, 'Створено опитування', question, connection);
    await connection.commit();

    return {
      id: pollId,
      question,
      closesAt,
      closed: closesAt < todayDateString(),
      options: createdOptions,
      total: 0,
      myVote: 0,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

export const voteInPoll = async (
  actor: AuthUser,
  pollId: number,
  rawOptionId: unknown,
): Promise<{ pollId: number; optionId: number }> => {
  const optionId = parsePositiveInt(rawOptionId, 'optionId');

  const [pollRows] = await pool.execute<PollRow[]>(
    'SELECT id, question, closes_at FROM polls WHERE id = ? LIMIT 1',
    [pollId],
  );
  const poll = pollRows[0];
  if (!poll) {
    throw notFound('Опитування не знайдено');
  }

  if (formatDateOnly(poll.closes_at) < todayDateString()) {
    throw badRequest('Опитування завершено');
  }

  const [existingVotes] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM poll_votes WHERE poll_id = ? AND user_id = ? LIMIT 1',
    [pollId, actor.id],
  );
  if (existingVotes.length > 0) {
    throw conflict('Ви вже проголосували в цьому опитуванні');
  }

  const [optionRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM poll_options WHERE id = ? AND poll_id = ? LIMIT 1',
    [optionId, pollId],
  );
  if (optionRows.length === 0) {
    throw badRequest('Оберіть коректний варіант відповіді');
  }

  await pool.execute(
    'INSERT INTO poll_votes (poll_id, option_id, user_id) VALUES (?, ?, ?)',
    [pollId, optionId, actor.id],
  );

  await recordAuditLog(actor.id, 'Голосування', poll.question);

  return { pollId, optionId };
};

