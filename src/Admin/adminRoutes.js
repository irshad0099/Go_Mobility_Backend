import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { authenticate } from "../middleware/auth.js";
import admin from "./adminController.js";

const router = express.Router(); 

// Order matters: authenticate first, then adminAuth
router.use(authenticate); // attach req.user
router.use(adminAuth); // check role = admin

// Dashboard
router.get("/dashboard", admin.getDashboardStats);

// User management
router.get("/users", admin.getAllUsers);
router.patch("/users/:userId/toggle", admin.toggleUserStatus);

// Driver verification
router.get("/drivers/pending", admin.getPendingDrivers);
router.patch("/drivers/:driverId/verify", admin.verifyDriver);

// Ride monitoring
router.get("/rides", admin.getAllRides);
router.get("/rides/:rideId", admin.getRideById);

// Payments
router.get("/payments", admin.getAllPayments);

// Subscriptions
router.get("/subscriptions", admin.getAllSubscriptions);

// Analytics
router.get("/analytics/rides", admin.getRideAnalytics);

export default router; 
