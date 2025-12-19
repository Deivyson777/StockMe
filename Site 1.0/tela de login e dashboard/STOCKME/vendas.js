import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, collection, addDoc, getDocs, getDoc, updateDoc, orderBy, query } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyALo-CZdBZDDYuY6qJO3nC6NyFEhj5JsRw",
    authDomain: "stock-me-27b21.firebaseapp.com",
    projectId: "stock-me-27b21",
    storageBucket: "stock-me-27b21.firebasestorage.app",
    messagingSenderId: "368202405520",
    appId: "1:368202405520:web:d5a849b4ce5753f557ea15"
  };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Elementos
const selectProduto = document.getElementById('selectProduto');
const inputQtd = document.getElementById('inputQtd');
const displayPreco = document.getElementById('displayPreco');
const formAdd = document.getElementById('addItemForm');
const cartItemsContainer = document.getElementById('cartItems');
const totalVendaSpan = document.getElementById('totalVenda');
const btnFinalizar = document.getElementById('btnFinalizar');

let carrinho = []; // Nossa "Notinha" na memória
let listaProdutosDb = []; // Todos produtos do banco para consulta rápida

onAuthStateChanged(auth, async (user) => {
    if (user) {
        document.getElementById('dataHoje').textContent = new Date().toLocaleDateString();
        buscarNomeDaEmpresa(user.uid);
        carregarProdutos(user.uid);
    } else {
        window.location.href = "login.html";
    }
});

// 1. CARREGAR PRODUTOS PARA O SELECT
async function carregarProdutos(userId) {
    const q = query(collection(db, "users", userId, "products"), orderBy("name"));
    const snapshot = await getDocs(q);
    
    selectProduto.innerHTML = '<option value="">Selecione um produto...</option>';
    
    snapshot.forEach(docSnap => {
        const prod = docSnap.data();
        // Guarda na memória para sabermos o preço rápido sem ir no banco de novo
        listaProdutosDb.push({ id: docSnap.id, ...prod });
        
        const option = document.createElement('option');
        option.value = docSnap.id;
        option.textContent = prod.name;
        selectProduto.appendChild(option);
    });
}

// 2. AO SELECIONAR PRODUTO, MOSTRAR PREÇO
selectProduto.addEventListener('change', (e) => {
    const prodId = e.target.value;
    const produto = listaProdutosDb.find(p => p.id === prodId);
    
    if (produto) {
        displayPreco.value = `R$ ${produto.price.toFixed(2)}`;
    } else {
        displayPreco.value = "";
    }
});

// 3. ADICIONAR AO CARRINHO (NOTINHA)
formAdd.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const prodId = selectProduto.value;
    const qtd = Number(inputQtd.value);
    const produto = listaProdutosDb.find(p => p.id === prodId);

    if (!produto) return;

    // Verifica estoque (Opcional, mas bom ter)
    if (qtd > produto.quantity) {
        alert(`Atenção: Só existem ${produto.quantity} unidades em estoque!`);
        return;
    }

    // Calcula total do item
    const totalItem = produto.price * qtd;

    // Adiciona ao carrinho
    carrinho.push({
        id: prodId,
        name: produto.name,
        price: produto.price,
        qtd: qtd,
        total: totalItem
    });

    atualizarNotinhaVisual();
    formAdd.reset(); // Limpa form
    displayPreco.value = "";
});

// 4. DESENHAR A NOTINHA NA TELA
function atualizarNotinhaVisual() {
    cartItemsContainer.innerHTML = "";
    let totalGeral = 0;

    carrinho.forEach((item, index) => {
        totalGeral += item.total;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${item.name}</td>
            <td>${item.qtd}</td>
            <td>R$ ${item.total.toFixed(2)}</td>
            <td><button class="btn-remove" onclick="removerDoCarrinho(${index})">X</button></td>
        `;
        cartItemsContainer.appendChild(tr);
    });

    totalVendaSpan.textContent = totalGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Tornar a função global para o botão X funcionar
window.removerDoCarrinho = function(index) {
    carrinho.splice(index, 1); // Remove item do array
    atualizarNotinhaVisual();
}

// 5. FINALIZAR VENDA (COM PERGUNTA DE IMPRESSÃO)
btnFinalizar.addEventListener('click', async () => {
    if (carrinho.length === 0) return alert("A notinha está vazia!");

    // Confirmação inicial
    if (!confirm("Tem certeza que deseja finalizar esta venda?")) return;

    btnFinalizar.textContent = "Processando...";
    btnFinalizar.disabled = true; // Trava o botão para não clicar 2x
    
    const user = auth.currentUser;

    try {
        // --- LOOP PARA SALVAR CADA ITEM ---
        for (const item of carrinho) {
            
            // A. Registrar no Histórico
            await addDoc(collection(db, "users", user.uid, "movements"), {
                productId: item.id,
                productName: item.name,
                type: 'saida',
                quantity: item.qtd,
                obs: `Venda PDV`,
                date: new Date()
            });

            // B. Baixar do Estoque
            const prodRef = doc(db, "users", user.uid, "products", item.id);
            const prodSnap = await getDoc(prodRef);
            
            if (prodSnap.exists()) {
                const estoqueAtual = prodSnap.data().quantity;
                const novoEstoque = estoqueAtual - item.qtd;
                await updateDoc(prodRef, { quantity: novoEstoque });
            }
        }

        // 1. Adiciona botão de impressão na tela após finalizar venda
        function mostrarBotaoImprimir() {
            // Remove botão anterior se existir
            const btnExistente = document.getElementById('btnImprimirNota');
            if (btnExistente) btnExistente.remove();
            // Cria botão
            const btn = document.createElement('button');
            btn.id = 'btnImprimirNota';
            btn.textContent = 'Imprimir Notinha';
            btn.className = 'btn-primary';
            btn.style.margin = '20px 0';
            btn.onclick = () => {
                window.print();
                btn.remove(); // Remove após imprimir
            };
            // Adiciona abaixo do carrinho
            cartItemsContainer.parentElement.appendChild(btn);
        }

        // Exibe botão de imprimir na tela
        mostrarBotaoImprimir();
        
        carrinho = []; 
        atualizarNotinhaVisual();
        carregarProdutos(user.uid);

    } catch (error) {
        console.error(error);
    } finally {
        btnFinalizar.textContent = "FINALIZAR VENDA";
        btnFinalizar.disabled = false;
    }
});

async function buscarNomeDaEmpresa(userId) {
    try {
        const docSnap = await getDoc(doc(db, "users", userId));
        if (docSnap.exists()) {
            const data = docSnap.data();
            
            // Atualiza Nome
            document.getElementById('companyName').textContent = data.company;
            
            // ATUALIZA FOTO (Novo código)
            if (data.logoBase64) {
                const avatarDiv = document.querySelector('.avatar');
                // Substitui o ícone pela imagem
                avatarDiv.innerHTML = `<img src="${data.logoBase64}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
            }
        }
    } catch (e) { console.error(e); }
}