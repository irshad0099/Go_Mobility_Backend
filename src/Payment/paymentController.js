// controllers/paymentController.js
import crypto from "crypto";
import { Payment, Subscription, Ride } from "../User/index.js";

/* ================================
   Razorpay Webhook
================================ */
export const razorpayWebhook = async (req, res) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    const signature = crypto
      .createHmac("sha256", secret)
      .update(JSON.stringify(req.body))
      .digest("hex");

    if (signature !== req.headers["x-razorpay-signature"]) {
      return res.status(400).json({ message: "Invalid signature" });
    }

    const { event, payload } = req.body;

    /* -------- Subscription Activated -------- */
    if (event === "subscription.activated") {
      const subId = payload.subscription.entity.id;

      await Subscription.update(
        {
          status: "active",
          start_date: new Date(),
        },
        {
          where: { razorpay_subscription_id: subId },
        }
      );
    }

    /* -------- Subscription Cancelled -------- */
    if (event === "subscription.cancelled") {
      const subId = payload.subscription.entity.id;

      await Subscription.update(
        {
          status: "cancelled",
        },
        {
          where: { razorpay_subscription_id: subId },
        }
      );
    }

    /* -------- Payment Captured (Ride / Subscription) -------- */
    if (event === "payment.captured") {
      const payment = payload.payment.entity;

      await Payment.create({
        user_id: payment.notes?.user_id,
        ride_id: payment.notes?.ride_id || null,
        subscription_id: payment.notes?.subscription_id || null,
        amount: payment.amount / 100,
        currency: payment.currency,
        razorpay_payment_id: payment.id,
        razorpay_order_id: payment.order_id,
        payment_method: payment.method,
        status: "success",
        metadata: payment,
      });
    }

    res.json({ status: "ok" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Admin: Get all payments
================================ */
export const getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.findAll();
    res.json({ success: true, data: payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
