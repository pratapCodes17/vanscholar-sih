export type AuditInput = {
  actorId?: string;
  applicationId?: string;
  entityType: string;
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
};

export function createAuditEntry(input: AuditInput) {
  return {
    actorId: input.actorId,
    applicationId: input.applicationId,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    before: input.before,
    after: input.after,
    metadata: input.metadata ?? {},
  };
}
