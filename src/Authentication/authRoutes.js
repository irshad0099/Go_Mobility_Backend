import express from "express";
import {
  signup,
  verifySignupOtp,
  signin,
  verifySigninOtp,
  sendOTP,
  verifyOTP,
  getProfile,
  logout
} from "./authController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();
// Public routes
router.post("/signup",signup);
router.post("/verify-signup-otp",verifySignupOtp);
router.post("/signin",signin);
router.post("/verify-signin-otp",verifySigninOtp);
router.post("/send-otp", sendOTP);
router.post("/verify-otp", verifyOTP);

// Protected routes
router.get("/profile", authenticate, getProfile);
// router.post("/driver/register", authenticate, authController.registerDriver);
router.post("/logout", authenticate, logout);

export default router;
