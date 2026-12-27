import type { PrismaClient, Prisma } from '@prisma/client';

export interface AuditLogInput {
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/** Records an immutable audit trail entry for every admin action (SAF-4). */
export async function recordAuditLog(
  db: PrismaClient | Prisma.TransactionClient,
  input: AuditLogInput
): Promise<void> {
  await db.auditLog.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      metadata: input.metadata ?? {},
    },
  });
}
