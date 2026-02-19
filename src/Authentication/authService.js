import jwt from "jsonwebtoken";
import CryptoJS from "crypto-js";
import db from "../config/database.js";
import { logger } from "../utils/logger.js";
import { sendOTP } from "../services/notificationService.js";

/**
 * Generate & Send OTP
 */
export const generateAndSendOTP = async (phoneNumber) => {
  try {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const encryptedOTP = CryptoJS.AES.encrypt(
      otp,
      process.env.ENCRYPTION_KEY
    ).toString();

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await db.query(
      `INSERT INTO otp_store (phone_number, otp, expires_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (phone_number) DO UPDATE 
       SET otp = $2, expires_at = $3`,
      [phoneNumber, encryptedOTP, expiresAt]
    );

    await sendOTP(phoneNumber, otp);

    logger.info(`OTP sent to ${phoneNumber}`);
    return { success: true, message: "OTP sent successfully" };
  } catch (error) {
    logger.error("Error generating OTP:", error);
    throw new Error("Failed to send OTP");
  }
};

/**
 * Verify OTP & Login
 */
export const verifyOTPAndLogin = async (phoneNumber, otp) => {
  try {
    const result = await db.query(
      "SELECT otp, expires_at FROM otp_store WHERE phone_number = $1",
      [phoneNumber]
    );

    if (!result.rows.length) {
      throw new Error("OTP not found or expired");
    }

    const { otp: encryptedOTP, expires_at } = result.rows[0];

    if (new Date() > expires_at) {
      await db.query("DELETE FROM otp_store WHERE phone_number = $1", [
        phoneNumber,
      ]);
      throw new Error("OTP expired");
    }

    const bytes = CryptoJS.AES.decrypt(
      encryptedOTP,
      process.env.ENCRYPTION_KEY
    );
    const storedOTP = bytes.toString(CryptoJS.enc.Utf8);

    if (storedOTP !== otp) {
      throw new Error("Invalid OTP");
    }

    let user = await db.query(
      "SELECT * FROM users WHERE phone_number = $1",
      [phoneNumber]
    );

    if (!user.rows.length) {
      const newUser = await db.query(
        `INSERT INTO users (phone_number, role, is_verified)
         VALUES ($1, $2, $3)
         RETURNING id, phone_number, role, is_verified`,
        [phoneNumber, "passenger", true]
      );
      user = newUser;
    } else {
      await db.query(
        "UPDATE users SET is_verified = true WHERE phone_number = $1",
        [phoneNumber]
      );
    }

    const token = generateToken(user.rows[0]);

    await db.query("DELETE FROM otp_store WHERE phone_number = $1", [
      phoneNumber,
    ]);

    return {
      success: true,
      token,
      user: {
        id: user.rows[0].id,
        phoneNumber: user.rows[0].phone_number,
        role: user.rows[0].role,
        isVerified: user.rows[0].is_verified,
      },
    };
  } catch (error) {
    logger.error("Error verifying OTP:", error);
    throw error;
  }
};

/**
 * Generate JWT Token
 */
export const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      phoneNumber: user.phone_number,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

/**
 * Verify JWT Token
 */
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new Error("Invalid token");
  }
};

/**
 * Register Driver
 */
// export const registerDriver = async (userId, driverData) => {
//   const client = await db.connect();

//   try {
//     await client.query("BEGIN");

//     const existingDriver = await client.query(
//       "SELECT * FROM drivers WHERE user_id = $1",
//       [userId]
//     );

//     if (existingDriver.rows.length > 0) {
//       throw new Error("Driver already registered");
//     }

//     const driver = await client.query(
//       `INSERT INTO drivers 
//        (user_id, license_number, vehicle_type, vehicle_number, vehicle_model, vehicle_color) 
//        VALUES ($1, $2, $3, $4, $5, $6) 
//        RETURNING *`,
//       [
//         userId,
//         driverData.licenseNumber,
//         driverData.vehicleType,
//         driverData.vehicleNumber,
//         driverData.vehicleModel,
//         driverData.vehicleColor,
//       ]
//     );

//     await client.query("UPDATE users SET role = $1 WHERE id = $2", [
//       "driver",
//       userId,
//     ]);

//     await client.query("COMMIT");

//     return { success: true, driver: driver.rows[0] };
//   } catch (error) {
//     await client.query("ROLLBACK");
//     logger.error("Error registering driver:", error);
//     throw error;
//   } finally {
//     client.release();
//   }
// };
