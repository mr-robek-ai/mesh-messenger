export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';

export interface JoinRequest {
  readonly id: string;
  readonly serverId: string;
  readonly requesterUserId: string;
  readonly requesterFingerprint: string;
  readonly status: JoinRequestStatus;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly expiresAt: number;
  readonly decidedByUserId?: string;
  readonly finalizedMembershipEventId?: string;
}

export interface CreateJoinRequestInput {
  readonly id: string;
  readonly serverId: string;
  readonly requesterUserId: string;
  readonly requesterFingerprint: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}

export type JoinRequestEvent =
  | {
      readonly type: 'approve';
      readonly at: number;
      readonly administratorUserId: string;
      readonly administratorAuthorized: boolean;
      readonly finalizedMembershipEventId: string;
    }
  | {
      readonly type: 'reject';
      readonly at: number;
      readonly administratorUserId: string;
      readonly administratorAuthorized: boolean;
    }
  | { readonly type: 'cancel'; readonly at: number; readonly requesterUserId: string }
  | { readonly type: 'expire'; readonly at: number };

export interface JoinRateLimitPolicy {
  readonly maximumRequests: number;
  readonly windowMs: number;
}

function identifier(value: string, field: string, maximum = 128): string {
  if (value.length < 1 || value.length > maximum) throw new Error(`Invalid ${field}`);
  return value;
}

function timestamp(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

export function createJoinRequest(input: CreateJoinRequestInput): JoinRequest {
  const createdAt = timestamp(input.createdAt, 'createdAt');
  const expiresAt = timestamp(input.expiresAt, 'expiresAt');
  if (expiresAt <= createdAt) throw new Error('Join request must expire after creation');
  return Object.freeze({
    id: identifier(input.id, 'id'),
    serverId: identifier(input.serverId, 'serverId'),
    requesterUserId: identifier(input.requesterUserId, 'requesterUserId'),
    requesterFingerprint: identifier(input.requesterFingerprint, 'requesterFingerprint', 256),
    status: 'pending',
    createdAt,
    updatedAt: createdAt,
    expiresAt,
  });
}

export function applyJoinRequestEvent(request: JoinRequest, event: JoinRequestEvent): JoinRequest {
  if (request.status !== 'pending') throw new Error(`Join request is already ${request.status}`);
  const at = timestamp(event.at, 'event timestamp');
  if (at < request.updatedAt) throw new Error('Join request event timestamp cannot move backwards');

  if (event.type === 'expire') {
    if (at < request.expiresAt) throw new Error('Join request cannot expire before expiresAt');
    return Object.freeze({ ...request, status: 'expired', updatedAt: at });
  }
  if (at >= request.expiresAt) throw new Error('Join request decision is too late');

  switch (event.type) {
    case 'approve':
      if (!event.administratorAuthorized) throw new Error('Administrator is not authorized');
      return Object.freeze({
        ...request,
        status: 'approved',
        updatedAt: at,
        decidedByUserId: identifier(event.administratorUserId, 'administratorUserId'),
        finalizedMembershipEventId: identifier(
          event.finalizedMembershipEventId,
          'finalizedMembershipEventId',
        ),
      });
    case 'reject':
      if (!event.administratorAuthorized) throw new Error('Administrator is not authorized');
      return Object.freeze({
        ...request,
        status: 'rejected',
        updatedAt: at,
        decidedByUserId: identifier(event.administratorUserId, 'administratorUserId'),
      });
    case 'cancel':
      if (event.requesterUserId !== request.requesterUserId) {
        throw new Error('Only the requester can cancel a join request');
      }
      return Object.freeze({ ...request, status: 'cancelled', updatedAt: at });
  }
}

export function isJoinRequestRateLimited(
  priorRequestTimestamps: readonly number[],
  now: number,
  policy: JoinRateLimitPolicy,
): boolean {
  timestamp(now, 'rate-limit timestamp');
  if (!Number.isSafeInteger(policy.maximumRequests) || policy.maximumRequests < 1) {
    throw new Error('maximumRequests must be a positive safe integer');
  }
  if (!Number.isSafeInteger(policy.windowMs) || policy.windowMs < 1) {
    throw new Error('windowMs must be a positive safe integer');
  }
  const windowStart = Math.max(0, now - policy.windowMs);
  let requestsInWindow = 0;
  for (const requestAt of priorRequestTimestamps) {
    timestamp(requestAt, 'prior request timestamp');
    if (requestAt > now) throw new Error('Prior request timestamp cannot be in the future');
    if (requestAt >= windowStart) requestsInWindow += 1;
  }
  return requestsInWindow >= policy.maximumRequests;
}
