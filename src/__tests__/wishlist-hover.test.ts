import { describe, it, expect, vi } from 'vitest';

process.env.MONGODB_URI ||= 'mongodb://localhost:27017/alpac-test';
process.env.JWT_SECRET ||= 'test-secret-test-secret';

vi.mock('../models/wishlist.model', () => ({
  Wishlist: {
    findOne: () => ({
      populate: () => ({
        lean: () =>
          Promise.resolve({
            products: [
              {
                _id: 'a',
                name: 'A',
                image: 'a1.jpg',
                price: 10,
                countInStock: 5,
                gallery: ['a2.jpg', 'a3.jpg'],
              },
              { _id: 'b', name: 'B', image: 'b1.jpg', price: 20, countInStock: 0, gallery: [] },
            ],
          }),
      }),
    }),
    create: vi.fn(),
  },
}));

describe('getWishlist', () => {
  it('sends the 2nd image as hoverImage and never the whole gallery', async () => {
    const { getWishlist } = await import('../controllers/wishlist.controller');
    let resolve!: () => void;
    const done = new Promise<void>((r) => (resolve = r));
    const res: any = {
      status() {
        return this;
      },
      json(b: any) {
        this.body = b;
        resolve();
        return this;
      },
    };
    (getWishlist as any)({ user: { _id: 'u1' } }, res, () => resolve());
    await done;
    const [a, b] = res.body.data;
    expect(a.hoverImage).toBe('a2.jpg');
    expect(a).not.toHaveProperty('gallery');
    expect(a.stockStatus).toBe('In Stock');
    expect(b.hoverImage).toBeUndefined();
    expect(b.stockStatus).toBe('Out of Stock');
  });
});
