import { createApp } from './app';
import { config } from './config';
import { seedDb } from './db/seed';
import { initStore } from './db/store';

initStore(seedDb);

const app = createApp();
app.listen(config.port, () => {
  console.log(`ChamaPay API listening on http://localhost:${config.port}`);
});
