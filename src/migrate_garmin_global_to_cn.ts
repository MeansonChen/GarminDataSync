import { migrateGarminGlobal2GarminCN } from './utils/garmin_global';
import { attachLogFile, MIGRATE_GLOBAL2CN_LOG_NAME } from './utils/migration_logger';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

// 迁移日志镜像到 log/ 目录，失败明细单独落 _failed.log
attachLogFile(MIGRATE_GLOBAL2CN_LOG_NAME);

runWithNotify({ label: DIRECTION_LABEL.GLOBAL2CN, action: '迁移' }, migrateGarminGlobal2GarminCN);
