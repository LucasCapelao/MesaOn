-- CreateIndex
CREATE UNIQUE INDEX "Chamado_comanda_tipo_aberto_key" ON "Chamado"("comandaId", "tipo") WHERE (status = 'ABERTO');
