import {
  generateAndSendOTP,
  verifyOTPAndLogin,
  generateToken,
  verifyToken,
} from "./authService.js";
import { validatePhoneNumber, validateOTP } from "../utils/validators.js";
import db from "../config/database.js";

/* ================================
   Send OTP
================================ */
export const signup = async(req, res) => {
   try{
      const {fullName, email, phoneNumber } = req.body;

      if(!fullName || !email || !phoneNumber){
         return res.status(400).json({
            success:false,
            message:"All fields are required"
         })
      }

      const phoneError = validatePhoneNumber(phoneNumber);
      if(phoneError){
         return res.status(400).json({
             success:false,
             message: phoneError
         })
      }

      const existingUser = await User.findOne({where: {phoneNumber}});
      if(existingUser && existingUser.isVerified){
         return res.status(400).json({
             success:false,
             message:"User already Exists. Please Sign in"
         })
      }

      const otp = generateOTP();
      const user = existingUser ? existingUser : await User.create({fullName, email, phoneNumber});

      user.otp = otp;
      user.otpExpiresAt = getOtpExpiry();
      await user.save();

      console.log("SignUp OTP:",otp);

      return res.status(200).json({
          success:true,
          message:"OTP sent. Please verify your phone number. "
      });

   }catch(error){
        console.log(error);
        res.status(500).json({
            success:fale,
            message:error.message
        })
   }
}

export const verifySignupOtp = async(req, res) => {
    try{
       const {phoneNumber, otp} = req.body;

       const phoneError = validatePhoneNumber(phoneNumber);
       if(phoneError){
          return res.status(400).json({
              success:false,
              message:phoneError
          })
       }

       const otpError = validateOTP(otp);
       if(otpError){
          return res.status(400).json({
              success:flase,
              message: otpError
          })
       }

       const user = await User.findOne(({where:{phoneNumber}}));
       if(!user){
          return res.status(400).json({
            success:false,
            message:"User not found"
          })
       }

       if(user.otp !== otp || user.otpExpiresAt < newDate()){
          return res.status(400).json({
              success: false,
              message: "Invalid or expired OTP"
          });
       }

       user.isVerified = true,
       user.otp = null,
       user.otpExpiresAt = null,
       user.lastLoginAt = newDate();
       await user.save();

       return res.status(200).json({
          success:true,
          message: "Signup successful",
          user: {
           id: user.id,
           fullName: user.fullName,
           phoneNumber: user.phoneNumber,
          },
       });

    }catch(error){
        console.error(err);
        res.status(500).json({ success: false, message: "Server error" });
    }
}

export const signin = async(req,res) => {
    try{
     const { phoneNumber } = req.body;

    const phoneError = validatePhoneNumber(phoneNumber);
    if (phoneError) {
      return res.status(400).json({ success: false, message: phoneError });
    }

    const user = await User.findOne({
      where: { phoneNumber, isVerified: true },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found. Please sign up.",
      });
    }

    const otp = generateOTP();
    user.otp = otp;
    user.otpExpiresAt = getOtpExpiry();
    await user.save();

    // Send OTP
    console.log("Signin OTP:", otp);

    return res.json({
      success: true,
      message: "OTP sent for login",
    });
    }catch(error){
      console.error(err);
      res.status(500).json({ success: false, message: "Server error" });
    }
}

export const verifySigninOtp = async(req,res) => {
   try{
     const { phoneNumber, otp } = req.body;

    const phoneError = validatePhoneNumber(phoneNumber);
    if (phoneError) return res.status(400).json({ success: false, message: phoneError });

    const otpError = validateOTP(otp);
    if (otpError) return res.status(400).json({ success: false, message: otpError });

    const user = await User.findOne({
      where: { phoneNumber, isVerified: true },
    });

    if (!user || user.otp !== otp || user.otpExpiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    user.otp = null;
    user.otpExpiresAt = null;
    user.lastLoginAt = new Date();
    await user.save();

    return res.json({
      success: true,
      message: "Login successful",
      user: {
        id: user.id,
        role: user.role,
      },
    });
   }catch(error){
      console.error(err);
      res.status(500).json({ success: false, message: "Server error" });
   }
}

export const sendOTP = async (req, res, next) => {
  try {
    const { phoneNumber } = req.body;

    // Validate phone number
    const validationError = validatePhoneNumber(phoneNumber);
    if (validationError) {
      return res.status(400).json({
        status: "error",
        message: validationError,
      });
    }

    const result = await authService.generateAndSendOTP(phoneNumber);

    res.status(200).json({
      status: "success",
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Verify OTP and Login
================================ */
export const verifyOTP = async (req, res, next) => {
  try {
    const { phoneNumber, otp } = req.body;

    // Validate inputs
    const phoneError = validatePhoneNumber(phoneNumber);
    const otpError = validateOTP(otp);

    if (phoneError || otpError) {
      return res.status(400).json({
        status: "error",
        message: phoneError || otpError,
      });
    }

    const result = await authService.verifyOTPAndLogin(phoneNumber, otp);

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Get Current User Profile
================================ */
export const getProfile = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const result = await db.query(
      `SELECT u.*, 
              d.license_number, d.vehicle_type, d.vehicle_number,
              d.rating, d.total_rides, d.earnings_total,
              s.status as subscription_status
       FROM users u
       LEFT JOIN drivers d ON u.id = d.user_id
       LEFT JOIN user_subscriptions s 
              ON u.id = s.user_id AND s.status = 'active'
       WHERE u.id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Register as Driver
================================ */
// export const registerDriver = async (req, res, next) => {
//   try {
//     const userId = req.user.userId;
//     const driverData = req.body;

//     const result = await authService.registerDriver(userId, driverData);

//     res.status(201).json({
//       status: "success",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

/* ================================
   Logout
================================ */
export const logout = async (req, res, next) => {
  try {
    // Token invalidation handled client-side for now
    res.status(200).json({
      status: "success",
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
};
