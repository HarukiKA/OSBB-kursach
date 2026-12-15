import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { config } from './config';
import apiRouter from './routes';
import { notFoundHandler } from './middleware/notFound.middleware';
import { errorHandler } from './middleware/error.middleware';

const app = express();
const frontendDir = path.resolve(__dirname, '../../frontend');

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', apiRouter);
app.use(express.static(frontendDir));

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
