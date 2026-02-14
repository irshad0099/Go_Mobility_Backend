// routes/payments.js
import express from "express";
import paymentController from "./paymentController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// ------------------
// Admin routes
// ------------------

// Get all payments (Admin only)
router.get(
  "/",
  authenticate,
  authorize("admin"),
  paymentController.getAllPayments
);

// ------------------
// Webhook (public route, no auth)
// ------------------
router.post("/webhook", paymentController.razorpayWebhook);

// ------------------
// Export router
// ------------------
export default router;
