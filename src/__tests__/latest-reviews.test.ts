import { describe, it, expect, vi } from 'vitest';

process.env.MONGODB_URI ||= 'mongodb://localhost:27017/alpac-test';
process.env.JWT_SECRET ||= 'test-secret-test-secret';

const products = [
  {
    _id: 'a',
    name: 'A',
    image: 'a.jpg',
    reviews: [
      { _id: 'r1', name: 'One', rating: 5, comment: 'great', createdAt: '2026-11-01T00:00:00Z' },
      { _id: 'r2', name: 'Two', rating: 3, comment: 'ok', createdAt: '2026-11-03T00:00:00Z' },
    ],
  },
  {
    _id: 'b',
    name: 'B',
    image: 'b.jpg',
    reviews: [
      { _id: 'r3', name: 'Three', rating: 4, comment: 'good', createdAt: '2026-11-02T00:00:00Z' },
    ],
  },
  { _id: 'c', name: 'C', image: 'c.jpg', reviews: [] },
];

vi.mock('../models/product.model', () => ({
  Product: { find: () => ({ select: () => ({ lean: () => Promise.resolve(products) }) }) },
}));

describe('getLatestReviews', () => {
  it('returns newest reviews first with the overall average over ALL reviews', async () => {
    const { getLatestReviews } = await import('../controllers/product.controller');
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
    let resolve!: () => void;
    const done = new Promise<void>((r) => (resolve = r));
    (getLatestReviews as any)({ query: { limit: '2' } }, res, () => resolve());
    await done;
    const { average, count, reviews } = res.body.data;
    expect(count).toBe(3);
    expect(average).toBe(4); // (5+3+4)/3
    expect(reviews.map((r: any) => r.name)).toEqual(['Two', 'Three']); // newest first, limited to 2
    expect(reviews[0].product).toMatchObject({ _id: 'a', name: 'A' });
  });
});
