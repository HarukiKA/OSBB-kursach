import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';
import { config } from './index';

function buildMariaDbConfig() {
  let host = config.db.host;
  let port = config.db.port;
  let user = config.db.user;
  let password = config.db.password;
  let database = config.db.database;
  let useSsl = process.env.DB_SSL === 'true';

  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl && (host === 'localhost' || host === '127.0.0.1' || !process.env.DB_HOST)) {
    try {
      const parsed = new URL(dbUrl);
      if (parsed.hostname && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
        host = parsed.hostname;
        port = Number(parsed.port) || 3306;
        user = decodeURIComponent(parsed.username);
        password = decodeURIComponent(parsed.password);
        database = parsed.pathname.replace(/^\//, '');
        if (parsed.searchParams.get('ssl-mode') || parsed.searchParams.get('ssl')) {
          useSsl = true;
        }
      }
    } catch {
      // ignore invalid DATABASE_URL
    }
  }

  return {
    host,
    port,
    user,
    password,
    database,
    connectionLimit: process.env.VERCEL ? 5 : 10,
    allowPublicKeyRetrieval: true,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const adapter = new PrismaMariaDb(buildMariaDbConfig());

export const prisma = new PrismaClient({ adapter });
