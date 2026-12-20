import { createApp } from './app.setup.js';
import { loadConfiguration } from './config/configuration.js';

const configuration = loadConfiguration(process.env);
const app = await createApp(configuration);
await app.listen(configuration.port);
