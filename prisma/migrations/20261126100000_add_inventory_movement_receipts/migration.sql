ALTER TABLE `InventoryMovement`
  ADD COLUMN `receiptName` VARCHAR(191) NULL,
  ADD COLUMN `receiptMime` VARCHAR(60) NULL,
  ADD COLUMN `receiptData` MEDIUMBLOB NULL;
