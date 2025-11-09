let editId = null;

// Elementos do DOM para toast e modal
const toast = document.getElementById('toast');
const modalConfirmacao = document.getElementById('modalConfirmacao');
const modalMensagem = document.getElementById('modalMensagem');
const btnConfirmar = document.getElementById('btnConfirmar');
const btnCancelar = document.getElementById('btnCancelar');

const API_URL = "http://localhost:3001/api/item"; // ajuste a porta se necessário

// ---------------- TOAST ----------------
function mostrarToast(mensagem, tipo = 'sucesso') {
  const conteudo = document.getElementById('toastConteudo');
  const icone = tipo === 'sucesso' ? '✅' : '❌';
  const corClasse = tipo === 'sucesso'
    ? 'bg-green-100 border-green-300 text-green-800'
    : 'bg-red-100 border-red-300 text-red-800';

  conteudo.innerHTML = `
    <span class="mr-2">${icone}</span>
    <span>${mensagem}</span>
  `;
  toast.className = `fixed top-4 right-4 z-50 ${corClasse} border rounded-lg shadow-lg p-4 max-w-sm w-full mx-4 transition-opacity duration-300 opacity-100`;
  toast.classList.remove('hidden');

  setTimeout(() => {
    toast.classList.add('opacity-0');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 4000);
}

// ---------------- MODAL ----------------
function confirmarAcao(mensagem, callback) {
  modalMensagem.textContent = mensagem;
  modalConfirmacao.classList.remove('hidden');

  const confirmarHandler = () => {
    modalConfirmacao.classList.add('hidden');
    btnConfirmar.removeEventListener('click', confirmarHandler);
    btnCancelar.removeEventListener('click', cancelarHandler);
    callback(true);
  };

  const cancelarHandler = () => {
    modalConfirmacao.classList.add('hidden');
    btnConfirmar.removeEventListener('click', confirmarHandler);
    btnCancelar.removeEventListener('click', cancelarHandler);
    callback(false);
  };

  btnConfirmar.addEventListener('click', confirmarHandler);
  btnCancelar.addEventListener('click', cancelarHandler);
}

document.addEventListener('click', (e) => {
  if (e.target === modalConfirmacao) modalConfirmacao.classList.add('hidden');
});

// ---------------- CRUD ----------------
window.onload = () => listarItens();

async function listarItens() {
  try {
    const res = await fetch(API_URL);
    const itens = await res.json();
    preencherTabela(itens);
  } catch (err) {
    console.error(err);
    mostrarToast("Erro ao carregar itens", "erro");
  }
}

async function salvarItem() {
  const codigo = document.getElementById("codigo").value.trim();
  const nome = document.getElementById("nome").value.trim();
  const descricao = document.getElementById("descricao").value.trim();
  const condicao = document.getElementById("condicao").value;

  if (!codigo || !nome) {
    mostrarToast("Preencha código e nome!", "erro");
    return;
  }

  const item = { codigo, nome, descricao, condicao };

  try {
    if (editId === null) {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
      if (!res.ok) throw new Error();
      mostrarToast("Item adicionado com sucesso!");
    } else {
      const res = await fetch(`${API_URL}/${editId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
      if (!res.ok) throw new Error();
      mostrarToast("Item atualizado com sucesso!");
    }

    limparFormulario();
    listarItens();
  } catch (err) {
    console.error(err);
    mostrarToast("Erro ao salvar item", "erro");
  }
}

async function removerItem(id) {
  confirmarAcao("⚠️ Tem certeza que deseja remover este item?", async (confirmado) => {
    if (!confirmado) return;

    try {
      const res = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      mostrarToast("Item removido com sucesso!");
      listarItens();
    } catch (err) {
      console.error(err);
      mostrarToast("Erro ao remover item", "erro");
    }
  });
}

// ---------------- TABELA ----------------
function preencherTabela(itens) {
  const tbody = document.getElementById("tabelaItensBody");
  tbody.innerHTML = "";

  if (itens.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-gray-500 py-4">Nenhum item cadastrado</td></tr>`;
    return;
  }

  itens.forEach((item) => {
    const tr = document.createElement("tr");

    let condicaoTexto = '';
    let corClasse = '';
    switch (item.condicao) {
      case 'bom': condicaoTexto = 'Bom'; corClasse = 'bg-green-100'; break;
      case 'medio': condicaoTexto = 'Médio'; corClasse = 'bg-yellow-100'; break;
      case 'ruim': condicaoTexto = 'Ruim'; corClasse = 'bg-red-100'; break;
    }

    const dataFormatada = item.data_entrada
      ? new Date(item.data_entrada).toLocaleDateString('pt-BR')
      : '-';

    tr.innerHTML = `
      <td class="py-3 px-4 border-b border-gray-200">${item.codigo}</td>
      <td class="py-3 px-4 border-b border-gray-200">${item.nome}</td>
      <td class="py-3 px-4 border-b border-gray-200">${item.descricao || ''}</td>
      <td class="py-3 px-4 border-b border-gray-200 ${corClasse}">${condicaoTexto}</td>
      <td class="py-3 px-4 border-b border-gray-200">${dataFormatada}</td>
      <td class="py-3 px-8 border-b border-gray-200 bg-gray-50 border-l border-gray-200 min-w-64 flex justify-between items-center">
        <button class="bg-yellow-400 text-black px-5 py-2 rounded hover:bg-yellow-500"
                onclick="editarItem(${item.id_item}, '${item.codigo}', '${item.nome}', '${item.descricao || ""}', '${item.condicao}')">Editar</button>
        <button class="bg-red-600 text-white px-5 py-2 rounded hover:bg-red-700"
                onclick="removerItem(${item.id_item})">Remover</button>
      </td>
    `;

    tbody.appendChild(tr);
  });
}

// ---------------- EDIÇÃO ----------------
function editarItem(id, codigo, nome, descricao, condicao) {
  document.getElementById("codigo").value = codigo;
  document.getElementById("nome").value = nome;
  document.getElementById("descricao").value = descricao;
  document.getElementById("condicao").value = condicao || '';

  editId = id;
  document.getElementById("btnSalvar").textContent = "Atualizar";
  document.getElementById("nome").focus();
}

function limparFormulario() {
  document.getElementById("codigo").value = "";
  document.getElementById("nome").value = "";
  document.getElementById("descricao").value = "";
  document.getElementById("condicao").value = "";
  editId = null;
  document.getElementById("btnSalvar").textContent = "Salvar";
}