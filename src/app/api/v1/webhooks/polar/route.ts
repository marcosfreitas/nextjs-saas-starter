import { NextRequest } from 'next/server';
import { PolarWebhookVerifier } from '@/infrastructure/billing/polar.webhook';
import { ok, handleError } from '@/shared/utils/api-handler';
import { checkRateLimit, clientIp } from '@/shared/utils/rate-limit';

// Extend this handler as you add Polar webhook events.
// See: https://docs.polar.sh/webhooks

/**
 * A provider delivers in bursts (one subscription change is several events), so
 * the default budget of a signed-in user would refuse real deliveries. This one
 * is per sender address and runs before the signature check, so a flood of forged
 * requests is refused without paying for an HMAC each.
 */
const WEBHOOK_BUDGET = { limit: 300, window: '60 s' } as const;

export async function POST(req: NextRequest) {
  try {
    await checkRateLimit(`polar-webhook:${clientIp(req.headers)}`, WEBHOOK_BUDGET);

    // The signature is computed over the raw body: read text(), never json().
    const rawBody = await req.text();
    const event = new PolarWebhookVerifier().verify(rawBody, Object.fromEntries(req.headers));

    switch (event.type) {
      case 'subscription.created':
      case 'subscription.updated':
      case 'subscription.canceled':
        // TODO: update subscription in DB
        break;

      case 'order.created':
        // TODO: fulfill one-time purchase
        break;
    }

    return ok({ received: true });
  } catch (err) {
    return handleError(err);
  }
}
