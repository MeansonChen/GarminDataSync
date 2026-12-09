import { migrateAllGarminGlobal2GarminCN } from './utils/garmin_global';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin Global -> Garmin CN', action: '全量迁移' }, migrateAllGarminGlobal2GarminCN);
