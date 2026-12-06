// ==========================================================================
// REPÚBLICA CASTELO — MÓDULO: CONTAS DA CASA (FASE 2)
// ==========================================================================
import {
  db,
  ref,
  onValue,
  set,
  push,
  remove,
  isAuthorizedUser,
  getCurrentUser,
  showToast,
  copyTextToClipboard
} from "./firebase.js";

const CATEGORIES = [
  "Aluguel",
  "IPTU",
  "Caixinha",
  "Diarista (Faxineira)",
  "Cachorros",
  "Mercado",
  "Água",
  "Luz",
  "Internet",
  "Assinaturas",
  "Outros"
];

const CAIXA_LABEL = "Caixa da Casa";

let selectedMonth = getCurrentMonthKey();
let unsubscribeMonth = null;
let monthData = { members: [], expenses: {} };
let activeCategoryFilter = "all";

function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getPreviousMonthKey(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split("-");
  const names = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  return `${names[Number(m) - 1] || m}/${y}`;
}

function formatBRL(val) {
  return "R$ " + Number(val || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function populateCategoryFilter() {
  const sel = document.getElementById("contasFilterCategory");
  if (!sel) return;
  sel.innerHTML =
    `<option value="all">Todas as categorias</option>` +
    CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
}

function populatePayerSelect() {
  const sel = document.getElementById("expPayer");
  if (!sel) return;
  const members = Array.isArray(monthData.members) ? monthData.members : [];
  const options = [
    `<option value="${CAIXA_LABEL}">🏦 ${CAIXA_LABEL} (Gasto geral)</option>`,
    ...members.map((m) => `<option value="${escapeHtml(m)}">👤 ${escapeHtml(m)}</option>`)
  ];
  sel.innerHTML = options.join("");
}

function getExpensesArray() {
  const raw = monthData.expenses || {};
  return Object.entries(raw)
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function renderContas() {
  const members = Array.isArray(monthData.members) ? monthData.members : [];
  const expenses = getExpensesArray();

  const totalMonth = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalCaixa = expenses
    .filter((e) => e.payer === CAIXA_LABEL)
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const quota = members.length > 0 ? totalMonth / members.length : 0;

  // KPIs
  document.getElementById("contasKpiTotal").textContent = formatBRL(totalMonth);
  document.getElementById("contasKpiCount").textContent =
    `${expenses.length} ${expenses.length === 1 ? "lançamento" : "lançamentos"}`;
  document.getElementById("contasKpiQuota").textContent = formatBRL(quota);
  document.getElementById("contasKpiMembers").textContent =
    `${members.length} ${members.length === 1 ? "morador" : "moradores"} no rateio`;
  document.getElementById("contasKpiCaixa").textContent = formatBRL(totalCaixa);

  // Chips de moradores
  const chipsEl = document.getElementById("contasMembersList");
  if (members.length === 0) {
    chipsEl.innerHTML = `<p class="empty-msg">Adicione os moradores do mês para calcular o rateio.</p>`;
  } else {
    chipsEl.innerHTML = members
      .map(
        (name, idx) => `
        <span class="member-chip">
          ${escapeHtml(name)}
          <button type="button" data-remove-member="${idx}" title="Remover ${escapeHtml(name)}">×</button>
        </span>`
      )
      .join("");
  }

  populatePayerSelect();

  // Tabela de Rateio Individual com Compensação
  const splitBody = document.getElementById("contasSplitBody");
  if (members.length === 0) {
    splitBody.innerHTML = `<tr><td colspan="4" class="empty-msg">Nenhum morador cadastrado neste mês.</td></tr>`;
  } else {
    splitBody.innerHTML = members
      .map((name) => {
        const paid = expenses
          .filter((e) => e.payer === name)
          .reduce((sum, e) => sum + Number(e.amount || 0), 0);
        const diff = quota - paid;

        let saldoHtml = `<span class="saldo-quitado">R$ 0,00 (Quitado)</span>`;
        if (diff > 0.009) {
          saldoHtml = `<span class="saldo-pagar">Pagar ${formatBRL(diff)}</span>`;
        } else if (diff < -0.009) {
          saldoHtml = `<span class="saldo-receber">Receber ${formatBRL(Math.abs(diff))}</span>`;
        }

        return `
          <tr>
            <td><strong>${escapeHtml(name)}</strong></td>
            <td class="num">${formatBRL(quota)}</td>
            <td class="num">${formatBRL(paid)}</td>
            <td class="num">${saldoHtml}</td>
          </tr>`;
      })
      .join("");
  }

  // Resumo por Categoria
  const catSummaryEl = document.getElementById("contasCategorySummary");
  const byCat = {};
  expenses.forEach((e) => {
    const cat = e.category || "Outros";
    byCat[cat] = (byCat[cat] || 0) + Number(e.amount || 0);
  });

  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (sortedCats.length === 0) {
    catSummaryEl.innerHTML = `<p class="empty-msg">Os gastos por categoria aparecerão aqui.</p>`;
  } else {
    catSummaryEl.innerHTML = sortedCats
      .map(([cat, val]) => {
        const pct = totalMonth > 0 ? Math.round((val / totalMonth) * 100) : 0;
        return `
          <div class="cat-bar-item">
            <div class="cat-bar-top">
              <span>${escapeHtml(cat)}</span>
              <span>${formatBRL(val)} (${pct}%)</span>
            </div>
            <div class="cat-bar-track">
              <div class="cat-bar-fill" style="width:${pct}%"></div>
            </div>
          </div>`;
      })
      .join("");
  }

  // Lista de Lançamentos
  const expBody = document.getElementById("contasExpensesBody");
  const filtered =
    activeCategoryFilter === "all"
      ? expenses
      : expenses.filter((e) => e.category === activeCategoryFilter);

  if (filtered.length === 0) {
    expBody.innerHTML = `<tr><td colspan="5" class="empty-msg">Nenhum lançamento registrado neste filtro.</td></tr>`;
  } else {
    expBody.innerHTML = filtered
      .map(
        (e) => `
        <tr>
          <td><span class="badge-cat">${escapeHtml(e.category)}</span></td>
          <td>${escapeHtml(e.description)}</td>
          <td>${escapeHtml(e.payer)}</td>
          <td class="num"><strong>${formatBRL(e.amount)}</strong></td>
          <td class="actions-col">
            <button type="button" class="btn-delete-row" data-delete-expense="${escapeHtml(e.id)}" title="Excluir lançamento">✕</button>
          </td>
        </tr>`
      )
      .join("");
  }
}

function subscribeToMonth(monthKey) {
  if (unsubscribeMonth) {
    unsubscribeMonth();
    unsubscribeMonth = null;
  }
  if (!isAuthorizedUser(getCurrentUser())) return;

  const monthRef = ref(db, `contas/${monthKey}`);
  unsubscribeMonth = onValue(
    monthRef,
    (snap) => {
      const val = snap.val() || {};
      monthData = {
        members: Array.isArray(val.members) ? val.members : [],
        expenses: val.expenses || {}
      };
      renderContas();
    },
    (err) => {
      console.error("Erro ao carregar contas:", err);
      showToast("Erro ao sincronizar Contas da Casa.", true);
    }
  );
}

async function handleAddMember(e) {
  e.preventDefault();
  if (!isAuthorizedUser(getCurrentUser())) return;

  const input = document.getElementById("inputNewMember");
  const name = input.value.trim();
  if (!name) return;

  const current = Array.isArray(monthData.members) ? [...monthData.members] : [];
  if (current.some((m) => m.toLowerCase() === name.toLowerCase())) {
    showToast("Este morador já está no rateio deste mês.", true);
    return;
  }

  current.push(name);
  try {
    await set(ref(db, `contas/${selectedMonth}/members`), current);
    input.value = "";
    showToast(`${name} adicionado ao rateio!`);
  } catch (err) {
    console.error("Erro ao adicionar morador:", err);
    showToast("Erro ao salvar morador. Verifique sua conexão.", true);
  }
}

async function handleRemoveMember(index) {
  if (!isAuthorizedUser(getCurrentUser())) return;
  const current = Array.isArray(monthData.members) ? [...monthData.members] : [];
  const name = current[index];
  if (!name) return;
  if (!confirm(`Remover "${name}" do rateio de ${formatMonthLabel(selectedMonth)}?`)) return;

  current.splice(index, 1);
  try {
    await set(ref(db, `contas/${selectedMonth}/members`), current);
    showToast(`${name} removido do rateio.`);
  } catch (err) {
    console.error("Erro ao remover morador:", err);
    showToast("Erro ao remover morador. Verifique sua conexão.", true);
  }
}

function handleCopyPrevMembers() {
  if (!isAuthorizedUser(getCurrentUser())) return;
  const prevKey = getPreviousMonthKey(selectedMonth);
  const prevRef = ref(db, `contas/${prevKey}/members`);

  onValue(
    prevRef,
    async (snap) => {
      const prevMembers = snap.val();
      if (!Array.isArray(prevMembers) || prevMembers.length === 0) {
        showToast(`Nenhum morador encontrado em ${formatMonthLabel(prevKey)}.`);
        return;
      }
      try {
        await set(ref(db, `contas/${selectedMonth}/members`), prevMembers);
        showToast(`Moradores copiados de ${formatMonthLabel(prevKey)}!`);
      } catch (err) {
        console.error("Erro ao copiar moradores:", err);
        showToast("Erro ao copiar moradores. Verifique sua conexão.", true);
      }
    },
    (err) => {
      console.error("Erro ao ler mês anterior:", err);
      showToast("Erro ao consultar mês anterior.", true);
    },
    { onlyOnce: true }
  );
}

async function handleAddExpense(e) {
  e.preventDefault();
  if (!isAuthorizedUser(getCurrentUser())) return;

  const category = document.getElementById("expCategory").value;
  const desc = document.getElementById("expDesc").value.trim();
  const amount = parseFloat(String(document.getElementById("expAmount").value).replace(",", "."));
  const payer = document.getElementById("expPayer").value || CAIXA_LABEL;

  if (!desc || isNaN(amount) || amount <= 0) {
    showToast("Preencha descrição e valor válido.", true);
    return;
  }

  try {
    const newExpRef = push(ref(db, `contas/${selectedMonth}/expenses`));
    await set(newExpRef, {
      category,
      description: desc,
      amount: Math.round(amount * 100) / 100,
      payer,
      createdAt: Date.now()
    });

    document.getElementById("expDesc").value = "";
    document.getElementById("expAmount").value = "";
    showToast("Lançamento salvo!");
  } catch (err) {
    console.error("Erro ao salvar lançamento:", err);
    showToast("Erro ao salvar lançamento. Verifique sua conexão.", true);
  }
}

async function handleDeleteExpense(id) {
  if (!isAuthorizedUser(getCurrentUser())) return;
  if (!confirm("Excluir este lançamento?")) return;
  try {
    await remove(ref(db, `contas/${selectedMonth}/expenses/${id}`));
    showToast("Lançamento excluído.");
  } catch (err) {
    console.error("Erro ao excluir lançamento:", err);
    showToast("Erro ao excluir lançamento. Verifique sua conexão.", true);
  }
}

async function handleCopyWhatsApp() {
  const members = Array.isArray(monthData.members) ? monthData.members : [];
  const expenses = getExpensesArray();
  const totalMonth = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const quota = members.length > 0 ? totalMonth / members.length : 0;

  const byCat = {};
  expenses.forEach((e) => {
    const cat = e.category || "Outros";
    byCat[cat] = (byCat[cat] || 0) + Number(e.amount || 0);
  });

  const lines = [
    `🏰 *Contas da Casa — República Castelo (${formatMonthLabel(selectedMonth)})*`,
    `💰 *Total do mês:* ${formatBRL(totalMonth)}`,
    `👥 *Moradores (${members.length}):* ${formatBRL(quota)} por pessoa`,
    "",
    "📊 *Resumo por categoria:*"
  ];

  Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, val]) => {
      lines.push(`• ${cat}: ${formatBRL(val)}`);
    });

  if (members.length > 0) {
    lines.push("", "⚖️ *Acerto individual:*");
    members.forEach((name) => {
      const paid = expenses
        .filter((e) => e.payer === name)
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const diff = quota - paid;
      if (diff > 0.009) {
        lines.push(`• ${name}: pagar *${formatBRL(diff)}*${paid > 0 ? ` (já adiantou ${formatBRL(paid)})` : ""}`);
      } else if (diff < -0.009) {
        lines.push(`• ${name}: receber *${formatBRL(Math.abs(diff))}* (adiantou ${formatBRL(paid)})`);
      } else {
        lines.push(`• ${name}: quitado`);
      }
    });
  }

  const ok = await copyTextToClipboard(lines.join("\n"));
  if (ok) {
    showToast("Resumo copiado para o WhatsApp!");
  } else {
    showToast("Não foi possível copiar automaticamente.", true);
  }
}

function initContasModule() {
  populateCategoryFilter();

  const monthInput = document.getElementById("contasMonthInput");
  if (monthInput) {
    monthInput.value = selectedMonth;
    monthInput.addEventListener("change", (e) => {
      if (e.target.value) {
        selectedMonth = e.target.value;
        subscribeToMonth(selectedMonth);
      }
    });
  }

  document.getElementById("formAddMember")?.addEventListener("submit", handleAddMember);
  document.getElementById("formAddExpense")?.addEventListener("submit", handleAddExpense);
  document.getElementById("btnCopyPrevMembers")?.addEventListener("click", handleCopyPrevMembers);
  document.getElementById("btnCopyWhatsAppContas")?.addEventListener("click", handleCopyWhatsApp);

  document.getElementById("contasFilterCategory")?.addEventListener("change", (e) => {
    activeCategoryFilter = e.target.value;
    renderContas();
  });

  document.getElementById("contasMembersList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-member]");
    if (btn) handleRemoveMember(Number(btn.dataset.removeMember));
  });

  document.getElementById("contasExpensesBody")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-expense]");
    if (btn) handleDeleteExpense(btn.dataset.deleteExpense);
  });

  window.addEventListener("castelo:authchange", (e) => {
    if (e.detail.authorized) {
      subscribeToMonth(selectedMonth);
    } else if (unsubscribeMonth) {
      unsubscribeMonth();
      unsubscribeMonth = null;
      monthData = { members: [], expenses: {} };
    }
  });
}

initContasModule();
