import { describe, expect, it } from 'vitest';

import { normalizeNativeMeshError } from '../src/errors';

describe('normalizeNativeMeshError', () => {
  it('preserves a supported stable code and message', () => {
    expect(
      normalizeNativeMeshError({ code: 'E_PERMISSION', message: 'Permission denied' }),
    ).toEqual({ code: 'E_PERMISSION', message: 'Permission denied' });
  });

  it('does not expose unknown native error codes as part of the public contract', () => {
    expect(normalizeNativeMeshError({ code: 'SDK_INTERNAL_913', message: 'Radio failed' })).toEqual(
      {
        code: 'E_UNKNOWN',
        message: 'Radio failed',
      },
    );
  });

  it.each([undefined, null, 'failed', 42])('fails closed for non-error value %s', (value) => {
    expect(normalizeNativeMeshError(value)).toEqual({
      code: 'E_UNKNOWN',
      message: 'Unknown Nearby error',
    });
  });

  it('replaces an empty native message', () => {
    expect(normalizeNativeMeshError({ code: 'E_SEND', message: '   ' })).toEqual({
      code: 'E_SEND',
      message: 'Unknown Nearby error',
    });
  });
});
