import fs from 'fs';
import path from 'path';
import { initialProjects } from '../data/mockProjects';
import { initialProcessHandoffLogs, initialProcessPICs } from '../data/mockFactoryOutput';
import { initialOvertimeSchedules } from '../data/mockOvertime';

const DB_DIR = path.resolve(process.cwd(), 'local_data');
const DB_FILE = path.join(DB_DIR, 'factory-erp-db.json');

export function initializeDatabaseIfMissing(): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    console.log('[LAN Sync] Initializing factory ERP database from master line sheet...');
    const initialPayload = {
      version: 1,
      lastModified: Date.now(),
      lastUpdatedBy: 'system-initialization',
      projects: initialProjects,
      handoffLogs: initialProcessHandoffLogs,
      processPICs: initialProcessPICs,
      overtimeSchedules: initialOvertimeSchedules,
      customImages: {},
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialPayload, null, 2), 'utf8');
    console.log('[LAN Sync] Master database created at local_data/factory-erp-db.json with', initialProjects.length, 'styles.');
  }
}

if (process.argv[1]?.includes('seedDb')) {
  initializeDatabaseIfMissing();
}
