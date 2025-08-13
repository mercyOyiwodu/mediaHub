const express = require('express');
const AuthController = require('../controllers/authController');

const router = express.Router();

// Auth routes
router.post('/register', AuthController.register);
router.post('/login', AuthController.login);
router.get('/profile', AuthController.authenticateToken, AuthController.getProfile);
router.post('/logout', AuthController.logout);

module.exports = { router, authenticateToken: AuthController.authenticateToken };