// ==========================================================================
// REPÚBLICA CASTELO — EVENTOS (CHURRAS DOS PAIS & CEIA CASTELO)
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

const EVENTS_CONFIG = {
  churras_pais: {
    key: "churras_pais",
    rootId: "event-root-churras_pais",
    viewId: "view-churras",
    tabName: "churras",
    eyebrow: "Evento Especial da Casa",
    title: "🥩 Churras dos Pais",
    subtitle: "Organização de participantes, contribuições e lista de compras do churrasco.",
    defaultHeadcount: 20,
    recipes: [
      {
        id: "cortes_churrasco",
        name: "Carnes Nobres, Suínos e Aves (Swift)",
        basePeople: 20,
        items: [
          { name: "Picanha Swift Legado 1855 (~2,5 kg — 2 peças)", qtyBase: 2.5, unit: "kg", category: "Churrasco", priceEst: 224.75 },
          { name: "Bife Ancho Swift Legado 1855 (~2,5 kg — 2 peças)", qtyBase: 2.5, unit: "kg", category: "Churrasco", priceEst: 149.75 },
          { name: "Bombom de Alcatra Swift (~1,5 kg)", qtyBase: 1.5, unit: "kg", category: "Churrasco", priceEst: 110.85 },
          { name: "Picanha Suína Temperada Swift (~2 kg)", qtyBase: 2.0, unit: "kg", category: "Churrasco", priceEst: 57.8 },
          { name: "Panceta Suína Temperada Swift (~1,5 kg)", qtyBase: 1.5, unit: "kg", category: "Churrasco", priceEst: 47.85 },
          { name: "Meio da Asa (Tulipa) Swift (2 pcts)", qtyBase: 2.0, unit: "kg", category: "Churrasco", priceEst: 63.8 },
          { name: "Filé de Coxa e Sobrecoxa Swift (2 pcts)", qtyBase: 2.0, unit: "kg", category: "Churrasco", priceEst: 43.8 }
        ]
      },
      {
        id: "linguicas_espetos",
        name: "Linguiças, Pão de Alho e Queijo Coalho",
        basePeople: 20,
        items: [
          { name: "Linguiça Toscana Swift (2 pcts de 700 g)", qtyBase: 2, unit: "pct", category: "Acompanhamentos do Churrasco", priceEst: 33.8 },
          { name: "Linguiça Suína Cuiabana Swift (2 pcts de 900 g)", qtyBase: 2, unit: "pct", category: "Acompanhamentos do Churrasco", priceEst: 65.8 },
          { name: "Linguiça Fina Pernil Apimentada Swift (2 pcts)", qtyBase: 2, unit: "pct", category: "Acompanhamentos do Churrasco", priceEst: 39.8 },
          { name: "Pão de Alho Baguete Swift (3 pcts — 15 un)", qtyBase: 3, unit: "pct", category: "Acompanhamentos do Churrasco", priceEst: 41.7 },
          { name: "Espetinho de Queijo Coalho Swift (3 pcts)", qtyBase: 3, unit: "pct", category: "Acompanhamentos do Churrasco", priceEst: 89.7 }
        ]
      },
      {
        id: "bebidas_apoio_churras",
        name: "Bebidas, Carvão e Descartáveis",
        basePeople: 20,
        items: [
          { name: "Cervejas, refrigerantes, água e gelo", qtyBase: 1, unit: "kit", category: "Bebidas & Apoio", priceEst: 280.0 },
          { name: "Carvão, acendedor, sal grosso e descartáveis", qtyBase: 1, unit: "kit", category: "Bebidas & Apoio", priceEst: 120.0 }
        ]
      }
    ]
  },
  ceia_castelo: {
    key: "ceia_castelo",
    rootId: "event-root-ceia_castelo",
    viewId: "view-ceia",
    tabName: "ceia",
    eyebrow: "Confraternização de Fim de Ano",
    title: "🎄 Ceia Castelo",
    subtitle: "Planejamento de participantes, contribuições, orçamento e lista de compras da ceia.",
    defaultHeadcount: 20,
    recipes: [
      {
        id: "carnes_ceia",
        name: "Chester, Costela e Manta de Kafta",
        basePeople: 20,
        items: [
          { name: "2 Chesters (~7 kg total)", qtyBase: 7.0, unit: "kg", category: "Carnes e Aves", priceEst: 262.5 },
          { name: "1 Costela Bovina (~5 kg)", qtyBase: 5.0, unit: "kg", category: "Carnes e Aves", priceEst: 157.5 },
          { name: "Manta de Kafta (2 kg carne + recheio)", qtyBase: 1, unit: "kit", category: "Carnes e Aves", priceEst: 120.0 }
        ]
      },
      {
        id: "lasanhas_acompanhamentos",
        name: "Duas Lasanhas Grandes & Acompanhamentos",
        basePeople: 20,
        items: [
          { name: "Duas Lasanhas Grandes (carne moída, molho, massa e frios)", qtyBase: 2, unit: "un", category: "Lasanhas & Acompanhamentos", priceEst: 255.8 },
          { name: "Vinagrete, 2 molhos de alho, maionese e arroz de ceia", qtyBase: 1, unit: "kit", category: "Lasanhas & Acompanhamentos", priceEst: 261.3 }
        ]
      },
      {
        id: "bebidas_sobremesa_ceia",
        name: "Bebidas, Açaí e Café da Manhã",
        basePeople: 20,
        items: [
          { name: "Água, refrigerantes e suco Prat's", qtyBase: 1, unit: "kit", category: "Bebidas, Sobremesa & Apoio", priceEst: 303.0 },
          { name: "Açaí (10 L), 5x Leite Moça e 5x Leite Ninho", qtyBase: 1, unit: "kit", category: "Bebidas, Sobremesa & Apoio", priceEst: 292.5 },
          { name: "Café da manhã básico e limpeza/descartáveis", qtyBase: 1, unit: "kit", category: "Bebidas, Sobremesa & Apoio", priceEst: 211.7 }
        ]
      }
    ]
  }
};

const stateByEvent = {};
const selectedIdsByEvent = {};
const activeSubtabByEvent = {};
const unsubByEvent = {};

Object.values(EVENTS_CONFIG).forEach((cfg) => {
  stateByEvent[cfg.key] = {
    participants: {},
    config: {
      headcount: cfg.defaultHeadcount,
      selectedRecipes: cfg.recipes.map((r) => r.id),
      customItems: [],
      checkedIds: {}
    }
  };
  selectedIdsByEvent[cfg.key] = new Set();
  activeSubtabByEvent[cfg.key] = "participantes";
  unsubByEvent[cfg.key] = null;
});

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

function getParticipantsArray(evKey) {
  const raw = stateByEvent[evKey]?.participants || {};
  return Object.entries(raw)
    .map(([id, p]) => ({
      id,
      name: p?.name || "",
      status: p?.status || "Confirmado",
      contribution: Number(p?.contribution || 0)
    }))
    .filter((p) => p.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function buildShoppingItems(evKey) {
  const meta = EVENTS_CONFIG[evKey];
  const cfg = stateByEvent[evKey]?.config || {};
  const headcount = Math.max(1, Number(cfg.headcount || meta.defaultHeadcount || 20));
  const selectedIds = new Set(
    Array.isArray(cfg.selectedRecipes)
      ? cfg.selectedRecipes
      : meta.recipes.map((r) => r.id)
  );
  const customItems = Array.isArray(cfg.customItems) ? cfg.customItems : [];
  const checkedMap = cfg.checkedIds || {};

  const items = [];
  meta.recipes.forEach((rec) => {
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

function renderEvent(evKey) {
  const meta = EVENTS_CONFIG[evKey];
  const root = document.getElementById(meta.rootId);
  if (!root) return;

  const evState = stateByEvent[evKey];
  const activeSubtab = activeSubtabByEvent[evKey] || "participantes";
  const allParticipants = getParticipantsArray(evKey);

  const prevFilterSelect = root.querySelector(".js-event-status-filter");
  const statusFilter = prevFilterSelect ? prevFilterSelect.value : "all";

  const participants =
    statusFilter === "all"
      ? allParticipants
      : allParticipants.filter((p) => p.status === statusFilter);

  const visibleIds = new Set(participants.map((p) => p.id));
  selectedIdsByEvent[evKey] = new Set(
    [...(selectedIdsByEvent[evKey] || [])].filter((id) => visibleIds.has(id))
  );
  const selectedSet = selectedIdsByEvent[evKey];

  const shoppingItems = buildShoppingItems(evKey);
  const totalEstimated = shoppingItems.reduce((s, i) => s + i.priceEst, 0);
  const totalCollected = allParticipants
    .filter((p) => p.status !== "Desistente")
    .reduce((s, p) => s + p.contribution, 0);
  const headcount = Math.max(1, Number(evState.config?.headcount || meta.defaultHeadcount || 20));
  const costPerPerson = totalEstimated / headcount;
  const balance = totalCollected - totalEstimated;
  const confirmedCount = allParticipants.filter((p) => p.status === "Confirmado").length;
  const selectedRecipesSet = new Set(
    Array.isArray(evState.config?.selectedRecipes)
      ? evState.config.selectedRecipes
      : meta.recipes.map((r) => r.id)
  );

  const allVisibleSelected =
    participants.length > 0 && participants.every((p) => selectedSet.has(p.id));

  const groupedShopping = {};
  shoppingItems.forEach((it) => {
    if (!groupedShopping[it.category]) groupedShopping[it.category] = [];
    groupedShopping[it.category].push(it);
  });

  root.innerHTML = `
    <div class="panel-header">
      <div>
        <span class="section-eyebrow">${escapeHtml(meta.eyebrow)}</span>
        <h2 class="panel-title">${escapeHtml(meta.title)}</h2>
        <p class="empty-msg" style="text-align:left;padding:4px 0 0;">${escapeHtml(meta.subtitle)}</p>
      </div>
      <div class="panel-controls">
        <button type="button" class="btn btn-secondary btn-sm js-copy-summary">📊 Copiar resumo</button>
        <button type="button" class="btn btn-gold btn-sm js-copy-shopping">🛒 Copiar lista WhatsApp</button>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card">
        <span class="kpi-label">Custo Estimado</span>
        <strong class="kpi-value">${formatBRL(totalEstimated)}</strong>
        <span class="kpi-sub">${shoppingItems.length} itens na lista</span>
      </div>
      <div class="kpi-card kpi-highlight">
        <span class="kpi-label">Arrecadado</span>
        <strong class="kpi-value">${formatBRL(totalCollected)}</strong>
        <span class="kpi-sub">${allParticipants.length} cadastrados</span>
      </div>
      <div class="kpi-card ${balance >= 0 ? "kpi-positive" : "kpi-negative"}">
        <span class="kpi-label">Saldo do Evento</span>
        <strong class="kpi-value">${balance >= 0 ? "+" : ""}${formatBRL(balance)}</strong>
        <span class="kpi-sub">${balance >= 0 ? "cobrirá o estimado" : "falta arrecadar"}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Estimativa / Pessoa</span>
        <strong class="kpi-value">${formatBRL(costPerPerson)}</strong>
        <span class="kpi-sub">base ${headcount} pessoas</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Confirmados</span>
        <strong class="kpi-value">${confirmedCount}</strong>
        <span class="kpi-sub">de ${headcount} previstos</span>
      </div>
    </div>

    <div class="event-subtabs">
      <button type="button" class="event-subtab ${activeSubtab === "participantes" ? "active" : ""}" data-subtab="participantes">
        👥 Participantes e Pagamentos
      </button>
      <button type="button" class="event-subtab ${activeSubtab === "compras" ? "active" : ""}" data-subtab="compras">
        🛒 Cardápio e Lista de Compras
      </button>
    </div>

    <div class="event-section ${activeSubtab === "participantes" ? "active" : ""}">
      <div class="app-card" style="margin-bottom:20px;">
        <div class="card-head">
          <h3>➕ Adicionar Participante</h3>
        </div>
        <form class="form-row-participant js-form-add-part">
          <div class="form-field">
            <label>Nome / Apelido *</label>
            <input type="text" name="name" class="input-field" placeholder="Ex: João / Pai do Lucas" required />
          </div>
          <div class="form-field">
            <label>Status</label>
            <select name="status" class="input-field">
              <option value="Confirmado">Confirmado</option>
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
              <option value="Desistente">Desistente</option>
            </select>
          </div>
          <div class="form-field">
            <label>Contribuição (R$)</label>
            <input type="number" name="contribution" class="input-field" step="0.01" min="0" inputmode="decimal" value="0.00" />
          </div>
          <button type="submit" class="btn btn-gold">+ Adicionar</button>
        </form>
      </div>

      <div class="app-card">
        <div class="participants-toolbar">
          <div class="participants-toolbar-left">
            <label class="select-all-label">
              <input type="checkbox" class="js-select-all" ${allVisibleSelected ? "checked" : ""} />
              <span>Selecionar todos</span>
            </label>
            <button type="button" class="btn-bulk-delete js-bulk-delete" ${selectedSet.size === 0 ? "disabled" : ""}>
              ${selectedSet.size > 0 ? `Excluir selecionados (${selectedSet.size})` : "Excluir selecionados"}
            </button>
          </div>
          <div class="participants-toolbar-right">
            <label class="filter-select-group">
              <span>Status:</span>
              <select class="input-field input-sm select-auto js-event-status-filter">
                <option value="all" ${statusFilter === "all" ? "selected" : ""}>Todos</option>
                <option value="Confirmado" ${statusFilter === "Confirmado" ? "selected" : ""}>Confirmado</option>
                <option value="Pago" ${statusFilter === "Pago" ? "selected" : ""}>Pago</option>
                <option value="Pendente" ${statusFilter === "Pendente" ? "selected" : ""}>Pendente</option>
                <option value="Desistente" ${statusFilter === "Desistente" ? "selected" : ""}>Desistente</option>
              </select>
            </label>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px;text-align:center;">Sel.</th>
                <th>Participante</th>
                <th>Status</th>
                <th class="num">Contribuição (R$)</th>
                <th class="actions-col">Ação</th>
              </tr>
            </thead>
            <tbody>
              ${
                participants.length === 0
                  ? `<tr><td colspan="5" class="empty-msg">Nenhum participante cadastrado neste evento ainda.</td></tr>`
                  : participants
                      .map(
                        (p) => `
                  <tr class="${p.status === "Pago" ? "row-paid" : ""}">
                    <td style="text-align:center;">
                      <input type="checkbox" class="js-part-check" data-pid="${escapeHtml(p.id)}" ${selectedSet.has(p.id) ? "checked" : ""} />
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
                      <input type="number" class="inline-input-num js-part-contrib" data-pid="${escapeHtml(p.id)}" step="0.01" min="0" inputmode="decimal" value="${p.contribution.toFixed(2)}" />
                    </td>
                    <td class="actions-col">
                      <button type="button" class="btn-delete-row js-del-part" data-pid="${escapeHtml(p.id)}" title="Remover">✕</button>
                    </td>
                  </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="event-section ${activeSubtab === "compras" ? "active" : ""}">
      <div class="headcount-bar">
        <div>
          <strong>👥 Público Previsto para o Evento</strong>
          <div style="font-size:0.84rem;opacity:0.82;">As quantidades e estimativas dos blocos são proporcionais ao número de pessoas.</div>
        </div>
        <div class="headcount-controls">
          <label for="hc-${evKey}" style="font-size:0.85rem;font-weight:600;">Pessoas:</label>
          <input id="hc-${evKey}" type="number" class="headcount-input js-headcount" min="1" max="300" value="${headcount}" />
        </div>
      </div>

      <div class="recipes-grid">
        ${meta.recipes
          .map((rec) => {
            const active = selectedRecipesSet.has(rec.id);
            const factor = headcount / Math.max(1, rec.basePeople || 20);
            const sum = rec.items.reduce((acc, it) => acc + it.priceEst * factor, 0);
            return `
            <label class="recipe-toggle-card ${active ? "active" : ""}">
              <input type="checkbox" class="js-recipe-check" value="${escapeHtml(rec.id)}" ${active ? "checked" : ""} />
              <div class="recipe-toggle-info">
                <strong>${escapeHtml(rec.name)}</strong>
                <span>Estimativa p/ ${headcount} pessoas: <strong>${formatBRL(sum)}</strong></span>
              </div>
            </label>`;
          })
          .join("")}
      </div>

      <div class="app-card">
        <div class="card-head">
          <h3>🛍️ Lista de Compras e Itens Extras</h3>
        </div>

        <form class="form-row-custom-item js-form-custom-item">
          <div class="form-field">
            <label>Item extra / avulso</label>
            <input type="text" name="name" class="input-field input-sm" placeholder="Ex: Gelo extra, farofa, sobremesa..." required />
          </div>
          <div class="form-field">
            <label>Qtd</label>
            <input type="number" name="qty" class="input-field input-sm" step="0.1" min="0.1" value="1" required />
          </div>
          <div class="form-field">
            <label>Unidade / Valor Est. (R$)</label>
            <div style="display:flex;gap:6px;">
              <input type="text" name="unit" class="input-field input-sm" style="width:68px;" value="un" />
              <input type="number" name="priceEst" class="input-field input-sm" step="0.01" min="0" value="0.00" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">+ Item</button>
        </form>

        <div>
          ${
            shoppingItems.length === 0
              ? `<p class="empty-msg">Marque ao menos um bloco acima ou adicione itens avulsos.</p>`
              : Object.entries(groupedShopping)
                  .map(([cat, list]) => {
                    const catTotal = list.reduce((s, x) => s + x.priceEst, 0);
                    return `
                  <div class="shopping-group-title">
                    <span>${escapeHtml(cat)}</span>
                    <span>${formatBRL(catTotal)}</span>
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
                          ? `<button type="button" class="btn-delete-row js-del-custom" data-cidx="${it.customIndex}" title="Excluir item">✕</button>`
                          : `<span></span>`
                      }
                    </div>`
                    )
                    .join("")}`;
                  })
                  .join("")
          }
        </div>
      </div>
    </div>
  `;

  bindEventHandlers(root, evKey, participants, allParticipants, shoppingItems, headcount);
}

function bindEventHandlers(root, evKey, visibleParticipants, allParticipants, shoppingItems, headcount) {
  const meta = EVENTS_CONFIG[evKey];
  const basePath = `eventos/${evKey}`;

  root.querySelectorAll(".event-subtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSubtabByEvent[evKey] = btn.dataset.subtab;
      renderEvent(evKey);
    });
  });

  root.querySelector(".js-event-status-filter")?.addEventListener("change", () => {
    renderEvent(evKey);
  });

  root.querySelector(".js-select-all")?.addEventListener("change", (e) => {
    const checked = Boolean(e.target.checked);
    if (checked) {
      visibleParticipants.forEach((p) => selectedIdsByEvent[evKey].add(p.id));
    } else {
      visibleParticipants.forEach((p) => selectedIdsByEvent[evKey].delete(p.id));
    }
    renderEvent(evKey);
  });

  root.querySelector(".js-bulk-delete")?.addEventListener("click", async () => {
    const ids = [...selectedIdsByEvent[evKey]];
    if (ids.length === 0) return;
    if (!confirm(`Excluir ${ids.length} participante(s) selecionado(s) de ${meta.title}?`)) return;
    await Promise.all(ids.map((pid) => remove(ref(db, `${basePath}/participants/${pid}`))));
    selectedIdsByEvent[evKey].clear();
    showToast(`${ids.length} participante(s) removido(s).`);
  });

  root.querySelector(".js-form-add-part")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    const status = String(fd.get("status") || "Confirmado");
    const contribution = Math.max(0, Number(fd.get("contribution") || 0));
    if (!name) return;

    await set(push(ref(db, `${basePath}/participants`)), {
      name,
      status,
      contribution,
      createdAt: Date.now()
    });
    e.target.reset();
    showToast(`${name} adicionado em ${meta.title}.`);
  });

  root.querySelectorAll(".js-part-check").forEach((chk) => {
    chk.addEventListener("change", () => {
      const pid = chk.dataset.pid;
      if (!pid) return;
      if (chk.checked) selectedIdsByEvent[evKey].add(pid);
      else selectedIdsByEvent[evKey].delete(pid);
      renderEvent(evKey);
    });
  });

  root.querySelectorAll(".js-part-status").forEach((sel) => {
    sel.addEventListener("change", async () => {
      await set(ref(db, `${basePath}/participants/${sel.dataset.pid}/status`), sel.value);
      showToast("Status atualizado.");
    });
  });

  root.querySelectorAll(".js-part-contrib").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const val = Math.max(0, Number(inp.value || 0));
      await set(ref(db, `${basePath}/participants/${inp.dataset.pid}/contribution`), val);
      showToast("Contribuição atualizada.");
    });
  });

  root.querySelectorAll(".js-del-part").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const pid = btn.dataset.pid;
      selectedIdsByEvent[evKey].delete(pid);
      await remove(ref(db, `${basePath}/participants/${pid}`));
      showToast("Participante removido.");
    });
  });

  root.querySelector(".js-headcount")?.addEventListener("change", async (e) => {
    const val = Math.max(1, Math.min(300, Number(e.target.value || meta.defaultHeadcount || 20)));
    await set(ref(db, `${basePath}/config/headcount`), val);
    showToast(`Público ajustado para ${val} pessoas.`);
  });

  root.querySelectorAll(".js-recipe-check").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const current = new Set(
        Array.isArray(stateByEvent[evKey].config?.selectedRecipes)
          ? stateByEvent[evKey].config.selectedRecipes
          : meta.recipes.map((r) => r.id)
      );
      if (chk.checked) current.add(chk.value);
      else current.delete(chk.value);
      await set(ref(db, `${basePath}/config/selectedRecipes`), [...current]);
    });
  });

  root.querySelector(".js-form-custom-item")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    const qty = Math.max(0.1, Number(fd.get("qty") || 1));
    const unit = String(fd.get("unit") || "un").trim() || "un";
    const priceEst = Math.max(0, Number(fd.get("priceEst") || 0));
    if (!name) return;

    const list = [...(stateByEvent[evKey].config?.customItems || [])];
    list.push({ id: `custom_${Date.now()}`, name, qty, unit, category: "Extras", priceEst });
    await set(ref(db, `${basePath}/config/customItems`), list);
    e.target.reset();
    showToast("Item extra adicionado.");
  });

  root.querySelectorAll(".js-shop-check").forEach((chk) => {
    chk.addEventListener("change", async () => {
      await set(ref(db, `${basePath}/config/checkedIds/${chk.dataset.iid}`), chk.checked);
    });
  });

  root.querySelectorAll(".js-del-custom").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.cidx);
      const list = [...(stateByEvent[evKey].config?.customItems || [])];
      list.splice(idx, 1);
      await set(ref(db, `${basePath}/config/customItems`), list);
      showToast("Item extra removido.");
    });
  });

  root.querySelector(".js-copy-shopping")?.addEventListener("click", async () => {
    const total = shoppingItems.reduce((s, i) => s + i.priceEst, 0);
    const lines = [
      `*Lista de Compras — ${meta.title} (${headcount} pessoas)*`,
      `Estimativa total: *${formatBRL(total)}*`,
      ""
    ];
    shoppingItems.forEach((it) => {
      lines.push(`${it.checked ? "✅" : "⬜"} ${it.name} — ${formatQty(it.qty, it.unit)} (~${formatBRL(it.priceEst)})`);
    });
    const ok = await copyTextToClipboard(lines.join("\n"));
    showToast(ok ? "Lista copiada para o WhatsApp!" : "Falha ao copiar.", !ok);
  });

  root.querySelector(".js-copy-summary")?.addEventListener("click", async () => {
    const totalEst = shoppingItems.reduce((s, i) => s + i.priceEst, 0);
    const totalCol = allParticipants
      .filter((p) => p.status !== "Desistente")
      .reduce((s, p) => s + p.contribution, 0);
    const bal = totalCol - totalEst;
    const lines = [
      `*Resumo — ${meta.title}*`,
      `Custo estimado: *${formatBRL(totalEst)}*`,
      `Arrecadado: *${formatBRL(totalCol)}*`,
      `Saldo: *${bal >= 0 ? "+" : ""}${formatBRL(bal)}*`,
      `Participantes: ${allParticipants.length}`
    ];
    const ok = await copyTextToClipboard(lines.join("\n"));
    showToast(ok ? "Resumo copiado!" : "Falha ao copiar.", !ok);
  });
}

function subscribeEvent(evKey) {
  if (unsubByEvent[evKey]) return;
  const meta = EVENTS_CONFIG[evKey];
  unsubByEvent[evKey] = onValue(ref(db, `eventos/${evKey}`), (snap) => {
    const val = snap.val() || {};
    stateByEvent[evKey] = {
      participants: val.participants || {},
      config: {
        headcount: Number(val.config?.headcount ?? meta.defaultHeadcount ?? 20),
        selectedRecipes: Array.isArray(val.config?.selectedRecipes)
          ? val.config.selectedRecipes
          : meta.recipes.map((r) => r.id),
        customItems: Array.isArray(val.config?.customItems) ? val.config.customItems : [],
        checkedIds: val.config?.checkedIds || {}
      }
    };
    renderEvent(evKey);
  });
}

function renderAllEvents() {
  Object.keys(EVENTS_CONFIG).forEach(renderEvent);
}

function syncEventsAuth(authorized) {
  renderAllEvents();
  Object.keys(EVENTS_CONFIG).forEach((evKey) => {
    if (authorized) {
      subscribeEvent(evKey);
    } else if (typeof unsubByEvent[evKey] === "function") {
      unsubByEvent[evKey]();
      unsubByEvent[evKey] = null;
    }
  });
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest('[data-tab="churras"], [data-tab="ceia"]');
  if (btn) {
    const evKey = btn.dataset.tab === "churras" ? "churras_pais" : "ceia_castelo";
    setTimeout(() => renderEvent(evKey), 0);
  }
});

renderAllEvents();
window.addEventListener("castelo:authchange", (e) => syncEventsAuth(Boolean(e.detail?.authorized)));
syncEventsAuth(isAuthorizedUser(getCurrentUser()));
