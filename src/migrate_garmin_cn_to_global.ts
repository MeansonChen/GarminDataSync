import { migrateGarminCN2GarminGlobal } from './utils/garmin_cn';
import { attachLogFile, MIGRATE_CN2GLOBAL_LOG_NAME } from './utils/migration_logger';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

// 迁移日志镜像到 log/ 目录，失败明细单独落 _failed.log
attachLogFile(MIGRATE_CN2GLOBAL_LOG_NAME);

runWithNotify({ label: DIRECTION_LABEL.CN2GLOBAL, action: '迁移' }, migrateGarminCN2GarminGlobal);
