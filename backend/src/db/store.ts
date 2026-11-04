import fs from 'node:fs';
import path from 'node:path';

import type { Contribution, Event, User } from '../types';

export interface DbShape {
  users: User[];
  events: Event[];
  contributions: Contribution[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

let db: DbShape = { users: [], events: [], contributions: [] };

/**
 * Initialise the store: load the persisted JSON file, or seed it on first run.
 * A JSON file store keeps the backend self-contained for local dev; swap for
 * Postgres/Supabase in production without changing the service layer.
 */
export function initStore(seed: () => DbShape): void {
  if (fs.existsSync(DATA_FILE)) {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    db = JSON.parse(raw) as DbShape;
  } else {
    db = seed();
    persist();
  }
}

export function getDb(): DbShape {
  return db;
}

export function persist(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}
