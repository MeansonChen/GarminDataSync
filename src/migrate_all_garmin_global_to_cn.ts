import { migrateAllGarminGlobal2GarminCN } from './utils/garmin_global';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.GLOBAL2CN, action: '全量迁移' }, migrateAllGarminGlobal2GarminCN);
