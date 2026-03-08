const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const multer = require("multer");

const app = express();

// ================= MIDDLEWARE =================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use("/uploads", express.static("uploads"));

// ================= DATABASE CONNECTION =================
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "complaitdb"
});

db.connect((err) => {
    if (err) {
        console.log("Database connection failed", err);
    } else {
        console.log("Connected to MySQL Database");
    }
});

// ================= MULTER (PHOTO UPLOAD) =================
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads/");
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + "-" + file.originalname);
    }
});

const upload = multer({ storage });

// ================= REGISTER =================
app.post("/register", async (req, res) => {

    const { name, email, password, role } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);

    const sql = "INSERT INTO register (name,email,password,role) VALUES (?,?,?,?)";

    db.query(sql, [name, email, hashedPassword, role], (err, result) => {
        if (err) {
            console.log(err);
            return res.json({ error: "Registration failed" });
        }
        res.json({ message: "Registered Successfully" });
    });

});

// ================= LOGIN =================
app.post("/login", (req, res) => {

    const { email, password } = req.body;

    db.query("SELECT * FROM register WHERE email = ?", [email], async (err, result) => {

        if (err) {
            console.log(err);
            return res.json({ error: "Database error" });
        }

        if (result.length === 0) {
            return res.json({ error: "User not found" });
        }

        const user = result[0];

        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.json({ error: "Wrong password" });
        }

        res.json({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        });
    });
});

// ================= SUBMIT COMPLAINT =================
app.post("/submit-complaint", upload.single("photo"), (req, res) => {

    const { user_id, area, title, description } = req.body;
    const photo = req.file ? req.file.filename : null;

    const sql = `
        INSERT INTO user_complaints 
        (user_id, area, title, description, photo) 
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [user_id, area, title, description, photo], (err, result) => {
        if (err) {
            console.log(err);
            return res.send("Database error");
        }
        res.send("Complaint Submitted Successfully");
    });

});

// ================= GET ALL COMPLAINTS (ADMIN) =================
app.get("/complaints", (req, res) => {

    const sql = `
        SELECT user_complaints.*, register.name 
        FROM user_complaints
        JOIN register ON user_complaints.user_id = register.id
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log(err);
            return res.json([]);
        }
        res.json(result);
    });

});

// ================= UPDATE STATUS =================
app.put("/update-status/:id", (req, res) => {

    const { status } = req.body;

    db.query(
        "UPDATE user_complaints SET status=? WHERE id=?",
        [status, req.params.id],
        (err, result) => {
            if (err) {
                console.log(err);
                return res.send("Update failed");
            }
            res.send("Status Updated");
        }
    );
});

// ================= SERVER START =================
app.listen(3000, () => {
    console.log("Server running on port 3000");
});