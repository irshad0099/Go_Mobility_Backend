import rideService from "../services/rideService.js";
import locationService from "../services/locationService.js";
import { validateRideRequest } from "../utils/validators.js";

/* ================================
   Request a Ride
================================ */
export const requestRide = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const rideData = req.body;

    // Validate ride request
    const validationError = validateRideRequest(rideData);
    if (validationError) {
      return res.status(400).json({
        status: "error",
        message: validationError,
      });
    }

    // Check surge pricing
    const surgeMultiplier = await rideService.checkSurgePricing(
      rideData.pickupLocation
    );

    // Calculate fare
    const fare = await rideService.calculateFare(
      rideData.pickupLocation,
      rideData.dropLocation,
      surgeMultiplier,
      req.subscription?.id
    );

    // Create ride request
    const ride = await rideService.createRideRequest({
      passengerId: userId,
      pickupLocation: rideData.pickupLocation,
      dropLocation: rideData.dropLocation,
      pickupAddress: rideData.pickupAddress,
      dropAddress: rideData.dropAddress,
      baseFare: fare.baseFare,
      surgeMultiplier,
      totalFare: fare.totalFare,
      distance: fare.distance,
      estimatedDuration: fare.estimatedDuration,
      subscriptionId: req.subscription?.id,
    });

    // Find nearby drivers
    const nearbyDrivers = await locationService.findNearbyDrivers(
      rideData.pickupLocation.latitude,
      rideData.pickupLocation.longitude,
      5 // 5km radius
    );

    // Notify drivers (in real app, use WebSocket)
    if (nearbyDrivers.length > 0) {
      await rideService.notifyDrivers(ride.id, nearbyDrivers);
    } else {
      await rideService.updateRideStatus(ride.id, "no_drivers");
    }

    res.status(201).json({
      status: "success",
      data: {
        ride,
        estimatedFare: fare.totalFare,
        estimatedTime: fare.estimatedDuration,
        nearbyDrivers: nearbyDrivers.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Get Ride Details
================================ */
export const getRideDetails = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const userId = req.user.userId;

    const ride = await rideService.getRideDetails(rideId, userId);

    if (!ride) {
      return res.status(404).json({
        status: "error",
        message: "Ride not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: ride,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Cancel Ride
================================ */
export const cancelRide = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const { reason } = req.body;
    const userId = req.user.userId;

    const result = await rideService.cancelRide(
      rideId,
      userId,
      req.user.role,
      reason
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Get Ride History
================================ */
export const getRideHistory = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 10, status } = req.query;

    const result = await rideService.getRideHistory(
      userId,
      req.user.role,
      parseInt(page),
      parseInt(limit),
      status
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Driver Accepts Ride
================================ */
export const acceptRide = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const driverId = req.driver.id;

    const result = await rideService.acceptRide(rideId, driverId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Start Ride
================================ */
export const startRide = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const driverId = req.driver.id;

    const result = await rideService.startRide(rideId, driverId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Complete Ride
================================ */
export const completeRide = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const driverId = req.driver.id;

    const result = await rideService.completeRide(rideId, driverId);

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Get Active Ride
================================ */
export const getActiveRide = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const role = req.user.role;

    const ride = await rideService.getActiveRide(userId, role);

    res.status(200).json({
      status: "success",
      data: ride,
    });
  } catch (error) {
    next(error);
  }
};
