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

const sortFilter = document.getElementById("sort-filter");
if (sortFilter) {
  sortFilter.addEventListener("change", renderProductsTable);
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

  const admin = isAdmin();
  const search = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const statusValue = admin && statusFilter ? statusFilter.value : "";
  const supplierValue = admin && supplierFilter ? supplierFilter.value : "";

  let filtered = products.filter((product) => {
    // Cliente não vê produtos sem estoque ou vencidos
    if (!admin && (product.quantity <= 0 || isExpired(product.expiry))) {
      return false;
    }

    const matchesSearch = admin
      ? product.name.toLowerCase().includes(search) ||
        String(product.lot).toLowerCase().includes(search) ||
        getSupplierName(product.supplierId).toLowerCase().includes(search)
      : product.name.toLowerCase().includes(search);

    const matchesStatus =
      !statusValue || getProductStatus(product).css === statusValue;

    const matchesSupplier =
      !supplierValue || String(product.supplierId) === supplierValue;

    return matchesSearch && matchesStatus && matchesSupplier;
  });

  if (!admin && sortFilter) {
    const sortBy = sortFilter.value;
    filtered = [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      return a.name.localeCompare(b.name, "pt-BR");
    });
  }

  const productsGrid = document.getElementById("products-grid");

  if (!admin && productsGrid) {
    productsGrid.innerHTML = filtered
      .map(
        (product) => `
          <article class="product-card">
            <div>
              <div class="product-card-media">
                ${
                  product.image
                    ? `<img class="product-thumb" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" />`
                    : `<i data-lucide="package" style="width:40px;height:40px;color:#475569"></i>`
                }
              </div>
              <h4 class="product-card-title">${escapeHTML(product.name)}</h4>
              <p class="product-card-expiry">Validade: ${formatDate(product.expiry)}</p>
              <p class="product-card-price">${formatMoney(product.price)}</p>
            </div>

            <div class="product-card-actions">
              <div class="qty-stepper">
                <button type="button" data-step-minus="${escapeHTML(product.id)}">−</button>
                <span data-step-val="${escapeHTML(product.id)}">1</span>
                <button type="button" data-step-plus="${escapeHTML(product.id)}">+</button>
              </div>
              <button type="button" class="primary-button add-to-cart" data-add-cart="${escapeHTML(product.id)}">
                + Carrinho
              </button>
            </div>
          </article>
        `,
      )
      .join("");

    productsGrid.querySelectorAll("[data-step-minus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const valEl = productsGrid.querySelector(`[data-step-val="${btn.dataset.stepMinus}"]`);
        if (valEl) valEl.textContent = Math.max(1, Number(valEl.textContent) - 1);
      });
    });

    productsGrid.querySelectorAll("[data-step-plus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.stepPlus;
        const product = products.find((p) => String(p.id) === String(id));
        const valEl = productsGrid.querySelector(`[data-step-val="${id}"]`);
        if (valEl && product) {
          valEl.textContent = Math.min(product.quantity, Number(valEl.textContent) + 1);
        }
      });
    });

    productsGrid.querySelectorAll("[data-add-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.addCart;
        const valEl = productsGrid.querySelector(`[data-step-val="${id}"]`);
        const qty = valEl ? Number(valEl.textContent) || 1 : 1;
        addToCart(id, qty);
        if (valEl) valEl.textContent = "1";
      });
    });

    if (window.lucide) lucide.createIcons();
  }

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

          ${admin ? `<td>${escapeHTML(product.lot)}</td>` : ""}

          <td>
            ${formatDate(product.expiry)}
          </td>

          ${admin ? `<td>${escapeHTML(getSupplierName(product.supplierId))}</td>` : ""}

          ${admin ? `<td>${product.quantity}</td>` : ""}

          <td>
            ${formatMoney(product.price)}
          </td>

          ${admin ? `<td>${formatMoney(product.quantity * product.price)}</td>` : ""}

          ${
            admin
              ? `<td><span class="status ${status.css}">${status.label}</span></td>`
              : ""
          }

          <td>
            <div class="action-buttons">
              ${
                admin
                  ? `<button class="action-button" data-edit="${escapeHTML(product.id)}">Editar</button>
                     <button class="action-button delete" data-delete="${escapeHTML(product.id)}">Excluir</button>`
                  : `<div class="qty-inline-group">
                       <input type="number" class="qty-inline-input" min="1" value="1" data-qty-input="${escapeHTML(product.id)}" aria-label="Quantidade" />
                       <button class="action-button add-to-cart" data-add-cart="${escapeHTML(product.id)}">+ Carrinho</button>
                     </div>`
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

  // Adicionar produto ao carrinho com a quantidade escolhida
  productsTable.querySelectorAll("[data-add-cart]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.addCart;
      const qtyInput = productsTable.querySelector(`[data-qty-input="${id}"]`);
      const qty = qtyInput ? Math.max(1, parseInt(qtyInput.value, 10) || 1) : 1;
      addToCart(id, qty);
      if (qtyInput) qtyInput.value = 1;
    });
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

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast-message";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function addToCart(productId, quantityToAdd = 1) {
  if (isAdmin()) return;
  const product = products.find((item) => String(item.id) === String(productId));
  if (!product || product.quantity < 1) return;

  const item = cart.find((entry) => String(entry.productId) === String(product.id));
  const currentQty = item ? item.quantity : 0;

  if (currentQty + quantityToAdd > product.quantity) {
    alert("A quantidade solicitada ultrapassa o limite disponível para este item.");
    return;
  }

  if (item) {
    item.quantity += quantityToAdd;
  } else {
    cart.push({ productId: product.id, quantity: quantityToAdd });
  }

  saveCart();
  showToast(`${quantityToAdd}x ${product.name} adicionado ao carrinho!`);
}

const VALID_COUPONS = {
  ESTOQUE10: { type: "percent", value: 10, label: "10% OFF" },
  PRIMEIRACOMPRA: { type: "percent", value: 15, label: "15% OFF" },
  MENOS20: { type: "fixed", value: 20, label: "R$ 20,00 OFF" },
};

let appliedCoupon = null;

function calculateCheckoutTotals(subtotal) {
  let discount = 0;

  if (appliedCoupon && subtotal > 0) {
    if (appliedCoupon.type === "percent") {
      discount += subtotal * (appliedCoupon.value / 100);
    } else if (appliedCoupon.type === "fixed") {
      discount += appliedCoupon.value;
    }
  }

  const paymentMethod = document.getElementById("payment-method")?.value || "pix";
  if (paymentMethod === "pix" && subtotal > 0) {
    discount += (subtotal - discount) * 0.05; // 5% de desconto no Pix
  }

  discount = Math.min(discount, subtotal);
  const finalTotal = Math.max(0, subtotal - discount);

  return { subtotal, discount, finalTotal, paymentMethod };
}

function renderCart() {
  const list = document.getElementById("cart-items");
  const empty = document.getElementById("cart-empty");
  const count = document.getElementById("cart-count");
  const subtotalEl = document.getElementById("cart-subtotal");
  const discountEl = document.getElementById("cart-discount");
  const totalEl = document.getElementById("cart-total");
  if (!list) return;

  // Remove itens que já não existem e limita quantidades ao estoque atual.
  cart = cart.map((item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    return product ? { ...item, quantity: Math.min(item.quantity, product.quantity) } : null;
  }).filter((item) => item && item.quantity > 0);

  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const rawSubtotal = cart.reduce((sum, item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  const { subtotal, discount, finalTotal } = calculateCheckoutTotals(rawSubtotal);

  if (count) count.textContent = totalUnits;
  if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
  if (discountEl) discountEl.textContent = `- ${formatMoney(discount)}`;
  if (totalEl) totalEl.textContent = formatMoney(finalTotal);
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
document.getElementById("apply-coupon-button")?.addEventListener("click", () => {
  const input = document.getElementById("coupon-input");
  const feedback = document.getElementById("coupon-feedback");
  if (!input || !feedback) return;

  const code = input.value.trim().toUpperCase();
  if (!code) {
    appliedCoupon = null;
    feedback.style.color = "#94a3b8";
    feedback.textContent = "Cupom removido.";
    renderCart();
    return;
  }

  const coupon = VALID_COUPONS[code];
  if (!coupon) {
    appliedCoupon = null;
    feedback.style.color = "#ef4444";
    feedback.textContent = "Cupom inválido ou expirado.";
    renderCart();
    return;
  }

  appliedCoupon = { code, ...coupon };
  feedback.style.color = "#22c55e";
  feedback.textContent = `Cupom ${code} aplicado (${coupon.label})!`;
  renderCart();
});

document.getElementById("payment-method")?.addEventListener("change", (e) => {
  const changeGroup = document.getElementById("change-for-group");
  if (changeGroup) {
    changeGroup.classList.toggle("hidden", e.target.value !== "dinheiro");
  }
  renderCart();
});

document.getElementById("clear-cart-button")?.addEventListener("click", () => {
  cart = [];
  appliedCoupon = null;
  const couponInput = document.getElementById("coupon-input");
  const feedback = document.getElementById("coupon-feedback");
  if (couponInput) couponInput.value = "";
  if (feedback) feedback.textContent = "";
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
    const goLogin = confirm(
      "Para finalizar seu pedido, você precisa entrar na sua conta ou fazer um cadastro rápido.\nDeseja ir para a tela de login agora? (Seu carrinho ficará salvo)"
    );
    if (goLogin) {
      window.location.href = "login.html?redirect=checkout";
    }
    return;
  }

  const rawSubtotal = cart.reduce((sum, item) => {
    const product = products.find((p) => String(p.id) === String(item.productId));
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  const { discount, finalTotal, paymentMethod } = calculateCheckoutTotals(rawSubtotal);
  const paymentLabels = {
    pix: "Pix",
    credito: "Cartão de Crédito",
    debito: "Cartão de Débito",
    dinheiro: "Dinheiro",
  };

  let trocoMsg = "";
  if (paymentMethod === "dinheiro") {
    const changeVal = Number(document.getElementById("change-for-input")?.value || 0);
    if (changeVal > 0 && changeVal < finalTotal) {
      alert("O valor informado para troco é menor que o total a pagar.");
      return;
    }
    if (changeVal > finalTotal) {
      trocoMsg = `\nTroco para ${formatMoney(changeVal)}: ${formatMoney(changeVal - finalTotal)}`;
    }
  }

  const confirmed = confirm(
    `Confirmar pedido?\n` +
    `Forma de pagamento: ${paymentLabels[paymentMethod]}\n` +
    `Descontos: ${formatMoney(discount)}\n` +
    `Total final: ${formatMoney(finalTotal)}${trocoMsg}`
  );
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
  appliedCoupon = null;
  const couponInput = document.getElementById("coupon-input");
  const feedback = document.getElementById("coupon-feedback");
  if (couponInput) couponInput.value = "";
  if (feedback) feedback.textContent = "";

  saveCart();
  cartDialog?.close();
  await loadProducts();
  renderAll();
  alert(
    `Pedido confirmado via ${paymentLabels[paymentMethod]}!\n` +
    `Total pago: ${formatMoney(finalTotal)}${trocoMsg}`
  );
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

  // Alertas de validade (vencidos ou vencendo em até 15 dias)
  const expiryTable = document.getElementById("expiry-alert-table");
  const expiryEmpty = document.getElementById("expiry-alert-empty");
  if (expiryTable && expiryEmpty) {
    const today = new Date();
    const limitDate = new Date();
    limitDate.setDate(today.getDate() + 15);
    const limitIso = limitDate.toISOString().substring(0, 10);

    const expiringProducts = products.filter(
      (p) => p.quantity > 0 && p.expiry && String(p.expiry).substring(0, 10) <= limitIso
    );

    expiryTable.innerHTML = expiringProducts
      .map((product) => {
        const expired = isExpired(product.expiry);
        return `
          <tr>
            <td class="product-name-cell">${escapeHTML(product.name)}</td>
            <td>${escapeHTML(product.lot)}</td>
            <td>${formatDate(product.expiry)}</td>
            <td>${product.quantity}</td>
            <td>
              <span class="status ${expired ? "expired" : "low"}">
                ${expired ? "Vencido" : "Vence em breve"}
              </span>
            </td>
            <td>
              <div class="action-buttons">
                <button class="action-button delete" data-write-off="${escapeHTML(product.id)}">
                  Dar baixa (Perda)
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    expiryEmpty.classList.toggle("hidden", expiringProducts.length > 0);

    expiryTable.querySelectorAll("[data-write-off]").forEach((btn) => {
      btn.addEventListener("click", () => writeOffProductLoss(btn.dataset.writeOff));
    });
  }
}

async function writeOffProductLoss(productId) {
  if (!isAdmin()) return;
  const product = products.find((p) => String(p.id) === String(productId));
  if (!product) return;

  const qtyStr = prompt(
    `Registrar perda/descarte de "${product.name}" (estoque atual: ${product.quantity}).\nQuantas unidades deseja dar baixa?`,
    String(product.quantity)
  );
  if (qtyStr === null) return;

  const qty = parseInt(qtyStr, 10);
  if (!Number.isInteger(qty) || qty < 1 || qty > product.quantity) {
    alert("Quantidade inválida para baixa.");
    return;
  }

  const { error } = await _supabase
    .from(TABELA_PRODUTOS)
    .update({ [COL_PROD.quantidade]: product.quantity - qty })
    .eq(COL_PROD.id, product.id);

  if (error) {
    alert("Erro ao registrar baixa: " + error.message);
    return;
  }

  await loadProducts();
  renderAll();
  alert(`Baixa de ${qty} unidade(s) registrada com sucesso.`);
}

document.getElementById("export-stock-csv")?.addEventListener("click", () => {
  if (!isAdmin()) return;
  const headers = ["Produto", "Lote", "Validade", "Fornecedor", "Quantidade", "Preco Unitario", "Valor Total"];
  const rows = products.map((p) => [
    `"${p.name.replace(/"/g, '""')}"`,
    p.lot,
    formatDate(p.expiry),
    `"${getSupplierName(p.supplierId).replace(/"/g, '""')}"`,
    p.quantity,
    p.price.toFixed(2).replace(".", ","),
    (p.quantity * p.price).toFixed(2).replace(".", ","),
  ]);

  const csvContent = "\uFEFF" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `relatorio_estoque_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
});

document.getElementById("print-report-btn")?.addEventListener("click", () => {
  window.print();
});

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
  profile: { section: "profile-page", title: "Meus dados" },
};

function showPage(pageName) {
  const pageTitle = document.getElementById("page-title");

  if (!pageTitle || !PAGES[pageName]) return;

  if ((pageName === "purchases" || pageName === "profile") && isAdmin()) return;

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

  if (pageName === "purchases") loadPurchases();
  if (pageName === "profile") loadClientProfile();
}

async function loadClientProfile() {
  const user = getCurrentUser();
  if (!user || isAdmin(user)) return;

  const { data, error } = await _supabase
    .from(TABELA_USUARIOS)
    .select("nome, cpf, email, fone, cep, endereco, bairro, numero, cidade")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) return;

  document.getElementById("profile-name").value = data.nome || "";
  document.getElementById("profile-cpf").value = data.cpf || "";
  document.getElementById("profile-email").value = data.email || "";
  document.getElementById("profile-phone").value = data.fone || "";
  document.getElementById("profile-cep").value = data.cep || "";
  document.getElementById("profile-address").value = data.endereco || "";
  document.getElementById("profile-neighborhood").value = data.bairro || "";
  document.getElementById("profile-number").value = data.numero || "";
  document.getElementById("profile-city").value = data.cidade || "";
}

document.getElementById("profile-cep")?.addEventListener("blur", async (e) => {
  const cep = e.target.value.replace(/\D/g, "");
  if (cep.length !== 8) return;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const dados = await res.json();
    if (!dados.erro) {
      document.getElementById("profile-address").value = dados.logradouro || "";
      document.getElementById("profile-neighborhood").value = dados.bairro || "";
      document.getElementById("profile-city").value = dados.localidade || "";
    }
  } catch (err) {
    console.error("Erro ViaCEP:", err);
  }
});

document.getElementById("profile-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const msgEl = document.getElementById("profile-message");
  if (!user || isAdmin(user)) return;

  const nome = document.getElementById("profile-name").value.trim();
  const fone = document.getElementById("profile-phone").value.replace(/\D/g, "");
  const cep = document.getElementById("profile-cep").value.replace(/\D/g, "");
  const endereco = document.getElementById("profile-address").value.trim();
  const bairro = document.getElementById("profile-neighborhood").value.trim();
  const numero = document.getElementById("profile-number").value.trim();
  const cidade = document.getElementById("profile-city").value.trim();

  const { error } = await _supabase
    .from(TABELA_USUARIOS)
    .update({ nome, fone, cep, endereco, bairro, numero, cidade })
    .eq("id", user.id);

  if (error) {
    msgEl.style.color = "#ef4444";
    msgEl.textContent = "Erro ao atualizar dados: " + error.message;
    return;
  }

  setCurrentUser({ ...user, name: nome });
  applyLoggedUserHeader({ ...user, name: nome });
  msgEl.style.color = "#22c55e";
  msgEl.textContent = "Dados atualizados com sucesso!";
});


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

  applyLoggedUserHeader(user);
  applyRoleUI(user);

  if (addProductButton) addProductButton.hidden = !isAdmin(user);

  if (isAdmin(user)) {
    await loadSuppliers();
    fillSupplierFilter();
  }

  await loadProducts();
  renderAll();
  renderCart();

  if (window.lucide) lucide.createIcons();

  // Se voltou do login para concluir o pedido, abre o carrinho automaticamente
  const params = new URLSearchParams(window.location.search);
  if (params.get("openCart") === "1" && !isAdmin(user) && cart.length > 0) {
    cartDialog?.showModal();
  }

  if (window.location.hash === "#relatorios" && isAdmin(user)) {
    showPage("reports");
  }
}

init();