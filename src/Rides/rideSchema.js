const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const User = require("./User");
const Driver = require("./Driver");

const Ride = sequelize.define(
  "Ride",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    ride_code: { type: DataTypes.STRING, unique: true, allowNull: false },
    pickup_location: { type: DataTypes.GEOMETRY("POINT"), allowNull: false },
    drop_location: { type: DataTypes.GEOMETRY("POINT"), allowNull: false },
    pickup_address: DataTypes.TEXT,
    drop_address: DataTypes.TEXT,
    base_fare: DataTypes.DECIMAL(10, 2),
    surge_multiplier: { type: DataTypes.DECIMAL(3, 2), defaultValue: 1 },
    total_fare: DataTypes.DECIMAL(10, 2),
    distance_km: DataTypes.DECIMAL(8, 2),
    estimated_duration_minutes: DataTypes.INTEGER,
    status: {
      type: DataTypes.ENUM(
        "requested",
        "accepted",
        "arrived",
        "ongoing",
        "completed",
        "cancelled",
        "no_drivers",
      ),
      defaultValue: "requested",
    },
    cancelled_by: DataTypes.ENUM("passenger", "driver", "system"),
    cancellation_reason: DataTypes.TEXT,
    ride_started_at: DataTypes.DATE,
    ride_ended_at: DataTypes.DATE,
  },
  {
    tableName: "rides",
    timestamps: true,
    underscored: true,
  },
);

Ride.belongsTo(User, { foreignKey: "passenger_id", as: "passenger" });
Ride.belongsTo(Driver, { foreignKey: "driver_id" });

module.exports = Ride;
