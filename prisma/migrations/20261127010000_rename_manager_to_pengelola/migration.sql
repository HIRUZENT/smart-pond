-- Rename the consolidated operational role from MANAGER to PENGELOLA.
-- Existing account records and all foreign-key relations are preserved.
-- Expand the enum first so the new value can be written safely.
ALTER TABLE `User`
MODIFY COLUMN `role` ENUM('ADMIN', 'MANAGER', 'PENGELOLA') NOT NULL;

UPDATE `User`
SET `role` = 'PENGELOLA'
WHERE `role` = 'MANAGER';

ALTER TABLE `User`
MODIFY COLUMN `role` ENUM('ADMIN', 'PENGELOLA') NOT NULL;
