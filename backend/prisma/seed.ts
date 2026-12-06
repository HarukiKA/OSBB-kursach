import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { Role } from '../src/generated/prisma/enums';

const DEMO_USERS: Array<{ email: string; password: string; name: string; role: Role }> = [
  { email: 'owner@osbb.ua', password: 'owner123', name: 'Олена Коваль', role: Role.owner },
  { email: 'staff@osbb.ua', password: 'staff123', name: 'Іван Мельник', role: Role.staff },
  { email: 'admin@osbb.ua', password: 'admin123', name: 'Адміністратор', role: Role.admin },
  { email: 'petrenko@osbb.ua', password: 'owner123', name: 'Петро Петренко', role: Role.owner },
];

async function main() {
  for (const u of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash, active: true },
      create: { email: u.email, name: u.name, role: u.role, passwordHash, active: true },
    });
  }
  console.log(`Seeded ${DEMO_USERS.length} demo users.`);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
