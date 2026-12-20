import { ConfigService } from '@nestjs/config';
import { createApp } from './app.setup.js';
import type { Configuration } from './config/configuration.js';

const app = await createApp();
const config = app.get<ConfigService<Configuration, true>>(ConfigService);
await app.listen(config.get('port', { infer: true }));
