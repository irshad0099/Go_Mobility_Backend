import express from "express";
import driverController from "./driverController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// Driver register
router.post("/register",authenticate,authorize("driver"),driverController.createDriverProfile);

// Get driver profile
router.get("/profile",authenticate,authorize("driver"),driverController.getDriverProfile);

// Update availability and location
router.patch("/availability",authenticate,authorize("driver"),driverController.updateAvailability);

// Admin verify/reject driver
router.patch("/:driverId/verify",authenticate,authorize("admin"),driverController.verifyDriver);

// Get all pending drivers (admin only)
router.get("/pending",authenticate,authorize("admin"),driverController.getPendingDrivers);

// Find nearby drivers (passenger or admin)
router.get("/nearby",authenticate,authorize("passenger", "admin"),driverController.getNearbyDrivers);

export default router;
