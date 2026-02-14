import express from "express";
import rideController from "./rideController.js";
import {
  authenticate,
  authorize,
  isDriver,
  hasActiveSubscription,
} from "../middleware/auth.js";

const router = express.Router();

// ------------------
// Passenger routes
// ------------------
router.post(
  "/request",
  authenticate,
  authorize("passenger"),
  hasActiveSubscription,
  rideController.requestRide
);

router.get("/history", authenticate, rideController.getRideHistory);
router.get("/active", authenticate, rideController.getActiveRide);
router.get("/:rideId", authenticate, rideController.getRideDetails);
router.post("/:rideId/cancel", authenticate, rideController.cancelRide);

// ------------------
// Driver routes
// ------------------
router.post(
  "/:rideId/accept",
  authenticate,
  authorize("driver"),
  isDriver,
  rideController.acceptRide
);

router.post(
  "/:rideId/start",
  authenticate,
  authorize("driver"),
  isDriver,
  rideController.startRide
);

router.post(
  "/:rideId/complete",
  authenticate,
  authorize("driver"),
  isDriver,
  rideController.completeRide
);

export default router;
