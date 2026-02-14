// src/utils/validators.js
import Joi from "joi";

// Phone number validation
export const validatePhoneNumber = (phoneNumber) => {
  const cleaned = phoneNumber.replace(/[\s-]/g, "");

  const schema = Joi.string()
    .pattern(/^(\+91|91)?[6-9]\d{9}$/)
    .required()
    .messages({
      "string.pattern.base": "Invalid Indian phone number",
      "any.required": "Phone number is required",
    });

  const { error } = schema.validate(cleaned);
  return error ? error.details[0].message : null;
};

// OTP validation
export const validateOTP = (otp) => {
  const schema = Joi.string()
    .pattern(/^\d{6}$/)
    .required()
    .messages({
      "string.pattern.base": "OTP must be 6 digits",
      "any.required": "OTP is required",
    });

  const { error } = schema.validate(otp);
  return error ? error.details[0].message : null;
};

// Ride request validation
export const validateRideRequest = (data) => {
  const schema = Joi.object({
    pickupLocation: Joi.object({
      latitude: Joi.number().required(),
      longitude: Joi.number().required(),
    }).required(),
    dropLocation: Joi.object({
      latitude: Joi.number().required(),
      longitude: Joi.number().required(),
    }).required(),
    pickupAddress: Joi.string().required(),
    dropAddress: Joi.string().required(),
  });

  const { error } = schema.validate(data);
  return error ? error.details[0].message : null;
};

// Location validation
export const validateLocation = (data) => {
  const schema = Joi.object({
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    accuracy: Joi.number().optional(),
    speed: Joi.number().optional(),
  });

  const { error } = schema.validate(data);
  return error ? error.details[0].message : null;
};


