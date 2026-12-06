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

const ROOM_SIZE_OPTIONS = [
  { value: 1, label: "1 — Compacto" },
  { value: 2, label: "2 — Pequeno" },
  { value: 3, label: "3 — Médio" },
  { value: 4, label: "4 — Grande" },
  { value: 5, label: "5 — Amplo" }
];

const DEFAULT_ROOM_FACTORS = [
  { id: "quarto_quadruplo", label: "Quarto Quádruplo", weight: 54, mode: "boolean" },
  { id: "quarto_triplo", label: "Quarto Triplo", weight: 48, mode: "boolean" },
  { id: "quarto_duplo", label: "Quarto Duplo", weight: 40, mode: "boolean" },
  { id: "quarto_individual", label: "Quarto Individual", weight: 30, mode: "boolean" },
  { id: "suite", label: "Suíte", weight: 25, mode: "boolean" },
  { id: "banheiro_proprio", label: "Banheiro Próprio", weight: 20, mode: "boolean" },
  { id: "lavabo_proprio", label: "Lavabo Próprio", weight: 12, mode: "boolean" },
  { id: "quarto_mesa", label: "Quarto com Mesa", weight: 5, mode: "boolean" },
  { id: "quarto_ventilador", label: "Quarto com Ventilador", weight: 5, mode: "boolean" },
  { id: "tamanho_quarto", label: "Tamanho do Quarto", weight: 25, mode: "scale" }
];

const DEFAULT_ROOMS = [
  {
    id: "q1",
    name: "Quarto 1 (Suíte)",
    factors: { quarto_duplo: true, suite: true, quarto_mesa: true, quarto_ventilador: true, tamanho_quarto: 4 },
    occupants: []
  },
  {
    id: "q2",
    name: "Quarto 2",
    factors: { quarto_duplo: true, quarto_mesa: true, quarto_ventilador: true, tamanho_quarto: 4 },
    occupants: []
  },
  {
    id: "q3",
    name: "Quarto 3",
    factors: { quarto_triplo: true, quarto_mesa: true, quarto_ventilador: true, tamanho_quarto: 4 },
    occupants: []
  },
  {
    id: "q4",
    name: "Quarto 4",
    factors: { quarto_individual: true, lavabo_proprio: true, quarto_mesa: true, tamanho_quarto: 3 },
    occupants: []
  },
  {
    id: "q5",
    name: "Quarto 5",
    factors: { quarto_individual: true, quarto_ventilador: true, tamanho_quarto: 2 },
    occupants: []
  }
];

let roomsConfig = {
  totalRent: 3250,
  applyToContas: true,
  factors: DEFAULT_ROOM_FACTORS.map((f) => ({ ...f })),
  rooms: DEFAULT_ROOMS.map((r) => ({ ...r, factors: { ...r.factors }, occupants: [...r.occupants] }))
};
let unsubscribeRooms = null;
let weightsPanelOpen = false;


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
  const splitInfo = computeMemberQuotas(members, expenses);
  const quota = members.length > 0 ? totalMonth / members.length : 0;

  // KPIs
  document.getElementById("contasKpiTotal").textContent = formatBRL(totalMonth);
  document.getElementById("contasKpiCount").textContent =
    `${expenses.length} ${expenses.length === 1 ? "lançamento" : "lançamentos"}`;
  document.getElementById("contasKpiQuota").textContent = formatBRL(quota);
  document.getElementById("contasKpiMembers").textContent = splitInfo.usingProportionalRent
    ? `${members.length} moradores • aluguel proporcional ativo`
    : `${members.length} ${members.length === 1 ? "morador" : "moradores"} no rateio`;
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
        const memberQuota = splitInfo.byMember[name] ?? quota;
        const memberRent = splitInfo.rentByMember[name];
        const memberRoom = splitInfo.roomByMember[name];
        const paid = expenses
          .filter((e) => e.payer === name)
          .reduce((sum, e) => sum + Number(e.amount || 0), 0);
        const diff = memberQuota - paid;

        let saldoHtml = `<span class="saldo-quitado">R$ 0,00 (Quitado)</span>`;
        if (diff > 0.009) {
          saldoHtml = `<span class="saldo-pagar">Pagar ${formatBRL(diff)}</span>`;
        } else if (diff < -0.009) {
          saldoHtml = `<span class="saldo-receber">Receber ${formatBRL(Math.abs(diff))}</span>`;
        }

        const roomSub =
          splitInfo.usingProportionalRent && memberRoom
            ? `<div style="font-size:0.74rem;color:var(--muted,#5c6882);">${escapeHtml(memberRoom)} (aluguel ${formatBRL(memberRent)})</div>`
            : "";

        return `
          <tr>
            <td><strong>${escapeHtml(name)}</strong>${roomSub}</td>
            <td class="num">${formatBRL(memberQuota)}</td>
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

  renderRoomsModule(members);
}

function slugFactorId(label) {
  return (
    String(label || "fator")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || `fator_${Date.now()}`
  );
}

function normalizeFactorItem(f, idx) {
  const mode = f?.mode === "scale" ? "scale" : "boolean";
  return {
    id: String(f?.id || `fator_${idx}_${Date.now()}`),
    label: String(f?.label || `Fator ${idx + 1}`).trim(),
    weight: Math.max(0, Number.isFinite(Number(f?.weight)) ? Number(f.weight) : 10),
    mode
  };
}

function normalizeRoomItem(r, idx) {
  const factorsMap = {};
  if (r?.factors && typeof r.factors === "object") {
    Object.entries(r.factors).forEach(([k, v]) => {
      if (typeof v === "boolean") factorsMap[k] = v;
      else if (Number.isFinite(Number(v))) factorsMap[k] = Math.max(0, Math.min(5, Number(v)));
    });
  } else {
    const typeMap = {
      individual: "quarto_individual",
      duplo: "quarto_duplo",
      triplo: "quarto_triplo",
      quadruplo: "quarto_quadruplo"
    };
    if (r?.type && typeMap[r.type]) factorsMap[typeMap[r.type]] = true;
    if (r?.bathroom === "suite") factorsMap.suite = true;
    if (r?.bathroom === "banheiro_proprio") factorsMap.banheiro_proprio = true;
    if (r?.bathroom === "lavabo_proprio") factorsMap.lavabo_proprio = true;
    if (r?.hasDesk) factorsMap.quarto_mesa = true;
    if (r?.hasFan) factorsMap.quarto_ventilador = true;
    const sz = Number(r?.size ?? r?.traits?.size ?? 3);
    factorsMap.tamanho_quarto = Math.max(1, Math.min(5, Math.round(sz) || 3));
  }

  return {
    id: String(r?.id || `q_${Date.now()}_${idx}`),
    name: String(r?.name || `Quarto ${idx + 1}`),
    factors: factorsMap,
    occupants: Array.isArray(r?.occupants) ? r.occupants.filter(Boolean).map(String) : []
  };
}

function normalizeRoomsConfig(val) {
  let factors = [];
  if (Array.isArray(val?.factors) && val.factors.length > 0) {
    factors = val.factors.map((f, i) => normalizeFactorItem(f, i));
  } else {
    const oldW = val?.weights || {};
    const legacyMap = {
      quarto_quadruplo: oldW.quadruplo,
      quarto_triplo: oldW.triplo,
      quarto_duplo: oldW.duplo,
      quarto_individual: oldW.individual,
      suite: oldW.suite,
      banheiro_proprio: oldW.banheiro_proprio,
      lavabo_proprio: oldW.lavabo_proprio,
      quarto_mesa: oldW.mesa,
      quarto_ventilador: oldW.ventilador,
      tamanho_quarto: oldW.tamanho
    };
    factors = DEFAULT_ROOM_FACTORS.map((f) => ({
      ...f,
      weight: Number.isFinite(Number(legacyMap[f.id])) ? Math.max(0, Number(legacyMap[f.id])) : f.weight
    }));
  }

  const rawRooms = Array.isArray(val?.rooms) && val.rooms.length > 0 ? val.rooms : DEFAULT_ROOMS;
  return {
    totalRent: Math.max(0, Number(val?.totalRent ?? 3250)),
    applyToContas: val?.applyToContas !== false,
    factors,
    rooms: rawRooms.map((r, i) => normalizeRoomItem(r, i))
  };
}

function inferRoomCapacity(room) {
  const f = room?.factors || {};
  if (f.quarto_quadruplo) return 4;
  if (f.quarto_triplo) return 3;
  if (f.quarto_duplo) return 2;
  if (f.quarto_individual) return 1;
  return Math.max(1, Array.isArray(room?.occupants) ? room.occupants.length : 1);
}

function computeRoomsBreakdown(overrideTotalRent = null) {
  const totalRent = Math.max(
    0,
    Number(overrideTotalRent !== null ? overrideTotalRent : roomsConfig.totalRent || 0)
  );
  const factors = Array.isArray(roomsConfig.factors) ? roomsConfig.factors : DEFAULT_ROOM_FACTORS;
  const rooms = Array.isArray(roomsConfig.rooms) ? roomsConfig.rooms : [];

  const scored = rooms.map((r) => {
    const rFactors = r.factors || {};
    const breakdown = [];
    let rawScore = 0;

    factors.forEach((fac) => {
      const w = Math.max(0, Number(fac.weight || 0));
      let pts = 0;
      if (fac.mode === "scale") {
        const val = Math.max(0, Math.min(5, Number(rFactors[fac.id] ?? 0)));
        pts = (val / 5) * w;
        if (val > 0) breakdown.push({ label: `${fac.label} (${val}/5)`, pts });
      } else {
        const active = Boolean(rFactors[fac.id]);
        pts = active ? w : 0;
        if (active) breakdown.push({ label: fac.label, pts });
      }
      rawScore += pts;
    });

    const score = Math.max(0.1, rawScore);
    const capacity = inferRoomCapacity(r);
    const occupants = Array.isArray(r.occupants) ? r.occupants : [];
    return {
      ...r,
      capacity,
      occupants,
      breakdown,
      score
    };
  });

  const totalScore = scored.reduce((s, r) => s + r.score, 0);

  const computed = scored.map((r) => {
    const sharePct = totalScore > 0 ? (r.score / totalScore) * 100 : 0;
    const roomRent = totalScore > 0 ? (totalRent * r.score) / totalScore : 0;
    const isSimulatedByCapacity = r.occupants.length === 0;
    const divisor = isSimulatedByCapacity ? r.capacity : r.occupants.length;
    const perOccupant = divisor > 0 ? roomRent / divisor : roomRent;
    return {
      ...r,
      sharePct,
      roomRent,
      perOccupant,
      isSimulatedByCapacity
    };
  });

  return { totalRent, totalScore, computed };
}

function computeMemberQuotas(members, expenses) {
  const byMember = {};
  const rentByMember = {};
  const roomByMember = {};
  if (!Array.isArray(members) || members.length === 0) {
    return { usingProportionalRent: false, byMember, rentByMember, roomByMember, rentExpenseTotal: 0 };
  }

  const totalMonth = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const rentExpenseTotal = expenses
    .filter((e) => e.category === "Aluguel")
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const nonRentTotal = totalMonth - rentExpenseTotal;
  const nonRentQuota = nonRentTotal / members.length;

  const useProp = Boolean(roomsConfig.applyToContas) && rentExpenseTotal > 0;
  if (!useProp) {
    const equalQuota = totalMonth / members.length;
    members.forEach((m) => {
      byMember[m] = equalQuota;
    });
    return { usingProportionalRent: false, byMember, rentByMember, roomByMember, rentExpenseTotal };
  }

  const { computed } = computeRoomsBreakdown(rentExpenseTotal);
  const memberSet = new Set(members);
  let allocatedCount = 0;

  computed.forEach((r) => {
    const validOcc = r.occupants.filter((name) => memberSet.has(name));
    if (validOcc.length > 0) {
      const share = r.roomRent / validOcc.length;
      validOcc.forEach((name) => {
        rentByMember[name] = share;
        roomByMember[name] = r.name;
        allocatedCount += 1;
      });
    }
  });

  if (allocatedCount === 0) {
    const equalQuota = totalMonth / members.length;
    members.forEach((m) => {
      byMember[m] = equalQuota;
    });
    return { usingProportionalRent: false, byMember, rentByMember, roomByMember, rentExpenseTotal };
  }

  const allocatedRentSum = Object.values(rentByMember).reduce((s, v) => s + v, 0);
  const unallocatedMembers = members.filter((m) => rentByMember[m] === undefined);
  const remainingRent = Math.max(0, rentExpenseTotal - allocatedRentSum);

  if (unallocatedMembers.length > 0) {
    const fallbackShare = remainingRent / unallocatedMembers.length;
    unallocatedMembers.forEach((m) => {
      rentByMember[m] = fallbackShare;
      roomByMember[m] = "Sem quarto alocado";
    });
  } else if (Math.abs(rentExpenseTotal - allocatedRentSum) > 0.01 && allocatedRentSum > 0) {
    const scale = rentExpenseTotal / allocatedRentSum;
    Object.keys(rentByMember).forEach((m) => {
      rentByMember[m] = rentByMember[m] * scale;
    });
  }

  members.forEach((m) => {
    byMember[m] = nonRentQuota + (rentByMember[m] || 0);
  });

  return { usingProportionalRent: true, byMember, rentByMember, roomByMember, rentExpenseTotal };
}

async function saveRoomsConfig(toastMsg) {
  try {
    await set(ref(db, "quartos"), roomsConfig);
    if (toastMsg) showToast(toastMsg);
  } catch (err) {
    console.error("[Quartos] Erro ao salvar no Firebase:", err);
    showToast("Erro ao salvar configuração dos quartos.", true);
  }
}

function renderRoomsModule(members) {
  const root = document.getElementById("roomsModuleRoot");
  const rentInput = document.getElementById("roomsTotalRentInput");
  if (!root) return;

  const houseMembers = Array.isArray(members) ? members : [];
  const factors = Array.isArray(roomsConfig.factors) ? roomsConfig.factors : DEFAULT_ROOM_FACTORS;
  const { totalRent, totalScore, computed } = computeRoomsBreakdown();

  if (rentInput && document.activeElement !== rentInput) {
    rentInput.value = totalRent.toFixed(2);
  }

  const allNamesSet = new Set(houseMembers);
  computed.forEach((r) => r.occupants.forEach((n) => allNamesSet.add(n)));
  const allMembers = [...allNamesSet].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const totalAllocatedCount = computed.reduce((s, r) => s + r.occupants.length, 0);
  const totalCapacity = computed.reduce((s, r) => s + r.capacity, 0);
  const allocatedMap = new Map();
  computed.forEach((r) => {
    r.occupants.forEach((name) => {
      allocatedMap.set(name, {
        roomName: r.name,
        sharePct: r.sharePct,
        rent: r.perOccupant
      });
    });
  });
  const unallocatedHouseMembers = houseMembers.filter((name) => !allocatedMap.has(name));

  root.innerHTML = `
    <div class="rooms-rent-sync-bar">
      <label class="rooms-check-inline">
        <input type="checkbox" class="js-rooms-apply-contas" ${roomsConfig.applyToContas ? "checked" : ""} />
        Aplicar aluguel proporcional por quarto na tabela <strong>Rateio Individual</strong> das Contas do Mês
      </label>
      <button type="button" class="btn btn-secondary btn-sm js-sync-rent-expense">
        💸 Lançar/Atualizar Aluguel (${formatBRL(totalRent)}) no Mês
      </button>
    </div>

    <div class="rooms-summary-bar">
      <div class="kpi-card">
        <span class="kpi-label">Aluguel Total</span>
        <strong class="kpi-value">${formatBRL(totalRent)}</strong>
        <span class="kpi-sub">${computed.length} quartos cadastrados</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Fatores Ativos</span>
        <strong class="kpi-value">${factors.length} fatores</strong>
        <span class="kpi-sub">${totalScore.toFixed(1)} pts somados nos quartos</span>
      </div>
      <div class="kpi-card kpi-highlight">
        <span class="kpi-label">Moradores Alocados</span>
        <strong class="kpi-value">${totalAllocatedCount} / ${totalCapacity}</strong>
        <span class="kpi-sub">${unallocatedHouseMembers.length > 0 ? `${unallocatedHouseMembers.length} sem quarto` : "todos os moradores alocados"}</span>
      </div>
    </div>

    <details class="rooms-weights-panel" ${weightsPanelOpen ? "open" : ""}>
      <summary>
        <span>⚙️ Lista de Fatores e Pesos (Editável — Criar, Alterar Peso ou Excluir)</span>
        <span class="badge-cat">${factors.length} fatores • clique para abrir</span>
      </summary>

      <div class="rooms-factors-list">
        ${factors
          .map(
            (fac) => `
          <div class="rooms-factor-item">
            <div class="rooms-factor-info">
              <strong>${escapeHtml(fac.label)}</strong>
              <span class="rooms-factor-mode">${fac.mode === "scale" ? "Escala 1 a 5" : "Sim / Não"}</span>
            </div>
            <div class="rooms-factor-actions">
              <label style="font-size:0.74rem;color:var(--muted,#5c6882);">Peso:</label>
              <input
                type="number"
                class="rooms-weight-input js-room-weight"
                data-factor-id="${escapeHtml(fac.id)}"
                min="0"
                step="1"
                value="${Number(fac.weight || 0)}"
              />
              <button
                type="button"
                class="btn-delete-row js-delete-factor"
                data-factor-id="${escapeHtml(fac.id)}"
                title="Excluir fator ${escapeHtml(fac.label)}"
              >✕</button>
            </div>
          </div>`
          )
          .join("")}
      </div>

      <form class="rooms-add-factor-form js-add-factor-form">
        <input type="text" name="factorLabel" class="input-field input-sm" placeholder="Novo fator (ex: Ar-condicionado, Sacada...)" required />
        <select name="factorMode" class="input-field input-sm">
          <option value="boolean">Sim / Não (Checkbox)</option>
          <option value="scale">Escala 1 a 5</option>
        </select>
        <input type="number" name="factorWeight" class="input-field input-sm" min="0" step="1" value="10" placeholder="Peso" required />
        <button type="submit" class="btn btn-primary btn-sm">+ Criar Fator</button>
      </form>

      <div class="rooms-weights-footer">
        <span>Fórmula: <strong>Valor do Quarto = Aluguel Total × (Pontos do Quarto ÷ Soma dos Pontos)</strong>.</span>
        <button type="button" class="btn btn-secondary btn-sm js-reset-room-weights">↺ Restaurar fatores padrão</button>
      </div>
    </details>

    <form class="rooms-add-form rooms-add-form-simple js-add-room-form">
      <div class="form-field">
        <label>Criar Novo Quarto</label>
        <input type="text" name="roomName" class="input-field input-sm" placeholder="Ex: Quarto 6 (Fundos)" required />
      </div>
      <button type="submit" class="btn btn-primary btn-sm">+ Adicionar Quarto</button>
    </form>

    <div class="rooms-grid">
      ${computed
        .map((r) => {
          const overCapacity = r.occupants.length > r.capacity;
          const boolFactors = factors.filter((f) => f.mode !== "scale");
          const scaleFactors = factors.filter((f) => f.mode === "scale");
          return `
          <div class="room-card" data-room-id="${escapeHtml(r.id)}">
            <div class="room-card-head">
              <div class="room-title-wrap">
                <strong>${escapeHtml(r.name)}</strong>
                <span class="room-share-pct">${r.score.toFixed(1)} pts • ${r.sharePct.toFixed(1)}% do aluguel</span>
              </div>
              <div class="room-price-box">
                <span class="room-price-main">${formatBRL(r.roomRent)}</span>
                <span class="room-price-person">
                  ${formatBRL(r.perOccupant)} / pessoa ${r.isSimulatedByCapacity ? `(sim. ${r.capacity}v)` : `(${r.occupants.length} al.)`}
                </span>
              </div>
            </div>

            <div class="room-factors-section">
              <div class="room-occupants-header">
                <span>Fatores presentes neste quarto</span>
                <button type="button" class="btn-delete-row js-delete-room" data-room-id="${escapeHtml(r.id)}" title="Excluir quarto">✕ Excluir Quarto</button>
              </div>

              <div class="room-factors-checks">
                ${boolFactors
                  .map((fac) => {
                    const checked = Boolean(r.factors?.[fac.id]);
                    return `
                    <label class="room-factor-chip ${checked ? "active" : ""}">
                      <input type="checkbox" class="js-room-factor-bool" data-room-id="${escapeHtml(r.id)}" data-factor-id="${escapeHtml(fac.id)}" ${checked ? "checked" : ""} />
                      <span>${escapeHtml(fac.label)}</span>
                      <small>(+${Number(fac.weight || 0)})</small>
                    </label>`;
                  })
                  .join("")}
              </div>

              ${
                scaleFactors.length > 0
                  ? `<div class="room-config-grid" style="margin-top:8px;">
                      ${scaleFactors
                        .map((fac) => {
                          const curVal = Number(r.factors?.[fac.id] ?? 3);
                          return `
                          <div class="room-config-field">
                            <label>${escapeHtml(fac.label)} (peso máx. ${Number(fac.weight || 0)})</label>
                            <select class="js-room-factor-scale" data-room-id="${escapeHtml(r.id)}" data-factor-id="${escapeHtml(fac.id)}">
                              <option value="0" ${curVal === 0 ? "selected" : ""}>0 — Não aplicar</option>
                              ${ROOM_SIZE_OPTIONS.map(
                                (o) => `<option value="${o.value}" ${curVal === o.value ? "selected" : ""}>${o.label}</option>`
                              ).join("")}
                            </select>
                          </div>`;
                        })
                        .join("")}
                    </div>`
                  : ""
              }
            </div>

            <div class="room-occupants-section">
              <div class="room-occupants-header">
                <span>Moradores alocados (${r.occupants.length}/${r.capacity})</span>
                ${overCapacity ? `<span class="room-capacity-warn">Acima da capacidade!</span>` : ""}
              </div>
              <div class="room-occupants">
                ${
                  allMembers.length
                    ? allMembers
                        .map((memberName) => {
                          const checked = r.occupants.includes(memberName);
                          return `
                          <label class="room-occ-chip ${checked ? "active" : ""}">
                            <input type="checkbox" class="js-room-occ" data-room-id="${escapeHtml(r.id)}" value="${escapeHtml(memberName)}" ${checked ? "checked" : ""} />
                            <span>${escapeHtml(memberName)}</span>
                          </label>`;
                        })
                        .join("")
                    : `<span class="empty-msg" style="padding:4px 0;text-align:left;">Adicione moradores acima ou abaixo para alocar.</span>`
                }
              </div>
              <form class="room-quick-add-occ js-quick-add-occ" data-room-id="${escapeHtml(r.id)}">
                <input type="text" name="occName" class="input-field" placeholder="Adicionar morador direto neste quarto..." />
                <button type="submit" class="btn btn-secondary btn-sm">+</button>
              </form>
            </div>
          </div>`;
        })
        .join("")}
    </div>

    <div class="rooms-allocation-table-wrap">
      <div class="card-head" style="margin-bottom:10px;">
        <h4 style="margin:0;">📋 Resumo Individual do Aluguel por Morador</h4>
        <span class="badge-cat">${allocatedMap.size} alocados</span>
      </div>
      ${
        allocatedMap.size > 0
          ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Morador</th>
                <th>Quarto</th>
                <th class="num">% do Quarto</th>
                <th class="num">Aluguel Mensal</th>
              </tr>
            </thead>
            <tbody>
              ${[...allocatedMap.entries()]
                .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
                .map(
                  ([name, info]) => `
                <tr>
                  <td><strong>${escapeHtml(name)}</strong></td>
                  <td>${escapeHtml(info.roomName)}</td>
                  <td class="num">${info.sharePct.toFixed(1)}%</td>
                  <td class="num"><strong>${formatBRL(info.rent)}</strong></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`
          : `<p class="empty-msg">Marque os moradores nos quartos acima para visualizar o rateio individual.</p>`
      }
      ${
        unallocatedHouseMembers.length > 0
          ? `<p class="empty-msg" style="text-align:left;padding:8px 0 0;">⚠️ Moradores do mês ainda sem quarto: <strong>${unallocatedHouseMembers.map(escapeHtml).join(", ")}</strong></p>`
          : ""
      }
    </div>
  `;

  const detailsEl = root.querySelector(".rooms-weights-panel");
  if (detailsEl) {
    detailsEl.addEventListener("toggle", () => {
      weightsPanelOpen = detailsEl.open;
    });
  }

  root.querySelector(".js-rooms-apply-contas")?.addEventListener("change", async (e) => {
    roomsConfig = { ...roomsConfig, applyToContas: e.target.checked };
    renderContas();
    await saveRoomsConfig(
      e.target.checked
        ? "Aluguel proporcional integrado ao Rateio Individual!"
        : "Rateio Individual voltou para divisão igualitária."
    );
  });

  root.querySelector(".js-sync-rent-expense")?.addEventListener("click", async () => {
    const val = Math.max(0, Number(roomsConfig.totalRent || 0));
    if (val <= 0) {
      showToast("Informe um valor de aluguel maior que zero.", true);
      return;
    }
    const expenses = getExpensesArray();
    const existingRent = expenses.find((e) => e.category === "Aluguel");
    try {
      if (existingRent) {
        await set(ref(db, `contas/${selectedMonth}/expenses/${existingRent.id}`), {
          ...existingRent,
          amount: val,
          description: existingRent.description || "Aluguel da Casa (rateio por quartos)"
        });
        showToast(`Lançamento de Aluguel atualizado para ${formatBRL(val)}!`);
      } else {
        const newRef = push(ref(db, `contas/${selectedMonth}/expenses`));
        await set(newRef, {
          category: "Aluguel",
          description: "Aluguel da Casa (rateio por quartos)",
          amount: val,
          payer: CAIXA_LABEL,
          createdAt: Date.now()
        });
        showToast(`Aluguel de ${formatBRL(val)} lançado nas Contas do Mês!`);
      }
    } catch (err) {
      console.error("[Quartos] Erro ao sincronizar aluguel nas contas:", err);
      showToast("Erro ao lançar aluguel no mês.", true);
    }
  });

  root.querySelectorAll(".js-room-weight").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const factorId = inp.dataset.factorId;
      const val = Math.max(0, Number(inp.value || 0));
      roomsConfig = {
        ...roomsConfig,
        factors: roomsConfig.factors.map((f) => (f.id === factorId ? { ...f, weight: val } : f))
      };
      renderContas();
      await saveRoomsConfig("Peso do fator atualizado.");
    });
  });

  root.querySelectorAll(".js-delete-factor").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (roomsConfig.factors.length <= 1) {
        showToast("Mantenha pelo menos 1 fator cadastrado.", true);
        return;
      }
      const factorId = btn.dataset.factorId;
      const target = roomsConfig.factors.find((f) => f.id === factorId);
      if (!confirm(`Excluir o fator "${target?.label || factorId}"?`)) return;
      roomsConfig = {
        ...roomsConfig,
        factors: roomsConfig.factors.filter((f) => f.id !== factorId),
        rooms: roomsConfig.rooms.map((r) => {
          const nextFactors = { ...(r.factors || {}) };
          delete nextFactors[factorId];
          return { ...r, factors: nextFactors };
        })
      };
      renderContas();
      await saveRoomsConfig("Fator excluído.");
    });
  });

  root.querySelector(".js-add-factor-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const label = String(fd.get("factorLabel") || "").trim();
    const mode = fd.get("factorMode") === "scale" ? "scale" : "boolean";
    const weight = Math.max(0, Number(fd.get("factorWeight") || 10));
    if (!label) return;
    let id = slugFactorId(label);
    if (roomsConfig.factors.some((f) => f.id === id)) {
      id = `${id}_${Date.now()}`;
    }
    roomsConfig = {
      ...roomsConfig,
      factors: [...roomsConfig.factors, { id, label, weight, mode }]
    };
    renderContas();
    await saveRoomsConfig(`Fator "${label}" criado!`);
  });

  root.querySelector(".js-reset-room-weights")?.addEventListener("click", async () => {
    if (!confirm("Restaurar a lista e os pesos padrão dos 10 fatores?")) return;
    roomsConfig = {
      ...roomsConfig,
      factors: DEFAULT_ROOM_FACTORS.map((f) => ({ ...f }))
    };
    renderContas();
    await saveRoomsConfig("Fatores padrão restaurados.");
  });

  root.querySelector(".js-add-room-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("roomName") || "").trim();
    if (!name) return;
    const newRoom = {
      id: `q_${Date.now()}`,
      name,
      factors: { quarto_duplo: true, tamanho_quarto: 3 },
      occupants: []
    };
    roomsConfig = { ...roomsConfig, rooms: [...roomsConfig.rooms, newRoom] };
    renderContas();
    await saveRoomsConfig(`"${name}" adicionado.`);
  });

  root.querySelectorAll(".js-room-factor-bool").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const roomId = chk.dataset.roomId;
      const factorId = chk.dataset.factorId;
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.map((r) =>
          r.id === roomId
            ? { ...r, factors: { ...(r.factors || {}), [factorId]: chk.checked } }
            : r
        )
      };
      renderContas();
      await saveRoomsConfig();
    });
  });

  root.querySelectorAll(".js-room-factor-scale").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const roomId = sel.dataset.roomId;
      const factorId = sel.dataset.factorId;
      const val = Math.max(0, Math.min(5, Number(sel.value || 0)));
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.map((r) =>
          r.id === roomId
            ? { ...r, factors: { ...(r.factors || {}), [factorId]: val } }
            : r
        )
      };
      renderContas();
      await saveRoomsConfig();
    });
  });

  root.querySelectorAll(".js-delete-room").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (roomsConfig.rooms.length <= 1) {
        showToast("Mantenha pelo menos 1 quarto cadastrado.", true);
        return;
      }
      const roomId = btn.dataset.roomId;
      const target = roomsConfig.rooms.find((r) => r.id === roomId);
      if (!confirm(`Excluir "${target?.name || "este quarto"}"?`)) return;
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.filter((r) => r.id !== roomId)
      };
      renderContas();
      await saveRoomsConfig("Quarto excluído.");
    });
  });

  root.querySelectorAll(".js-room-occ").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const roomId = chk.dataset.roomId;
      const memberName = chk.value;
      const updatedRooms = roomsConfig.rooms.map((r) => {
        const occ = new Set(Array.isArray(r.occupants) ? r.occupants : []);
        if (r.id === roomId) {
          if (chk.checked) occ.add(memberName);
          else occ.delete(memberName);
        } else if (chk.checked) {
          occ.delete(memberName);
        }
        return { ...r, occupants: [...occ] };
      });
      roomsConfig = { ...roomsConfig, rooms: updatedRooms };
      renderContas();
      await saveRoomsConfig();
    });
  });

  root.querySelectorAll(".js-quick-add-occ").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const roomId = form.dataset.roomId;
      const inp = form.querySelector('input[name="occName"]');
      const memberName = String(inp?.value || "").trim();
      if (!memberName) return;
      const updatedRooms = roomsConfig.rooms.map((r) => {
        const occ = new Set(Array.isArray(r.occupants) ? r.occupants : []);
        if (r.id === roomId) occ.add(memberName);
        else occ.delete(memberName);
        return { ...r, occupants: [...occ] };
      });
      roomsConfig = { ...roomsConfig, rooms: updatedRooms };
      renderContas();
      await saveRoomsConfig(`${memberName} alocado no quarto.`);
    });
  });
}

async function handleCopyWhatsAppRooms() {
  const { totalRent, computed } = computeRoomsBreakdown();
  const lines = [
    `🛏️ *Rateio Proporcional do Aluguel — República Castelo*`,
    `🏠 *Aluguel Total da Casa:* ${formatBRL(totalRent)}`,
    ""
  ];

  computed.forEach((r) => {
    const facLabels = r.breakdown.map((b) => b.label).join(", ");
    const occText = r.occupants.length > 0 ? r.occupants.join(", ") : `Simulado p/ ${r.capacity} vaga(s)`;
    lines.push(
      `• *${r.name}* (${facLabels || "sem fatores"})`,
      `  Quarto: ${formatBRL(r.roomRent)} (${r.sharePct.toFixed(1)}%) → *${formatBRL(r.perOccupant)}/pessoa*`,
      `  Moradores: ${occText}`
    );
  });

  const ok = await copyTextToClipboard(lines.join("\n"));
  showToast(ok ? "Rateio dos quartos copiado para o WhatsApp!" : "Não foi possível copiar automaticamente.", !ok);
}

function subscribeRooms() {
  if (unsubscribeRooms) return;
  if (!isAuthorizedUser(getCurrentUser())) return;

  unsubscribeRooms = onValue(
    ref(db, "quartos"),
    (snap) => {
      const val = snap.val();
      if (val) {
        roomsConfig = normalizeRoomsConfig(val);
      }
      renderContas();
    },
    (err) => {
      console.error("[Quartos] Erro ao sincronizar:", err);
    }
  );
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
    const splitInfo = computeMemberQuotas(members, expenses);
    lines.push("", splitInfo.usingProportionalRent ? "⚖️ *Acerto individual (com aluguel proporcional por quarto):*" : "⚖️ *Acerto individual:*");
    members.forEach((name) => {
      const memberQuota = splitInfo.byMember[name] ?? quota;
      const paid = expenses
        .filter((e) => e.payer === name)
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const diff = memberQuota - paid;
      const roomTag = splitInfo.usingProportionalRent && splitInfo.roomByMember[name] ? ` [${splitInfo.roomByMember[name]}]` : "";
      if (diff > 0.009) {
        lines.push(`• ${name}${roomTag}: pagar *${formatBRL(diff)}* (cota ${formatBRL(memberQuota)}${paid > 0 ? `, adiantou ${formatBRL(paid)}` : ""})`);
      } else if (diff < -0.009) {
        lines.push(`• ${name}${roomTag}: receber *${formatBRL(Math.abs(diff))}* (adiantou ${formatBRL(paid)})`);
      } else {
        lines.push(`• ${name}${roomTag}: quitado`);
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

  document.getElementById("roomsTotalRentInput")?.addEventListener("change", async (e) => {
    const val = Math.max(0, Number(e.target.value || 0));
    roomsConfig = { ...roomsConfig, totalRent: val };
    renderContas();
    await saveRoomsConfig("Aluguel total atualizado.");
  });

  document.getElementById("btnCopyWhatsAppRooms")?.addEventListener("click", handleCopyWhatsAppRooms);

  const handleAuthSync = (authorized) => {
    if (authorized) {
      subscribeToMonth(selectedMonth);
      subscribeRooms();
    } else {
      if (unsubscribeMonth) {
        unsubscribeMonth();
        unsubscribeMonth = null;
      }
      if (unsubscribeRooms) {
        unsubscribeRooms();
        unsubscribeRooms = null;
      }
      monthData = { members: [], expenses: {} };
    }
  };

  window.addEventListener("castelo:authchange", (e) => {
    handleAuthSync(Boolean(e.detail?.authorized));
  });

  handleAuthSync(isAuthorizedUser(getCurrentUser()));
}

initContasModule();
