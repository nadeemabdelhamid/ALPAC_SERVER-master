import express from 'express';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  acceptOrder,
  declineOrder,
  updateOrderStatus,
  deleteOrder,
} from '../controllers/order.controller';
import { verifyToken, verifyAdmin, optionalAuth } from '../middleware/auth.middleware';
import {
  orderValidator,
  orderStatusValidator,
  mongoIdParamValidator,
  adminNoteValidator,
} from '../middleware/validator.middleware';

const router = express.Router();

// /api/orders
router.get('/myOrders', verifyToken, getMyOrders);
// Guests can order too: auth is optional (logged-in users get their first-order discount)
router.post('/', optionalAuth, orderValidator, createOrder);
router.put('/:id/cancel', verifyToken, mongoIdParamValidator('id'), cancelOrder);

// Admin
router.get('/', verifyToken, verifyAdmin, getAllOrders);
// Owner or admin (ownership is enforced inside the controller)
router.get('/:id', verifyToken, mongoIdParamValidator('id'), getOrderById);
router.put(
  '/:id/accept',
  verifyToken,
  verifyAdmin,
  mongoIdParamValidator('id'),
  adminNoteValidator,
  acceptOrder
);
router.put(
  '/:id/decline',
  verifyToken,
  verifyAdmin,
  mongoIdParamValidator('id'),
  adminNoteValidator,
  declineOrder
);
router.put(
  '/:id/status',
  verifyToken,
  verifyAdmin,
  mongoIdParamValidator('id'),
  orderStatusValidator,
  updateOrderStatus
);
router.delete('/:id', verifyToken, verifyAdmin, mongoIdParamValidator('id'), deleteOrder);

export { router as orderRouter };
