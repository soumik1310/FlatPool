const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '10kb' }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, message: { message: 'Too many attempts. Please try again in 15 minutes.' }, standardHeaders: true, legacyHeaders: false }));
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/residents', require('./routes/residentRoutes'));
app.use('/api/requests', require('./routes/requestRoutes'));

// Serve the built React app, if present, from the same server
const clientDist = path.join(__dirname, '../client/dist');
app.use(express.static(clientDist));
app.get(/^(?!\/api).*/, (req, res, next) => res.sendFile(path.join(clientDist, 'index.html'), (err) => err && next()));

app.use(notFound);
app.use(errorHandler);

module.exports = app;