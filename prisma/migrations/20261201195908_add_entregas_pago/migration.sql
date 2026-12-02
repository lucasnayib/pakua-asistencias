-- AlterTable
ALTER TABLE "PagoArancel" ADD COLUMN "montoCuota" INTEGER;

-- CreateTable
CREATE TABLE "EntregaPago" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pagoArancelId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "paidAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reciboExportedAt" DATETIME,
    CONSTRAINT "EntregaPago_pagoArancelId_fkey" FOREIGN KEY ("pagoArancelId") REFERENCES "PagoArancel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "EntregaPago_pagoArancelId_idx" ON "EntregaPago"("pagoArancelId");

-- Datos existentes: cada pago pasa a tener exactamente una entrega con su mismo monto, fecha y
-- estado de recibo. Un pago parcial que ya se había completado con el sistema anterior (todo
-- sumado en un solo monto) queda como una sola entrega y Pagada: no hay forma de saber cómo se
-- dividía.
INSERT INTO "EntregaPago" ("id", "pagoArancelId", "amount", "paidAt", "createdAt", "reciboExportedAt")
SELECT 'ent' || lower(hex(randomblob(11))), "id", "amount", "paidAt", "createdAt", "reciboExportedAt"
FROM "PagoArancel";

-- Valor total de la cuota (regla de 3) para los parciales todavía sin completar; para los ya
-- completados, lo cobrado es el 100%.
UPDATE "PagoArancel"
SET "montoCuota" = CASE
  WHEN "pagoCompletado" = 0 THEN CAST(ROUND("amount" * 100.0 / "porcentajePagado") AS INTEGER)
  ELSE "amount"
END
WHERE "porcentajePagado" IS NOT NULL AND "porcentajePagado" > 0;
