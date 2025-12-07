const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

/**
 * REGISTER – creează un user nou
 */
const registerUser = async (req, res) => {
    const { first_name, last_name, dob, email, phone, password } = req.body;

    try {
        // Verifică dacă email-ul există deja
        const userExists = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );
        if (userExists.rows.length > 0) {
            return res.status(400).json({ error: "Email already in use" });
        }

        // Hash la parolă
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert în DB
        const result = await pool.query(
            `INSERT INTO users (first_name, last_name, dob, email, phone, password)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id`,
            [first_name, last_name, dob, email, phone, hashedPassword]
        );

        return res
            .status(201)
            .json({ message: "User registered successfully", userId: result.rows[0].id });
    } catch (err) {
        console.error("REGISTER error:", err);
        return res.status(500).json({ error: err.message });
    }
};

/**
 * LOGIN – autentificare + JWT cu age
 */
const loginUser = async (req, res) => {
    const { email, password } = req.body;

    try {
        const result = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ message: "User not found" });
        }

        const user = result.rows[0];

        // Compara parola
        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(400).json({ message: "Invalid credentials" });
        }

        // Calculează vârsta
        const age = calculateAge(user.dob);

        // Creează token JWT
        const token = jwt.sign(
            { id: user.id, email: user.email, age },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        return res.json({
            message: "Login successful",
            token,
            user: { id: user.id, email: user.email, age }
        });
    } catch (err) {
        console.error("LOGIN error:", err);
        return res.status(500).json({ error: err.message });
    }
};

/**
 * Helper – calcul vârstă pornind de la dob
 */
function calculateAge(dob) {
    const birthDate = new Date(dob);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    if (
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
            today.getDate() < birthDate.getDate())
    ) {
        age--;
    }

    return age;
}

/**
 * GET PROFILE – user logat (cu JWT)
 */
const getProfile = async (req, res) => {
    const userId = req.user.id;

    try {
        const result = await pool.query(
            "SELECT id, first_name, last_name, dob, email, phone FROM users WHERE id = $1",
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json(result.rows[0]);
    } catch (err) {
        console.error("GET PROFILE error:", err);
        return res.status(500).json({ error: err.message });
    }
};

/**
 * GET ALL USERS – pentru Admin Panel
 */
const getAllUsers = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT id, first_name, last_name, dob, email, phone FROM users ORDER BY id ASC"
        );
        return res.json(result.rows);
    } catch (err) {
        console.error("GET ALL USERS error:", err);
        return res.status(500).json({ error: err.message });
    }
};

/**
 * UPDATE USER – pentru Admin Panel
 * Acceptă câmpuri parțiale, necompletate => păstrează valorile vechi.
 */
const updateUser = async (req, res) => {
    const userId = req.params.id;
    const { first_name, last_name, dob, email, phone, password } = req.body;

    try {
        // Verificăm dacă userul există
        const existing = await pool.query(
            "SELECT * FROM users WHERE id = $1",
            [userId]
        );

        if (existing.rows.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        const current = existing.rows[0];

        // Dacă s-a trimis o parolă nouă, o hash-uim
        let finalPassword = current.password;
        if (password && password.trim() !== "") {
            finalPassword = await bcrypt.hash(password, 10);
        }

        // Folosim câmpurile noi dacă există, altfel pe cele vechi
        const updated = await pool.query(
            `
            UPDATE users
            SET
                first_name = $1,
                last_name = $2,
                dob = $3,
                email = $4,
                phone = $5,
                password = $6
            WHERE id = $7
            RETURNING id, first_name, last_name, dob, email, phone
            `,
            [
                first_name || current.first_name,
                last_name || current.last_name,
                dob || current.dob,
                email || current.email,
                phone || current.phone,
                finalPassword,
                userId
            ]
        );

        return res.json({
            message: "User updated successfully",
            user: updated.rows[0]
        });
    } catch (err) {
        console.error("UPDATE USER error:", err);
        return res.status(500).json({ error: err.message });
    }
};

/**
 * DELETE USER – pentru Admin Panel
 */
const deleteUser = async (req, res) => {
    const userId = req.params.id;

    try {
        const result = await pool.query(
            "DELETE FROM users WHERE id = $1 RETURNING id",
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json({ message: "User deleted successfully" });
    } catch (err) {
        console.error("DELETE USER error:", err);
        return res.status(500).json({ error: err.message });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getProfile,
    getAllUsers,
    updateUser,
    deleteUser
};
