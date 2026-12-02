/* =========================
   FORNECEDOR
   Depende do comum.js (escapeHTML, getCurrentUser...)
========================= */

const TABELA_FORNECEDORES = "fornecedor";

// Página exclusiva do administrador: cliente é redirecionado para o estoque
const acessoPermitido = requireAdmin();

const COL_FORN = {
  id: "id_fornecedor",
  nome: "nome",
  cnpj: "cnpj",
  email: "email",
  fone: "fone",
  cep: "cep",
  endereco: "endereco",
  bairro: "bairro",
  numero: "numero",
};

/* =========================
   FORNECEDORES
========================= */

const suppliersTable = document.getElementById("suppliers-table");
const supplierSearchInput = document.getElementById("supplier-search-input");
const supplierDialog = document.getElementById("supplier-dialog");
const supplierForm = document.getElementById("supplier-form");

let suppliers = [];

function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function formatCnpj(value) {
  return onlyDigits(value)
    .substring(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function formatCep(value) {
  return onlyDigits(value)
    .substring(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");
}

function formatPhone(value) {
  const digits = onlyDigits(value).substring(0, 11);

  if (digits.length <= 10) {
    return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  }

  return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

// Máscaras dos campos do modal
[
  ["supplier-cnpj", formatCnpj],
  ["supplier-phone", formatPhone],
  ["supplier-cep", formatCep],
].forEach(([id, formatter]) => {
  const input = document.getElementById(id);

  if (input) {
    input.addEventListener("input", (event) => {
      event.target.value = formatter(event.target.value);
    });
  }
});

function supplierFromDb(row) {
  return {
    id: row[COL_FORN.id],
    name: row[COL_FORN.nome] ?? "",
    cnpj: row[COL_FORN.cnpj] ?? "",
    email: row[COL_FORN.email] ?? "",
    phone: row[COL_FORN.fone] ?? "",
    cep: row[COL_FORN.cep] ?? "",
    address: row[COL_FORN.endereco] ?? "",
    neighborhood: row[COL_FORN.bairro] ?? "",
    number: row[COL_FORN.numero] ?? "",
  };
}

function supplierToDb(item) {
  return {
    [COL_FORN.nome]: item.name,
    [COL_FORN.cnpj]: item.cnpj,
    [COL_FORN.email]: item.email,
    [COL_FORN.fone]: item.phone,
    [COL_FORN.cep]: item.cep,
    [COL_FORN.endereco]: item.address,
    [COL_FORN.bairro]: item.neighborhood,
    [COL_FORN.numero]: item.number,
  };
}

/* ---------- carregar (SELECT) ---------- */

async function loadSuppliers() {
  const { data, error } = await _supabase
    .from(TABELA_FORNECEDORES)
    .select("*")
    .order(COL_FORN.nome, { ascending: true });

  if (error) {
    console.error("Erro ao carregar fornecedores:", error);
    alert("Erro ao carregar fornecedores: " + error.message);
    return;
  }

  suppliers = data.map(supplierFromDb);
}

/* ---------- modal ---------- */

function openSupplierDialog(supplier = null) {
  if (!isAdmin()) return;
  if (!supplierForm || !supplierDialog) return;

  supplierForm.reset();

  document.getElementById("supplier-id").value = supplier ? supplier.id : "";

  document.getElementById("supplier-dialog-title").textContent = supplier
    ? "Editar fornecedor"
    : "Adicionar fornecedor";

  if (supplier) {
    document.getElementById("supplier-name").value = supplier.name;
    document.getElementById("supplier-cnpj").value = formatCnpj(supplier.cnpj);
    document.getElementById("supplier-phone").value = supplier.phone;
    document.getElementById("supplier-email").value = supplier.email;
    document.getElementById("supplier-address").value = supplier.address;
    document.getElementById("supplier-neighborhood").value =
      supplier.neighborhood;
    document.getElementById("supplier-number").value = supplier.number;
    document.getElementById("supplier-cep").value = formatCep(supplier.cep);
  }

  supplierDialog.showModal();
}

const addSupplierButton = document.getElementById("add-supplier-button");
const closeSupplierDialogButton = document.getElementById(
  "close-supplier-dialog",
);
const cancelSupplierDialogButton = document.getElementById(
  "cancel-supplier-dialog",
);

if (addSupplierButton) {
  addSupplierButton.addEventListener("click", () => openSupplierDialog());
}

if (closeSupplierDialogButton && supplierDialog) {
  closeSupplierDialogButton.addEventListener("click", () =>
    supplierDialog.close(),
  );
}

if (cancelSupplierDialogButton && supplierDialog) {
  cancelSupplierDialogButton.addEventListener("click", () =>
    supplierDialog.close(),
  );
}

if (supplierSearchInput) {
  supplierSearchInput.addEventListener("input", renderSuppliers);
}

/* ---------- salvar (INSERT / UPDATE) ---------- */

if (supplierForm) {
  supplierForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isAdmin()) return;

    const id = document.getElementById("supplier-id").value;

    const cnpj = onlyDigits(document.getElementById("supplier-cnpj").value);
    const phone = document.getElementById("supplier-phone").value.trim();
    const cep = onlyDigits(document.getElementById("supplier-cep").value);

    if (cnpj.length !== 14) {
      alert("Digite um CNPJ com 14 números.");
      return;
    }

    if (phone && (onlyDigits(phone).length < 10 || onlyDigits(phone).length > 11)) {
      alert("Digite um telefone válido.");
      return;
    }

    if (cep && cep.length !== 8) {
      alert("Digite um CEP com 8 números.");
      return;
    }

    const item = {
      name: document.getElementById("supplier-name").value.trim(),
      cnpj,
      email: document.getElementById("supplier-email").value.trim().toLowerCase(),
      phone,
      cep,
      address: document.getElementById("supplier-address").value.trim(),
      neighborhood: document
        .getElementById("supplier-neighborhood")
        .value.trim(),
      number: document.getElementById("supplier-number").value.trim(),
    };

    let error;

    if (id) {
      ({ error } = await _supabase
        .from(TABELA_FORNECEDORES)
        .update(supplierToDb(item))
        .eq(COL_FORN.id, id));
    } else {
      ({ error } = await _supabase
        .from(TABELA_FORNECEDORES)
        .insert(supplierToDb(item)));
    }

    if (error) {
      console.error("Erro ao salvar fornecedor:", error);

      // 23505 = violação de campo único (cnpj ou e-mail repetido)
      alert(
        error.code === "23505"
          ? "Já existe um fornecedor com este CNPJ ou e-mail."
          : "Erro ao salvar o fornecedor: " + error.message,
      );
      return;
    }

    supplierDialog.close();

    await loadSuppliers();
    renderAll();
  });
}

/* ---------- excluir (DELETE) ---------- */

async function deleteSupplier(id) {
  if (!isAdmin()) return;

  const supplier = suppliers.find((item) => String(item.id) === String(id));

  if (!supplier) return;

  const confirmed = confirm(
    `Deseja realmente excluir o fornecedor "${supplier.name}"?`,
  );

  if (!confirmed) return;

  const { error } = await _supabase
    .from(TABELA_FORNECEDORES)
    .delete()
    .eq(COL_FORN.id, id);

  if (error) {
    console.error("Erro ao excluir fornecedor:", error);

    // 23503 = fornecedor ainda usado em outra tabela
    alert(
      error.code === "23503"
        ? "Este fornecedor está vinculado a outros registros e não pode ser excluído."
        : "Erro ao excluir o fornecedor: " + error.message,
    );
    return;
  }

  await loadSuppliers();
  renderAll();
}

/* ---------- tabela e resumo ---------- */

function renderSuppliers() {
  if (!suppliersTable) return;

  const search = supplierSearchInput
    ? supplierSearchInput.value.trim().toLowerCase()
    : "";

  const searchDigits = onlyDigits(search);

  const filtered = suppliers.filter(
    (supplier) =>
      supplier.name.toLowerCase().includes(search) ||
      supplier.email.toLowerCase().includes(search) ||
      (searchDigits !== "" && onlyDigits(supplier.cnpj).includes(searchDigits)),
  );

  suppliersTable.innerHTML = filtered
    .map(
      (supplier) => `
        <tr>
          <td class="product-name-cell">${escapeHTML(supplier.name)}</td>
          <td>${escapeHTML(formatCnpj(supplier.cnpj))}</td>
          <td>${escapeHTML(supplier.email)}</td>
          <td>${escapeHTML(supplier.phone || "—")}</td>
          <td>${escapeHTML(
            `${supplier.address}, ${supplier.number} - ${supplier.neighborhood}`,
          )}</td>
          <td>
            <div class="action-buttons">
              <button
                class="action-button"
                data-edit-supplier="${escapeHTML(supplier.id)}"
              >
                Editar
              </button>

              <button
                class="action-button delete"
                data-delete-supplier="${escapeHTML(supplier.id)}"
              >
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `,
    )
    .join("");

  const emptyState = document.getElementById("suppliers-empty");
  if (emptyState) {
    emptyState.classList.toggle("hidden", filtered.length > 0);
  }

  const supplierCount = document.getElementById("supplier-count");
  if (supplierCount) {
    supplierCount.textContent = suppliers.length;
  }

  suppliersTable.querySelectorAll("[data-edit-supplier]").forEach((button) => {
    button.addEventListener("click", () => {
      const supplier = suppliers.find(
        (item) => String(item.id) === button.dataset.editSupplier,
      );

      openSupplierDialog(supplier);
    });
  });

  suppliersTable
    .querySelectorAll("[data-delete-supplier]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        deleteSupplier(button.dataset.deleteSupplier);
      });
    });
}

/* =========================
   ATUALIZAÇÃO GERAL
========================= */

function renderAll() {
  renderSuppliers();
}

/* =========================
   INICIALIZAÇÃO
========================= */

async function init() {
  if (!acessoPermitido) return;

  const user = getCurrentUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  applyLoggedUserHeader(user);

  await loadSuppliers();
  renderAll();
}

init();