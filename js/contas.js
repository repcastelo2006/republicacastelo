// ==========================================================================
// REPÚBLICA CASTELO — CONTAS DA CASA E ALOCAÇÃO DE QUARTOS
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

const DEFAULT_FACTORS = [
  { key: "quadruplo", label: "Quarto Quádruplo", weight: 0.75 },
  { key: "triplo", label: "Quarto Triplo", weight: 0.85 },
  { key: "duplo", label: "Quarto Duplo", weight: 1.0 },
  { key: "individual", label: "Quarto Individual", weight: 1.35 },
  { key: "suite", label: "Suíte", weight: 1.45 },
  { key: "banheiro_proprio", label: "Banheiro Próprio", weight: 1.25 },
  { key: "banheiro_compartilhado", label: "Banheiro Compartilhado", weight: 1.0 },
  { key: "lavabo_proprio", label: "Lavabo Próprio", weight: 1.12 },
  { key: "tamanho_quarto", label: "Tamanho do Quarto (Amplo)", weight: 1.15 },
  { key: "com_mesa", label: "Quarto com Mesa", weight: 1.05 },
  { key: "com_ventilador", label: "Quarto com Ventilador", weight: 1.05 }
];

const DEFAULT_ROOMS = [
  {
    id: "quarto_1",
    name: "Quarto 1 (Suíte)",
    factors: {
      quadruplo: false,
      triplo: false,
      duplo: true,
      individual: false,
      suite: true,
      banheiro_proprio: false,
      banheiro_compartilhado: false,
      lavabo_proprio: false,
      tamanho_quarto: true,
      com_mesa: true,
      com_ventilador: true
    },
    residents: []
  },
  {
    id: "quarto_2",
    name: "Quarto 2",
    factors: {
      quadruplo: false,
      triplo: false,
      duplo: true,
      individual: false,
      suite: false,
      banheiro_proprio: false,
      banheiro_compartilhado: true,
      lavabo_proprio: false,
      tamanho_quarto: true,
      com_mesa: true,
      com_ventilador: true
    },
    residents: []
  },
  {
    id: "quarto_3",
    name: "Quarto 3",
    factors: {
      quadruplo: false,
      triplo: false,
      duplo: true,
      individual: false,
      suite: false,
      banheiro_proprio: false,
      banheiro_compartilhado: true,
      lavabo_proprio: true,
      tamanho_quarto: false,
      com_mesa: true,
      com_ventilador: false
    },
    residents: []
  }
];

let currentMonth = getDefaultMonth();
let monthData = { members: {}, expenses: {} };
let roomsState = {
  totalRent: 3250,
  factors: DEFAULT_FACTORS.map((f) => ({ ...f })),
  rooms: DEFAULT_ROOMS.map((r) => ({ ...r, factors: { ...r.factors }, residents: [] }))
};

let unsubMonth = null;
let unsubRooms = null;

function getDefaultMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatBRL(val) {
  return "R$ " + Number(val || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function normalizeResidentEntry(entry) {
  if (typeof entry === "string") {
    return {
      name: entry.trim(),
      useCustomRent: false,
      customRent: 0
    };
  }
  return {
    name: String(entry?.name || "").trim(),
    useCustomRent: Boolean(entry?.useCustomRent),
    customRent: Math.max(0, Number(entry?.customRent ?? 0))
  };
}

function normalizeRoomEntry(room, idx) {
  const rawResidents = Array.isArray(room?.residents) ? room.residents : [];
  return {
    id: String(room?.id || `quarto_${idx + 1}`),
    name: String(room?.name || `Quarto ${idx + 1}`),
    factors: { ...(room?.factors || {}) },
    residents: rawResidents
      .map(normalizeResidentEntry)
      .filter((r) => r.name.length > 0)
  };
}

function getMembersArray() {
  return Object.entries(monthData.members || {})
    .map(([id, m]) => ({ id, name: typeof m === "string" ? m : m.name || "" }))
    .filter((m) => m.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function getExpensesArray() {
  return Object.entries(monthData.expenses || {})
    .map(([id, e]) => ({
      id,
      category: e.category || "Outros",
      description: e.description || "",
      amount: Number(e.amount || 0),
      payer: e.payer || "Caixa da Casa"
    }))
    .sort((a, b) => b.amount - a.amount);
}

function renderContas() {
  const members = getMembersArray();
  const expenses = getExpensesArray();
  const filterCat = document.getElementById("contasFilterCategory")?.value || "all";

  const totalMonth = expenses.reduce((s, e) => s + e.amount, 0);
  const caixaTotal = expenses
    .filter((e) => e.payer === "Caixa da Casa")
    .reduce((s, e) => s + e.amount, 0);
  const quota = members.length > 0 ? totalMonth / members.length : 0;

  const kpiTotal = document.getElementById("contasKpiTotal");
  const kpiQuota = document.getElementById("contasKpiQuota");
  const kpiCaixa = document.getElementById("contasKpiCaixa");
  const kpiCount = document.getElementById("contasKpiCount");
  const kpiMembers = document.getElementById("contasKpiMembers");

  if (kpiTotal) kpiTotal.textContent = formatBRL(totalMonth);
  if (kpiQuota) kpiQuota.textContent = formatBRL(quota);
  if (kpiCaixa) kpiCaixa.textContent = formatBRL(caixaTotal);
  if (kpiCount) kpiCount.textContent = `${expenses.length} lançamentos`;
  if (kpiMembers) kpiMembers.textContent = `${members.length} moradores no rateio`;

  const membersListEl = document.getElementById("contasMembersList");
  if (membersListEl) {
    membersListEl.innerHTML =
      members.length === 0
        ? `<span class="empty-msg">Nenhum morador adicionado neste mês.</span>`
        : members
            .map(
              (m) => `
          <span class="badge-cat" style="display:inline-flex;align-items:center;gap:6px;margin:4px;">
            ${escapeHtml(m.name)}
            <button type="button" class="btn-delete-row js-del-member" data-mid="${escapeHtml(m.id)}" title="Remover">✕</button>
          </span>`
            )
            .join("");
  }

  const payerSel = document.getElementById("expPayer");
  if (payerSel) {
    const prevVal = payerSel.value;
    const options = [
      `<option value="Caixa da Casa">🏦 Caixa da Casa</option>`,
      ...members.map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)}</option>`)
    ];
    payerSel.innerHTML = options.join("");
    if (prevVal && [...payerSel.options].some((o) => o.value === prevVal)) {
      payerSel.value = prevVal;
    }
  }

  const splitBody = document.getElementById("contasSplitBody");
  if (splitBody) {
    if (members.length === 0) {
      splitBody.innerHTML = `<tr><td colspan="4" class="empty-msg">Adicione moradores para calcular o rateio.</td></tr>`;
    } else {
      splitBody.innerHTML = members
        .map((m) => {
          const advanced = expenses
            .filter((e) => e.payer === m.name)
            .reduce((s, e) => s + e.amount, 0);
          const balance = advanced - quota;
          const balanceClass = balance >= 0 ? "kpi-positive" : "kpi-negative";
          return `
            <tr>
              <td><strong>${escapeHtml(m.name)}</strong></td>
              <td class="num">${formatBRL(quota)}</td>
              <td class="num">${formatBRL(advanced)}</td>
              <td class="num ${balanceClass}">${balance >= 0 ? "+" : ""}${formatBRL(balance)}</td>
            </tr>`;
        })
        .join("");
    }
  }

  const catSummaryEl = document.getElementById("contasCategorySummary");
  const filterSelect = document.getElementById("contasFilterCategory");
  if (catSummaryEl || filterSelect) {
    const byCat = {};
    expenses.forEach((e) => {
      byCat[e.category] = (byCat[e.category] || 0) + e.amount;
    });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

    if (catSummaryEl) {
      catSummaryEl.innerHTML =
        entries.length === 0
          ? `<p class="empty-msg">Sem despesas registradas no mês.</p>`
          : entries
              .map(([cat, amt]) => {
                const pct = totalMonth > 0 ? Math.min(100, Math.round((amt / totalMonth) * 100)) : 0;
                return `
                  <div style="margin-bottom:10px;">
                    <div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:4px;">
                      <strong>${escapeHtml(cat)}</strong>
                      <span>${formatBRL(amt)} (${pct}%)</span>
                    </div>
                    <div style="height:7px;border-radius:999px;background:rgba(10,22,51,0.1);overflow:hidden;">
                      <div style="width:${pct}%;height:100%;background:#0a1633;"></div>
                    </div>
                  </div>`;
              })
              .join("");
    }

    if (filterSelect) {
      const currentFilter = filterSelect.value || "all";
      filterSelect.innerHTML =
        `<option value="all">Todas as categorias</option>` +
        entries.map(([cat]) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join("");
      filterSelect.value = [...filterSelect.options].some((o) => o.value === currentFilter)
        ? currentFilter
        : "all";
    }
  }

  const expensesBody = document.getElementById("contasExpensesBody");
  if (expensesBody) {
    const visibleExpenses =
      filterCat === "all" ? expenses : expenses.filter((e) => e.category === filterCat);
    if (visibleExpenses.length === 0) {
      expensesBody.innerHTML = `<tr><td colspan="5" class="empty-msg">Nenhum lançamento encontrado.</td></tr>`;
    } else {
      expensesBody.innerHTML = visibleExpenses
        .map(
          (e) => `
          <tr>
            <td><span class="badge-cat">${escapeHtml(e.category)}</span></td>
            <td>${escapeHtml(e.description)}</td>
            <td>${escapeHtml(e.payer)}</td>
            <td class="num"><strong>${formatBRL(e.amount)}</strong></td>
            <td class="actions-col">
              <button type="button" class="btn-delete-row js-del-expense" data-eid="${escapeHtml(e.id)}" title="Excluir">✕</button>
            </td>
          </tr>`
        )
        .join("");
    }
  }

  bindContasRowEvents();
}

function bindContasRowEvents() {
  document.querySelectorAll(".js-del-member").forEach((btn) => {
    btn.onclick = async () => {
      const mid = btn.dataset.mid;
      if (!mid) return;
      await remove(ref(db, `contas/${currentMonth}/members/${mid}`));
      showToast("Morador removido do mês.");
    };
  });

  document.querySelectorAll(".js-del-expense").forEach((btn) => {
    btn.onclick = async () => {
      const eid = btn.dataset.eid;
      if (!eid) return;
      await remove(ref(db, `contas/${currentMonth}/expenses/${eid}`));
      showToast("Lançamento excluído.");
    };
  });
}

// ==========================================================================
// MÓDULO DE ALOCAÇÃO DE QUARTOS, SIMULAÇÃO E VALORES ESPECÍFICOS POR MORADOR
// ==========================================================================
function computeRoomSimulationAndRents() {
  const totalRent = Math.max(0, Number(roomsState.totalRent || 0));
  const factors = roomsState.factors || [];
  const rooms = (roomsState.rooms || []).map(normalizeRoomEntry);

  const weightMap = {};
  factors.forEach((f) => {
    weightMap[f.key] = Math.max(0, Number(f.weight ?? 0));
  });

  const baseRooms = rooms.map((room) => {
    const activeFactorKeys = Object.entries(room.factors || {})
      .filter(([, active]) => Boolean(active))
      .map(([key]) => key);

    const score = activeFactorKeys.reduce((sum, key) => sum + (weightMap[key] || 0), 0);
    const residentCount = room.residents.length;

    return {
      ...room,
      activeFactorKeys,
      score,
      residentCount,
      simulatedRoomValue: 0,
      simulatedPerResident: 0,
      residentsComputed: [],
      roomEffectiveTotal: 0
    };
  });

  const occupiedWeightedSum = baseRooms.reduce(
    (sum, r) => sum + (r.residentCount > 0 ? r.score * r.residentCount : 0),
    0
  );
  const allRoomsScoreSum = baseRooms.reduce((sum, r) => sum + r.score, 0);

  if (occupiedWeightedSum > 0) {
    baseRooms.forEach((r) => {
      const share = r.residentCount > 0 ? (r.score * r.residentCount) / occupiedWeightedSum : 0;
      r.simulatedRoomValue = totalRent * share;
      r.simulatedPerResident = r.residentCount > 0 ? r.simulatedRoomValue / r.residentCount : 0;
    });
  } else if (allRoomsScoreSum > 0) {
    baseRooms.forEach((r) => {
      const share = r.score / allRoomsScoreSum;
      r.simulatedRoomValue = totalRent * share;
      r.simulatedPerResident = 0;
    });
  } else if (baseRooms.length > 0) {
    const equalVal = totalRent / baseRooms.length;
    baseRooms.forEach((r) => {
      r.simulatedRoomValue = equalVal;
      r.simulatedPerResident = r.residentCount > 0 ? equalVal / r.residentCount : 0;
    });
  }

  baseRooms.forEach((r) => {
    r.residentsComputed = r.residents.map((res) => {
      const effectiveRent = res.useCustomRent
        ? Math.max(0, Number(res.customRent || 0))
        : r.simulatedPerResident;
      return {
        ...res,
        simulatedRent: r.simulatedPerResident,
        effectiveRent
      };
    });
    r.roomEffectiveTotal = r.residentsComputed.reduce((s, item) => s + item.effectiveRent, 0);
  });

  const totalSimulatedRooms = baseRooms.reduce((s, r) => s + r.simulatedRoomValue, 0);
  const totalAssignedRents = baseRooms.reduce((s, r) => s + r.roomEffectiveTotal, 0);
  const totalResidents = baseRooms.reduce((s, r) => s + r.residentCount, 0);

  return {
    totalRent,
    computedRooms: baseRooms,
    totalSimulatedRooms,
    totalAssignedRents,
    totalResidents
  };
}

async function persistRoomsState(successMsg) {
  const payload = {
    totalRent: Math.max(0, Number(roomsState.totalRent || 0)),
    factors: roomsState.factors.map((f) => ({
      key: f.key,
      label: f.label,
      weight: Math.max(0, Number(f.weight ?? 0))
    })),
    rooms: (roomsState.rooms || []).map(normalizeRoomEntry)
  };

  roomsState.rooms = payload.rooms;
  renderRoomsModule();
  try {
    await set(ref(db, "quartosConfig"), payload);
    if (successMsg) showToast(successMsg);
  } catch (err) {
    console.error("[Quartos] Erro ao salvar:", err);
    showToast("Erro ao salvar configuração dos quartos.", true);
  }
}

function renderRoomsModule() {
  const root = document.getElementById("roomsModuleRoot");
  const rentInput = document.getElementById("roomsTotalRentInput");
  if (!root) return;

  if (rentInput && document.activeElement !== rentInput) {
    rentInput.value = Number(roomsState.totalRent || 0).toFixed(2);
  }

  const {
    totalRent,
    computedRooms,
    totalSimulatedRooms,
    totalAssignedRents,
    totalResidents
  } = computeRoomSimulationAndRents();

  root.innerHTML = `
    <div class="rooms-summary-banner">
      <div class="rooms-summary-box">
        <span>Aluguel Total da Casa</span>
        <strong>${formatBRL(totalRent)}</strong>
      </div>
      <div class="rooms-summary-box">
        <span>Soma Simulada dos Quartos</span>
        <strong>${formatBRL(totalSimulatedRooms)}</strong>
      </div>
      <div class="rooms-summary-box">
        <span>Soma dos Aluguéis por Morador</span>
        <strong>${formatBRL(totalAssignedRents)}</strong>
      </div>
      <div class="rooms-summary-box">
        <span>Moradores Alocados</span>
        <strong>${totalResidents}</strong>
      </div>
    </div>

    <div class="rooms-grid-layout">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <h4 style="margin:0;">🏠 Quartos, Simulação e Valores por Morador</h4>
          <button type="button" class="btn btn-primary btn-sm js-add-room">+ Novo Quarto</button>
        </div>

        ${computedRooms
          .map(
            (room, rIdx) => `
          <div class="room-card">
            <div class="room-card-header">
              <div style="flex:1;min-width:210px;">
                <label style="display:block;font-size:0.72rem;font-weight:700;opacity:0.7;margin-bottom:4px;">Nome do quarto</label>
                <input
                  type="text"
                  class="input-field input-sm js-room-name"
                  data-ridx="${rIdx}"
                  value="${escapeHtml(room.name)}"
                  placeholder="Nome do quarto..."
                  style="font-weight:700;max-width:260px;"
                />
                <div style="font-size:0.78rem;opacity:0.78;margin-top:6px;">
                  Pontuação ponderada: <strong>${room.score.toFixed(2)}</strong> • Moradores: <strong>${room.residentCount}</strong> • Total alocado no quarto: <strong>${formatBRL(room.roomEffectiveTotal)}</strong>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="room-sim-badge" title="Valor calculado por simulação com base no aluguel total e nos pesos">
                  Simulação do quarto: ${formatBRL(room.simulatedRoomValue)}${room.residentCount > 0 ? ` (${formatBRL(room.simulatedPerResident)}/pessoa)` : ""}
                </span>
                ${
                  computedRooms.length > 1
                    ? `<button type="button" class="btn-delete-row js-del-room" data-ridx="${rIdx}" title="Remover quarto">✕</button>`
                    : ""
                }
              </div>
            </div>

            <div class="room-factors-grid">
              ${roomsState.factors
                .map((f) => {
                  const checked = Boolean(room.factors?.[f.key]);
                  return `
                    <label class="room-factor-toggle">
                      <span>${escapeHtml(f.label)}</span>
                      <input type="checkbox" class="js-room-factor" data-ridx="${rIdx}" data-fkey="${escapeHtml(f.key)}" ${checked ? "checked" : ""} />
                    </label>`;
                })
                .join("")}
            </div>

            <div class="room-residents-box">
              <strong style="font-size:0.84rem;">Moradores e aluguel individual do quarto:</strong>
              <div class="resident-row-list">
                ${
                  room.residentsComputed.length === 0
                    ? `<span style="font-size:0.8rem;opacity:0.72;">Nenhum morador alocado — o valor exibido acima é a simulação do quarto.</span>`
                    : room.residentsComputed
                        .map(
                          (res, pIdx) => `
                      <div class="resident-item-card">
                        <div class="resident-meta">
                          <strong>${escapeHtml(res.name)} — ${formatBRL(res.effectiveRent)}</strong>
                          <span class="resident-sim-hint">
                            Simulação: ${formatBRL(res.simulatedRent)} ${res.useCustomRent ? "• Valor específico ativo" : "• Seguindo simulação"}
                          </span>
                        </div>

                        <div class="resident-rent-controls">
                          <label class="resident-custom-toggle">
                            <input type="checkbox" class="js-res-custom-toggle" data-ridx="${rIdx}" data-pidx="${pIdx}" ${res.useCustomRent ? "checked" : ""} />
                            Valor específico
                          </label>
                          <input
                            type="number"
                            class="inline-input-num resident-rent-input js-res-custom-val"
                            data-ridx="${rIdx}"
                            data-pidx="${pIdx}"
                            step="0.01"
                            min="0"
                            inputmode="decimal"
                            value="${Number(res.useCustomRent ? res.customRent : res.simulatedRent).toFixed(2)}"
                            ${res.useCustomRent ? "" : "disabled"}
                            title="Defina o valor específico de aluguel deste morador"
                          />
                          <button type="button" class="btn-delete-row js-remove-resident" data-ridx="${rIdx}" data-pidx="${pIdx}" title="Remover morador">✕</button>
                        </div>
                      </div>`
                        )
                        .join("")
                }
              </div>

              <form class="inline-form js-add-resident" data-ridx="${rIdx}" style="margin-bottom:0;">
                <input type="text" name="residentName" class="input-field input-sm" placeholder="Nome do morador para alocar..." required />
                <input type="number" name="customRent" class="input-field input-sm" style="width:130px;" step="0.01" min="0" inputmode="decimal" placeholder="Valor específico (opcional)" />
                <button type="submit" class="btn btn-gold btn-sm">+ Alocar</button>
              </form>
            </div>
          </div>`
          )
          .join("")}
      </div>

      <div>
        <div class="app-card" style="padding:16px;">
          <h4 style="margin:0 0 6px;">⚖️ Pesos dos Fatores (Editáveis)</h4>
          <p class="empty-msg" style="text-align:left;padding:0 0 12px;">
            Ajuste os pesos para simular o valor de cada quarto a partir do aluguel total. Moradores sem valor específico usam o valor simulado; você pode definir valores específicos por morador ao lado.
          </p>
          <div class="table-wrap">
            <table class="data-table weights-table">
              <thead>
                <tr>
                  <th>Fator</th>
                  <th class="num">Peso</th>
                </tr>
              </thead>
              <tbody>
                ${roomsState.factors
                  .map(
                    (f, fIdx) => `
                  <tr>
                    <td>${escapeHtml(f.label)}</td>
                    <td class="num">
                      <input type="number" class="inline-input-num js-factor-weight" data-fidx="${fIdx}" step="0.05" min="0" inputmode="decimal" value="${Number(f.weight ?? 0)}" />
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  bindRoomsEvents(root);
}

function bindRoomsEvents(root) {
  root.querySelector(".js-add-room")?.addEventListener("click", async () => {
    const nextNum = roomsState.rooms.length + 1;
    const baseFactors = {};
    roomsState.factors.forEach((f) => {
      baseFactors[f.key] = f.key === "duplo" || f.key === "com_mesa";
    });
    roomsState.rooms.push({
      id: `quarto_${Date.now()}`,
      name: `Quarto ${nextNum}`,
      factors: baseFactors,
      residents: []
    });
    await persistRoomsState(`Quarto ${nextNum} adicionado.`);
  });

  root.querySelectorAll(".js-room-name").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const rIdx = Number(inp.dataset.ridx);
      if (!roomsState.rooms[rIdx]) return;
      const newName = String(inp.value || "").trim() || `Quarto ${rIdx + 1}`;
      roomsState.rooms[rIdx].name = newName;
      await persistRoomsState(`Nome atualizado para "${newName}".`);
    });
  });

  root.querySelectorAll(".js-del-room").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const rIdx = Number(btn.dataset.ridx);
      const target = roomsState.rooms[rIdx];
      if (!target) return;
      if (!confirm(`Remover "${target.name}"?`)) return;
      roomsState.rooms = roomsState.rooms.filter((_, i) => i !== rIdx);
      await persistRoomsState(`"${target.name}" removido.`);
    });
  });

  root.querySelectorAll(".js-room-factor").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const rIdx = Number(chk.dataset.ridx);
      const fKey = chk.dataset.fkey;
      if (!roomsState.rooms[rIdx]) return;
      roomsState.rooms[rIdx].factors = {
        ...(roomsState.rooms[rIdx].factors || {}),
        [fKey]: chk.checked
      };
      await persistRoomsState();
    });
  });

  root.querySelectorAll(".js-factor-weight").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const fIdx = Number(inp.dataset.fidx);
      if (!roomsState.factors[fIdx]) return;
      roomsState.factors[fIdx].weight = Math.max(0, Number(inp.value || 0));
      await persistRoomsState("Peso atualizado.");
    });
  });

  root.querySelectorAll(".js-add-resident").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const rIdx = Number(form.dataset.ridx);
      const fd = new FormData(form);
      const resName = String(fd.get("residentName") || "").trim();
      const rawCustom = String(fd.get("customRent") || "").trim();
      const hasCustom = rawCustom !== "";
      const customVal = hasCustom ? Math.max(0, Number(rawCustom)) : 0;

      if (!resName || !roomsState.rooms[rIdx]) return;
      const currentResidents = (roomsState.rooms[rIdx].residents || []).map(normalizeResidentEntry);
      currentResidents.push({
        name: resName,
        useCustomRent: hasCustom,
        customRent: customVal
      });
      roomsState.rooms[rIdx].residents = currentResidents;
      form.reset();
      await persistRoomsState(`${resName} alocado ao quarto.`);
    });
  });

  root.querySelectorAll(".js-res-custom-toggle").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const rIdx = Number(chk.dataset.ridx);
      const pIdx = Number(chk.dataset.pidx);
      const room = roomsState.rooms[rIdx];
      if (!room || !room.residents?.[pIdx]) return;

      const { computedRooms } = computeRoomSimulationAndRents();
      const simVal = computedRooms[rIdx]?.residentsComputed?.[pIdx]?.simulatedRent ?? 0;
      const updated = room.residents.map(normalizeResidentEntry);
      const checked = chk.checked;

      updated[pIdx] = {
        ...updated[pIdx],
        useCustomRent: checked,
        customRent: checked
          ? (updated[pIdx].customRent > 0 ? updated[pIdx].customRent : Number(simVal.toFixed(2)))
          : updated[pIdx].customRent
      };
      roomsState.rooms[rIdx].residents = updated;
      await persistRoomsState(checked ? "Valor específico ativado." : "Voltou para o valor simulado.");
    });
  });

  root.querySelectorAll(".js-res-custom-val").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const rIdx = Number(inp.dataset.ridx);
      const pIdx = Number(inp.dataset.pidx);
      const room = roomsState.rooms[rIdx];
      if (!room || !room.residents?.[pIdx]) return;

      const updated = room.residents.map(normalizeResidentEntry);
      updated[pIdx] = {
        ...updated[pIdx],
        useCustomRent: true,
        customRent: Math.max(0, Number(inp.value || 0))
      };
      roomsState.rooms[rIdx].residents = updated;
      await persistRoomsState("Valor específico do morador salvo.");
    });
  });

  root.querySelectorAll(".js-remove-resident").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const rIdx = Number(btn.dataset.ridx);
      const pIdx = Number(btn.dataset.pidx);
      if (!roomsState.rooms[rIdx]) return;
      roomsState.rooms[rIdx].residents = (roomsState.rooms[rIdx].residents || []).filter(
        (_, i) => i !== pIdx
      );
      await persistRoomsState("Morador removido do quarto.");
    });
  });
}

function initContasForms() {
  const monthInput = document.getElementById("contasMonthInput");
  if (monthInput) {
    monthInput.value = currentMonth;
    monthInput.addEventListener("change", () => {
      if (monthInput.value) {
        currentMonth = monthInput.value;
        subscribeMonth(currentMonth);
      }
    });
  }

  const rentInput = document.getElementById("roomsTotalRentInput");
  if (rentInput) {
    rentInput.addEventListener("change", async () => {
      roomsState.totalRent = Math.max(0, Number(rentInput.value || 0));
      await persistRoomsState("Valor total do aluguel atualizado.");
    });
  }

  document.getElementById("formAddMember")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = document.getElementById("inputNewMember");
    const name = String(inp?.value || "").trim();
    if (!name) return;
    await set(push(ref(db, `contas/${currentMonth}/members`)), { name });
    if (inp) inp.value = "";
    showToast(`${name} adicionado ao rateio.`);
  });

  document.getElementById("formAddExpense")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cat = document.getElementById("expCategory")?.value || "Outros";
    const amount = Number(document.getElementById("expAmount")?.value || 0);
    const description = String(document.getElementById("expDesc")?.value || "").trim();
    const payer = document.getElementById("expPayer")?.value || "Caixa da Casa";
    if (!description || amount <= 0) return;

    await set(push(ref(db, `contas/${currentMonth}/expenses`)), {
      category: cat,
      amount,
      description,
      payer,
      createdAt: Date.now()
    });
    e.target.reset();
    showToast("Lançamento salvo!");
  });

  document.getElementById("contasFilterCategory")?.addEventListener("change", renderContas);

  document.getElementById("btnCopyWhatsAppContas")?.addEventListener("click", async () => {
    const members = getMembersArray();
    const expenses = getExpensesArray();
    const totalMonth = expenses.reduce((s, e) => s + e.amount, 0);
    const quota = members.length > 0 ? totalMonth / members.length : 0;

    const lines = [
      `*Contas da Casa — ${currentMonth}*`,
      `Total do mês: *${formatBRL(totalMonth)}*`,
      `Moradores: ${members.length} | Cota base: *${formatBRL(quota)}*`,
      ""
    ];
    members.forEach((m) => {
      const adv = expenses.filter((e) => e.payer === m.name).reduce((s, e) => s + e.amount, 0);
      const bal = adv - quota;
      lines.push(`• ${m.name}: adiantou ${formatBRL(adv)} | saldo ${bal >= 0 ? "+" : ""}${formatBRL(bal)}`);
    });

    const ok = await copyTextToClipboard(lines.join("\n"));
    showToast(ok ? "Resumo copiado para o WhatsApp!" : "Falha ao copiar.", !ok);
  });
}

function subscribeMonth(monthKey) {
  if (typeof unsubMonth === "function") unsubMonth();
  unsubMonth = onValue(ref(db, `contas/${monthKey}`), (snap) => {
    const val = snap.val() || {};
    monthData = {
      members: val.members || {},
      expenses: val.expenses || {}
    };
    renderContas();
  });
}

function subscribeRooms() {
  if (unsubRooms) return;
  unsubRooms = onValue(ref(db, "quartosConfig"), (snap) => {
    const val = snap.val();
    if (val) {
      roomsState = {
        totalRent: Number(val.totalRent ?? 3250),
        factors: Array.isArray(val.factors) && val.factors.length > 0
          ? val.factors
          : DEFAULT_FACTORS.map((f) => ({ ...f })),
        rooms: Array.isArray(val.rooms) && val.rooms.length > 0
          ? val.rooms.map(normalizeRoomEntry)
          : DEFAULT_ROOMS.map(normalizeRoomEntry)
      };
    }
    renderRoomsModule();
  });
}

function syncContasAuth(authorized) {
  if (authorized) {
    subscribeMonth(currentMonth);
    subscribeRooms();
  } else {
    if (typeof unsubMonth === "function") {
      unsubMonth();
      unsubMonth = null;
    }
    if (typeof unsubRooms === "function") {
      unsubRooms();
      unsubRooms = null;
    }
  }
}

initContasForms();
renderRoomsModule();
window.addEventListener("castelo:authchange", (e) => syncContasAuth(Boolean(e.detail?.authorized)));
syncContasAuth(isAuthorizedUser(getCurrentUser()));
