/* =========================
   PRODUTO
   Depende do comum.js (formatMoney, escapeHTML, getCurrentUser...)
========================= */

/* ---------- fornecedores (só id e nome, para a FK id_fornecedor) ---------- */

const TABELA_FORNECEDORES = "fornecedor";

let suppliers = [];

async function loadSuppliers() {
  const { data, error } = await _supabase
    .from(TABELA_FORNECEDORES)
    .select("id_fornecedor, nome")
    .order("nome", { ascending: true });

  if (error) {
    console.error("Erro ao carregar fornecedores:", error);
    alert("Erro ao carregar fornecedores: " + error.message);
    return;
  }

  suppliers = data.map((row) => ({
    id: row.id_fornecedor,
    name: row.nome ?? "",
  }));
}

const TABELA_PRODUTOS = "produtos";

const COL_PROD = {
  id: "id_produto",
  produto: "produto",
  quantidade: "quantidade",
  lote: "lote",
  validade: "validade",
  fornecedor: "id_fornecedor", // FK -> fornecedor.id_fornecedor
  imagem: "imagem",
  preco: "preco",
};

const LOW_STOCK_LIMIT = 5;

const productDialog = document.getElementById("product-dialog");
const productForm = document.getElementById("product-form");

const productsTable = document.getElementById("products-table");
const searchInput = document.getElementById("search-input");
const statusFilter = document.getElementById("status-filter");
const supplierFilter = document.getElementById("supplier-filter");

let products = [];

/* =========================
   CONVERSÃO BANCO <-> TELA
========================= */

function productFromDb(row) {
  return {
    id: row[COL_PROD.id],
    name: row[COL_PROD.produto] ?? "",
    quantity: Number(row[COL_PROD.quantidade]),
    lot: row[COL_PROD.lote] ?? "",
    expiry: row[COL_PROD.validade] ?? "",
    supplierId: row[COL_PROD.fornecedor],
    image: row[COL_PROD.imagem] ?? "",
    price: Number(row[COL_PROD.preco]),
  };
}

function productToDb(item) {
  return {
    [COL_PROD.produto]: item.name,
    [COL_PROD.quantidade]: item.quantity,
    [COL_PROD.lote]: item.lot,
    [COL_PROD.validade]: item.expiry,
    [COL_PROD.fornecedor]: item.supplierId,
    [COL_PROD.imagem]: item.image,
    [COL_PROD.preco]: item.price,
  };
}

/* =========================
   FUNÇÕES AUXILIARES
========================= */

function getSupplierName(supplierId) {
  const supplier = suppliers.find(
    (item) => String(item.id) === String(supplierId),
  );

  return supplier ? supplier.name : "—";
}

// "2026-12-31" -> "31/12/2026" (sem usar Date, para não mudar o dia por fuso)
function formatDate(isoDate) {
  if (!isoDate) return "—";

  const [year, month, day] = String(isoDate).substring(0, 10).split("-");

  return `${day}/${month}/${year}`;
}

function isExpired(isoDate) {
  if (!isoDate) return false;

  const today = new Date();
  const todayIso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  return String(isoDate).substring(0, 10) < todayIso;
}

function getProductStatus(product) {
  if (isExpired(product.expiry)) {
    return { css: "expired", label: "Vencido" };
  }

  if (product.quantity <= LOW_STOCK_LIMIT) {
    return { css: "low", label: "Estoque baixo" };
  }

  return { css: "ok", label: "Disponível" };
}

/* =========================
   CARREGAR PRODUTOS (SELECT)
========================= */

async function loadProducts() {
  const { data, error } = await _supabase
    .from(TABELA_PRODUTOS)
    .select("*")
    .order(COL_PROD.produto, { ascending: true });

  if (error) {
    console.error("Erro ao carregar produtos:", error);
    alert("Erro ao carregar produtos: " + error.message);
    return;
  }

  products = data.map(productFromDb);
}

/* =========================
   MODAL PRODUTOS
========================= */

const addProductButton = document.getElementById("add-product-button");
const closeDialogButton = document.getElementById("close-dialog");
const cancelDialogButton = document.getElementById("cancel-dialog");

if (addProductButton) {
  // Somente administradores podem cadastrar produtos.
  addProductButton.hidden = !isAdmin();
  addProductButton.addEventListener("click", () => {
    if (!isAdmin()) {
      alert("Apenas administradores podem cadastrar produtos.");
      return;
    }
    openProductDialog();
  });
}

if (closeDialogButton && productDialog) {
  closeDialogButton.addEventListener("click", () => productDialog.close());
}

if (cancelDialogButton && productDialog) {
  cancelDialogButton.addEventListener("click", () => productDialog.close());
}

if (searchInput) {
  searchInput.addEventListener("input", renderProductsTable);
}

if (statusFilter) {
  statusFilter.addEventListener("change", renderProductsTable);
}

if (supplierFilter) {
  supplierFilter.addEventListener("change", renderProductsTable);
}

// Preenche o filtro de fornecedor (mantém a escolha atual)
function fillSupplierFilter() {
  if (!supplierFilter) return;

  const selected = supplierFilter.value;

  supplierFilter.innerHTML =
    '<option value="">Todos os fornecedores</option>' +
    suppliers
      .map(
        (supplier) =>
          `<option value="${escapeHTML(supplier.id)}">${escapeHTML(supplier.name)}</option>`,
      )
      .join("");

  supplierFilter.value = selected;
}

// Preenche o <select> com os fornecedores cadastrados (FK)
function fillSupplierSelect(selectedId) {
  const select = document.getElementById("product-supplier");

  select.innerHTML =
    '<option value="">Selecione o fornecedor</option>' +
    suppliers
      .map(
        (supplier) =>
          `<option value="${escapeHTML(supplier.id)}">${escapeHTML(supplier.name)}</option>`,
      )
      .join("");

  select.value =
    selectedId !== null && selectedId !== undefined ? String(selectedId) : "";
}

function openProductDialog(product = null) {
  if (!isAdmin()) {
    alert("Apenas administradores podem adicionar ou editar produtos.");
    return;
  }
  if (!productForm || !productDialog) return;

  if (suppliers.length === 0) {
    alert("Cadastre um fornecedor antes de adicionar produtos.");
    return;
  }

  productForm.reset();

  document.getElementById("product-id").value = product ? product.id : "";

  document.getElementById("dialog-title").textContent = product
    ? "Editar produto"
    : "Adicionar produto";

  fillSupplierSelect(product ? product.supplierId : null);

  if (product) {
    document.getElementById("product-name").value = product.name;
    document.getElementById("product-quantity").value = product.quantity;
    document.getElementById("product-lot").value = product.lot;
    document.getElementById("product-expiry").value = String(
      product.expiry,
    ).substring(0, 10);
    document.getElementById("product-image").value = product.image;
    document.getElementById("product-price").value = product.price;
  }

  productDialog.showModal();
}

/* =========================
   SALVAR / EDITAR PRODUTO
========================= */

if (productForm) {
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isAdmin()) {
      alert("Apenas administradores podem salvar alterações nos produtos.");
      return;
    }

    const id = document.getElementById("product-id").value;

    const quantity = Number(document.getElementById("product-quantity").value);
    const lot = Number(document.getElementById("product-lot").value);
    const price = Number(document.getElementById("product-price").value);
    const supplierId = Number(document.getElementById("product-supplier").value);

    if (!Number.isInteger(quantity) || quantity < 0) {
      alert("A quantidade deve ser um número inteiro, sem negativos.");
      return;
    }

    if (!Number.isInteger(lot) || lot < 0) {
      alert("O lote deve ser um número inteiro, sem negativos.");
      return;
    }

    if (price < 0) {
      alert("O preço não pode ser negativo.");
      return;
    }

    if (!supplierId) {
      alert("Selecione o fornecedor do produto.");
      return;
    }

    const item = {
      name: document.getElementById("product-name").value.trim(),
      quantity,
      lot,
      expiry: document.getElementById("product-expiry").value,
      supplierId,
      // a coluna imagem é obrigatória no banco: sem link, vai texto vazio
      image: document.getElementById("product-image").value.trim(),
      price,
    };

    let error;

    if (id) {
      // Edita produto existente (UPDATE)
      ({ error } = await _supabase
        .from(TABELA_PRODUTOS)
        .update(productToDb(item))
        .eq(COL_PROD.id, id));
    } else {
      // Adiciona produto novo (INSERT)
      ({ error } = await _supabase
        .from(TABELA_PRODUTOS)
        .insert(productToDb(item)));
    }

    if (error) {
      console.error("Erro ao salvar produto:", error);

      // 23503 = fornecedor informado não existe (violação da FK)
      alert(
        error.code === "23503"
          ? "O fornecedor selecionado não existe mais. Atualize a página."
          : "Erro ao salvar o produto: " + error.message,
      );
      return;
    }

    productDialog.close();

    await loadProducts();
    renderAll();
  });
}

/* =========================
   EXCLUIR PRODUTO
========================= */

async function deleteProduct(id) {
  if (!isAdmin()) {
    alert("Apenas administradores podem excluir produtos.");
    return;
  }

  const product = products.find((item) => String(item.id) === String(id));

  if (!product) return;

  const confirmed = confirm(
    `Deseja realmente excluir o produto "${product.name}"?`,
  );

  if (!confirmed) return;

  const { error } = await _supabase
    .from(TABELA_PRODUTOS)
    .delete()
    .eq(COL_PROD.id, id);

  if (error) {
    console.error("Erro ao excluir produto:", error);

    // 23503 = produto já usado em alguma venda
    alert(
      error.code === "23503"
        ? "Este produto tem vendas registradas e não pode ser excluído."
        : "Erro ao excluir o produto: " + error.message,
    );
    return;
  }

  await loadProducts();
  renderAll();
}

/* =========================
   TABELA DE PRODUTOS
========================= */

function renderProductsTable() {
  if (!productsTable) return;

  const search = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const statusValue = statusFilter ? statusFilter.value : "";
  const supplierValue = supplierFilter ? supplierFilter.value : "";

  const filtered = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search) ||
      String(product.lot).toLowerCase().includes(search) ||
      getSupplierName(product.supplierId).toLowerCase().includes(search);

    const matchesStatus =
      !statusValue || getProductStatus(product).css === statusValue;

    const matchesSupplier =
      !supplierValue || String(product.supplierId) === supplierValue;

    return matchesSearch && matchesStatus && matchesSupplier;
  });

  productsTable.innerHTML = filtered
    .map((product) => {
      const status = getProductStatus(product);

      return `
        <tr>
          <td>
            ${
              product.image
                ? `<img class="product-thumb" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" />`
                : "—"
            }
          </td>

          <td class="product-name-cell">
            ${escapeHTML(product.name)}
          </td>

          <td>
            ${escapeHTML(product.lot)}
          </td>

          <td>
            ${formatDate(product.expiry)}
          </td>

          <td>
            ${escapeHTML(getSupplierName(product.supplierId))}
          </td>

          <td>
            ${product.quantity}
          </td>

          <td>
            ${formatMoney(product.price)}
          </td>

          <td>
            ${formatMoney(product.quantity * product.price)}
          </td>

          <td>
            <span class="status ${status.css}">
              ${status.label}
            </span>
          </td>

          <td>
            <div class="action-buttons">
              ${
                isAdmin()
                  ? `<button class="action-button" data-edit="${escapeHTML(product.id)}">Editar</button>
                     <button class="action-button delete" data-delete="${escapeHTML(product.id)}">Excluir</button>`
                  : `<button class="action-button add-to-cart" data-add-cart="${escapeHTML(product.id)}" ${product.quantity <= 0 ? "disabled" : ""}>+ Carrinho</button>`
              }
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  // Imagem com link quebrado: troca por um traço
  productsTable.querySelectorAll(".product-thumb").forEach((img) => {
    img.addEventListener("error", () => img.replaceWith("—"));
  });

  // Estado vazio da pesquisa/estoque
  const emptyState = document.getElementById("empty-state");
  if (emptyState) {
    emptyState.classList.toggle("hidden", filtered.length > 0);
  }

  // Botões de editar
  productsTable.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      const product = products.find(
        (item) => String(item.id) === button.dataset.edit,
      );

      openProductDialog(product);
    });
  });

  // Adicionar produto ao carrinho
  productsTable.querySelectorAll("[data-add-cart]").forEach((button) => {
    button.addEventListener("click", () => addToCart(button.dataset.addCart));
  });

  // Botões de excluir
  productsTable.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      deleteProduct(button.dataset.delete);
    });
  });
}


/* =========================
   CARRINHO DE PRODUTOS
========================= */

const CART_STORAGE_KEY = "estoqueja_cart";
const TABELA_VENDAS_CARRINHO = "vendas";
const cartDialog = document.getElementById("cart-dialog");
let cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");

function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  renderCart();
}

function addToCart(productId) {
  if (isAdmin()) return; // administrador não faz compras
  const product = products.find((item) => String(item.id) === String(productId));
  if (!product || product.quantity < 1) return;

  const item = cart.find((entry) => String(entry.productId) === String(product.id));
  if (item) {
    if (item.quantity >= product.quantity) {
      alert("A quantidade no carrinho não pode ultrapassar o estoque disponível.");
      return;
    }
    item.quantity += 1;
  } else {
    cart.push({ productId: product.id, quantity: 1 });
  }
  saveCart();
}

function renderCart() {
  const list = document.getElementById("cart-items");
  const empty = document.getElementById("cart-empty");
  const count = document.getElementById("cart-count");
  const totalEl = document.getElementById("cart-total");
  if (!list) return;

  // Remove itens que já não existem e limita quantidades ao estoque atual.
  cart = cart.map((item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    return product ? { ...item, quantity: Math.min(item.quantity, product.quantity) } : null;
  }).filter((item) => item && item.quantity > 0);

  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  if (count) count.textContent = totalUnits;
  if (totalEl) totalEl.textContent = formatMoney(total);
  if (empty) empty.classList.toggle("hidden", cart.length > 0);

  list.innerHTML = cart.map((item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    if (!product) return "";
    return `
      <article class="cart-item">
        <div class="cart-product-info">
          ${product.image ? `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}">` : '<div class="cart-product-placeholder">▦</div>'}
          <div><strong>${escapeHTML(product.name)}</strong><small>${formatMoney(product.price)} / unidade</small></div>
        </div>
        <div class="cart-item-controls">
          <button type="button" data-cart-minus="${escapeHTML(product.id)}" aria-label="Diminuir">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-cart-plus="${escapeHTML(product.id)}" aria-label="Aumentar">+</button>
          <button type="button" class="cart-remove" data-cart-remove="${escapeHTML(product.id)}">Remover</button>
        </div>
        <strong class="cart-line-total">${formatMoney(product.price * item.quantity)}</strong>
      </article>`;
  }).join("");

  list.querySelectorAll("[data-cart-minus]").forEach((button) => button.addEventListener("click", () => changeCartQuantity(button.dataset.cartMinus, -1)));
  list.querySelectorAll("[data-cart-plus]").forEach((button) => button.addEventListener("click", () => changeCartQuantity(button.dataset.cartPlus, 1)));
  list.querySelectorAll("[data-cart-remove]").forEach((button) => button.addEventListener("click", () => {
    cart = cart.filter((item) => String(item.productId) !== String(button.dataset.cartRemove));
    saveCart();
  }));

  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function changeCartQuantity(productId, delta) {
  const item = cart.find((entry) => String(entry.productId) === String(productId));
  const product = products.find((entry) => String(entry.id) === String(productId));
  if (!item || !product) return;
  const next = item.quantity + delta;
  if (next > product.quantity) {
    alert("Não há estoque suficiente para essa quantidade.");
    return;
  }
  if (next <= 0) cart = cart.filter((entry) => String(entry.productId) !== String(productId));
  else item.quantity = next;
  saveCart();
}

document.getElementById("open-cart-button")?.addEventListener("click", () => {
  renderCart();
  cartDialog?.showModal();
});
document.getElementById("close-cart-button")?.addEventListener("click", () => cartDialog?.close());
document.getElementById("clear-cart-button")?.addEventListener("click", () => {
  cart = [];
  saveCart();
});
document.getElementById("checkout-button")?.addEventListener("click", async () => {
  if (isAdmin()) {
    alert("O administrador não pode realizar compras.");
    return;
  }

  if (!cart.length) {
    alert("Adicione produtos ao carrinho antes de finalizar.");
    return;
  }

  const user = getCurrentUser();
  if (!user || !user.id) {
    alert("Não foi possível identificar o usuário logado para registrar a venda.");
    return;
  }

  const confirmed = confirm("Deseja finalizar a compra e registrar os itens como vendas?");
  if (!confirmed) return;

  const completed = [];
  for (const item of cart) {
    const product = products.find((p) => String(p.id) === String(item.productId));
    if (!product || item.quantity > product.quantity) {
      alert(`Estoque insuficiente para ${product ? product.name : "um dos produtos"}. Atualize o carrinho.`);
      await loadProducts();
      renderAll();
      renderCart();
      return;
    }

    const { data: updated, error: stockError } = await _supabase
      .from(TABELA_PRODUTOS)
      .update({ [COL_PROD.quantidade]: product.quantity - item.quantity })
      .eq(COL_PROD.id, product.id)
      .eq(COL_PROD.quantidade, product.quantity)
      .select(COL_PROD.id);

    if (stockError || !updated || updated.length === 0) {
      alert("Não foi possível atualizar o estoque. Atualize a página e tente novamente.");
      await rollbackCartCheckout(completed);
      return;
    }

    const { data: sale, error: saleError } = await _supabase
      .from(TABELA_VENDAS_CARRINHO)
      .insert({
        id_usuario: user.id,
        id_produto: product.id,
        quantidade: item.quantity,
      })
      .select("id_vendas")
      .single();

    if (saleError) {
      // Devolve o estoque do item cuja venda não foi gravada.
      await _supabase.from(TABELA_PRODUTOS)
        .update({ [COL_PROD.quantidade]: product.quantity })
        .eq(COL_PROD.id, product.id);
      alert("Erro ao registrar a venda: " + saleError.message);
      await rollbackCartCheckout(completed);
      return;
    }

    completed.push({ productId: product.id, previousQuantity: product.quantity, saleId: sale.id_vendas });
  }

  cart = [];
  saveCart();
  cartDialog?.close();
  await loadProducts();
  renderAll();
  alert("Compra finalizada! As vendas foram registradas e o estoque atualizado.");
});

async function rollbackCartCheckout(completed) {
  for (const item of completed.reverse()) {
    await _supabase.from(TABELA_VENDAS_CARRINHO).delete().eq("id_vendas", item.saleId);
    await _supabase.from(TABELA_PRODUTOS)
      .update({ [COL_PROD.quantidade]: item.previousQuantity })
      .eq(COL_PROD.id, item.productId);
  }
  await loadProducts();
  renderAll();
  renderCart();
}
/* =========================
   MINHAS COMPRAS (só do cliente logado)
========================= */

function formatPurchaseDate(value) {
  if (!value) return "—";

  let text = String(value);

  // timestamp sem fuso vem em UTC no Supabase: marca como UTC
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(text)) {
    text += "Z";
  }

  const date = new Date(text);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

async function loadPurchases() {
  const user = getCurrentUser();
  const tbody = document.getElementById("purchases-table");

  if (!user || isAdmin(user) || !tbody) return;

  const { data, error } = await _supabase
    .from(TABELA_VENDAS_CARRINHO)
    .select("id_vendas, created_at, id_produto, quantidade")
    .eq("id_usuario", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao carregar compras:", error);
    alert("Erro ao carregar suas compras: " + error.message);
    return;
  }

  const lines = data.map((sale) => {
    const product = products.find(
      (item) => String(item.id) === String(sale.id_produto),
    );

    return {
      id: sale.id_vendas,
      date: sale.created_at,
      name: product ? product.name : "—",
      quantity: Number(sale.quantidade),
      total: product ? product.price * Number(sale.quantidade) : 0,
    };
  });

  tbody.innerHTML = lines
    .map(
      (line) => `
        <tr>
          <td>${formatPurchaseDate(line.date)}</td>
          <td class="product-name-cell">${escapeHTML(line.name)}</td>
          <td>${line.quantity}</td>
          <td>${formatMoney(line.total)}</td>
        </tr>
      `,
    )
    .join("");

  const emptyState = document.getElementById("purchases-empty");
  if (emptyState) {
    emptyState.classList.toggle("hidden", lines.length > 0);
  }

  document.getElementById("purchase-count").textContent = lines.length;
  document.getElementById("purchase-total").textContent = formatMoney(
    lines.reduce((total, line) => total + line.total, 0),
  );
}
/* =========================
   RELATÓRIOS
========================= */

function renderReports() {
  const reportProductCount = document.getElementById("report-product-count");
  if (!reportProductCount) return;

  const productCount = products.length;

  const itemCount = products.reduce(
    (total, product) => total + product.quantity,
    0,
  );

  const totalValue = products.reduce(
    (total, product) => total + product.quantity * product.price,
    0,
  );

  const lowStock = products.filter(
    (product) => product.quantity <= LOW_STOCK_LIMIT,
  );

  reportProductCount.textContent = productCount;

  document.getElementById("report-item-count").textContent = itemCount;

  document.getElementById("report-stock-value").textContent =
    formatMoney(totalValue);

  document.getElementById("low-stock-count").textContent = lowStock.length;

  document.getElementById("low-stock-table").innerHTML = lowStock
    .map(
      (product) => `
          <tr>
            <td class="product-name-cell">
              ${escapeHTML(product.name)}
            </td>

            <td>
              ${escapeHTML(getSupplierName(product.supplierId))}
            </td>

            <td>
              ${product.quantity}
            </td>

            <td>
              <span class="status low">
                Estoque baixo
              </span>
            </td>
          </tr>
        `,
    )
    .join("");

  document
    .getElementById("low-stock-empty")
    .classList.toggle("hidden", lowStock.length > 0);
}

/* =========================
   RESUMO DO ESTOQUE
========================= */

function renderSummary() {
  const stockProductCount = document.getElementById("stock-product-count");
  if (!stockProductCount) return;

  const totalItems = products.reduce(
    (total, product) => total + product.quantity,
    0,
  );

  const totalValue = products.reduce(
    (total, product) => total + product.quantity * product.price,
    0,
  );

  stockProductCount.textContent = products.length;

  document.getElementById("stock-item-count").textContent = totalItems;

  document.getElementById("stock-value").textContent = formatMoney(totalValue);
}

/* =========================
   NAVEGAÇÃO
========================= */

const PAGES = {
  stock: { section: "stock-page", title: "Estoque" },
  reports: { section: "reports-page", title: "Relatórios" },
  purchases: { section: "purchases-page", title: "Minhas compras" },
};

function showPage(pageName) {
  const pageTitle = document.getElementById("page-title");

  if (!pageTitle || !PAGES[pageName]) return;

    // Histórico de compras é só do cliente
  if (pageName === "purchases" && isAdmin()) return;
  
  Object.keys(PAGES).forEach((name) => {
    const section = document.getElementById(PAGES[name].section);

    if (section) {
      section.classList.toggle("hidden", name !== pageName);
    }
  });

  pageTitle.textContent = PAGES[pageName].title;

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === pageName);
  });

  renderAll();
    document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === pageName);
  });

  renderAll();

  if (pageName === "purchases") loadPurchases();
}


document.querySelectorAll(".nav-button[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

/* =========================
   ATUALIZAÇÃO GERAL
========================= */

function renderAll() {
  renderProductsTable();
  renderSummary();
  renderReports();
}

/* =========================
   INICIALIZAÇÃO
========================= */

async function init() {
  const user = getCurrentUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  applyLoggedUserHeader(user);

  // Exibe o botão de cadastro apenas para administradores.
  if (addProductButton) addProductButton.hidden = !isAdmin(user);

  // fornecedores primeiro: a tabela de produtos mostra o nome do fornecedor
  await loadSuppliers();
  fillSupplierFilter();
  await loadProducts();
  renderAll();
  renderCart();

  // link "Relatórios" das outras páginas: produtos.html#relatorios
  if (window.location.hash === "#relatorios") {
    showPage("reports");
  }
}

init();