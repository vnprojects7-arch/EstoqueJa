/* =========================
   VENDAS (tabela "vendas")
   Depende do comum.js (TABELA_USUARIOS, getCurrentUser, formatMoney,
   escapeHTML...). Não está na estrutura da imagem: é uma página extra.
========================= */

/* ---------- produtos (só o que a venda precisa) ---------- */

// Página exclusiva do administrador: cliente é redirecionado para o estoque
const acessoPermitido = requireAdmin();

const TABELA_PRODUTOS = "produtos";

const COL_PROD = {
  id: "id_produto",
  produto: "produto",
  quantidade: "quantidade",
  preco: "preco",
};

let products = [];

async function loadProducts() {
  const { data, error } = await _supabase
    .from(TABELA_PRODUTOS)
    .select(
      [COL_PROD.id, COL_PROD.produto, COL_PROD.quantidade, COL_PROD.preco].join(
        ", ",
      ),
    )
    .order(COL_PROD.produto, { ascending: true });

  if (error) {
    console.error("Erro ao carregar produtos:", error);
    alert("Erro ao carregar produtos: " + error.message);
    return;
  }

  products = data.map((row) => ({
    id: row[COL_PROD.id],
    name: row[COL_PROD.produto] ?? "",
    quantity: Number(row[COL_PROD.quantidade]),
    price: Number(row[COL_PROD.preco]),
  }));
}

const TABELA_VENDAS = "vendas";

const COL_VENDA = {
  id: "id_vendas",
  data: "created_at",
  usuario: "id_usuario", // FK -> usuario.id
  produto: "id_produto", // FK -> produtos.id_produto
  quantidade: "quantidade",
};

// true  = a venda desconta a quantidade do estoque do produto
//         (e a exclusão da venda devolve a quantidade)
// false = a venda só é registrada, sem mexer no estoque
const BAIXAR_ESTOQUE_NA_VENDA = true;

const saleDialog = document.getElementById("sale-dialog");
const saleForm = document.getElementById("sale-form");

const salesTable = document.getElementById("sales-table");
const saleSearchInput = document.getElementById("sale-search-input");

let sales = [];
let sellers = []; // usuários (só id e nome) para a FK id_usuario

/* =========================
   CONVERSÃO BANCO <-> TELA
========================= */

function saleFromDb(row) {
  return {
    id: row[COL_VENDA.id],
    date: row[COL_VENDA.data],
    sellerId: row[COL_VENDA.usuario],
    productId: row[COL_VENDA.produto],
    quantity: Number(row[COL_VENDA.quantidade]),
  };
}

function saleToDb(item) {
  return {
    [COL_VENDA.usuario]: item.sellerId,
    [COL_VENDA.produto]: item.productId,
    [COL_VENDA.quantidade]: item.quantity,
  };
}

/* =========================
   FUNÇÕES AUXILIARES
========================= */

function getSellerName(sellerId) {
  const seller = sellers.find((item) => String(item.id) === String(sellerId));

  return seller ? seller.name : "—";
}

function getProductById(productId) {
  return products.find((item) => String(item.id) === String(productId));
}

function getSaleTotal(sale) {
  const product = getProductById(sale.productId);

  return product ? sale.quantity * product.price : 0;
}

function formatDateTime(value) {
  if (!value) return "—";

  let text = String(value);

  // "timestamp" sem fuso vem em UTC no Supabase: marca como UTC
  // para o navegador converter para o horário local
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

/* =========================
   CARREGAR DADOS (SELECT)
========================= */

async function loadSellers() {
  const { data, error } = await _supabase
    .from(TABELA_USUARIOS)
    .select("id, nome")
    .order("nome", { ascending: true });

  if (error) {
    console.error("Erro ao carregar usuários:", error);
    alert("Erro ao carregar os vendedores: " + error.message);
    return;
  }

  sellers = data.map((row) => ({ id: row.id, name: row.nome ?? "" }));
}

async function loadSales() {
  const { data, error } = await _supabase
    .from(TABELA_VENDAS)
    .select("*")
    .order(COL_VENDA.data, { ascending: false });

  if (error) {
    console.error("Erro ao carregar vendas:", error);
    alert("Erro ao carregar vendas: " + error.message);
    return;
  }

  sales = data.map(saleFromDb);
}

/* =========================
   MODAL DE VENDA
========================= */

const addSaleButton = document.getElementById("add-sale-button");
const closeSaleDialogButton = document.getElementById("close-sale-dialog");
const cancelSaleDialogButton = document.getElementById("cancel-sale-dialog");

if (addSaleButton) {
  addSaleButton.addEventListener("click", () => openSaleDialog());
}

if (closeSaleDialogButton && saleDialog) {
  closeSaleDialogButton.addEventListener("click", () => saleDialog.close());
}

if (cancelSaleDialogButton && saleDialog) {
  cancelSaleDialogButton.addEventListener("click", () => saleDialog.close());
}

if (saleSearchInput) {
  saleSearchInput.addEventListener("input", renderSales);
}

// Preenche os <select> das duas chaves estrangeiras
function fillSaleSelects() {
  const productSelect = document.getElementById("sale-product");
  const sellerSelect = document.getElementById("sale-seller");

  productSelect.innerHTML =
    '<option value="">Selecione o produto</option>' +
    products
      .map(
        (product) =>
          `<option value="${escapeHTML(product.id)}">${escapeHTML(product.name)} (estoque: ${product.quantity})</option>`,
      )
      .join("");

  sellerSelect.innerHTML = sellers
    .map(
      (seller) =>
        `<option value="${escapeHTML(seller.id)}">${escapeHTML(seller.name)}</option>`,
    )
    .join("");

  // o vendedor padrão é quem está logado
  const currentUser = getCurrentUser();

  if (currentUser && sellers.some((s) => String(s.id) === String(currentUser.id))) {
    sellerSelect.value = String(currentUser.id);
  }
}

function openSaleDialog() {
  if (!isAdmin()) return;
  if (!saleForm || !saleDialog) return;

  if (products.length === 0) {
    alert("Cadastre um produto antes de registrar uma venda.");
    return;
  }

  if (sellers.length === 0) {
    alert("Nenhum usuário encontrado para ser o vendedor.");
    return;
  }

  saleForm.reset();
  fillSaleSelects();

  saleDialog.showModal();
}

/* =========================
   REGISTRAR VENDA (INSERT)
========================= */

if (saleForm) {
  saleForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isAdmin()) return;

    const productId = Number(document.getElementById("sale-product").value);
    const sellerId = Number(document.getElementById("sale-seller").value);
    const quantity = Number(document.getElementById("sale-quantity").value);

    const product = getProductById(productId);

    if (!product) {
      alert("Selecione o produto vendido.");
      return;
    }

    if (!sellerId) {
      alert("Selecione o vendedor.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      alert("A quantidade deve ser um número inteiro maior que zero.");
      return;
    }

    if (BAIXAR_ESTOQUE_NA_VENDA && quantity > product.quantity) {
      alert(`Estoque insuficiente: restam ${product.quantity} unidade(s).`);
      return;
    }

    let stockChanged = false;

    if (BAIXAR_ESTOQUE_NA_VENDA) {
      // só atualiza se a quantidade ainda for a que a tela mostra
      // (evita descontar errado se outra pessoa vendeu ao mesmo tempo)
      const { data, error } = await _supabase
        .from(TABELA_PRODUTOS)
        .update({ [COL_PROD.quantidade]: product.quantity - quantity })
        .eq(COL_PROD.id, productId)
        .eq(COL_PROD.quantidade, product.quantity)
        .select();

      if (error) {
        console.error("Erro ao atualizar estoque:", error);
        alert("Erro ao atualizar o estoque: " + error.message);
        return;
      }

      if (!data || data.length === 0) {
        alert("O estoque deste produto mudou. Atualize a página e tente de novo.");
        return;
      }

      stockChanged = true;
    }

    const { error } = await _supabase
      .from(TABELA_VENDAS)
      .insert(saleToDb({ sellerId, productId, quantity }));

    if (error) {
      console.error("Erro ao registrar venda:", error);

      // desfaz o desconto do estoque, já que a venda não foi gravada
      if (stockChanged) {
        await _supabase
          .from(TABELA_PRODUTOS)
          .update({ [COL_PROD.quantidade]: product.quantity })
          .eq(COL_PROD.id, productId);
      }

      alert(
        error.code === "23503"
          ? "O produto ou o vendedor selecionado não existe mais. Atualize a página."
          : "Erro ao registrar a venda: " + error.message,
      );
      return;
    }

    saleDialog.close();

    await loadProducts();
    await loadSales();
    renderAll();
  });
}

/* =========================
   EXCLUIR VENDA (DELETE)
========================= */

async function deleteSale(id) {
  if (!isAdmin()) return;

  const sale = sales.find((item) => String(item.id) === String(id));

  if (!sale) return;

  const product = getProductById(sale.productId);
  const productName = product ? product.name : "produto";

  const confirmed = confirm(
    `Deseja realmente excluir a venda de ${sale.quantity}x "${productName}"?` +
      (BAIXAR_ESTOQUE_NA_VENDA ? "\nA quantidade volta para o estoque." : ""),
  );

  if (!confirmed) return;

  const { error } = await _supabase
    .from(TABELA_VENDAS)
    .delete()
    .eq(COL_VENDA.id, id);

  if (error) {
    console.error("Erro ao excluir venda:", error);
    alert("Erro ao excluir a venda: " + error.message);
    return;
  }

  if (BAIXAR_ESTOQUE_NA_VENDA && product) {
    // lê a quantidade atual do banco antes de devolver ao estoque
    const { data: current, error: readError } = await _supabase
      .from(TABELA_PRODUTOS)
      .select(COL_PROD.quantidade)
      .eq(COL_PROD.id, sale.productId)
      .maybeSingle();

    const { error: stockError } = readError || !current
      ? { error: readError || { message: "produto não encontrado" } }
      : await _supabase
          .from(TABELA_PRODUTOS)
          .update({
            [COL_PROD.quantidade]:
              Number(current[COL_PROD.quantidade]) + sale.quantity,
          })
          .eq(COL_PROD.id, sale.productId);

    if (stockError) {
      console.error("Erro ao devolver estoque:", stockError);
      alert(
        "A venda foi excluída, mas não foi possível devolver o estoque: " +
          stockError.message,
      );
    }
  }

  await loadProducts();
  await loadSales();
  renderAll();
}

/* =========================
   TABELA E RESUMO DE VENDAS
========================= */

function renderSales() {
  if (!salesTable) return;

  const search = saleSearchInput
    ? saleSearchInput.value.trim().toLowerCase()
    : "";

  const filtered = sales.filter((sale) => {
    const product = getProductById(sale.productId);
    const productName = product ? product.name : "";

    return (
      productName.toLowerCase().includes(search) ||
      getSellerName(sale.sellerId).toLowerCase().includes(search)
    );
  });

  salesTable.innerHTML = filtered
    .map((sale) => {
      const product = getProductById(sale.productId);

      return `
        <tr>
          <td>${formatDateTime(sale.date)}</td>

          <td class="product-name-cell">
            ${escapeHTML(product ? product.name : "—")}
          </td>

          <td>${escapeHTML(getSellerName(sale.sellerId))}</td>

          <td>${sale.quantity}</td>

          <td>${formatMoney(getSaleTotal(sale))}</td>

          <td>
            <div class="action-buttons">
              <button
                class="action-button delete"
                data-delete-sale="${escapeHTML(sale.id)}"
              >
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  const emptyState = document.getElementById("sales-empty");
  if (emptyState) {
    emptyState.classList.toggle("hidden", filtered.length > 0);
  }

  // Resumo
  const totalItems = sales.reduce((total, sale) => total + sale.quantity, 0);

  const totalValue = sales.reduce(
    (total, sale) => total + getSaleTotal(sale),
    0,
  );

  document.getElementById("sale-count").textContent = sales.length;
  document.getElementById("sale-items").textContent = totalItems;
  document.getElementById("sale-total").textContent = formatMoney(totalValue);

  salesTable.querySelectorAll("[data-delete-sale]").forEach((button) => {
    button.addEventListener("click", () => {
      deleteSale(button.dataset.deleteSale);
    });
  });
}

/* =========================
   ATUALIZAÇÃO GERAL
========================= */

function renderAll() {
  renderSales();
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

  await loadProducts();
  await loadSellers();
  await loadSales();
  renderAll();
}
document.getElementById("export-sales-csv")?.addEventListener("click", () => {
  if (!isAdmin()) return;
  const headers = ["Data", "Produto", "Cliente / Vendedor", "Quantidade", "Valor Total"];
  const rows = sales.map((sale) => {
    const product = getProductById(sale.productId);
    return [
      `"${formatDateTime(sale.date)}"`,
      `"${(product ? product.name : "—").replace(/"/g, '""')}"`,
      `"${getSellerName(sale.sellerId).replace(/"/g, '""')}"`,
      sale.quantity,
      getSaleTotal(sale).toFixed(2).replace(".", ","),
    ];
  });

  const csvContent = "\uFEFF" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `relatorio_vendas_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
});
init();