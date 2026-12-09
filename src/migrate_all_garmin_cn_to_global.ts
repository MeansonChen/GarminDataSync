import { migrateAllGarminCN2GarminGlobal } from './utils/garmin_cn';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin CN -> Garmin Global', action: '全量迁移' }, migrateAllGarminCN2GarminGlobal);
