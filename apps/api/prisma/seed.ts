import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import { CONSENT_VERSION } from '@campus-crush/shared';

const prisma = new PrismaClient();

async function main() {
  const nitp = await prisma.campus.upsert({
    where: { emailDomain: 'nitp.ac.in' },
    update: {},
    create: {
      name: 'NIT Patna',
      city: 'Patna',
      emailDomain: 'nitp.ac.in',
      isApproved: true,
    },
  });

  // Seed an initial unapproved campus example to demonstrate admin domain approval
  await prisma.campus.upsert({
    where: { emailDomain: 'example-college.ac.in' },
    update: {},
    create: {
      name: 'Example College (Pending Approval)',
      city: 'Demo City',
      emailDomain: 'example-college.ac.in',
      isApproved: false,
    },
  });

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@nitp.ac.in').trim().toLowerCase();
  const domain = adminEmail.split('@')[1];
  if (domain === nitp.emailDomain) {
    const now = new Date();
    const adminDob = new Date('1995-01-01T00:00:00.000Z');
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: UserRole.ADMIN },
      create: {
        email: adminEmail,
        campusId: nitp.id,
        role: UserRole.ADMIN,
        status: 'ACTIVE',
        dateOfBirth: adminDob,
        termsAcceptedAt: now,
        privacyAcceptedAt: now,
        consentVersion: CONSENT_VERSION,
        profile: {
          create: {
            name: 'Campus Moderator',
            bio: 'Platform moderation & safety team',
            isSearchable: false,
            visibleFields: [],
          },
        },
      },
    });
    console.log(`Seeded admin account: ${adminEmail} (log in via email OTP)`);
  }

  console.log(`Seeded campus: ${nitp.name} (${nitp.emailDomain})`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
