require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

const port = process.env.PORT || 3000;
const connectDB = require('./config/db');
connectDB();

// CORS config
app.use(cors({
	origin: 'http://localhost:5173', // React frontend
	credentials: true,
}));

// Initialize workers
require('./workers/videoWorker');

app.use(express.json());

// Basic test route
app.get('/', (req, res) => {
	res.json({ message: 'Server running' });
});

// Routes
const authRoute = require('./routes/auth');
app.use('/api/auth', authRoute);

const uploadRoute = require('./routes/upload');
app.use('/api/upload', uploadRoute);

// import video routes
const videoRoutes = require('./routes/videos');
app.use('/api/videos', videoRoutes);
const channelRoutes = require('./routes/channel');
app.use('/api/channels', channelRoutes);
// Start server
app.listen(port, () => {
	console.log(`App is running on port ${port}`);
});