import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser } from '../types';
import { notFound } from '../utils/errors';
import { formatDateOnly, requireString, todayDateString } from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface AnnouncementItem {
  id: number;
  title: string;
  text: string;
  date: string;
  author: string | null;
}

interface AnnouncementRow extends RowDataPacket {
  id: number;
  title: string;
  text: string;
  date: Date | string;
  author_name: string | null;
}

export const listAnnouncements = async (): Promise<AnnouncementItem[]> => {
  const [rows] = await pool.execute<AnnouncementRow[]>(
    `
      SELECT a.id, a.title, a.text, a.date, u.name AS author_name
      FROM announcements a
      LEFT JOIN users u ON u.id = a.author_id
      ORDER BY a.date DESC, a.id DESC
    `,
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    text: row.text,
    date: formatDateOnly(row.date),
    author: row.author_name,
  }));
};

export const createAnnouncement = async (
  actor: AuthUser,
  rawTitle: unknown,
  rawText: unknown,
): Promise<AnnouncementItem> => {
  const title = requireString(rawTitle, 'Заповніть заголовок оголошення (щонайменше 3 символи)', 3);
  const text = requireString(rawText, 'Заповніть текст оголошення', 1);
  const date = todayDateString();

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO announcements (title, text, date, author_id) VALUES (?, ?, ?, ?)',
    [title, text, date, actor.id],
  );

  await recordAuditLog(actor.id, 'Опубліковано оголошення', title);

  return {
    id: result.insertId,
    title,
    text,
    date,
    author: actor.name,
  };
};

export const deleteAnnouncement = async (
  actor: AuthUser,
  announcementId: number,
): Promise<void> => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, title FROM announcements WHERE id = ? LIMIT 1',
    [announcementId],
  );
  const existing = rows[0] as { id: number; title: string } | undefined;
  if (!existing) {
    throw notFound('Оголошення не знайдено');
  }

  await pool.execute('DELETE FROM announcements WHERE id = ?', [announcementId]);
  await recordAuditLog(actor.id, 'Видалено оголошення', existing.title);
};

