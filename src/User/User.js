import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    phoneNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      field: "phone_number",
    },

    email: {
      type: DataTypes.STRING,
      unique: true,
      validate: { isEmail: true },
    },

    fullName: {
      type: DataTypes.STRING,
      field: "full_name",
    },

    role: {
      type: DataTypes.ENUM(
        "passenger",
        "driver",
        "admin",
        "super_admin"
      ),
      allowNull: false,
      defaultValue: "passenger",
    },

    profilePictureUrl: {
      type: DataTypes.TEXT,
      field: "profile_picture_url",
    },

    isVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: "is_verified",
    },

    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "is_active",
    },

    otp: DataTypes.STRING,

    otpExpiresAt: {
      type: DataTypes.DATE,
      field: "otp_expires_at",
    },

    lastLoginAt: {
      type: DataTypes.DATE,
      field: "last_login_at",
    },
  },
  {
    tableName: "users",
    timestamps: true,
    underscored: true,
    paranoid: true,

    indexes: [
      { unique: true, fields: ["phone_number"] },
      { unique: true, fields: ["email"] },
      { fields: ["role"] },
      { fields: ["is_active"] },
    ],

    scopes: {
      admin: { where: { role: "admin" } },
      super_admin: { where: { role: "super_admin" } },
      driver: { where: { role: "driver" } },
      passenger: { where: { role: "passenger" } },
    },
  }
);

export default User;
