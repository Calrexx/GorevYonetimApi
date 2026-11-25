const express = require('express');
const logger = require('./middleware/logger');
const yoneticiRouter = require('./routes/yonetimapi');
const { notFoundHandler, errorHandler } = require('./middleware/dogrula');
const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(logger);

app.use('/yonetimapi', yoneticiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;