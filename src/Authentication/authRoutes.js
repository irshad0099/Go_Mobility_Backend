import express from "express";
import authController from "./authController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();
// Public routes
router.post("/signup",authController.signup);
router.post("/verify-signup-otp",authController.verifySignupOtp);
router.post("/signin",authController.signin);
router.post("/verify-signin-otp",authController.verifySigninOtp);
router.post("/send-otp", authController.sendOTP);
router.post("/verify-otp", authController.verifyOTP);

// Protected routes
router.get("/profile", authenticate, authController.getProfile);
router.post("/driver/register", authenticate, authController.registerDriver);
router.post("/logout", authenticate, authController.logout);

export default router;
