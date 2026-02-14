const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const User = require("./User");

const Subscription = sequelize.define(
  "UserSubscription",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    razorpay_subscription_id: DataTypes.STRING,
    razorpay_mandate_id: DataTypes.STRING,
    status: {
      type: DataTypes.ENUM("active", "cancelled", "expired", "pending"),
      defaultValue: "active",
    },
    start_date: DataTypes.DATE,
    end_date: DataTypes.DATE,
    auto_renew: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  {
    tableName: "user_subscriptions",
    timestamps: true,
    underscored: true,
  },
);

Subscription.belongsTo(User, { foreignKey: "user_id" });
User.hasMany(Subscription, { foreignKey: "user_id" });

module.exports = Subscription;
