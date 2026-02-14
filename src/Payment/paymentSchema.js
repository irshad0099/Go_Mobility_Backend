const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const User = require("./User");

const Payment = sequelize.define(
  "Payment",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    currency: { type: DataTypes.STRING, defaultValue: "INR" },
    razorpay_payment_id: DataTypes.STRING,
    razorpay_order_id: DataTypes.STRING,
    payment_method: DataTypes.STRING,
    status: {
      type: DataTypes.ENUM("pending", "success", "failed", "refunded"),
      defaultValue: "pending",
    },
    metadata: DataTypes.JSON,
  },
  {
    tableName: "payments",
    timestamps: true,
    underscored: true,
  },
);

Payment.belongsTo(User, { foreignKey: "user_id" });

module.exports = Payment;
