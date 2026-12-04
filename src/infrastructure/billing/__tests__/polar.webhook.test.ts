/**
 * @jest-environment node
 */
import { PolarWebhookVerifier } from '../polar.webhook';
import { ConfigurationError, ForbiddenError } from '@/shared/errors';

describe('PolarWebhookVerifier', () => {
  const saved = process.env.POLAR_WEBHOOK_SECRET;
  afterEach(() => {
    if (saved === undefined) delete process.env.POLAR_WEBHOOK_SECRET;
    else process.env.POLAR_WEBHOOK_SECRET = saved;
  });

  it('refuses to start without the webhook secret', () => {
    delete process.env.POLAR_WEBHOOK_SECRET;
    expect(() => new PolarWebhookVerifier()).toThrow(ConfigurationError);
  });

  it('answers 403 for a delivery whose signature does not match', () => {
    process.env.POLAR_WEBHOOK_SECRET = 'test-secret';
    const verifier = new PolarWebhookVerifier();
    const headers = {
      'webhook-id': 'msg_1',
      'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
      'webhook-signature': 'v1,Zm9yZ2Vk',
    };
    const body = JSON.stringify({ type: 'order.created', data: {} });
    expect(() => verifier.verify(body, headers)).toThrow(ForbiddenError);
  });

  it('answers 403 when the signature headers are missing', () => {
    process.env.POLAR_WEBHOOK_SECRET = 'test-secret';
    expect(() => new PolarWebhookVerifier().verify('{}', {})).toThrow(ForbiddenError);
  });
});
