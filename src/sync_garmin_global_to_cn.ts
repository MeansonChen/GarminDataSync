import { syncGarminGlobal2GarminCN } from './utils/garmin_global';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.GLOBAL2CN, action: '同步', scope: 'GLOBAL2CN' }, syncGarminGlobal2GarminCN);
