-- DropIndex
DROP INDEX "Request_itemId_requesterId_key";

-- CreateIndex
CREATE INDEX "Request_itemId_requesterId_idx" ON "Request"("itemId", "requesterId");
