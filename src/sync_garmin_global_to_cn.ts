import { syncGarminGlobal2GarminCN } from './utils/garmin_global';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin Global -> Garmin CN', action: '同步', scope: 'GLOBAL2CN' }, syncGarminGlobal2GarminCN);
