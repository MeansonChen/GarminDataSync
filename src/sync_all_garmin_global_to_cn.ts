import { syncAllGarminGlobal2GarminCN } from './utils/garmin_global';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.GLOBAL2CN, action: '全量同步', scope: 'GLOBAL2CN' }, syncAllGarminGlobal2GarminCN);
