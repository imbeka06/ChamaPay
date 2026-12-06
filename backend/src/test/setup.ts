// Loaded before the test modules so config/store see a hermetic environment.
process.env.CHAMAPAY_TEST = '1';
process.env.JWT_SECRET = 'test-secret';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_chamapay_unit';
