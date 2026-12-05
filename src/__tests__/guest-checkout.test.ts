import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGODB_URI ||= 'mongodb://localhost:27017/alpac-test';
process.env.JWT_SECRET ||= 'test-secret-test-secret';

// ---- DB layer mocks (these tests exercise controller/validator logic, not MongoDB) ----
const productDocs: Record<string, any> = {};
const createdOrders: any[] = [];
let previousOrders = 0;
const cartClear = vi.fn();

vi.mock('../models/product.model', () => ({
  Product: {
    findById: vi.fn((id: string) => ({ session: () => Promise.resolve(productDocs[id] ?? null) })),
  },
}));
vi.mock('../models/order.model', () => ({
  Order: {
    countDocuments: vi.fn(() => Promise.resolve(previousOrders)),
    findOne: vi.fn(() => Promise.resolve(null)),
    create: vi.fn((docs: any[]) => {
      const order = { _id: new mongoose.Types.ObjectId(), ...docs[0] };
      createdOrders.push(order);
      return Promise.resolve([order]);
    }),
  },
}));
vi.mock('../models/cart.model', () => ({
  Cart: { findOneAndUpdate: (...args: unknown[]) => cartClear(...args) },
}));
vi.mock('../utils/sendEmail', () => ({ sendEmail: vi.fn() }));

const PRODUCT_A = new mongoose.Types.ObjectId().toString();
const PRODUCT_B = new mongoose.Types.ObjectId().toString();

const makeProduct = (id: string, price: number, extra: Record<string, unknown> = {}) => ({
  _id: id,
  name: `Product ${id.slice(-4)}`,
  image: 'img.jpg',
  price,
  isActive: true,
  countInStock: 50,
  ...extra,
});

const validBody = (overrides: Record<string, unknown> = {}) => ({
  orderItems: [{ product: PRODUCT_A, quantity: 1 }],
  customer: { name: 'Guest Buyer', phone: '01012345678' },
  shippingAddress: { street: '1 Nile St', city: 'Dokki', state: 'Giza' },
  ...overrides,
});

// Calls the real createOrder controller with a fake req/res
async function placeOrder(body: any, user?: any) {
  const { createOrder } = await import('../controllers/order.controller');
  const res: any = {
    statusCode: 200,
    status(c: number) {
      this.statusCode = c;
      return this;
    },
  };
  let error: Error | undefined;
  // asyncHandler doesn't return its promise, so wait for the response (or next(err)) explicitly
  await new Promise<void>((resolve) => {
    res.json = (b: any) => {
      res.body = b;
      resolve();
      return res;
    };
    (createOrder as any)({ body, user }, res, (e: Error) => {
      error = e;
      resolve();
    });
  });
  return { res, error };
}

beforeEach(() => {
  createdOrders.length = 0;
  cartClear.mockClear();
  previousOrders = 0;
  for (const k of Object.keys(productDocs)) delete productDocs[k];
  productDocs[PRODUCT_A] = makeProduct(PRODUCT_A, 100);
  productDocs[PRODUCT_B] = makeProduct(PRODUCT_B, 300);
  vi.spyOn(mongoose, 'startSession').mockResolvedValue({
    startTransaction() {},
    commitTransaction: async () => {},
    abortTransaction: async () => {},
    endSession() {},
  } as any);
});

describe('shipping rule', () => {
  it('charges a flat 50 EGP below 499 and is free from 499', async () => {
    const { calculateShipping } = await import('../utils/shipping');
    expect(calculateShipping(0)).toBe(50);
    expect(calculateShipping(498.99)).toBe(50);
    expect(calculateShipping(499)).toBe(0);
    expect(calculateShipping(1200)).toBe(0);
  });
});

describe('createOrder: guest checkout', () => {
  it('lets a guest order: no account, no discount, shipping added, cart untouched', async () => {
    const { res, error } = await placeOrder(validBody());
    expect(error).toBeUndefined();
    expect(res.statusCode).toBe(201);

    const order = createdOrders[0];
    expect(order.user).toBeUndefined();
    expect(order.customer).toMatchObject({ name: 'Guest Buyer', phone: '01012345678' });
    expect(order.isFirstOrder).toBe(false);
    expect(order.discountPrice).toBe(0);
    expect(order.itemsPrice).toBe(100);
    expect(order.shippingPrice).toBe(50);
    expect(order.totalPrice).toBe(150);
    expect(order.shippingAddress.country).toBe('Egypt');
    expect(cartClear).not.toHaveBeenCalled(); // guests have no server cart
  });

  it('gives guests free shipping at/above 499', async () => {
    const { error } = await placeOrder(
      validBody({ orderItems: [{ product: PRODUCT_B, quantity: 2 }] })
    );
    expect(error).toBeUndefined();
    expect(createdOrders[0].itemsPrice).toBe(600);
    expect(createdOrders[0].shippingPrice).toBe(0);
    expect(createdOrders[0].totalPrice).toBe(600);
  });
});

describe('createOrder: logged-in customers', () => {
  const user = {
    _id: new mongoose.Types.ObjectId().toString(),
    name: 'Member',
    email: 'm@example.com',
    phone: '01099999999',
  };

  it('applies 10% off a registered first order, prefilling contact details from the account', async () => {
    const { error } = await placeOrder(validBody({ customer: undefined }), user);
    expect(error).toBeUndefined();
    const order = createdOrders[0];
    expect(order.user).toBe(user._id);
    expect(order.customer).toMatchObject({
      name: 'Member',
      email: 'm@example.com',
      phone: '01099999999',
    });
    expect(order.isFirstOrder).toBe(true);
    expect(order.discountPrice).toBe(10);
    expect(order.shippingPrice).toBe(50);
    expect(order.totalPrice).toBe(140); // 100 - 10 + 50
    expect(cartClear).toHaveBeenCalledTimes(1);
  });

  it('judges free shipping on the subtotal BEFORE the first-order discount', async () => {
    productDocs[PRODUCT_A] = makeProduct(PRODUCT_A, 510); // 510 -> discount 51 -> 459 paid, still free shipping
    const { error } = await placeOrder(validBody(), user);
    expect(error).toBeUndefined();
    const order = createdOrders[0];
    expect(order.discountPrice).toBe(51);
    expect(order.shippingPrice).toBe(0);
    expect(order.totalPrice).toBe(459);
  });

  it('gives no discount once the customer already has an order', async () => {
    previousOrders = 1;
    await placeOrder(validBody(), user);
    expect(createdOrders[0].isFirstOrder).toBe(false);
    expect(createdOrders[0].discountPrice).toBe(0);
    expect(createdOrders[0].totalPrice).toBe(150);
  });
});

describe('order endpoint input rules (validator + optionalAuth)', () => {
  let app: express.Express;

  beforeAll(async () => {
    const { orderValidator } = await import('../middleware/validator.middleware');
    const { optionalAuth } = await import('../middleware/auth.middleware');
    const { xssSanitizer } = await import('../middleware/sanitize.middleware');
    app = express();
    app.use(express.json());
    app.use(xssSanitizer);
    app.post('/orders', optionalAuth as any, orderValidator as any, (req: any, res) =>
      res.json({ guest: !req.user, body: req.body })
    );
    app.use((err: Error, _req: any, res: any, _next: any) =>
      res.status(res.statusCode >= 400 ? res.statusCode : 500).json({ message: err.message })
    );
  });

  it('accepts a guest order with no ZIP code and no email', async () => {
    const res = await request(app).post('/orders').send(validBody());
    expect(res.status).toBe(200);
    expect(res.body.guest).toBe(true);
  });

  it('treats an invalid/expired token as a guest instead of rejecting', async () => {
    const res = await request(app)
      .post('/orders')
      .set('Authorization', 'Bearer not-a-real-token')
      .send(validBody());
    expect(res.status).toBe(200);
    expect(res.body.guest).toBe(true);
  });

  it('requires a phone number', async () => {
    const res = await request(app)
      .post('/orders')
      .send(validBody({ customer: { name: 'No Phone' } }));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/phone/i);
  });

  it('only accepts real governorates', async () => {
    const bad = await request(app)
      .post('/orders')
      .send(validBody({ shippingAddress: { street: 'x', city: 'y', state: 'Atlantis' } }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/governorate/i);
  });

  it('rejects a malformed optional email', async () => {
    const res = await request(app)
      .post('/orders')
      .send(validBody({ customer: { name: 'A', phone: '01012345678', email: 'nope' } }));
    expect(res.status).toBe(400);
  });
});
