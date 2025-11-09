const API_BASE = "http://localhost:3001/api/relatorio";

// Espera o DOM carregar
window.addEventListener("DOMContentLoaded", () => {
  console.log("📊 Inicializando página de relatórios...");
  atualizarRelatorioMes();
  atualizarRelatorioSaida();
});

// 🔹 Atualiza relatório de Itens Cadastrados
async function atualizarRelatorioMes() {
  const tabela = document.querySelector("#tabelaRelatorioMes tbody");
  
  try {
    const res = await fetch(`${API_BASE}/itens-mes`);
    const data = await res.json();

    tabela.innerHTML = "";
    if (data.length === 0) {
      tabela.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-gray-500">Nenhum item encontrado neste mês.</td></tr>`;
      return;
    }

    data.forEach(item => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="py-2 px-4 border-b">${item.codigo}</td>
        <td class="py-2 px-4 border-b">${item.nome}</td>
        <td class="py-2 px-4 border-b">${item.descricao || ''}</td>
        <td class="py-2 px-4 border-b">${item.condicao}</td>
        <td class="py-2 px-4 border-b">${formatarData(item.data_entrada)}</td>
        <td class="py-2 px-4 border-b text-center">
          <button class="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600" 
                  onclick="mostrarDetalhes(${JSON.stringify(item).replace(/"/g, '&quot;')})">
            Ver Detalhes
          </button>
        </td>
      `;
      tabela.appendChild(tr);
    });
  } catch (err) {
    console.error('Erro ao carregar itens do mês:', err);
    tabela.innerHTML = `<tr><td colspan="6" class="text-center text-red-500 py-4">Erro ao carregar dados.</td></tr>`;
  }
}

// 🔹 Atualiza relatório de Itens que Saíram
async function atualizarRelatorioSaida() {
  const tabela = document.querySelector("#tabelaRelatorioSaida tbody");
  
  try {
    const res = await fetch(`${API_BASE}/saidas`);
    const data = await res.json();

    tabela.innerHTML = "";
    if (data.length === 0) {
      tabela.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-gray-500">Nenhuma saída registrada.</td></tr>`;
      return;
    }

    data.forEach(item => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="py-2 px-4 border-b">${item.codigo}</td>
        <td class="py-2 px-4 border-b">${item.nome}</td>
        <td class="py-2 px-4 border-b">${item.descricao || ''}</td>
        <td class="py-2 px-4 border-b">${item.condicao}</td>
        <td class="py-2 px-4 border-b">${formatarData(item.data_saida)}</td>
        <td class="py-2 px-4 border-b text-center">
          <button class="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600" 
                  onclick="mostrarDetalhes(${JSON.stringify(item).replace(/"/g, '&quot;')})">
            Ver Detalhes
          </button>
        </td>
      `;
      tabela.appendChild(tr);
    });
  } catch (err) {
    console.error('Erro ao carregar saídas:', err);
    tabela.innerHTML = `<tr><td colspan="6" class="text-center text-red-500 py-4">Erro ao carregar dados.</td></tr>`;
  }
}

// 🔹 Mostrar detalhes do item
function mostrarDetalhes(item) {
  const modal = document.getElementById("modalDetalhes");
  const conteudo = document.getElementById("modalDetalhesConteudo");
  
  const data = item.data_entrada || item.data_saida;
  
  conteudo.innerHTML = `
    <p><strong>Código:</strong> ${item.codigo}</p>
    <p><strong>Nome:</strong> ${item.nome}</p>
    <p><strong>Descrição:</strong> ${item.descricao || 'N/A'}</p>
    <p><strong>Condição:</strong> ${item.condicao}</p>
    <p><strong>Data:</strong> ${formatarData(data)}</p>
  `;
  modal.classList.remove("hidden");
}

function fecharModalDetalhes() {
  document.getElementById("modalDetalhes").classList.add("hidden");
}

// 🔹 Exportar PDF dos Itens Cadastrados
function exportarPDFMes() {
  window.open(`${API_BASE}/exportar/itens`, "_blank");
}

// 🔹 Exportar PDF das Saídas
function exportarPDFSaida() {
  window.open(`${API_BASE}/exportar/saidas`, "_blank");
}

// 🔹 Formata data
function formatarData(data) {
  if (!data) return "-";
  const d = new Date(data);
  return d.toLocaleDateString("pt-BR");
}

// 🔹 Alinha o layout dinamicamente (função opcional - pode remover se não precisar)
function alinharLayout() {
  const container = document.querySelector(".max-w-4xl");
  const tituloMes = document.querySelector("h2.text-indigo-600");
  const tituloSaida = document.querySelector("h2.text-green-600");
  const btnVoltar = document.querySelector("button.bg-gray-300");

  if (container) {
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.alignItems = "center";
    container.style.justifyContent = "center";
  }

  if (tituloMes) tituloMes.style.textAlign = "center";
  if (tituloSaida) tituloSaida.style.textAlign = "center";

  if (btnVoltar) {
    const voltarDiv = btnVoltar.parentElement;
    voltarDiv.style.display = "flex";
    voltarDiv.style.justifyContent = "center";
    voltarDiv.style.marginBottom = "20px";
  }
}