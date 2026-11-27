-- FR-2 design fields.
-- Kolom sudah tersedia pada database sebelumnya.
-- Migration ini hanya memastikan index dan foreign key tersedia.

-- Tambahkan index jika belum tersedia.
SET @idx_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'MaintenanceSchedule'
    AND index_name = 'MaintenanceSchedule_assignedToId_idx'
);

SET @sql = IF(
  @idx_exists = 0,
  'CREATE INDEX `MaintenanceSchedule_assignedToId_idx`
   ON `MaintenanceSchedule` (`assignedToId`)',
  'SELECT ''Index already exists'''
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Tambahkan foreign key jika belum tersedia.
SET @fk_exists = (
  SELECT COUNT(*)
  FROM information_schema.table_constraints
  WHERE constraint_schema = DATABASE()
    AND table_name = 'MaintenanceSchedule'
    AND constraint_name = 'MaintenanceSchedule_assignedToId_fkey'
    AND constraint_type = 'FOREIGN KEY'
);

SET @sql = IF(
  @fk_exists = 0,
  'ALTER TABLE `MaintenanceSchedule`
   ADD CONSTRAINT `MaintenanceSchedule_assignedToId_fkey`
   FOREIGN KEY (`assignedToId`) REFERENCES `User` (`id`)
   ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT ''Foreign key already exists'''
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;