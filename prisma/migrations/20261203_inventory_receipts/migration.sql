-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "minimum" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventorySupplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,

    CONSTRAINT "InventorySupplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryCommand" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryCommand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceipt" (
    "id" TEXT NOT NULL,
    "sequence" SERIAL NOT NULL,
    "supplierId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" TEXT NOT NULL,
    "commandId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "batch" TEXT NOT NULL,
    "expiry" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "patientId" TEXT,
    "treatment" TEXT NOT NULL,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierBill" (
    "id" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "due" TEXT NOT NULL,
    "subtotal" BIGINT NOT NULL,
    "tax" BIGINT NOT NULL,
    "discount" BIGINT NOT NULL,
    "notes" TEXT NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SupplierBill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierPayment" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "method" TEXT NOT NULL,

    CONSTRAINT "SupplierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_sequence_key" ON "GoodsReceipt"("sequence");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_id_supplierId_key" ON "GoodsReceipt"("id", "supplierId");

-- CreateIndex
CREATE INDEX "InventoryMovement_branchId_itemId_batch_expiry_idx" ON "InventoryMovement"("branchId", "itemId", "batch", "expiry");

-- AddForeignKey
ALTER TABLE "InventoryCommand" ADD CONSTRAINT "InventoryCommand_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryCommand" ADD CONSTRAINT "InventoryCommand_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_id_fkey" FOREIGN KEY ("id") REFERENCES "InventoryCommand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InventorySupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_commandId_fkey" FOREIGN KEY ("commandId") REFERENCES "InventoryCommand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierBill" ADD CONSTRAINT "SupplierBill_receiptId_supplierId_fkey" FOREIGN KEY ("receiptId", "supplierId") REFERENCES "GoodsReceipt"("id", "supplierId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierBill" ADD CONSTRAINT "SupplierBill_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "InventorySupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierBill" ADD CONSTRAINT "SupplierBill_id_fkey" FOREIGN KEY ("id") REFERENCES "InventoryCommand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "SupplierBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_id_fkey" FOREIGN KEY ("id") REFERENCES "InventoryCommand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "inventory_item_name" ON "InventoryItem"(lower(name));
CREATE UNIQUE INDEX "inventory_supplier_name" ON "InventorySupplier"(lower(name));
CREATE UNIQUE INDEX "supplier_invoice_number" ON "SupplierBill"("supplierId",lower(number));
CREATE UNIQUE INDEX "one_current_bill_per_receipt" ON "SupplierBill"("receiptId") WHERE NOT cancelled;
ALTER TABLE "InventoryMovement" ADD CHECK (quantity <> 0);
ALTER TABLE "InventoryItem" ADD CHECK (minimum >= 0);
ALTER TABLE "SupplierBill" ADD CHECK (subtotal >= 0 AND tax >= 0 AND discount >= 0 AND subtotal + tax > discount);
ALTER TABLE "SupplierPayment" ADD CHECK (amount > 0);
CREATE FUNCTION inventory_movement_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Stock movements are permanent. Post a correcting adjustment.';
END;
$$;
CREATE TRIGGER immutable_stock BEFORE UPDATE OR DELETE ON "InventoryMovement"
FOR EACH ROW EXECUTE FUNCTION inventory_movement_immutable();
-- The stock journal is the source of truth even for direct database inserts.
CREATE FUNCTION verify_inventory_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  posting "InventoryCommand"%ROWTYPE;
  on_hand bigint;
BEGIN
  SELECT * INTO STRICT posting FROM "InventoryCommand" WHERE id = NEW."commandId";
  IF posting.kind NOT IN ('receive','adjust','transfer','use')
     OR (posting.kind <> 'transfer' AND posting."branchId" <> NEW."branchId")
     OR (posting.kind = 'receive' AND NEW.quantity <= 0)
     OR (posting.kind = 'use' AND NEW.quantity >= 0) THEN
    RAISE EXCEPTION 'Invalid stock movement for this document.';
  END IF;
  PERFORM pg_advisory_xact_lock(24681003);
  IF NEW.quantity < 0 THEN
    SELECT COALESCE(SUM(quantity),0) INTO on_hand FROM "InventoryMovement"
      WHERE "branchId" = NEW."branchId" AND "itemId" = NEW."itemId" AND batch = NEW.batch AND expiry = NEW.expiry;
    IF on_hand + NEW.quantity < 0 THEN RAISE EXCEPTION 'Insufficient stock for this batch.'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER verify_stock BEFORE INSERT ON "InventoryMovement" FOR EACH ROW EXECUTE FUNCTION verify_inventory_movement();
CREATE TRIGGER immutable_posting BEFORE UPDATE OR DELETE ON "InventoryCommand" FOR EACH ROW EXECUTE FUNCTION inventory_movement_immutable();
