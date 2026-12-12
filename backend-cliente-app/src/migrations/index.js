// Migrações de banco: rodam uma única vez cada, na inicialização do servidor.
// O que já rodou fica registrado na coleção "_migracoes".

const migracoes = [
  {
    id: '001-guardar-colecoes-antigas',
    // A primeira versão do sistema gravava clientes/ações/usuários sem escritório.
    // Em vez de apagar, renomeamos essas coleções para "legado_*", liberando os
    // nomes para o novo modelo. Nada é perdido: dá para consultar no Atlas.
    async executar(db, log) {
      const existentes = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
      const sufixo = new Date().toISOString().slice(0, 10).replace(/-/g, '');

      for (const nome of ['clientes', 'acaos', 'usuarios']) {
        if (!existentes.has(nome)) continue;
        const col = db.collection(nome);
        if ((await col.countDocuments()) === 0) {
          // Vazia: não há o que guardar. Apaga para levar junto índices antigos (ex.: "login").
          await col.drop();
          log(`  "${nome}" estava vazia e foi removida.`);
          continue;
        }
        const novos = await col.countDocuments({ escritorio: { $exists: true } });
        if (novos > 0) {
          log(`  "${nome}" já tem dados no formato novo; não foi renomeada.`);
          continue;
        }
        const destino = `legado_${nome}_${sufixo}`;
        await col.rename(destino);
        log(`  "${nome}" renomeada para "${destino}".`);
      }
    },
  },
];

async function executarMigracoes(db, log = console.log) {
  const controle = db.collection('_migracoes');
  for (const m of migracoes) {
    const jaRodou = await controle.findOne({ _id: m.id });
    if (jaRodou) continue;
    log(`Executando migração ${m.id}...`);
    await m.executar(db, log);
    await controle.insertOne({ _id: m.id, executadaEm: new Date() });
  }
}

module.exports = { executarMigracoes };
