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

const ROOM_TYPE_META = {
  individual: { label: "Quarto Individual", capacity: 1 },
  duplo: { label: "Quarto Duplo", capacity: 2 },
  triplo: { label: "Quarto Triplo", capacity: 3 },
  quadruplo: { label: "Quarto Quádruplo", capacity: 4 }
};

const ROOM_BATH_META = {
  suite: { label: "Suíte" },
  banheiro_proprio: { label: "Banheiro Próprio" },
  lavabo_proprio: { label: "Lavabo Próprio" },
  banheiro_compartilhado: { label: "Banheiro Compartilhado" }
};

const ROOM_SIZE_OPTIONS = [
  { value: 1, label: "1 — Compacto" },
  { value: 2, label: "2 — Pequeno" },
  { value: 3, label: "3 — Médio" },
  { value: 4, label: "4 — Grande" },
  { value: 5, label: "5 — Amplo" }
];

const DEFAULT_ROOM_WEIGHTS = {
  individual: 30,
  duplo: 40,
  triplo: 48,
  quadruplo: 54,
  suite: 25,
  banheiro_proprio: 20,
  lavabo_proprio: 12,
  banheiro_compartilhado: 5,
  tamanho: 25,
  mesa: 5,
  ventilador: 5
};

const DEFAULT_ROOMS = [
  {
    id: "q1",
    name: "Quarto 1 (Suíte)",
    type: "duplo",
    bathroom: "suite",
    size: 4,
    hasDesk: true,
    hasFan: true,
    occupants: []
  },
  {
    id: "q2",
    name: "Quarto 2",
    type: "duplo",
    bathroom: "banheiro_compartilhado",
    size: 4,
    hasDesk: true,
    hasFan: true,
    occupants: []
  },
  {
    id: "q3",
    name: "Quarto 3",
    type: "triplo",
    bathroom: "banheiro_compartilhado",
    size: 4,
    hasDesk: true,
    hasFan: true,
    occupants: []
  },
  {
    id: "q4",
    name: "Quarto 4",
    type: "individual",
    bathroom: "lavabo_proprio",
    size: 3,
    hasDesk: true,
    hasFan: false,
    occupants: []
  },
  {
    id: "q5",
    name: "Quarto 5",
    type: "individual",
    bathroom: "banheiro_compartilhado",
    size: 2,
    hasDesk: false,
    hasFan: true,
    occupants: []
  }
];

let roomsConfig = {
  totalRent: 3250,
  weights: { ...DEFAULT_ROOM_WEIGHTS },
  rooms: DEFAULT_ROOMS.map((r) => ({ ...r, occupants: [...r.occupants] }))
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

  renderRoomsModule(members);
}

function normalizeRoomItem(r, idx) {
  const cap = Number(r?.capacity || 2);
  let inferredType = r?.type;
  if (!ROOM_TYPE_META[inferredType]) {
    if (cap <= 1) inferredType = "individual";
    else if (cap === 2) inferredType = "duplo";
    else if (cap === 3) inferredType = "triplo";
    else inferredType = "quadruplo";
  }

  let inferredBath = r?.bathroom;
  if (!ROOM_BATH_META[inferredBath]) {
    inferredBath = Number(r?.traits?.suite || 0) >= 4 ? "suite" : "banheiro_compartilhado";
  }

  const rawSize = r?.size ?? r?.traits?.size ?? 3;
  const size = Math.max(1, Math.min(5, Math.round(Number(rawSize) || 3)));

  return {
    id: String(r?.id || `q_${Date.now()}_${idx}`),
    name: String(r?.name || `Quarto ${idx + 1}`),
    type: inferredType,
    bathroom: inferredBath,
    size,
    hasDesk: Boolean(r?.hasDesk ?? true),
    hasFan: Boolean(r?.hasFan ?? true),
    occupants: Array.isArray(r?.occupants) ? r.occupants.filter(Boolean).map(String) : []
  };
}

function normalizeRoomsConfig(val) {
  const rawWeights = val?.weights || {};
  const weights = {};
  Object.keys(DEFAULT_ROOM_WEIGHTS).forEach((k) => {
    const n = Number(rawWeights[k]);
    weights[k] = Number.isFinite(n) && n >= 0 ? n : DEFAULT_ROOM_WEIGHTS[k];
  });

  const rawRooms = Array.isArray(val?.rooms) && val.rooms.length > 0 ? val.rooms : DEFAULT_ROOMS;
  return {
    totalRent: Math.max(0, Number(val?.totalRent ?? 3250)),
    weights,
    rooms: rawRooms.map((r, i) => normalizeRoomItem(r, i))
  };
}

function computeRoomsBreakdown() {
  const totalRent = Math.max(0, Number(roomsConfig.totalRent || 0));
  const w = roomsConfig.weights || DEFAULT_ROOM_WEIGHTS;
  const rooms = Array.isArray(roomsConfig.rooms) ? roomsConfig.rooms : [];

  const scored = rooms.map((r) => {
    const typePts = Math.max(0, Number(w[r.type] ?? DEFAULT_ROOM_WEIGHTS[r.type] ?? 30));
    const bathPts = Math.max(0, Number(w[r.bathroom] ?? DEFAULT_ROOM_WEIGHTS[r.bathroom] ?? 5));
    const sizeNorm = Math.max(1, Math.min(5, Number(r.size || 3))) / 5;
    const sizePts = sizeNorm * Math.max(0, Number(w.tamanho ?? DEFAULT_ROOM_WEIGHTS.tamanho));
    const deskPts = r.hasDesk ? Math.max(0, Number(w.mesa ?? DEFAULT_ROOM_WEIGHTS.mesa)) : 0;
    const fanPts = r.hasFan ? Math.max(0, Number(w.ventilador ?? DEFAULT_ROOM_WEIGHTS.ventilador)) : 0;
    const score = Math.max(0.1, typePts + bathPts + sizePts + deskPts + fanPts);
    const capacity = ROOM_TYPE_META[r.type]?.capacity || 1;
    const occupants = Array.isArray(r.occupants) ? r.occupants : [];
    return {
      ...r,
      capacity,
      occupants,
      pts: { typePts, bathPts, sizePts, deskPts, fanPts },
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
  const { totalRent, totalScore, computed } = computeRoomsBreakdown();

  if (rentInput && document.activeElement !== rentInput) {
    rentInput.value = totalRent.toFixed(2);
  }

  // Lista combinada de moradores (moradores do mês + extras já alocados em algum quarto)
  const allNamesSet = new Set(houseMembers);
  computed.forEach((r) => r.occupants.forEach((n) => allNamesSet.add(n)));
  const allMembers = [...allNamesSet].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const totalAllocatedCount = computed.reduce((s, r) => s + r.occupants.length, 0);
  const totalCapacity = computed.reduce((s, r) => s + r.capacity, 0);
  const allocatedMap = new Map();
  computed.forEach((r) => {
    r.occupants.forEach((name) => {
      allocatedMap.set(name, { roomName: r.name, roomType: ROOM_TYPE_META[r.type]?.label || r.type, rent: r.perOccupant });
    });
  });
  const unallocatedHouseMembers = houseMembers.filter((name) => !allocatedMap.has(name));
  const w = roomsConfig.weights;

  root.innerHTML = `
    <div class="rooms-summary-bar">
      <div class="kpi-card">
        <span class="kpi-label">Aluguel Total</span>
        <strong class="kpi-value">${formatBRL(totalRent)}</strong>
        <span class="kpi-sub">${computed.length} quartos cadastrados</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pontuação Total</span>
        <strong class="kpi-value">${totalScore.toFixed(1)} pts</strong>
        <span class="kpi-sub">base de rateio proporcional</span>
      </div>
      <div class="kpi-card kpi-highlight">
        <span class="kpi-label">Moradores Alocados</span>
        <strong class="kpi-value">${totalAllocatedCount} / ${totalCapacity}</strong>
        <span class="kpi-sub">${unallocatedHouseMembers.length > 0 ? `${unallocatedHouseMembers.length} sem quarto` : "todos os moradores alocados"}</span>
      </div>
    </div>

    <details class="rooms-weights-panel" ${weightsPanelOpen ? "open" : ""}>
      <summary>
        <span>⚙️ Pesos dos Fatores de Cálculo (Editáveis)</span>
        <span class="badge-cat">Clique para expandir/ocultar</span>
      </summary>
      <div class="rooms-weights-groups">
        <div class="rooms-weight-group">
          <h4>Tipo de Ocupação</h4>
          ${Object.entries(ROOM_TYPE_META)
            .map(
              ([key, meta]) => `
            <div class="rooms-weight-row">
              <label for="rw-${key}">${meta.label}</label>
              <input id="rw-${key}" type="number" class="rooms-weight-input js-room-weight" data-weight-key="${key}" min="0" step="1" value="${Number(w[key] ?? DEFAULT_ROOM_WEIGHTS[key])}" />
            </div>`
            )
            .join("")}
        </div>
        <div class="rooms-weight-group">
          <h4>Banheiro</h4>
          ${Object.entries(ROOM_BATH_META)
            .map(
              ([key, meta]) => `
            <div class="rooms-weight-row">
              <label for="rw-${key}">${meta.label}</label>
              <input id="rw-${key}" type="number" class="rooms-weight-input js-room-weight" data-weight-key="${key}" min="0" step="1" value="${Number(w[key] ?? DEFAULT_ROOM_WEIGHTS[key])}" />
            </div>`
            )
            .join("")}
        </div>
        <div class="rooms-weight-group">
          <h4>Tamanho e Comodidades</h4>
          <div class="rooms-weight-row">
            <label for="rw-tamanho">Tamanho do Quarto (máx. nota 5)</label>
            <input id="rw-tamanho" type="number" class="rooms-weight-input js-room-weight" data-weight-key="tamanho" min="0" step="1" value="${Number(w.tamanho ?? DEFAULT_ROOM_WEIGHTS.tamanho)}" />
          </div>
          <div class="rooms-weight-row">
            <label for="rw-mesa">Quarto com Mesa</label>
            <input id="rw-mesa" type="number" class="rooms-weight-input js-room-weight" data-weight-key="mesa" min="0" step="1" value="${Number(w.mesa ?? DEFAULT_ROOM_WEIGHTS.mesa)}" />
          </div>
          <div class="rooms-weight-row">
            <label for="rw-ventilador">Quarto com Ventilador</label>
            <input id="rw-ventilador" type="number" class="rooms-weight-input js-room-weight" data-weight-key="ventilador" min="0" step="1" value="${Number(w.ventilador ?? DEFAULT_ROOM_WEIGHTS.ventilador)}" />
          </div>
        </div>
      </div>
      <div class="rooms-weights-footer">
        <span>Fórmula: <strong>Valor do Quarto = Aluguel Total × (Pontos do Quarto ÷ Soma dos Pontos)</strong>. O valor por pessoa divide o quarto pelos moradores alocados (ou pela capacidade se vazio).</span>
        <button type="button" class="btn btn-secondary btn-sm js-reset-room-weights">↺ Restaurar pesos padrão</button>
      </div>
    </details>

    <form class="rooms-add-form js-add-room-form">
      <div class="form-field">
        <label>Nome do Quarto</label>
        <input type="text" name="roomName" class="input-field input-sm" placeholder="Ex: Quarto 6 (Frente)" required />
      </div>
      <div class="form-field">
        <label>Ocupação</label>
        <select name="roomType" class="input-field input-sm">
          ${Object.entries(ROOM_TYPE_META)
            .map(([k, m]) => `<option value="${k}" ${k === "duplo" ? "selected" : ""}>${m.label}</option>`)
            .join("")}
        </select>
      </div>
      <div class="form-field">
        <label>Banheiro</label>
        <select name="roomBath" class="input-field input-sm">
          ${Object.entries(ROOM_BATH_META)
            .map(([k, m]) => `<option value="${k}" ${k === "banheiro_compartilhado" ? "selected" : ""}>${m.label}</option>`)
            .join("")}
        </select>
      </div>
      <div class="form-field">
        <label>Tamanho</label>
        <select name="roomSize" class="input-field input-sm">
          ${ROOM_SIZE_OPTIONS.map((o) => `<option value="${o.value}" ${o.value === 3 ? "selected" : ""}>${o.label}</option>`).join("")}
        </select>
      </div>
      <label class="rooms-check-inline">
        <input type="checkbox" name="roomDesk" checked /> Mesa
      </label>
      <label class="rooms-check-inline">
        <input type="checkbox" name="roomFan" checked /> Ventilador
      </label>
      <button type="submit" class="btn btn-primary btn-sm">+ Quarto</button>
    </form>

    <div class="rooms-grid">
      ${computed
        .map((r) => {
          const overCapacity = r.occupants.length > r.capacity;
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

            <div class="room-config-grid">
              <div class="room-config-field">
                <label>Tipo de Quarto</label>
                <select class="js-room-field" data-room-id="${escapeHtml(r.id)}" data-field="type">
                  ${Object.entries(ROOM_TYPE_META)
                    .map(([k, m]) => `<option value="${k}" ${r.type === k ? "selected" : ""}>${m.label}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="room-config-field">
                <label>Banheiro</label>
                <select class="js-room-field" data-room-id="${escapeHtml(r.id)}" data-field="bathroom">
                  ${Object.entries(ROOM_BATH_META)
                    .map(([k, m]) => `<option value="${k}" ${r.bathroom === k ? "selected" : ""}>${m.label}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="room-config-field">
                <label>Tamanho do Quarto</label>
                <select class="js-room-field" data-room-id="${escapeHtml(r.id)}" data-field="size">
                  ${ROOM_SIZE_OPTIONS.map((o) => `<option value="${o.value}" ${r.size === o.value ? "selected" : ""}>${o.label}</option>`).join("")}
                </select>
              </div>
              <div class="room-config-field" style="display:flex;align-items:flex-end;justify-content:flex-end;">
                <button type="button" class="btn-delete-row js-delete-room" data-room-id="${escapeHtml(r.id)}" title="Remover quarto">✕ Remover</button>
              </div>
            </div>

            <div class="room-amenities-row">
              <label class="room-amenity-toggle ${r.hasDesk ? "active" : ""}">
                <input type="checkbox" class="js-room-bool" data-room-id="${escapeHtml(r.id)}" data-field="hasDesk" ${r.hasDesk ? "checked" : ""} />
                🪑 Com Mesa (+${r.pts.deskPts.toFixed(0)})
              </label>
              <label class="room-amenity-toggle ${r.hasFan ? "active" : ""}">
                <input type="checkbox" class="js-room-bool" data-room-id="${escapeHtml(r.id)}" data-field="hasFan" ${r.hasFan ? "checked" : ""} />
                🌀 Com Ventilador (+${r.pts.fanPts.toFixed(0)})
              </label>
            </div>

            <div class="room-score-breakdown">
              <span>Tipo: <strong>${r.pts.typePts.toFixed(1)}</strong></span>
              <span>Banh.: <strong>${r.pts.bathPts.toFixed(1)}</strong></span>
              <span>Tam.: <strong>${r.pts.sizePts.toFixed(1)}</strong></span>
              <span>Extras: <strong>${(r.pts.deskPts + r.pts.fanPts).toFixed(1)}</strong></span>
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
                    : `<span class="empty-msg" style="padding:4px 0;text-align:left;">Nenhum morador cadastrado ainda.</span>`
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
                <th>Tipo</th>
                <th class="num">Valor Mensal</th>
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
                  <td><span class="badge-cat">${escapeHtml(info.roomType)}</span></td>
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

  // Preserve details open/close state
  const detailsEl = root.querySelector(".rooms-weights-panel");
  if (detailsEl) {
    detailsEl.addEventListener("toggle", () => {
      weightsPanelOpen = detailsEl.open;
    });
  }

  // Weight inputs
  root.querySelectorAll(".js-room-weight").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const key = inp.dataset.weightKey;
      const val = Math.max(0, Number(inp.value || 0));
      roomsConfig = {
        ...roomsConfig,
        weights: { ...roomsConfig.weights, [key]: val }
      };
      renderRoomsModule(houseMembers);
      await saveRoomsConfig("Pesos atualizados.");
    });
  });

  // Reset weights
  root.querySelector(".js-reset-room-weights")?.addEventListener("click", async () => {
    roomsConfig = { ...roomsConfig, weights: { ...DEFAULT_ROOM_WEIGHTS } };
    renderRoomsModule(houseMembers);
    await saveRoomsConfig("Pesos restaurados para o padrão.");
  });

  // Add new room
  root.querySelector(".js-add-room-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("roomName") || "").trim();
    if (!name) return;
    const newRoom = {
      id: `q_${Date.now()}`,
      name,
      type: String(fd.get("roomType") || "duplo"),
      bathroom: String(fd.get("roomBath") || "banheiro_compartilhado"),
      size: Math.max(1, Math.min(5, Number(fd.get("roomSize") || 3))),
      hasDesk: fd.get("roomDesk") === "on",
      hasFan: fd.get("roomFan") === "on",
      occupants: []
    };
    roomsConfig = { ...roomsConfig, rooms: [...roomsConfig.rooms, newRoom] };
    renderRoomsModule(houseMembers);
    await saveRoomsConfig(`"${name}" adicionado.`);
  });

  // Edit room selects (type, bathroom, size)
  root.querySelectorAll(".js-room-field").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const roomId = sel.dataset.roomId;
      const field = sel.dataset.field;
      const val = field === "size" ? Math.max(1, Math.min(5, Number(sel.value || 3))) : sel.value;
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.map((r) => (r.id === roomId ? { ...r, [field]: val } : r))
      };
      renderRoomsModule(houseMembers);
      await saveRoomsConfig();
    });
  });

  // Edit room booleans (hasDesk, hasFan)
  root.querySelectorAll(".js-room-bool").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const roomId = chk.dataset.roomId;
      const field = chk.dataset.field;
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.map((r) => (r.id === roomId ? { ...r, [field]: chk.checked } : r))
      };
      renderRoomsModule(houseMembers);
      await saveRoomsConfig();
    });
  });

  // Delete room
  root.querySelectorAll(".js-delete-room").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (roomsConfig.rooms.length <= 1) {
        showToast("Mantenha pelo menos 1 quarto cadastrado.", true);
        return;
      }
      const roomId = btn.dataset.roomId;
      const target = roomsConfig.rooms.find((r) => r.id === roomId);
      if (!confirm(`Remover "${target?.name || "este quarto"}"?`)) return;
      roomsConfig = {
        ...roomsConfig,
        rooms: roomsConfig.rooms.filter((r) => r.id !== roomId)
      };
      renderRoomsModule(houseMembers);
      await saveRoomsConfig("Quarto removido.");
    });
  });

  // Allocate / unallocate occupant chips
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
      renderRoomsModule(houseMembers);
      await saveRoomsConfig();
    });
  });

  // Quick-add occupant directly into a room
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
      renderRoomsModule(houseMembers);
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
    const typeLabel = ROOM_TYPE_META[r.type]?.label || r.type;
    const bathLabel = ROOM_BATH_META[r.bathroom]?.label || r.bathroom;
    const extras = [r.hasDesk ? "Mesa" : null, r.hasFan ? "Ventilador" : null].filter(Boolean).join(", ");
    const occText = r.occupants.length > 0 ? r.occupants.join(", ") : `Simulado p/ ${r.capacity} vaga(s)`;
    lines.push(
      `• *${r.name}* (${typeLabel}, ${bathLabel}, Tam. ${r.size}/5${extras ? `, ${extras}` : ""})`,
      `  Quarto: ${formatBRL(r.roomRent)} (${r.sharePct.toFixed(1)}%) → *${formatBRL(r.perOccupant)}/pessoa*`,
      `  Moradores: ${occText}`
    );
  });

  const ok = await copyTextToClipboard(lines.join("
"));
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
      renderRoomsModule(Array.isArray(monthData.members) ? monthData.members : []);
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

  document.getElementById("roomsTotalRentInput")?.addEventListener("change", async (e) => {
    const val = Math.max(0, Number(e.target.value || 0));
    roomsConfig = { ...roomsConfig, totalRent: val };
    renderRoomsModule(Array.isArray(monthData.members) ? monthData.members : []);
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
