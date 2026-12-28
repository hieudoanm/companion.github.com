import { afterEach, describe, expect, it, vi } from 'vitest';

const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
  vi.restoreAllMocks();
});

describe('createLogger', () => {
  it('writes prefixed and unprefixed messages outside production', async () => {
    process.env.NODE_ENV = 'test';
    vi.resetModules();
    const { createLogger } = await import('@/shared/logger');
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    createLogger('content').info('hello', 1);
    createLogger('').warn('plain');

    expect(info).toHaveBeenCalledWith(
      '[GITHUB]',
      expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/),
      'content',
      'hello',
      1
    );
    expect(warn).toHaveBeenCalledWith(
      '[GITHUB]',
      expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/),
      'plain'
    );
  });

  it('suppresses debug logging but keeps warnings in production', async () => {
    process.env.NODE_ENV = 'production';
    vi.resetModules();
    const { createLogger } = await import('@/shared/logger');
    const debug = vi
      .spyOn(console, 'debug')
      .mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const logger = createLogger('content');
    logger.debug('hidden');
    logger.log('hidden');
    logger.info('hidden');
    logger.error('visible');

    expect(debug).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      '[GITHUB]',
      expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/),
      'content',
      'visible'
    );
  });
});
