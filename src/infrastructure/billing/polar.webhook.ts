import { validateEvent, WebhookVerificationError } from '@polar-sh/sdk/webhooks';
import type { BillingWebhookEvent, IBillingWebhookVerifier } from '@/core/billing/contracts';
import { assertEnv } from '@/shared/config/assert-env';
import { ExternalApiError, ForbiddenError } from '@/shared/errors';

/**
 * Verifies a Polar webhook delivery (Standard Webhooks HMAC over the raw body).
 *
 * Separate from PolarProvider because it needs only the webhook secret: the route
 * that receives deliveries should not fail for a missing API access token.
 */
export class PolarWebhookVerifier implements IBillingWebhookVerifier {
  private readonly secret: string;

  constructor() {
    this.secret = assertEnv('POLAR_WEBHOOK_SECRET');
  }

  verify(rawBody: string, headers: Record<string, string>): BillingWebhookEvent {
    try {
      const event = validateEvent(rawBody, headers, this.secret);
      return { type: event.type, data: event.data };
    } catch (err) {
      if (err instanceof WebhookVerificationError) throw new ForbiddenError('Invalid signature.');
      // A verified signature over a payload the SDK cannot parse (an event type
      // newer than the SDK, for example). Not the caller's fault: answer 502 so
      // the provider retries. Only the error's name is logged: the SDK's
      // validation error carries the whole delivery, customer data included.
      console.error('[Polar] Webhook payload could not be parsed:', err instanceof Error ? err.name : 'unknown error');
      throw new ExternalApiError('Polar', 'Webhook payload could not be parsed.');
    }
  }
}
