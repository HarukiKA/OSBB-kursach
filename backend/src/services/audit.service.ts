import { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { formatDateTime } from '../utils/validation';

export interface AuditLogEntry {
  id: number;
  userId: number | null;
  user: string;
  action: string;
  details: string;
  time: string;
  createdAt: string;
}

interface AuditLogRow extends RowDataPacket {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  details: string;
  created_at: Date | string;
}

export interface AuditLogFilter {
  limit?: number;
  userId?: number;
  action?: string;
}

export const recordAuditLog = async (
  userId: number | null,
  action: string,
  details = '',
  executor: Pool | PoolConnection = pool,
): Promise<void> => {
  await executor.execute(
    'INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)',
    [userId, action, details],
  );
};

export const getAuditLogs = async (
  filter: AuditLogFilter = {},
): Promise<AuditLogEntry[]> => {
  const limit = Math.min(Math.max(filter.limit ?? 100, 1), 500);
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filter.userId !== undefined) {
    conditions.push('al.user_id = ?');
    params.push(filter.userId);
  }
  if (filter.action) {
    conditions.push('al.action LIKE ?');
    params.push(`%${filter.action}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT al.id, al.user_id, u.name AS user_name, al.action, al.details, al.created_at
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.user_id
    ${whereClause}
    ORDER BY al.created_at DESC, al.id DESC
    LIMIT ?
  `;
  params.push(limit);

  const [rows] = await pool.query<AuditLogRow[]>(sql, params);

  return rows.map((row) => {
    const createdAt =
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString();
    return {
      id: row.id,
      userId: row.user_id,
      user: row.user_name ?? 'Система',
      action: row.action,
      details: row.details ?? '',
      time: formatDateTime(row.created_at),
      createdAt,
    };
  });
};

