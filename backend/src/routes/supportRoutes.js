const router = require("express").Router();
const { contactLimiter } = require("../middleware/rateLimit");
const supportController = require("../controllers/supportController");

router.post("/contact", contactLimiter, supportController.submitContact);

module.exports = router;
