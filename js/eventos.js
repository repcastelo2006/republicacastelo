// ==========================================================================
// REPÚBLICA CASTELO — EVENTOS (CONFRATERNIZAÇÃO, PARTICIPANTES E COMPRAS)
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

const RECIPES = [
  {
    id: "churrasco_swift",
    name: "Churrasco Swift Completo",
    basePeople: 20,
    unitPriceEst: 18.5,
    items: [
      { name: "Picanha Swift Legado 1855", qtyBase: 2.5, unit: "kg", category: "Churrasco", priceEst: 224.75 },
      { name: "Bife Ancho Swift Legado 1855", qtyBase: 2.5, unit: "kg", category: "Churrasco", priceEst: 149.75 },
      { name: "Bombom de Alcatra Swift", qtyBase: 1.5, unit: "kg", category: "Churrasco", priceEst: 110.85 },
      { name: "Picanha Suína Temperada Swift", qtyBase: 2.0, unit: "kg", category: "Churrasco", priceEst: 57.8 },
      { name: "Panceta Suína Temperada Swift", qtyBase: 1.5, unit: "kg", category: "Churrasco", priceEst: 47.85 },
      { name: "Meio da Asa (Tulipa) Swift", qtyBase: 2.0, unit: "kg", category: "Churrasco", priceEst: 63.8 },
      { name: "Linguiça Toscana Swift", qtyBase: 1.4, unit: "kg", category: "Churrasco", priceEst: 33.8 },
      { name: "Linguiça Cuiabana Swift", qtyBase: 1.8, unit: "kg", category: "Churrasco", priceEst: 65.8 },
      { name: "Pão de Alho Swift (15 un)", qtyBase: 3, unit: "pct", category: "Churrasco", priceEst: 41.7 },
      { name: "Espetinho Queijo Coalho Swift", qtyBase: 3, unit: "pct", category: "Churrasco", priceEst: 89.7 },
      { name: "Carvão, acendedor e descartáveis", qtyBase: 1, unit: "kit", category: "Churrasco", priceEst: 120.0 }
    ]
  },
  {
    id: "ceia_natal",
    name: "Ceia de Natal & Acompanhamentos",
    basePeople: 20,
    unitPriceEst: 14.2,
    items: [
      { name: "Chester (~7 kg total)", qtyBase: 7.0, unit: "kg", category: "Ceia", priceEst: 262.5 },
      { name: "Costela Bovina (~5 kg)", qtyBase: 5.0, unit: "kg", category: "Ceia", priceEst: 157.5 },
      { name: "Manta de Kafta (2 kg carne + recheio)", qtyBase: 1, unit: "kit", category: "Ceia", priceEst: 120.0 },
      { name: "Duas Lasanhas Grandes (ingredientes)", qtyBase: 2, unit: "un", category: "Ceia", priceEst: 255.8 },
      { name: "Vinagrete, 2 molhos de alho, maionese e arroz de ceia", qtyBase: 1, unit: "kit", category: "Ceia", priceEst: 261.3 }
    ]
  },
  {
    id: "bebidas_acai",
    name: "Bebidas, Açaí e Café da Manhã",
    basePeople: 20,
    unitPriceEst: 11.4,
    items: [
      { name: "Água, refrigerantes e suco Prat's", qtyBase: 1, unit: "kit", category: "Bebidas & Sobremesa", priceEst: 303.0 },
      { name: "Açaí (10 L) + Leite Moça e Leite Ninho", qtyBase: 1, unit: "kit", category: "Bebidas & Sobremesa", priceEst: 292.5 },
      { name: "Café da manhã básico (café, filtro, açúcar, limpeza)", qtyBase: 1, unit: "kit", category: "Apoio & Limpeza", priceEst: 211.7 }
    ]
  }
];

let eventData = {
  participants: {},
  config: {
    headcount: 20,
    selectedRecipes: ["churrasco_swift", "ceia_natal", "bebidas_acai"],
    customItems: [],
    checkedIds: {}
  }
};

let selectedParticipantIds = new Set();
let unsubEvent = null;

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

function formatQty(qty, unit) {
  const num = Number(qty || 0);
  const formatted = Number.isInteger(num)
    ? String(num)
    : num.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  return `${formatted} ${unit || ""}`.trim();
}

function getParticipantsArray() {
  return Object.entries(eventData.participants || {})
    .map(([id, p]) => ({
      id,
      name: p.name || "",
      status: p.status || "Confirmado",
      contribution: Number(p.contribution || 0)
    }))
    .filter((p) => p.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function buildShoppingItems() {
  const cfg = eventData.config || {};
  const headcount = Math.max(1, Number(cfg.headcount || 20));
  const selectedIds = new Set(Array.isArray(cfg.selectedRecipes) ? cfg.selectedRecipes : []);
  const customItems = Array.isArray(cfg.customItems) ? cfg.customItems : [];
  const checkedMap = cfg.checkedIds || {};

  const items = [];
  RECIPES.forEach((rec) => {
    if (!selectedIds.has(rec.id)) return;
    const factor = headcount / Math.max(1, rec.basePeople || 20);
    rec.items.forEach((it, idx) => {
      const id = `rec_${rec.id}_${idx}`;
      items.push({
        id,
        name: it.name,
        qty: it.qtyBase * factor,
        unit: it.unit,
        category: it.category,
        priceEst: it.priceEst * factor,
        checked: Boolean(checkedMap[id]),
        isCustom: false
      });
    });
  });

  customItems.forEach((c, idx) => {
    const id = c.id || `custom_${idx}`;
    items.push({
      id,
      name: c.name,
      qty: Number(c.qty || 1),
      unit: c.unit || "un",
      category: c.category || "Extras",
      priceEst: Number(c.priceEst || 0),
      checked: Boolean(checkedMap[id]),
      isCustom: true,
      customIndex: idx
    });
  });

  return items;
}

function renderEventAll() {
  const allParticipants = getParticipantsArray();
  const statusFilter = document.getElementById("eventStatusFilter")?.value || "all";
  const participants =
    statusFilter === "all"
      ? allParticipants
      : allParticipants.filter((p) => p.status === statusFilter);

  const visibleIds = new Set(participants.map((p) => p.id));
  selectedParticipantIds = new Set(
    [...selectedParticipantIds].filter((id) => visibleIds.has(id))
  );

  const shoppingItems = buildShoppingItems();
  const totalEstimated = shoppingItems.reduce((s, i) => s + i.priceEst, 0);
  const totalCollected = allParticipants
    .filter((p) => p.status !== "Desistente")
    .reduce((s, p) => s + p.contribution, 0);
  const headcount = Math.max(1, Number(eventData.config?.headcount || 20));
  const costPerPerson = totalEstimated / headcount;
  const balance = totalCollected - totalEstimated;
  const confirmedCount = allParticipants.filter((p) => p.status === "Confirmado").length;

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt("eventKpiEstimated", formatBRL(totalEstimated));
  setTxt("eventKpiCollected", formatBRL(totalCollected));
  setTxt("eventKpiBalance", `${balance >= 0 ? "+" : ""}${formatBRL(balance)}`);
  setTxt("eventKpiPerPerson", formatBRL(costPerPerson));
  setTxt("eventKpiHeadcount", `${confirmedCount} confirmados`);

  const balanceCard = document.getElementById("eventBalanceCard");
  if (balanceCard) {
    balanceCard.classList.remove("kpi-positive", "kpi-negative");
    balanceCard.classList.add(balance >= 0 ? "kpi-positive" : "kpi-negative");
  }

  const headInput = document.getElementById("eventHeadcountInput");
  if (headInput && document.activeElement !== headInput) {
    headInput.value = headcount;
  }

  const bulkBtn = document.getElementById("btnDeleteSelectedParticipants");
  const selectAllChk = document.getElementById("selectAllParticipantsChk");
  if (bulkBtn) {
    bulkBtn.disabled = selectedParticipantIds.size === 0;
    bulkBtn.textContent =
      selectedParticipantIds.size > 0
        ? `Excluir selecionados (${selectedParticipantIds.size})`
        : "Excluir selecionados";
  }
  if (selectAllChk) {
    selectAllChk.checked =
      participants.length > 0 && participants.every((p) => selectedParticipantIds.has(p.id));
  }

  const partBody = document.getElementById("eventParticipantsBody");
  if (partBody) {
    if (participants.length === 0) {
      partBody.innerHTML = `<tr><td colspan="5" class="empty-msg">Nenhum participante encontrado para este filtro.</td></tr>`;
    } else {
      partBody.innerHTML = participants
        .map((p) => {
          const isSelected = selectedParticipantIds.has(p.id);
          return `
            <tr class="${p.status === "Pago" ? "row-paid" : ""}">
              <td style="width:36px;text-align:center;">
                <input
                  type="checkbox"
                  class="js-part-select"
                  data-pid="${escapeHtml(p.id)}"
                  ${isSelected ? "checked" : ""}
                />
              </td>
              <td><strong>${escapeHtml(p.name)}</strong></td>
              <td>
                <select class="inline-select js-part-status" data-pid="${escapeHtml(p.id)}">
                  <option value="Confirmado" ${p.status === "Confirmado" ? "selected" : ""}>Confirmado</option>
                  <option value="Pago" ${p.status === "Pago" ? "selected" : ""}>Pago</option>
                  <option value="Pendente" ${p.status === "Pendente" ? "selected" : ""}>Pendente</option>
                  <option value="Desistente" ${p.status === "Desistente" ? "selected" : ""}>Desistente</option>
                </select>
              </td>
              <td class="num">
                <input
                  type="number"
                  class="inline-input-num js-part-contrib"
                  data-pid="${escapeHtml(p.id)}"
                  step="0.01"
                  min="0"
                  value="${p.contribution.toFixed(2)}"
                />
              </td>
              <td class="actions-col">
                <button type="button" class="btn-delete-row js-del-part" data-pid="${escapeHtml(p.id)}" title="Remover">✕</button>
              </td>
            </tr>`;
        })
        .join("");
    }
  }

  const recipesGrid = document.getElementById("eventRecipesGrid");
  if (recipesGrid) {
    const selectedSet = new Set(eventData.config?.selectedRecipes || []);
    recipesGrid.innerHTML = RECIPES.map((rec) => {
      const active = selectedSet.has(rec.id);
      const factor = headcount / Math.max(1, rec.basePeople || 20);
      const recTotal = rec.items.reduce((s, it) => s + it.priceEst * factor, 0);
      return `
        <label class="recipe-toggle-card ${active ? "active" : ""}">
          <input type="checkbox" class="js-recipe-toggle" value="${escapeHtml(rec.id)}" ${active ? "checked" : ""} />
          <div class="recipe-toggle-info">
            <strong>${escapeHtml(rec.name)}</strong>
            <span>Estimativa p/ ${headcount} pessoas: <strong>${formatBRL(recTotal)}</strong></span>
          </div>
        </label>`;
    }).join("");
  }

  const shopList = document.getElementById("eventShoppingList");
  if (shopList) {
    if (shoppingItems.length === 0) {
      shopList.innerHTML = `<p class="empty-msg">Selecione ao menos um cardápio ou adicione itens avulsos.</p>`;
    } else {
      const grouped = {};
      shoppingItems.forEach((it) => {
        if (!grouped[it.category]) grouped[it.category] = [];
        grouped[it.category].push(it);
      });

      shopList.innerHTML = Object.entries(grouped)
        .map(([cat, list]) => {
          const catSum = list.reduce((s, x) => s + x.priceEst, 0);
          return `
            <div class="shopping-group-title">
              <span>${escapeHtml(cat)}</span>
              <span>${formatBRL(catSum)}</span>
            </div>
            ${list
              .map(
                (it) => `
              <div class="shopping-item-row ${it.checked ? "checked" : ""}">
                <input type="checkbox" class="js-shop-check" data-iid="${escapeHtml(it.id)}" ${it.checked ? "checked" : ""} />
                <span class="shop-item-name">${escapeHtml(it.name)}</span>
                <span class="qty-pill">${escapeHtml(formatQty(it.qty, it.unit))}</span>
                <strong style="text-align:right;font-size:0.84rem;">${formatBRL(it.priceEst)}</strong>
                ${
                  it.isCustom
                    ? `<button type="button" class="btn-delete-row js-del-custom" data-cidx="${it.customIndex}" title="Remover item">✕</button>`
                    : `<span></span>`
                }
              </div>`
              )
              .join("")}`;
        })
        .join("");
    }
  }

  bindEventRowListeners();
}

function bindEventRowListeners() {
  document.querySelectorAll(".js-part-select").forEach((chk) => {
    chk.onchange = () => {
      const pid = chk.dataset.pid;
      if (!pid) return;
      if (chk.checked) {
        selectedParticipantIds.add(pid);
      } else {
        selectedParticipantIds.delete(pid);
      }
      renderEventAll();
    };
  });

  document.querySelectorAll(".js-part-status").forEach((sel) => {
    sel.onchange = async () => {
      const pid = sel.dataset.pid;
      if (!pid) return;
      await set(ref(db, `evento/participants/${pid}/status`), sel.value);
      showToast("Status atualizado.");
    };
  });

  document.querySelectorAll(".js-part-contrib").forEach((inp) => {
    inp.onchange = async () => {
      const pid = inp.dataset.pid;
      if (!pid) return;
      const val = Math.max(0, Number(inp.value || 0));
      await set(ref(db, `evento/participants/${pid}/contribution`), val);
      showToast("Contribuição atualizada.");
    };
  });

  document.querySelectorAll(".js-del-part").forEach((btn) => {
    btn.onclick = async () => {
      const pid = btn.dataset.pid;
      if (!pid) return;
      selectedParticipantIds.delete(pid);
      await remove(ref(db, `evento/participants/${pid}`));
      showToast("Participante removido.");
    };
  });

  document.querySelectorAll(".js-recipe-toggle").forEach((chk) => {
    chk.onchange = async () => {
      const current = new Set(eventData.config?.selectedRecipes || []);
      if (chk.checked) current.add(chk.value);
      else current.delete(chk.value);
      await set(ref(db, "evento/config/selectedRecipes"), [...current]);
    };
  });

  document.querySelectorAll(".js-shop-check").forEach((chk) => {
    chk.onchange = async () => {
      const iid = chk.dataset.iid;
      if (!iid) return;
      await set(ref(db, `evento/config/checkedIds/${iid}`), chk.checked);
    };
  });

  document.querySelectorAll(".js-del-custom").forEach((btn) => {
    btn.onclick = async () => {
      const idx = Number(btn.dataset.cidx);
      const list = [...(eventData.config?.customItems || [])];
      list.splice(idx, 1);
      await set(ref(db, "evento/config/customItems"), list);
      showToast("Item avulso removido.");
    };
  });
}

function initEventSubtabsAndForms() {
  document.querySelectorAll(".event-subtab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.eventTab;
      document.querySelectorAll(".event-subtab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      document.querySelectorAll(".event-section").forEach((sec) => {
        sec.classList.toggle("active", sec.id === `eventSec-${target}`);
      });
      renderEventAll();
    });
  });

  document.getElementById("eventStatusFilter")?.addEventListener("change", () => {
    renderEventAll();
  });

  document.getElementById("selectAllParticipantsChk")?.addEventListener("change", (e) => {
    const checked = Boolean(e.target.checked);
    const allParticipants = getParticipantsArray();
    const statusFilter = document.getElementById("eventStatusFilter")?.value || "all";
    const visible =
      statusFilter === "all"
        ? allParticipants
        : allParticipants.filter((p) => p.status === statusFilter);

    if (checked) {
      visible.forEach((p) => selectedParticipantIds.add(p.id));
    } else {
      visible.forEach((p) => selectedParticipantIds.delete(p.id));
    }
    renderEventAll();
  });

  document.getElementById("btnDeleteSelectedParticipants")?.addEventListener("click", async () => {
    const ids = [...selectedParticipantIds];
    if (ids.length === 0) return;
    const confirmed = confirm(
      `Deseja realmente excluir ${ids.length} participante(s) selecionado(s)?`
    );
    if (!confirmed) return;

    await Promise.all(ids.map((pid) => remove(ref(db, `evento/participants/${pid}`))));
    selectedParticipantIds.clear();
    showToast(`${ids.length} participante(s) excluído(s).`);
  });

  document.getElementById("formAddParticipant")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = String(document.getElementById("partName")?.value || "").trim();
    const status = document.getElementById("partStatus")?.value || "Confirmado";
    const contribution = Math.max(0, Number(document.getElementById("partContrib")?.value || 0));
    if (!name) return;

    await set(push(ref(db, "evento/participants")), {
      name,
      status,
      contribution,
      createdAt: Date.now()
    });
    e.target.reset();
    showToast(`${name} adicionado ao evento.`);
  });

  document.getElementById("eventHeadcountInput")?.addEventListener("change", async (e) => {
    const val = Math.max(1, Math.min(200, Number(e.target.value || 20)));
    await set(ref(db, "evento/config/headcount"), val);
    showToast(`Quantidade ajustada para ${val} pessoas.`);
  });

  document.getElementById("formAddCustomShopItem")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = String(document.getElementById("customItemName")?.value || "").trim();
    const qty = Math.max(0.1, Number(document.getElementById("customItemQty")?.value || 1));
    const unit = String(document.getElementById("customItemUnit")?.value || "un").trim() || "un";
    const priceEst = Math.max(0, Number(document.getElementById("customItemPrice")?.value || 0));
    if (!name) return;

    const list = [...(eventData.config?.customItems || [])];
    list.push({
      id: `custom_${Date.now()}`,
      name,
      qty,
      unit,
      category: "Extras",
      priceEst
    });
    await set(ref(db, "evento/config/customItems"), list);
    e.target.reset();
    showToast("Item adicionado à lista de compras.");
  });

  document.getElementById("btnCopyShoppingList")?.addEventListener("click", async () => {
    const items = buildShoppingItems();
    const headcount = Math.max(1, Number(eventData.config?.headcount || 20));
    const total = items.reduce((s, i) => s + i.priceEst, 0);

    const lines = [
      `*Lista de Compras — Confraternização (${headcount} pessoas)*`,
      `Estimativa total: *${formatBRL(total)}*`,
      ""
    ];
    items.forEach((it) => {
      const mark = it.checked ? "✅" : "⬜";
      lines.push(`${mark} ${it.name} — ${formatQty(it.qty, it.unit)} (~${formatBRL(it.priceEst)})`);
    });

    const ok = await copyTextToClipboard(lines.join("\n"));
    showToast(ok ? "Lista copiada para o WhatsApp!" : "Falha ao copiar.", !ok);
  });

  document.getElementById("btnCopyEventSummary")?.addEventListener("click", async () => {
    const participants = getParticipantsArray();
    const items = buildShoppingItems();
    const totalEst = items.reduce((s, i) => s + i.priceEst, 0);
    const totalCol = participants
      .filter((p) => p.status !== "Desistente")
      .reduce((s, p) => s + p.contribution, 0);
    const bal = totalCol - totalEst;

    const lines = [
      "*Resumo Financeiro — Evento República Castelo*",
      `Custo estimado: *${formatBRL(totalEst)}*`,
      `Arrecadado: *${formatBRL(totalCol)}*`,
      `Saldo: *${bal >= 0 ? "+" : ""}${formatBRL(bal)}*`,
      `Participantes: ${participants.length}`
    ];

    const ok = await copyTextToClipboard(lines.join("\n"));
    showToast(ok ? "Resumo financeiro copiado!" : "Falha ao copiar.", !ok);
  });
}

function subscribeEvent() {
  if (unsubEvent) return;
  unsubEvent = onValue(ref(db, "evento"), (snap) => {
    const val = snap.val() || {};
    eventData = {
      participants: val.participants || {},
      config: {
        headcount: Number(val.config?.headcount ?? 20),
        selectedRecipes: Array.isArray(val.config?.selectedRecipes)
          ? val.config.selectedRecipes
          : ["churrasco_swift", "ceia_natal", "bebidas_acai"],
        customItems: Array.isArray(val.config?.customItems) ? val.config.customItems : [],
        checkedIds: val.config?.checkedIds || {}
      }
    };
    renderEventAll();
  });
}

function syncEventAuth(authorized) {
  renderEventAll();
  if (authorized) {
    subscribeEvent();
  } else if (typeof unsubEvent === "function") {
    unsubEvent();
    unsubEvent = null;
  }
}

document.addEventListener("click", (e) => {
  const trigger = e.target.closest('[data-tab="eventos"], [href="#eventos"], .js-open-eventos');
  if (trigger) {
    setTimeout(() => renderEventAll(), 0);
  }
});

initEventSubtabsAndForms();
renderEventAll();
window.addEventListener("castelo:authchange", (e) => syncEventAuth(Boolean(e.detail?.authorized)));
syncEventAuth(isAuthorizedUser(getCurrentUser()));
