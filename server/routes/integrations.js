const express = require("express");
const {
  getDashboardSnapshot,
  getNews,
  getMarkets,
  getWeather,
  getGithubActivity,
  getCalendar,
  getEmailSummary,
  getSystemStats
} = require("../services/integrations");

const router = express.Router();

function endpoint(handler) {
  return async (req, res) => {
    try {
      res.json(await handler(req));
    } catch (error) {
      res.status(502).json({ error: error.message, updatedAt: new Date().toISOString() });
    }
  };
}

router.get("/snapshot", endpoint(getDashboardSnapshot));
router.get("/news", endpoint(getNews));
router.get("/markets", endpoint(getMarkets));
router.get("/weather", endpoint((req) => {
  const { latitude, longitude, label } = req.query;
  if ((latitude && !longitude) || (!latitude && longitude)) {
    throw new Error("Both latitude and longitude are required for live location weather.");
  }

  return getWeather(latitude && longitude ? { latitude, longitude, label: label || "Live location" } : {});
}));
router.get("/github", endpoint(getGithubActivity));
router.get("/calendar", endpoint(getCalendar));
router.get("/email", endpoint(getEmailSummary));
router.get("/system", endpoint(getSystemStats));

module.exports = router;
