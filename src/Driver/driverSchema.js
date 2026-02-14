const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const User = require("../User/User");

const Driver = sequelize.define(
  "Driver",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    license_number: { type: DataTypes.STRING, unique: true },
    vehicle_type: DataTypes.STRING,
    vehicle_number: DataTypes.STRING,
    vehicle_model: DataTypes.STRING,
    vehicle_color: DataTypes.STRING,
    rating: { type: DataTypes.DECIMAL(3, 2), defaultValue: 0.0 },
    total_rides: { type: DataTypes.INTEGER, defaultValue: 0 },
    earnings_total: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0.0 },
    is_available: { type: DataTypes.BOOLEAN, defaultValue: false },
    verification_status: {
      type: DataTypes.ENUM("pending", "verified", "rejected"),
      defaultValue: "pending",
    },
    current_location: {
      type: DataTypes.GEOMETRY("POINT"), // PG & MySQL compatible
    },
  },
  {
    tableName: "drivers",
    timestamps: false,
  },
);

Driver.belongsTo(User, { foreignKey: "user_id" });
User.hasOne(Driver, { foreignKey: "user_id" });

module.exports = Driver;
