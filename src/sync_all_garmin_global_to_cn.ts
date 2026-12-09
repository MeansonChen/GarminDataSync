import { syncAllGarminGlobal2GarminCN } from './utils/garmin_global';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin Global -> Garmin CN', action: '全量同步', scope: 'GLOBAL2CN' }, syncAllGarminGlobal2GarminCN);
