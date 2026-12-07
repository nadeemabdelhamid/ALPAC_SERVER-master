import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { Product, IProductBase, IFormattedProduct } from '../models/product.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { successResponse } from '../utils/apiResponse';

export const getProducts = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const products = await Product.find({ isActive: { $ne: false } })
    .select(
      '_id name image description ingredients howToUse category brand healthGoal price oldPrice discountPercentage rating numReviews countInStock reviews offer gallery'
    )
    .lean();

  const formattedProducts: IFormattedProduct[] = products.map((product: any) => {
    const status = product.countInStock > 0 ? 'In Stock' : 'Out of Stock';
    const rest = { ...product };
    delete rest.countInStock;
    const hoverImage: string | undefined = rest.gallery?.[0]; // 2nd image, shown on card hover
    delete rest.gallery;
    return {
      ...rest,
      stockStatus: status,
      hoverImage,
    };
  });

  successResponse(res, formattedProducts, 'Products retrieved successfully');
});

export const getTopRatedProducts = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const products = await Product.find({ isActive: { $ne: false } })
      .sort({ rating: -1, numReviews: -1 })
      .limit(8)
      .select(
        '_id name image description category brand healthGoal price oldPrice discountPercentage rating numReviews countInStock offer gallery'
      )
      .lean();

    const formattedProducts = products.map((product: any) => {
      const status = product.countInStock > 0 ? 'In Stock' : 'Out of Stock';
      const rest = { ...product };
      delete rest.countInStock;
      const hoverImage: string | undefined = rest.gallery?.[0]; // 2nd image, shown on card hover
      delete rest.gallery;
      return { ...rest, stockStatus: status, hoverImage };
    });

    successResponse(res, formattedProducts, 'Top rated products retrieved successfully');
  }
);

export const getNewArrivals = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const products = await Product.find({ isActive: { $ne: false } })
    .sort({ createdAt: -1 })
    .limit(8)
    .select(
      '_id name image description category brand healthGoal price oldPrice discountPercentage rating numReviews countInStock offer gallery'
    )
    .lean();

  const formattedProducts = products.map((product: any) => {
    const status = product.countInStock > 0 ? 'In Stock' : 'Out of Stock';
    const rest = { ...product };
    delete rest.countInStock;
    const hoverImage: string | undefined = rest.gallery?.[0]; // 2nd image, shown on card hover
    delete rest.gallery;
    return { ...rest, stockStatus: status, hoverImage };
  });

  successResponse(res, formattedProducts, 'New arrivals retrieved successfully');
});

export const getProductById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const product = await Product.findOne({ _id: req.params.id, isActive: { $ne: false } }).lean();

  if (product) {
    const productBase = product as unknown as IProductBase;
    const status = productBase.countInStock > 0 ? 'In Stock' : 'Out of Stock';
    const rest = { ...productBase } as any;
    delete rest.countInStock;

    const productObj: IFormattedProduct = {
      ...rest,
      stockStatus: status,
    };

    successResponse(res, productObj, 'Product details retrieved successfully');
  } else {
    res.status(404);
    throw new Error('Product not found');
  }
});

export const getAllProducts = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const products = await Product.find({});
  successResponse(res, products, 'Products retrieved successfully');
});

export const getAdminProductById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const product = await Product.findById(req.params.id);

    if (product) {
      successResponse(res, product, 'Product details retrieved successfully');
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  }
);

export const deleteProduct = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const product = await Product.findById(req.params.id);

    if (product) {
      await Product.deleteOne({ _id: product._id });
      successResponse(res, null, 'Product removed successfully');
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  }
);

export const createProduct = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const {
      name,
      price,
      description,
      image,
      category,
      brand,
      healthGoal,
      countInStock,
      oldPrice,
      discountPercentage,
      offer,
      ingredients,
      howToUse,
      gallery,
      goodFor,
      avoid,
    } = req.body;

    const product = new Product({
      name,
      price,
      user: req.user._id,
      image,
      category,
      brand,
      healthGoal,
      countInStock,
      oldPrice: oldPrice || 0,
      discountPercentage: discountPercentage || 0,
      numReviews: 0,
      description,
      offer: offer || { buy: 0, get: 0, isActive: false },
      ingredients: ingredients || '',
      howToUse: howToUse || '',
      gallery: gallery || [],
      goodFor: goodFor || [],
      avoid: avoid || [],
    });

    const createdProduct = await product.save();
    successResponse(res, createdProduct, 'Product created successfully', 201);
  }
);

export const updateProduct = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const {
      name,
      price,
      description,
      image,
      category,
      brand,
      healthGoal,
      countInStock,
      oldPrice,
      discountPercentage,
      offer,
      isActive,
      ingredients,
      howToUse,
      gallery,
      goodFor,
      avoid,
    } = req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
      product.name = name !== undefined ? name : product.name;
      product.price = price !== undefined ? price : product.price;
      product.description = description !== undefined ? description : product.description;
      product.image = image !== undefined ? image : product.image;
      product.category = category !== undefined ? category : product.category;
      product.brand = brand !== undefined ? brand : product.brand;
      product.healthGoal = healthGoal !== undefined ? healthGoal : product.healthGoal;
      product.countInStock = countInStock !== undefined ? countInStock : product.countInStock;
      product.oldPrice = oldPrice !== undefined ? oldPrice : product.oldPrice;
      product.discountPercentage =
        discountPercentage !== undefined ? discountPercentage : product.discountPercentage;
      product.offer = offer !== undefined ? offer : product.offer;
      product.isActive = isActive !== undefined ? isActive : product.isActive;
      (product as any).ingredients =
        ingredients !== undefined ? ingredients : (product as any).ingredients;
      (product as any).howToUse = howToUse !== undefined ? howToUse : (product as any).howToUse;
      if (gallery !== undefined) product.gallery = gallery;
      if (goodFor !== undefined) product.goodFor = goodFor;
      if (avoid !== undefined) product.avoid = avoid;

      const updatedProduct = await product.save();
      successResponse(res, updatedProduct, 'Product updated successfully');
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  }
);

export const createProductReview = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const { rating, comment } = req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
      const alreadyReviewed = product.reviews.find(
        (r: { userId?: { toString: () => string } }) =>
          r.userId?.toString() === req.user._id.toString()
      );

      if (alreadyReviewed) {
        res.status(400);
        throw new Error('Product already reviewed');
      }

      const review = {
        name: req.user.name,
        rating: Number(rating),
        comment,
        userId: req.user._id,
      };

      product.reviews.push(review);

      product.numReviews = product.reviews.length;

      product.rating =
        product.reviews.reduce((acc: number, item: { rating: number }) => item.rating + acc, 0) /
        product.reviews.length;

      await product.save();
      successResponse(res, null, 'Review added successfully', 201);
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  }
);

export const deleteProductReview = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const product = await Product.findById(req.params.id);

    if (product) {
      const reviewIndex = product.reviews.findIndex(
        (r: { _id: { toString: () => string } }) => r._id.toString() === req.params.reviewId
      );

      if (reviewIndex === -1) {
        res.status(404);
        throw new Error('Review not found');
      }

      product.reviews.splice(reviewIndex, 1);

      product.numReviews = product.reviews.length;

      if (product.numReviews > 0) {
        product.rating =
          product.reviews.reduce((acc: number, item: { rating: number }) => item.rating + acc, 0) /
          product.reviews.length;
      } else {
        product.rating = 0;
      }

      await product.save();
      successResponse(res, null, 'Review removed successfully');
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  }
);

/**
 * Admin: add a genuine customer review on behalf of a reviewer
 * (e.g. testimonials collected via WhatsApp / Instagram / in store).
 */
export const createAdminProductReview = asyncHandler(
  async (req: AuthRequest, res: Response): Promise<void> => {
    const { name, rating, comment, date } = req.body;

    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }

    const review: Record<string, unknown> = {
      name,
      rating: Number(rating),
      comment,
      addedByAdmin: true,
    };
    if (date) {
      review.createdAt = new Date(date);
    }

    product.reviews.push(review);
    product.numReviews = product.reviews.length;
    product.rating =
      product.reviews.reduce((acc: number, item: { rating: number }) => item.rating + acc, 0) /
      product.reviews.length;

    await product.save();
    successResponse(res, null, 'Review added successfully', 201);
  }
);

/** Latest reviews across every active product of a brand (for the brand page) */
export const getBrandReviews = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const brand = String(req.query.brand || '').trim();
  if (!brand) {
    res.status(400);
    throw new Error('Brand is required');
  }
  const limit = Math.min(Number(req.query.limit) || 12, 50);

  const products = await Product.find({
    isActive: { $ne: false },
    brand: new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  })
    .select('_id name image reviews')
    .lean();

  const reviews = products
    .flatMap((p: any) =>
      (p.reviews || []).map((r: any) => ({
        _id: r._id,
        name: r.name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        product: { _id: p._id, name: p.name, image: p.image },
      }))
    )
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);

  successResponse(res, reviews, 'Brand reviews retrieved successfully');
});

/** Latest customer reviews across the store plus the overall rating (home page) */
export const getLatestReviews = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(Number(req.query.limit) || 6, 20);

  const products = await Product.find({ isActive: { $ne: false } })
    .select('_id name image reviews')
    .lean();

  const all = products.flatMap((p: any) =>
    (p.reviews || []).map((r: any) => ({
      _id: r._id,
      name: r.name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      product: { _id: p._id, name: p.name, image: p.image },
    }))
  );

  const count = all.length;
  const average = count
    ? Number((all.reduce((sum: number, r: any) => sum + r.rating, 0) / count).toFixed(1))
    : 0;
  const reviews = all
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);

  successResponse(res, { average, count, reviews }, 'Latest reviews retrieved successfully');
});
