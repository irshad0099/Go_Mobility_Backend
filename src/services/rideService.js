const db = require("../config/database");
const locationService = require("./locationService");
const { redisClient } = require("../config/redis");
const logger = require("../utils/logger");

class RideService {
  // Create ride request
  async createRideRequest(rideData) {
    const client = await db.pool.connect();

    try {
      await client.query("BEGIN");

      // Generate unique ride code
      const rideCode = "RIDE" + Date.now() + Math.floor(Math.random() * 1000);

      // Insert ride
      const rideResult = await client.query(
        `INSERT INTO rides 
         (ride_code, passenger_id, pickup_location, drop_location, 
          pickup_address, drop_address, base_fare, surge_multiplier,
          total_fare, distance_km, estimated_duration_minutes,
          subscription_id, status)
         VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), 
                 ST_SetSRID(ST_MakePoint($5, $6), 4326), $7, $8, $9, $10,
                 $11, $12, $13, $14, $15)
         RETURNING *`,
        [
          rideCode,
          rideData.passengerId,
          rideData.pickupLocation.longitude,
          rideData.pickupLocation.latitude,
          rideData.dropLocation.longitude,
          rideData.dropLocation.latitude,
          rideData.pickupAddress,
          rideData.dropAddress,
          rideData.baseFare,
          rideData.surgeMultiplier,
          rideData.totalFare,
          rideData.distance,
          rideData.estimatedDuration,
          rideData.subscriptionId,
          "requested",
        ],
      );

      // Store in Redis for quick matching
      await redisClient.setEx(
        `ride:${rideResult.rows[0].id}`,
        300,
        JSON.stringify({
          rideId: rideResult.rows[0].id,
          passengerId: rideData.passengerId,
          pickupLocation: rideData.pickupLocation,
          status: "requested",
        }),
      );

      await client.query("COMMIT");
      return rideResult.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      logger.error("Error creating ride request:", error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Check surge pricing
  async checkSurgePricing(location) {
    try {
      // Get demand in area (simplified logic)
      const demand = await this.getAreaDemand(location);

      // Cap surge at 2x as per requirement
      let surgeMultiplier = 1.0;

      if (demand > 0.7) surgeMultiplier = 1.5;
      if (demand > 0.9) surgeMultiplier = 2.0;

      // For subscription users, no surge
      // This check happens in calculateFare

      return surgeMultiplier;
    } catch (error) {
      logger.error("Error checking surge pricing:", error);
      return 1.0; // Default to no surge
    }
  }

  // Calculate fare
  async calculateFare(pickup, drop, surgeMultiplier, subscriptionId) {
    try {
      // Calculate distance using Google Maps API or PostGIS
      const distance = await locationService.calculateDistance(pickup, drop);

      // Base fare calculation
      const baseFare = 50; // Minimum fare
      const distanceFare = distance * 10; // ₹10 per km
      const timeFare = 1 * 5; // ₹5 per minute (estimate)

      let totalFare = baseFare + distanceFare + timeFare;

      // Apply surge multiplier if no subscription
      if (!subscriptionId) {
        totalFare *= surgeMultiplier;
      }

      // Ensure max 2x cap
      const maxFare = (baseFare + distanceFare + timeFare) * 2;
      totalFare = Math.min(totalFare, maxFare);

      // Platform fee (₹0 or ₹25 as per business rule)
      const platformFee = subscriptionId ? 0 : 25;

      return {
        baseFare,
        distanceFare,
        timeFare,
        surgeMultiplier: subscriptionId ? 1.0 : surgeMultiplier,
        platformFee,
        totalFare: totalFare + platformFee,
        distance,
        estimatedDuration: Math.ceil(distance * 3), // Rough estimate: 3 min per km
      };
    } catch (error) {
      logger.error("Error calculating fare:", error);
      throw error;
    }
  }

  // Accept ride by driver
  async acceptRide(rideId, driverId) {
    const client = await db.pool.connect();

    try {
      await client.query("BEGIN");

      // Check if ride is still available
      const rideCheck = await client.query(
        "SELECT status FROM rides WHERE id = $1 FOR UPDATE",
        [rideId],
      );

      if (rideCheck.rows.length === 0) {
        throw new Error("Ride not found");
      }

      if (rideCheck.rows[0].status !== "requested") {
        throw new Error("Ride is no longer available");
      }

      // Update ride with driver
      const rideResult = await client.query(
        `UPDATE rides 
         SET driver_id = $1, status = 'accepted', updated_at = NOW()
         WHERE id = $2 
         RETURNING *`,
        [driverId, rideId],
      );

      // Update driver availability
      await client.query(
        "UPDATE drivers SET is_available = false WHERE id = $1",
        [driverId],
      );

      // Remove from Redis
      await redisClient.del(`ride:${rideId}`);

      await client.query("COMMIT");

      // Send notification to passenger
      await this.sendNotification(
        rideResult.rows[0].passenger_id,
        "Ride Accepted",
        "Your ride has been accepted by a driver",
      );

      return rideResult.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      logger.error("Error accepting ride:", error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Complete ride
  async completeRide(rideId, driverId) {
    const client = await db.pool.connect();

    try {
      await client.query("BEGIN");

      // Verify driver owns the ride
      const rideCheck = await client.query(
        "SELECT * FROM rides WHERE id = $1 AND driver_id = $2",
        [rideId, driverId],
      );

      if (rideCheck.rows.length === 0) {
        throw new Error("Ride not found or unauthorized");
      }

      // Update ride status
      const rideResult = await client.query(
        `UPDATE rides 
         SET status = 'completed', ride_ended_at = NOW(), updated_at = NOW()
         WHERE id = $1 
         RETURNING *`,
        [rideId],
      );

      // Update driver availability
      await client.query(
        "UPDATE drivers SET is_available = true WHERE id = $1",
        [driverId],
      );

      // Create fare record
      const fareResult = await client.query(
        `INSERT INTO ride_fares 
         (ride_id, base_fare, distance_fare, time_fare, 
          surge_amount, platform_fee, total_amount, driver_earnings)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          rideId,
          rideResult.rows[0].base_fare,
          rideResult.rows[0].total_fare - rideResult.rows[0].base_fare,
          0, // time fare (would be calculated)
          0, // surge amount
          0, // platform fee (0 for subscription)
          rideResult.rows[0].total_fare,
          rideResult.rows[0].total_fare, // Driver gets 100%
        ],
      );

      // Record driver earnings
      await client.query(
        `INSERT INTO driver_earnings 
         (driver_id, ride_id, amount, transaction_type, status)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          driverId,
          rideId,
          rideResult.rows[0].total_fare,
          "ride",
          "pending", // Will be processed by payout service
        ],
      );

      // Generate invoice
      await this.generateInvoice(rideId);

      // Update driver stats
      await client.query(
        `UPDATE drivers 
         SET total_rides = total_rides + 1,
             earnings_total = earnings_total + $1
         WHERE id = $2`,
        [rideResult.rows[0].total_fare, driverId],
      );

      await client.query("COMMIT");

      // Send notifications
      await this.sendNotification(
        rideResult.rows[0].passenger_id,
        "Ride Completed",
        `Your ride has been completed. Fare: ₹${rideResult.rows[0].total_fare}`,
      );

      return {
        ride: rideResult.rows[0],
        fare: fareResult.rows[0],
      };
    } catch (error) {
      await client.query("ROLLBACK");
      logger.error("Error completing ride:", error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Helper methods
  async getAreaDemand(location) {
    // Simplified demand calculation
    // In production, use real-time data from Redis
    return Math.random(); // Random for demo
  }

  async sendNotification(userId, title, message) {
    try {
      await db.query(
        `INSERT INTO notifications 
         (user_id, title, message, notification_type)
         VALUES ($1, $2, $3, $4)`,
        [userId, title, message, "push"],
      );
      // In production, integrate with Firebase Cloud Messaging
    } catch (error) {
      logger.error("Error sending notification:", error);
    }
  }

  async generateInvoice(rideId) {
    try {
      const ride = await db.query(
        `SELECT r.*, u.full_name, u.phone_number
         FROM rides r
         JOIN users u ON r.passenger_id = u.id
         WHERE r.id = $1`,
        [rideId],
      );

      if (ride.rows.length === 0) return;

      const invoiceNumber = "INV" + Date.now();

      // Generate PDF invoice (simplified)
      const invoiceData = {
        invoiceNumber,
        rideId,
        passengerName: ride.rows[0].full_name,
        amount: ride.rows[0].total_fare,
        date: new Date().toISOString(),
      };

      await db.query(
        `INSERT INTO invoices 
         (invoice_number, user_id, ride_id, amount, total_amount, billing_details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          invoiceNumber,
          ride.rows[0].passenger_id,
          rideId,
          ride.rows[0].total_fare,
          ride.rows[0].total_fare,
          JSON.stringify(invoiceData),
        ],
      );
    } catch (error) {
      logger.error("Error generating invoice:", error);
    }
  }
}

module.exports = new RideService();
