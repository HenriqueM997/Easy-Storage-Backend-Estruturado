const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const PDFDocument = require('pdfkit');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Configuração do banco
const pool = new Pool({
  host: process.env.DB_HOST || "easystorage-1.c9ie0wgqqtfv.us-east-2.rds.amazonaws.com",
  user: process.env.DB_USER || "henriquePostgres",
  password: process.env.DB_PASS || "pim5550101",
  database: process.env.DB_NAME || "easystoragedb",
  port: 5432,
  ssl: { rejectUnauthorized: false }
});

// Teste de conexão
pool.connect()
  .then(() => console.log("✅ Conectado ao banco PostgreSQL"))
  .catch(err => console.error("❌ Erro ao conectar ao banco:", err.message));

// Teste rápido
app.get('/ping', (req, res) => res.json({ ok: true }));

// ==============================
// Cadastro de Usuário
// ==============================
app.post('/cadastro', async (req, res) => {
  const { nome, email, senha } = req.body;

  try {
    const existingUser = await pool.query('SELECT * FROM usuario WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: 'Email já cadastrado!' });
    }

    const hashedPassword = await bcrypt.hash(senha, 10);
    await pool.query(
      'INSERT INTO usuario (nome, email, senha) VALUES ($1, $2, $3)',
      [nome, email, hashedPassword]
    );

    res.status(201).json({ message: 'Usuário cadastrado com sucesso!' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Erro ao cadastrar usuário.' });
  }
});

// ==============================
// Login de Usuário
// ==============================
app.post('/login', async (req, res) => {
  const { email, senha } = req.body;

  try {
    const user = await pool.query('SELECT * FROM usuario WHERE email = $1', [email]);
    if (user.rows.length === 0) {
      return res.status(400).json({ message: 'Usuário não encontrado.' });
    }

    const validPassword = await bcrypt.compare(senha, user.rows[0].senha);
    if (!validPassword) {
      return res.status(401).json({ message: 'Senha incorreta.' });
    }

    const userData = {
      id_usuario: user.rows[0].id_usuario,
      nome: user.rows[0].nome,
      email: user.rows[0].email
    };

    res.status(200).json({ message: 'Login bem-sucedido!', usuario: userData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Erro ao realizar login.' });
  }
});

// ==============================
// CRUD DE ITENS (CORRIGIDO)
// ==============================

// 🔹 Listar itens
app.get('/api/item', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM item WHERE removido = FALSE ORDER BY id_item DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar itens' });
  }
});

// 🔹 Adicionar item
app.post('/api/item', async (req, res) => {
  const { codigo, nome, descricao, condicao } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO item (codigo, nome, descricao, condicao)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [codigo, nome, descricao, condicao]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao adicionar item' });
  }
});

// 🔹 Editar item
app.put('/api/item/:id', async (req, res) => {
  const { id } = req.params;
  const { codigo, nome, descricao, condicao } = req.body;
  try {
    const result = await pool.query(
      `UPDATE item 
       SET codigo=$1, nome=$2, descricao=$3, condicao=$4
       WHERE id_item=$5
       RETURNING *`,
      [codigo, nome, descricao, condicao, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Item não encontrado' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar item' });
  }
});

// 🔹 Remover item (CORRIGIDO - apenas id_item na tabela saida)
app.delete('/api/item/:id', async (req, res) => {
  const { id } = req.params;
  console.log(`🔄 Marcando item ${id} como removido...`);

  try {
    // Verifica se o item existe
    const itemResult = await pool.query('SELECT * FROM item WHERE id_item = $1', [id]);
    
    if (itemResult.rows.length === 0) {
      return res.status(404).json({ error: 'Item não encontrado' });
    }

    // ✅ CORREÇÃO: Marca como removido em vez de deletar
    await pool.query(
      `UPDATE item SET removido = TRUE WHERE id_item = $1`,
      [id]
    );

    console.log(`✅ Item ${id} marcado como removido`);
    res.json({ message: 'Item removido do estoque' });
    
  } catch (err) {
    console.error('Erro ao marcar item como removido:', err);
    res.status(500).json({ error: 'Erro ao remover item' });
  }
});
// Teste no console do navegador
async function verificarSaidas() {
  const response = await fetch('http://localhost:3001/api/relatorio/saidas');
  const saidas = await response.json();
  console.log('Itens na tabela saida:', saidas);
  return saidas;
}

verificarSaidas();

// =========================================================
// 🔸 ROTAS DE RELATÓRIO (CORRIGIDAS)
// =========================================================

// Itens cadastrados neste mês
app.get('/api/relatorio/itens-mes', async (req, res) => {
  try {
    const query = `
      SELECT codigo, nome, descricao, condicao, data_entrada
      FROM item
      WHERE EXTRACT(MONTH FROM data_entrada) = EXTRACT(MONTH FROM CURRENT_DATE)
      AND EXTRACT(YEAR FROM data_entrada) = EXTRACT(YEAR FROM CURRENT_DATE)
      ORDER BY data_entrada DESC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Erro ao buscar itens do mês:', err);
    res.status(500).json({ error: 'Erro ao buscar itens do mês' });
  }
});

// Itens que saíram do estoque (CORRIGIDO - sem JOIN)
app.get('/api/relatorio/saidas', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT codigo, nome, descricao, condicao, data_entrada as data_saida
      FROM item 
      WHERE removido = TRUE
      ORDER BY data_entrada DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Erro ao buscar saídas:', err);
    res.status(500).json({ error: 'Erro ao buscar saídas' });
  }
});

// Exportar relatório em PDF (CORRIGIDO)
app.get('/api/relatorio/exportar/:tipo', async (req, res) => {
  const { tipo } = req.params;
  let query, titulo;

  if (tipo === 'itens') {
    query = `
      SELECT codigo, nome, descricao, condicao, data_entrada AS data
      FROM item
      WHERE EXTRACT(MONTH FROM data_entrada) = EXTRACT(MONTH FROM CURRENT_DATE)
      AND EXTRACT(YEAR FROM data_entrada) = EXTRACT(YEAR FROM CURRENT_DATE)
      ORDER BY data_entrada DESC;
    `;
    titulo = 'Itens Cadastrados Neste Mês';
  } else if (tipo === 'saidas') {
    query = `
     SELECT codigo, nome, descricao, condicao, data_saida AS data
    FROM saida
    ORDER BY data_saida DESC;
  `;
    titulo = 'Itens que Saíram do Estoque';
  } else {
    return res.status(400).json({ error: 'Tipo inválido de relatório.' });
  }

  try {
    const result = await pool.query(query);

    res.setHeader('Content-Disposition', `attachment; filename=relatorio_${tipo}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');

    const doc = new PDFDocument();
    doc.pipe(res);

    doc.fontSize(18).text(`Relatório - ${titulo}`, { align: 'center' });
    doc.moveDown();

    result.rows.forEach(row => {
      const dataFormatada = row.data ? new Date(row.data).toLocaleDateString('pt-BR') : '-';
      doc.fontSize(12)
        .text(`Código: ${row.codigo}`)
        .text(`Nome: ${row.nome}`)
        .text(`Descrição: ${row.descricao}`)
        .text(`Condição: ${row.condicao}`)
        .text(`Data: ${dataFormatada}`)
        .moveDown();
    });

    doc.end();
  } catch (err) {
    console.error('Erro ao gerar PDF:', err);
    res.status(500).json({ error: 'Erro ao gerar relatório PDF' });
  }
});
// ===============================
// ROTA DO DASHBOARD (CORRIGIDA)
// ===============================

app.get('/api/dashboard/estatisticas', async (req, res) => {
  try {
    // Total de itens
    const totalItens = await pool.query('SELECT COUNT(*) FROM item');
    
    // Itens no estoque - CORREÇÃO: considerar apenas itens não removidos
    const itensEstoque = await pool.query(`
      SELECT COUNT(*) FROM item 
      WHERE id_item NOT IN (
        SELECT id_item FROM saida 
        WHERE data_saida IS NOT NULL
      )
    `);
    
    // Itens removidos - CORREÇÃO: contar apenas saídas confirmadas
    const itensRemovidos = await pool.query(`
      SELECT COUNT(DISTINCT id_item) FROM saida 
      WHERE data_saida IS NOT NULL
    `);
    
    // Itens cadastrados este mês - CORREÇÃO: usar data_entrada corretamente
    const itensMes = await pool.query(`
      SELECT COUNT(*) FROM item 
      WHERE DATE_PART('month', data_entrada) = DATE_PART('month', CURRENT_DATE)
      AND DATE_PART('year', data_entrada) = DATE_PART('year', CURRENT_DATE)
    `);
    
    // Distribuição por condição - CORREÇÃO: considerar apenas itens ativos
    const distribuicaoCondicoes = await pool.query(`
      SELECT condicao, COUNT(*) as quantidade 
      FROM item 
      WHERE id_item NOT IN (
        SELECT id_item FROM saida 
        WHERE data_saida IS NOT NULL
      )
      GROUP BY condicao
    `);

    res.json({
      totalItens: parseInt(totalItens.rows[0].count),
      itensEstoque: parseInt(itensEstoque.rows[0].count),
      itensRemovidos: parseInt(itensRemovidos.rows[0].count),
      itensMes: parseInt(itensMes.rows[0].count),
      distribuicaoCondicoes: distribuicaoCondicoes.rows
    });
    
  } catch (error) {
    console.error('Erro no dashboard:', error);
    res.status(500).json({ error: error.message });
  }
});

// ===============================
// SOLUÇÃO DEFINITIVA - REMOVER OU CORRIGIR verificarSaidas
// ===============================

const port = process.env.PORT || 3001;

// OPÇÃO 1: REMOVER COMPLETAMENTE a função problemática
// Comente ou delete a função verificarSaidas e qualquer chamada a ela

// OPÇÃO 2: SE PRECISAR MESMO DA FUNÇÃO, CORRIGIR ASSIM:
let serverPort; // Variável global para armazenar a porta

async function verificarSaidas() {
  try {
    // Verificar se a porta está disponível
    if (!serverPort) {
      console.log('Servidor ainda não inicializado, tentando novamente...');
      setTimeout(verificarSaidas, 2000);
      return;
    }

    // Fazer a requisição para uma rota que existe e retorna JSON
    const response = await fetch(`http://localhost:${serverPort}/api/dashboard/estatisticas`);
    
    // Verificar se a resposta é JSON
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text();
      console.log('Resposta não é JSON:', text.substring(0, 100));
      throw new Error('Resposta não é JSON');
    }
    
    const data = await response.json();
    console.log('Verificação de saídas concluída');
  } catch (error) {
    console.error('Erro ao verificar saídas:', error.message);
    // Tentar novamente após 5 segundos se falhar
    setTimeout(verificarSaidas, 5000);
  }
}

// Inicializar o servidor
const server = app.listen(port, () => {
  serverPort = port; // Armazenar a porta
  console.log(`🚀 Servidor rodando na porta ${port}`);
  
  // Só chamar verificarSaidas se for realmente necessário
  // setTimeout(verificarSaidas, 1000);
});

// ===============================
// RECOMENDAÇÃO: VERIFICAR O CÓDIGO ORIGINAL
// ===============================

// Procure no seu código por estas linhas problemáticas e REMOVA-AS:
// - Qualquer chamada a verificarSaidas() no nível superior do arquivo
// - Qualquer função que faça fetch para localhost:3001 antes do servidor iniciar

console.log('✅ Conectado ao banco PostgreSQL');