import express from "express";
import subscriptionController from "./subscriptionController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// Public
router.get("/plans", subscriptionController.getPlans);

// Passenger routes
router.get("/my-subscription",authenticate,authorize("passenger"),subscriptionController.getUserSubscription);

router.post("/subscribe",authenticate,authorize("passenger"),subscriptionController.createSubscription);

router.post("/:subscriptionId/cancel",authenticate,authorize("passenger"),
  subscriptionController.cancelSubscription
);

// Webhook (public)
router.post("/webhook", subscriptionController.handleWebhook);

export default router;
