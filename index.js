const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

// Middleware
app.use(cors());
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// Root page
app.get("/", (req, res) => res.sendFile(__dirname + "/views/index.html"));

// Connect to local MongoDB (Compass uses this too)
mongoose.set("strictQuery", false);
mongoose
    .connect("mongodb://127.0.0.1:27017/exercisetracker", {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    })
    .then(() => console.log("MongoDB connected locally"))
    .catch((err) => console.error("MongoDB connection error:", err));

// Schemas & Models
const userSchema = new mongoose.Schema({
    username: { type: String, required: true },
});
const exerciseSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    description: { type: String, required: true },
    duration: { type: Number, required: true },
    date: { type: Date, required: true },
});

const User = mongoose.model("User", userSchema);
const Exercise = mongoose.model("Exercise", exerciseSchema);

// Create user
app.post("/api/users", async (req, res) => {
    try {
        const user = await new User({ username: req.body.username }).save();
        res.json({ username: user.username, _id: user._id });
    } catch {
        res.status(500).json({ error: "Server error" });
    }
});

// List users
app.get("/api/users", async (req, res) => {
    const users = await User.find().select("username _id");
    res.json(users);
});

// Add exercise
app.post("/api/users/:_id/exercises", async (req, res) => {
    try {
        const user = await User.findById(req.params._id);
        if (!user) return res.json({ error: "User not found" });

        const description = req.body.description;
        const duration = parseInt(req.body.duration, 10);
        let date = req.body.date ? new Date(req.body.date) : new Date();
        if (isNaN(date.getTime())) date = new Date();

        const exercise = await new Exercise({
            user_id: user._id,
            description,
            duration,
            date,
        }).save();

        res.json({
            username: user.username,
            description: exercise.description,
            duration: exercise.duration,
            date: exercise.date.toDateString(),
            _id: user._id,
        });
    } catch {
        res.status(500).json({ error: "Server error" });
    }
});

// Get logs
app.get("/api/users/:_id/logs", async (req, res) => {
    try {
        const { from, to, limit } = req.query;
        const user = await User.findById(req.params._id);
        if (!user) return res.json({ error: "User not found" });

        const filter = { user_id: user._id };
        if (from || to) {
            filter.date = {};
            if (from) filter.date.$gte = new Date(from);
            if (to) filter.date.$lte = new Date(to);
        }

        let query = Exercise.find(filter).sort({ date: 1 });
        if (limit) query = query.limit(parseInt(limit, 10));

        const exercises = await query.exec();
        const log = exercises.map((e) => ({
            description: e.description,
            duration: e.duration,
            date: e.date.toDateString(),
        }));

        res.json({
            username: user.username,
            count: log.length,
            _id: user._id,
            log,
        });
    } catch {
        res.status(500).json({ error: "Server error" });
    }
});

// Listener
const listener = app.listen(process.env.PORT || 3000, () => {
    console.log("Your app is listening on port " + listener.address().port);
});
