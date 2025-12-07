const express = require('express');
const {
    registerUser,
    loginUser,
    getProfile,
    getAllUsers,
    updateUser,
    deleteUser
} = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * AUTH BASIC
 */
router.post('/register', registerUser);
router.post('/login', loginUser);

/**
 * PROFILE (JWT protected)
 * Clientul trebuie să trimită Authorization: Bearer <token>
 */
router.get('/profile', verifyToken, getProfile);

/**
 * ADMIN LOGIN – simplu, doar cu parolă hardcodată.
 * NU are legătură cu JWT-ul userilor normali.
 */
router.post('/admin-login', (req, res) => {
    const { password } = req.body;
    const ADMIN_PASSWORD = "admin123"; // schimbă aici dacă vrei altă parolă

    if (password === ADMIN_PASSWORD) {
        const adminToken = "admin_authenticated_" + Date.now();
        return res.json({ success: true, token: adminToken });
    } else {
        return res.status(401).json({ message: "Invalid admin password" });
    }
});

/**
 * USERS CRUD pentru Admin Panel
 * Le lăsăm fără verifyToken ca să fie mai simplu pentru proiect
 * (dacă vrei, ulterior poți pune o verificare pe admin_token)
 */

// READ – listă de toți userii
router.get('/users', getAllUsers);

// UPDATE – actualizare user după id
router.put('/users/:id', updateUser);

// DELETE – ștergere user după id
router.delete('/users/:id', deleteUser);

module.exports = router;
