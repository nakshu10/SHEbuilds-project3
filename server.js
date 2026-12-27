require('dotenv').config();
const path = require('path');
const express = require('express');
const connectDB = require('./config/db');
const taskRoutes = require('./routes/taskRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({
    message: 'Task Management API is running.',
    database: 'connected',
  });
});
app.use('/api/tasks', taskRoutes);
app.use('/api', notFound);
app.use(errorHandler);

async function startServer() {
  await connectDB();
  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => console.log(`Task Manager is ready at http://localhost:${port}`));
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Unable to start the server: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = app;
