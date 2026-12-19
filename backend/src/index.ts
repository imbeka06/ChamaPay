import { createApp } from './app';
import { config, isPaystackConfigured } from './config';
import { seedDb } from './db/seed';
import { initStore } from './db/store';
import { reconcilePendingPayments } from './services/payments.service';
import { reconcilePayouts } from './services/payouts.service';

initStore(seedDb);

const app = createApp();
app.listen(config.port, () => {
  console.log(`ChamaPay API listening on http://localhost:${config.port}`);
});

// Background payment sweep: a paid M-Pesa charge must become 'success' even
// when the Paystack webhook does not reach this server (for example a local
// tunnel that is not registered in the Paystack dashboard).
const RECONCILE_INTERVAL_MS = 20_000;

if (isPaystackConfigured()) {
  const sweep = () => {
    reconcilePendingPayments()
      .then((summary) => {
        if (summary.confirmed || summary.failed) {
          console.log(
            `Payment sweep: ${summary.confirmed} confirmed, ${summary.failed} failed`,
          );
        }
      })
      .catch(() => {
        /* provider unreachable: try again on the next sweep */
      })
      .finally(() => {
        // Send or check automatic payouts to organisers.
        reconcilePayouts()
          .then((payouts) => {
            if (payouts.paid || payouts.failed) {
              console.log(
                `Payout sweep: ${payouts.paid} sent, ${payouts.processing} processing, ${payouts.failed} failed`,
              );
            }
            if (payouts.errors.length) {
              console.log(`Payout sweep errors: ${payouts.errors.join('; ')}`);
            }
          })
          .catch(() => {
            /* provider unreachable: try again on the next sweep */
          });
      });
  };
  const first = setTimeout(sweep, 3_000) as unknown as { unref(): void };
  first.unref();
  const timer = setInterval(sweep, RECONCILE_INTERVAL_MS) as unknown as { unref(): void };
  timer.unref();
}
