export type NativeMeshErrorCode =
  | 'E_ACCEPT'
  | 'E_ADVERTISE'
  | 'E_ADVERTISE_STOP'
  | 'E_CONNECT'
  | 'E_DISCONNECT'
  | 'E_DISCOVERY'
  | 'E_DISCOVERY_STOP'
  | 'E_INVALID_CONNECTION'
  | 'E_INVALID_ENDPOINT'
  | 'E_INVALID_NAME'
  | 'E_INVALID_SERVICE'
  | 'E_PAYLOAD_SIZE'
  | 'E_PERMISSION'
  | 'E_REJECT'
  | 'E_SEND'
  | 'E_STOP_ALL'
  | 'E_UNKNOWN';

export interface NativeMeshFailure {
  readonly code: NativeMeshErrorCode;
  readonly message: string;
}

const KNOWN_CODES: ReadonlySet<string> = new Set<NativeMeshErrorCode>([
  'E_ACCEPT',
  'E_ADVERTISE',
  'E_ADVERTISE_STOP',
  'E_CONNECT',
  'E_DISCONNECT',
  'E_DISCOVERY',
  'E_DISCOVERY_STOP',
  'E_INVALID_CONNECTION',
  'E_INVALID_ENDPOINT',
  'E_INVALID_NAME',
  'E_INVALID_SERVICE',
  'E_PAYLOAD_SIZE',
  'E_PERMISSION',
  'E_REJECT',
  'E_SEND',
  'E_STOP_ALL',
]);

export function normalizeNativeMeshError(reason: unknown): NativeMeshFailure {
  if (typeof reason !== 'object' || reason === null) {
    return { code: 'E_UNKNOWN', message: 'Unknown Nearby error' };
  }

  const candidate = reason as { readonly code?: unknown; readonly message?: unknown };
  const code =
    typeof candidate.code === 'string' && KNOWN_CODES.has(candidate.code)
      ? (candidate.code as NativeMeshErrorCode)
      : 'E_UNKNOWN';
  const message =
    typeof candidate.message === 'string' && candidate.message.trim().length > 0
      ? candidate.message
      : 'Unknown Nearby error';
  return { code, message };
}
