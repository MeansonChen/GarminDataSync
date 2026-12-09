import { getGaminCNClient } from './utils/garmin_cn';
import { getGaminGlobalClient } from './utils/garmin_global';
import { migrateGarminWellnessByDateRange } from './utils/garmin_wellness';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin CN -> Garmin Global', action: 'Wellness 迁移' }, async () => {
    const clientCN = await getGaminCNClient();
    const clientGlobal = await getGaminGlobalClient();
    if (!clientCN || !clientGlobal) {
        throw new Error('佳明登录失败，无法开始迁移');
    }
    await migrateGarminWellnessByDateRange(clientCN, clientGlobal);
});
