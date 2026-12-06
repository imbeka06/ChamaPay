/**
 * Minimal Paystack stand-in for local end-to-end tests.
 *
 * POST /charge                 -> 200 { status: true, data: { status: 'pay_offline' } }
 * GET  /transaction/verify/:ref -> 200 { status: true, data: { status: 'success' } }
 *
 * It never touches the network and never needs real credentials.
 * Override the port with MOCK_PAYSTACK_PORT.
 */
import http from 'node:http';

const port = Number(process.env.MOCK_PAYSTACK_PORT ?? 4999);

const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');

    if (req.url.startsWith('/charge')) {
      const body = raw ? JSON.parse(raw) : {};
      res.end(
        JSON.stringify({
          status: true,
          message: 'Charge attempted',
          data: {
            reference: body.reference,
            status: 'pay_offline',
            display_text: 'Enter your M-Pesa PIN on your phone',
          },
        }),
      );
      return;
    }

    if (req.url.startsWith('/transaction/verify/')) {
      const reference = decodeURIComponent(req.url.split('/transaction/verify/')[1]);
      res.end(
        JSON.stringify({
          status: true,
          data: {
            reference,
            status: 'success',
            amount: 500000,
            currency: 'KES',
            receipt_number: 'RCT-E2E-1',
            paid_at: new Date().toISOString(),
            gateway_response: 'Approved',
          },
        }),
      );
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ status: false, message: 'Not found' }));
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`mock Paystack listening on http://127.0.0.1:${port}`);
});
