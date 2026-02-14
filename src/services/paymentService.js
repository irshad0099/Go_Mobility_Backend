// src/services/paymentService.js
const Razorpay = require("razorpay");
const crypto = require("crypto");
const db = require("../config/database");
const logger = require("../utils/logger");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

class PaymentService {
  // Create Razorpay subscription
  async createSubscription(userId, planId, phoneNumber) {
    try {
      const plan = await db.query(
        "SELECT * FROM subscription_plans WHERE id = $1",
        [planId],
      );

      if (plan.rows.length === 0) {
        throw new Error("Plan not found");
      }

      // Create Razorpay subscription
      const subscription = await razorpay.subscriptions.create({
        plan_id: `plan_${planId}`, // Should match Razorpay plan ID
        total_count: 12, // 12 months
        customer_notify: 1,
        notes: {
          userId: userId.toString(),
          planId: planId.toString(),
        },
      });

      // Create mandate for UPI auto-pay
      const mandate = await razorpay.subscriptions.createMandate({
        subscription_id: subscription.id,
        method: "upi",
        bank_account: {
          // Bank details for mandate
        },
      });

      // Store in database
      const dbSubscription = await db.query(
        `INSERT INTO user_subscriptions 
         (user_id, plan_id, razorpay_subscription_id, razorpay_mandate_id, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [userId, planId, subscription.id, mandate.id, "pending"],
      );

      return {
        subscription: dbSubscription.rows[0],
        razorpaySubscription: subscription,
        mandate: mandate,
      };
    } catch (error) {
      logger.error("Error creating subscription:", error);
      throw error;
    }
  }

  // Verify Razorpay webhook signature
  verifyWebhookSignature(body, signature) {
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(JSON.stringify(body))
      .digest("hex");

    return expectedSignature === signature;
  }

  // Process subscription webhook
  async processSubscriptionWebhook(event, payload) {
    try {
      const { subscription_id, status } = payload;

      // Update subscription status
      await db.query(
        `UPDATE user_subscriptions 
         SET status = $1, 
             start_date = CASE WHEN $1 = 'active' THEN NOW() ELSE start_date END,
             end_date = CASE WHEN $1 = 'active' THEN NOW() + INTERVAL '30 days' ELSE end_date END
         WHERE razorpay_subscription_id = $2`,
        [status, subscription_id],
      );

      // Log payment
      if (payload.payment_id) {
        await db.query(
          `INSERT INTO payments 
           (user_id, subscription_id, amount, razorpay_payment_id, status)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            payload.notes?.userId,
            (
              await db.query(
                "SELECT id FROM user_subscriptions WHERE razorpay_subscription_id = $1",
                [subscription_id],
              )
            ).rows[0]?.id,
            payload.amount / 100, // Convert from paisa to rupees
            payload.payment_id,
            status,
          ],
        );
      }

      logger.info(
        `Processed webhook for subscription ${subscription_id}: ${status}`,
      );
    } catch (error) {
      logger.error("Error processing webhook:", error);
      throw error;
    }
  }

  // Initiate driver payout
  async initiateDriverPayout(driverId, amount, upiId) {
    try {
      // In production, integrate with Razorpay Payouts or UPI
      // For now, simulate payout

      const payout = await db.query(
        `UPDATE driver_earnings 
         SET status = 'paid', 
             upi_transaction_id = $1,
             payout_date = NOW()
         WHERE driver_id = $2 AND status = 'pending'
         RETURNING *`,
        [generateTransactionId(), driverId],
      );

      logger.info(`Payout initiated for driver ${driverId}: ₹${amount}`);

      return payout.rows;
    } catch (error) {
      logger.error("Error initiating payout:", error);
      throw error;
    }
  }
}

function generateTransactionId() {
  return "TXN" + Date.now() + Math.floor(Math.random() * 1000);
}

module.exports = new PaymentService();
