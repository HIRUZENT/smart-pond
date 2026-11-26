-- Add MQTT configuration fields to SensorDevice.
-- Existing Firebase path is retained for legacy telemetry compatibility.
ALTER TABLE `SensorDevice`
  ADD COLUMN `deviceType` VARCHAR(40) NOT NULL DEFAULT 'SENSOR',
  ADD COLUMN `mqttTopic` VARCHAR(191) NULL,
  ADD COLUMN `mqttEndpoint` VARCHAR(255) NULL,
  ADD COLUMN `tokenCiphertext` TEXT NULL;
