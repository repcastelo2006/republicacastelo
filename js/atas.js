// ==========================================================================
// REPÚBLICA CASTELO — MÓDULO: ATAS DE REUNIÃO (FASE 3)
// ==========================================================================
import {
  db,
  ref,
  onValue,
  set,
  update,
  push,
  remove,
  isAuthorizedUser,
  getCurrentUser,
  showToast,
  copyTextToClipboard
} from "./firebase.js";

let unsubscribeAtas = null;
let atasMap = {};
let selectedAtaId = null;
let searchTerm = "";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDateBR(isoDate) {
  if (!isoDate) return "Sem data";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatBRL(val) {
  const num = Number(val || 0);
  if (!num) return "—";
  return "R$ " + num.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getAtasSorted() {
  return Object.entries(atasMap)
    .map(([id, item]) => ({
      id,
      ...item,
      tasks: Array.isArray(item.tasks) ? item.tasks : []
    }))
    .sort((a, b) => {
      const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
}

function filterAtas(list) {
  const q = searchTerm.trim().toLowerCase();
  if (!q) return list;
  return list.filter((a) => {
    const inMain =
      String(a.title || "").toLowerCase().includes(q) ||
      String(a.attendees || "").toLowerCase().includes(q) ||
      String(a.body || "").toLowerCase().includes(q) ||
      formatDateBR(a.date).includes(q);
    const inTasks = (a.tasks || []).some(
      (t) =>
        String(t.description || "").toLowerCase().includes(q) ||
        String(t.assignee || "").toLowerCase().includes(q)
    );
    return inMain || inTasks;
  });
}

function renderAtasList() {
  const container = document.getElementById("atasListContainer");
  const countBadge = document.getElementById("atasCountBadge");
  if (!container) return;

  const all = getAtasSorted();
  const filtered = filterAtas(all);

  if (countBadge) {
    countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? "ata" : "atas"}`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `<p class="empty-msg">${
      all.length === 0
        ? "Nenhuma ata registrada ainda. Clique em ＋ Nova Ata."
        : "Nenhuma ata encontrada para essa busca."
    }</p>`;
    return;
  }

  container.innerHTML = filtered
    .map((a) => {
      const totalTasks = a.tasks.length;
      const doneTasks = a.tasks.filter((t) => t.done).length;
      const tasksTag = totalTasks > 0 ? `✅ ${doneTasks}/${totalTasks} tarefas` : "Sem tarefas";
      return `
        <button type="button" class="ata-list-item ${a.id === selectedAtaId ? "active" : ""}" data-select-ata="${escapeHtml(a.id)}">
          <span class="ata-item-title">${escapeHtml(a.title)}</span>
          <span class="ata-item-meta">
            <span>📅 ${escapeHtml(formatDateBR(a.date))}</span>
            <span>${tasksTag}</span>
          </span>
        </button>`;
    })
    .join("");
}

function renderAtaDetail() {
  const detailEl = document.getElementById("ataDetailContent");
  if (!detailEl) return;

  const ata = selectedAtaId && atasMap[selectedAtaId]
    ? { id: selectedAtaId, ...atasMap[selectedAtaId], tasks: Array.isArray(atasMap[selectedAtaId].tasks) ? atasMap[selectedAtaId].tasks : [] }
    : null;

  if (!ata) {
    detailEl.innerHTML = `<p class="empty-msg">Selecione uma ata ao lado para ler os detalhes, tarefas e prazos, ou clique em <strong>＋ Nova Ata</strong>.</p>`;
    return;
  }

  const tasksHtml =
    ata.tasks.length === 0
      ? `<p class="empty-msg">Nenhum encaminhamento registrado nesta ata.</p>`
      : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="actions-col">Feito</th>
                <th>Tarefa</th>
                <th>Responsável</th>
                <th>Prazo</th>
                <th class="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${ata.tasks
                .map(
                  (t, idx) => `
                <tr class="${t.done ? "task-done-row" : ""}">
                  <td class="actions-col">
                    <input type="checkbox" class="check-paid" data-toggle-task="${idx}" ${t.done ? "checked" : ""} />
                  </td>
                  <td><strong>${escapeHtml(t.description)}</strong></td>
                  <td>${escapeHtml(t.assignee || "—")}</td>
                  <td>${escapeHtml(t.dueDate ? formatDateBR(t.dueDate) : "—")}</td>
                  <td class="num">${formatBRL(t.amount)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`;

  detailEl.innerHTML = `
    <div class="ata-detail-head">
      <div>
        <h3 class="ata-detail-title">${escapeHtml(ata.title)}</h3>
        <div class="ata-detail-meta">
          <span>📅 ${escapeHtml(formatDateBR(ata.date))}</span>
          ${ata.attendees ? `<span>👥 ${escapeHtml(ata.attendees)}</span>` : ""}
        </div>
      </div>
      <div class="ata-detail-actions">
        <button type="button" class="btn btn-secondary btn-sm" id="btnCopyAtaWa">📋 WhatsApp</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnEditAta">✏️ Editar</button>
        <button type="button" class="btn btn-danger-outline btn-sm" id="btnDeleteAta">🗑️ Excluir</button>
      </div>
    </div>

    <div class="ata-body-text">${escapeHtml(ata.body)}</div>

    <div>
      <h4 style="margin:0 0 10px; color:var(--navy);">✅ Encaminhamentos e Tarefas</h4>
      ${tasksHtml}
    </div>
  `;

  document.getElementById("btnEditAta")?.addEventListener("click", () => openEditor(ata));
  document.getElementById("btnDeleteAta")?.addEventListener("click", () => handleDeleteAta(ata.id));
  document.getElementById("btnCopyAtaWa")?.addEventListener("click", () => handleCopyAtaWhatsApp(ata));

  detailEl.querySelectorAll("[data-toggle-task]").forEach((chk) => {
    chk.addEventListener("change", async (e) => {
      const idx = Number(e.target.dataset.toggleTask);
      const updatedTasks = ata.tasks.map((t, i) =>
        i === idx ? { ...t, done: e.target.checked } : t
      );
      try {
        await update(ref(db, `atas/${ata.id}`), { tasks: updatedTasks });
      } catch (err) {
        console.error("Erro ao atualizar tarefa:", err);
        showToast("Erro ao atualizar tarefa. Verifique sua conexão.", true);
      }
    });
  });
}

function addTaskEditorRow(task = {}) {
  const list = document.getElementById("ataTasksEditorList");
  if (!list) return;

  const row = document.createElement("div");
  row.className = "task-editor-row";
  row.dataset.done = task.done ? "true" : "false";
  row.innerHTML = `
    <input type="text" class="input-field input-sm js-task-desc" placeholder="Descrição da tarefa *" value="${escapeHtml(task.description || "")}" />
    <input type="text" class="input-field input-sm js-task-assignee" placeholder="Responsável(is)" value="${escapeHtml(task.assignee || "")}" />
    <input type="date" class="input-field input-sm js-task-due" value="${escapeHtml(task.dueDate || "")}" />
    <input type="number" class="input-field input-sm js-task-amount" step="0.01" min="0" inputmode="decimal" placeholder="R$ 0,00" value="${task.amount ? Number(task.amount) : ""}" />
    <button type="button" class="btn-delete-row js-remove-task-row" title="Remover tarefa">✕</button>
  `;

  row.querySelector(".js-remove-task-row")?.addEventListener("click", () => row.remove());
  list.appendChild(row);
}

function openEditor(ata = null) {
  const card = document.getElementById("ataEditorCard");
  const titleEl = document.getElementById("ataEditorTitle");
  const tasksList = document.getElementById("ataTasksEditorList");
  if (!card || !tasksList) return;

  document.getElementById("ataEditId").value = ata ? ata.id : "";
  document.getElementById("ataTitle").value = ata ? ata.title || "" : "";
  document.getElementById("ataDate").value = ata ? ata.date || todayISO() : todayISO();
  document.getElementById("ataAttendees").value = ata ? ata.attendees || "" : "";
  document.getElementById("ataBody").value = ata ? ata.body || "" : "";

  tasksList.innerHTML = "";
  const existingTasks = ata && Array.isArray(ata.tasks) ? ata.tasks : [];
  if (existingTasks.length > 0) {
    existingTasks.forEach((t) => addTaskEditorRow(t));
  }

  if (titleEl) {
    titleEl.textContent = ata ? "Editar Ata de Reunião" : "Nova Ata de Reunião";
  }

  card.classList.remove("hidden");
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeEditor() {
  document.getElementById("ataEditorCard")?.classList.add("hidden");
}

async function handleSaveAta(e) {
  e.preventDefault();
  if (!isAuthorizedUser(getCurrentUser())) return;

  const editId = document.getElementById("ataEditId").value.trim();
  const title = document.getElementById("ataTitle").value.trim();
  const date = document.getElementById("ataDate").value;
  const attendees = document.getElementById("ataAttendees").value.trim();
  const body = document.getElementById("ataBody").value.trim();

  if (!title || !date || !body) {
    showToast("Preencha título, data e deliberações.", true);
    return;
  }

  const tasks = [];
  document.querySelectorAll("#ataTasksEditorList .task-editor-row").forEach((row) => {
    const description = row.querySelector(".js-task-desc")?.value.trim() || "";
    if (!description) return;
    const assignee = row.querySelector(".js-task-assignee")?.value.trim() || "";
    const dueDate = row.querySelector(".js-task-due")?.value || "";
    const rawAmt = row.querySelector(".js-task-amount")?.value || "";
    const amount = rawAmt ? Math.max(0, parseFloat(String(rawAmt).replace(",", ".")) || 0) : 0;
    const done = row.dataset.done === "true";
    tasks.push({ description, assignee, dueDate, amount, done });
  });

  const payload = {
    title,
    date,
    attendees,
    body,
    tasks,
    updatedAt: Date.now()
  };

  try {
    if (editId) {
      await update(ref(db, `atas/${editId}`), payload);
      selectedAtaId = editId;
      showToast("Ata atualizada!");
    } else {
      const newRef = push(ref(db, "atas"));
      payload.createdAt = Date.now();
      await set(newRef, payload);
      selectedAtaId = newRef.key;
      showToast("Ata registrada com sucesso!");
    }
    closeEditor();
  } catch (err) {
    console.error("Erro ao salvar ata:", err);
    showToast("Erro ao salvar ata. Verifique sua conexão.", true);
  }
}

async function handleDeleteAta(id) {
  if (!isAuthorizedUser(getCurrentUser())) return;
  if (!confirm("Excluir esta ata permanentemente?")) return;
  try {
    await remove(ref(db, `atas/${id}`));
    if (selectedAtaId === id) selectedAtaId = null;
    showToast("Ata excluída.");
  } catch (err) {
    console.error("Erro ao excluir ata:", err);
    showToast("Erro ao excluir ata. Verifique sua conexão.", true);
  }
}

async function handleCopyAtaWhatsApp(ata) {
  const lines = [
    `📝 *Ata de Reunião — República Castelo*`,
    `*${ata.title}*`,
    `📅 Data: ${formatDateBR(ata.date)}`
  ];
  if (ata.attendees) lines.push(`👥 Presentes: ${ata.attendees}`);
  lines.push("", "*Pauta e Deliberações:*", ata.body);

  if (ata.tasks && ata.tasks.length > 0) {
    lines.push("", "*Encaminhamentos:*");
    ata.tasks.forEach((t) => {
      const mark = t.done ? "✅" : "⬜";
      const extras = [
        t.assignee ? `Resp: ${t.assignee}` : "",
        t.dueDate ? `Prazo: ${formatDateBR(t.dueDate)}` : "",
        t.amount ? formatBRL(t.amount) : ""
      ].filter(Boolean);
      lines.push(`${mark} ${t.description}${extras.length ? ` (${extras.join(" | ")})` : ""}`);
    });
  }

  const ok = await copyTextToClipboard(lines.join("\n"));
  if (ok) {
    showToast("Ata copiada para o WhatsApp!");
  } else {
    showToast("Não foi possível copiar automaticamente.", true);
  }
}

function subscribeAtas() {
  if (unsubscribeAtas) return;
  if (!isAuthorizedUser(getCurrentUser())) return;

  unsubscribeAtas = onValue(
    ref(db, "atas"),
    (snap) => {
      atasMap = snap.val() || {};
      const list = getAtasSorted();
      if (!selectedAtaId || !atasMap[selectedAtaId]) {
        selectedAtaId = list.length > 0 ? list[0].id : null;
      }
      renderAtasList();
      renderAtaDetail();
    },
    (err) => {
      console.error("Erro ao sincronizar atas:", err);
      showToast("Erro ao carregar Atas de Reunião.", true);
    }
  );
}

function initAtasModule() {
  document.getElementById("btnNewAta")?.addEventListener("click", () => openEditor(null));
  document.getElementById("btnCancelAta")?.addEventListener("click", closeEditor);
  document.getElementById("btnCancelAtaBottom")?.addEventListener("click", closeEditor);
  document.getElementById("btnAddAtaTaskRow")?.addEventListener("click", () => addTaskEditorRow());
  document.getElementById("formAta")?.addEventListener("submit", handleSaveAta);

  document.getElementById("atasSearchInput")?.addEventListener("input", (e) => {
    searchTerm = e.target.value;
    renderAtasList();
  });

  document.getElementById("atasListContainer")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-ata]");
    if (!btn) return;
    selectedAtaId = btn.dataset.selectAta;
    renderAtasList();
    renderAtaDetail();
  });

  window.addEventListener("castelo:authchange", (e) => {
    if (e.detail.authorized) {
      subscribeAtas();
    } else if (unsubscribeAtas) {
      unsubscribeAtas();
      unsubscribeAtas = null;
      atasMap = {};
      selectedAtaId = null;
      closeEditor();
    }
  });
}

initAtasModule();
