import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, REQUEST_STATUSES, RequestStatus } from '../types';
import { badRequest, forbidden, notFound } from '../utils/errors';
import {
  formatApartmentLabel,
  formatDateOnly,
  optionalString,
  parsePositiveInt,
  requireString,
} from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface RequestCommentItem {
  id: number;
  authorId: number;
  author: string;
  text: string;
  date: string;
}

export interface RequestItem {
  id: number;
  userId: number;
  author: string;
  apartmentId: number;
  apartment: string;
  title: string;
  description: string;
  status: RequestStatus;
  date: string;
  comments: RequestCommentItem[];
}

interface RequestRow extends RowDataPacket {
  id: number;
  user_id: number;
  author_name: string | null;
  apartment_id: number;
  building: string | null;
  number: string | null;
  title: string;
  description: string;
  status: RequestStatus;
  created_at: Date | string;
}

interface CommentRow extends RowDataPacket {
  id: number;
  request_id: number;
  author_id: number;
  author_name: string | null;
  text: string;
  created_at: Date | string;
}

const isRequestStatus = (value: unknown): value is RequestStatus =>
  typeof value === 'string' && (REQUEST_STATUSES as readonly string[]).includes(value);

const attachComments = async (rows: RequestRow[]): Promise<RequestItem[]> => {
  if (rows.length === 0) {
    return [];
  }

  const requestIds = rows.map((row) => row.id);
  const placeholders = requestIds.map(() => '?').join(', ');

  const [commentRows] = await pool.query<CommentRow[]>(
    `
      SELECT rc.id, rc.request_id, rc.author_id, u.name AS author_name, rc.text, rc.created_at
      FROM request_comments rc
      LEFT JOIN users u ON u.id = rc.author_id
      WHERE rc.request_id IN (${placeholders})
      ORDER BY rc.created_at ASC, rc.id ASC
    `,
    requestIds,
  );

  const commentsByRequest = new Map<number, RequestCommentItem[]>();
  for (const comment of commentRows) {
    const list = commentsByRequest.get(comment.request_id) ?? [];
    list.push({
      id: comment.id,
      authorId: comment.author_id,
      author: comment.author_name ?? '—',
      text: comment.text,
      date: formatDateOnly(comment.created_at),
    });
    commentsByRequest.set(comment.request_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    author: row.author_name ?? '—',
    apartmentId: row.apartment_id,
    apartment:
      row.building && row.number
        ? formatApartmentLabel(row.building, row.number)
        : '—',
    title: row.title,
    description: row.description ?? '',
    status: row.status,
    date: formatDateOnly(row.created_at),
    comments: commentsByRequest.get(row.id) ?? [],
  }));
};

export const listRequests = async (
  actor: AuthUser,
  statusFilter?: unknown,
): Promise<RequestItem[]> => {
  const conditions: string[] = [];
  const params: Array<number | string> = [];

  if (actor.role === 'owner') {
    conditions.push('r.user_id = ?');
    params.push(actor.id);
  }

  if (statusFilter !== undefined && statusFilter !== '') {
    if (!isRequestStatus(statusFilter)) {
      throw badRequest('Невірний статус заявки (допустимі: new, in_progress, done)');
    }
    conditions.push('r.status = ?');
    params.push(statusFilter);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute<RequestRow[]>(
    `
      SELECT
        r.id,
        r.user_id,
        u.name AS author_name,
        r.apartment_id,
        a.building,
        a.number,
        r.title,
        r.description,
        r.status,
        r.created_at
      FROM requests r
      LEFT JOIN users u ON u.id = r.user_id
      LEFT JOIN apartments a ON a.id = r.apartment_id
      ${whereClause}
      ORDER BY r.id DESC
    `,
    params,
  );

  return attachComments(rows);
};

export const getRequestById = async (
  actor: AuthUser,
  requestId: number,
): Promise<RequestItem> => {
  const [rows] = await pool.execute<RequestRow[]>(
    `
      SELECT
        r.id,
        r.user_id,
        u.name AS author_name,
        r.apartment_id,
        a.building,
        a.number,
        r.title,
        r.description,
        r.status,
        r.created_at
      FROM requests r
      LEFT JOIN users u ON u.id = r.user_id
      LEFT JOIN apartments a ON a.id = r.apartment_id
      WHERE r.id = ?
      LIMIT 1
    `,
    [requestId],
  );

  const row = rows[0];
  if (!row) {
    throw notFound('Заявку не знайдено');
  }

  if (actor.role === 'owner' && row.user_id !== actor.id) {
    throw forbidden('Ви можете переглядати лише власні заявки');
  }

  const [item] = await attachComments([row]);
  return item;
};

export const createRequest = async (
  actor: AuthUser,
  payload: { apartmentId?: unknown; title?: unknown; description?: unknown },
): Promise<RequestItem> => {
  const apartmentId = parsePositiveInt(payload.apartmentId, 'apartmentId');
  const title = requireString(
    payload.title,
    'Вкажіть тему заявки (щонайменше 3 символи)',
    3,
  );
  const description = optionalString(payload.description);

  const [apartmentRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, owner_id FROM apartments WHERE id = ? LIMIT 1',
    [apartmentId],
  );
  const apartment = apartmentRows[0] as { id: number; owner_id: number | null } | undefined;
  if (!apartment || apartment.owner_id !== actor.id) {
    throw badRequest('Оберіть свою квартиру');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO requests (user_id, apartment_id, title, description, status)
     VALUES (?, ?, ?, ?, 'new')`,
    [actor.id, apartmentId, title, description],
  );

  await recordAuditLog(actor.id, 'Створено заявку', title);

  return getRequestById(actor, result.insertId);
};

export const updateRequestStatusAndComment = async (
  actor: AuthUser,
  requestId: number,
  payload: { status?: unknown; comment?: unknown },
): Promise<RequestItem> => {
  if (!isRequestStatus(payload.status)) {
    throw badRequest('Невірний статус заявки (допустимі: new, in_progress, done)');
  }
  const commentText = optionalString(payload.comment).slice(0, 500);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM requests WHERE id = ? LIMIT 1',
      [requestId],
    );
    if (rows.length === 0) {
      throw notFound('Заявку не знайдено');
    }

    await connection.execute(
      'UPDATE requests SET status = ? WHERE id = ?',
      [payload.status, requestId],
    );

    if (commentText) {
      await connection.execute(
        'INSERT INTO request_comments (request_id, author_id, text) VALUES (?, ?, ?)',
        [requestId, actor.id, commentText],
      );
    }

    await recordAuditLog(
      actor.id,
      `Оновлено заявку №${requestId}`,
      payload.status,
      connection,
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return getRequestById(actor, requestId);
};

export const addRequestComment = async (
  actor: AuthUser,
  requestId: number,
  rawText: unknown,
): Promise<RequestCommentItem> => {
  const text = requireString(rawText, 'Вкажіть текст коментаря', 1).slice(0, 500);

  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM requests WHERE id = ? LIMIT 1',
    [requestId],
  );
  if (rows.length === 0) {
    throw notFound('Заявку не знайдено');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO request_comments (request_id, author_id, text) VALUES (?, ?, ?)',
    [requestId, actor.id, text],
  );

  await recordAuditLog(actor.id, `Додано коментар до заявки №${requestId}`, text);

  return {
    id: result.insertId,
    authorId: actor.id,
    author: actor.name,
    text,
    date: formatDateOnly(new Date()),
  };
};

