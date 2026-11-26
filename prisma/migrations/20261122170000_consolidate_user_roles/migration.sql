
-- =============================================
-- SMART-POND
-- Migration: Consolidate User Roles
-- Date: 2026-11-22
--
-- Roles:
-- ADMIN
-- MANAGER (Pengelola)
--
-- Existing OPERATOR accounts are migrated
-- to MANAGER without deleting user records.
-- =============================================

-- Step 1:
-- Convert existing OPERATOR accounts
-- into MANAGER accounts.

UPDATE `User`
SET `role` = 'MANAGER'
WHERE `role` = 'OPERATOR';

-- Step 2:
-- Remove OPERATOR from the UserRole enum.

ALTER TABLE `User`
MODIFY COLUMN `role`
ENUM('ADMIN', 'MANAGER')
NOT NULL;

-- =============================================
-- END MIGRATION
-- =============================================
