import subscriptionService from "../services/subscriptionService.js";

/* ================================
   Get Available Subscription Plans
================================ */
export const getPlans = async (req, res, next) => {
  try {
    const plans = await subscriptionService.getSubscriptionPlans();

    res.status(200).json({
      status: "success",
      data: plans,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Create Subscription
================================ */
export const createSubscription = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { planId } = req.body;

    const result = await subscriptionService.createSubscription(
      userId,
      planId
    );

    res.status(201).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Process Razorpay Webhook
================================ */
export const handleWebhook = async (req, res, next) => {
  try {
    const webhookBody = req.body;
    const signature = req.headers["x-razorpay-signature"];

    const result = await subscriptionService.verifyAndProcessWebhook(
      webhookBody,
      signature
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
   Get User's Active Subscription
================================ */
export const getUserSubscription = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const subscription =
      await subscriptionService.getUserSubscription(userId);

    res.status(200).json({
      status: "success",
      data: subscription,
    });
  } catch (error) {
    next(error);
  }
};

/* ================================
   Cancel Subscription
================================ */
export const cancelSubscription = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { subscriptionId } = req.params;

    const result = await subscriptionService.cancelSubscription(
      userId,
      subscriptionId
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
