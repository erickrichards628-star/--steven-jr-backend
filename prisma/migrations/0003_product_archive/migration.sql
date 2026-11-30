ALTER TABLE "Product" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Product_archivedAt_idx" ON "Product"("archivedAt");

ALTER TABLE "Coupon" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Coupon_active_archivedAt_validUntil_idx" ON "Coupon"("active", "archivedAt", "validUntil");
