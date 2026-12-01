import express from 'express';
import { config } from './config';
import healthRoutes from './routes/health.routes';

const app = express();

app.use(express.json());
app.use('/api', healthRoutes);

app.listen(config.port, () => {
  console.log(`Server is running on http://localhost:${config.port}`);
});

