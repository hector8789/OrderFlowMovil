CREATE TYPE "StockMovementReason" AS ENUM ('ORDER', 'RECEIPT', 'LOSS', 'COUNT');

ALTER TABLE "StockMovement"
  -- Hasta ahora todos los movimientos venían de pedidos. El valor por omisión solo rellena esas filas.
  ADD COLUMN "reason" "StockMovementReason" NOT NULL DEFAULT 'ORDER',
  ADD COLUMN "requestHash" TEXT,
  ADD COLUMN "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "StockMovement" ALTER COLUMN "reason" DROP DEFAULT;
UPDATE "StockMovement" SET "recordedAt" = "createdAt";
