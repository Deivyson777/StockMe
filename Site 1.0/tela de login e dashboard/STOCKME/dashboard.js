// --- 1. IMPORTAÇÕES DO FIREBASE ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, getDocs } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// --- 2. CONFIGURAÇÃO (COLE SUAS CHAVES AQUI) ---
const firebaseConfig = {
    apiKey: "AIzaSyALo-CZdBZDDYuY6qJO3nC6NyFEhj5JsRw",
    authDomain: "stock-me-27b21.firebaseapp.com",
    projectId: "stock-me-27b21",
    storageBucket: "stock-me-27b21.firebasestorage.app",
    messagingSenderId: "368202405520",
    appId: "1:368202405520:web:d5a849b4ce5753f557ea15"
  };

// --- 3. INICIALIZAÇÃO (AQUI ESTAVA O ERRO, FALTAVA ISSO) ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app); // <--- Essa linha cria o 'auth'
const db = getFirestore(app); // <--- Essa linha cria o 'db'

// --- 4. ELEMENTOS DA TELA ---
const companyNameSpan = document.getElementById('companyName');
const logoutBtn = document.getElementById('logoutBtn');
const addProductBtn = document.getElementById('addProductBtn');
const productModal = document.getElementById('productModal');
const closeModal = document.getElementById('closeModal');
const productForm = document.getElementById('productForm');

// --- 5. VERIFICAÇÃO DE LOGIN (SEGURANÇA) ---
onAuthStateChanged(auth, async (user) => {
    if (user) {
        console.log("Usuário logado:", user.uid);
        await buscarNomeDaEmpresa(user.uid);
    } else {
        // Se não estiver logado, chuta pro login
        window.location.href = "login.html";
    }
    carregarListaProdutos(user.uid); 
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

// --- 6. LOGOUT (SAIR) ---
logoutBtn.addEventListener('click', () => {
    signOut(auth).then(() => window.location.href = "login.html");
});

// --- 7. ABRIR E FECHAR MODAL ---
addProductBtn.addEventListener('click', () => {
    productModal.classList.add('active');
});

closeModal.addEventListener('click', () => {
    productModal.classList.remove('active');
});

// Fechar se clicar fora
window.addEventListener('click', (e) => {
    if (e.target === productModal) {
        productModal.classList.remove('active');
    }
});

// --- 8. SALVAR PRODUTO NO BANCO ---
productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    console.log("Botão clicado!");

    // Agora o 'auth' vai funcionar porque foi definido lá em cima
    const user = auth.currentUser;
    
    if (!user) {
        alert("Erro: Você não parece estar logado.");
        return;
    }

    // Pega os valores
    const nome = document.getElementById('prodName').value;
    const categoria = document.getElementById('prodCategory').value;
    const qtd = document.getElementById('prodQty').value;
    const preco = document.getElementById('prodPrice').value;

    // Muda texto do botão
    const btnSubmit = productForm.querySelector('button');
    btnSubmit.textContent = "Salvando...";

    try {
        // Salva no Firestore
        await addDoc(collection(db, "users", user.uid, "products"), {
            name: nome,
            category: categoria,
            quantity: Number(qtd),
            price: Number(preco),
            createdAt: new Date()
        });
        
        // Limpa e fecha
        productForm.reset();
        productModal.classList.remove('active');
        carregarListaProdutos(user.uid);

    } catch (error) {
        console.error("Erro ao salvar:", error);
    } finally {
        btnSubmit.textContent = "Salvar Produto";
    }
});

// --- 9. CARREGAR PRODUTOS E ATUALIZAR KPI ---
const tabelaProdutos = document.getElementById('tabelaProdutos');
const kpiTotal = document.getElementById('kpiTotalProdutos');
const kpiValor = document.getElementById('kpiValorEstoque');
const kpiBaixo = document.getElementById('kpiEstoqueBaixo');

async function carregarListaProdutos(userId) {
    tabelaProdutos.innerHTML = ''; // Limpa a tabela
    
    // Variáveis para as contas
    let totalItens = 0;
    let valorTotalEstoque = 0;
    let itensBaixoEstoque = 0;

    try {
        const querySnapshot = await getDocs(collection(db, "users", userId, "products"));

        querySnapshot.forEach((doc) => {
            const produto = doc.data();
            
            // --- CÁLCULOS MATEMÁTICOS ---
            totalItens++; // Conta +1 produto
            
            // Valor = Preço * Quantidade
            valorTotalEstoque += (produto.price * produto.quantity);

            // Verifica se é estoque baixo (menor que 5)
            if (produto.quantity < 5) {
                itensBaixoEstoque++;
            }

            // --- LÓGICA VISUAL DA TABELA (Igual antes) ---
            let statusHtml = '<span class="status bom">Em dia</span>';
            if (produto.quantity === 0) {
                statusHtml = '<span class="status critico">Sem estoque</span>';
            } else if (produto.quantity < 5) {
                statusHtml = '<span class="status alerta">Baixo</span>';
            }

            const linha = `
                <tr>
                    <td>${produto.name}</td>
                    <td>${produto.category}</td>
                    <td>${produto.quantity}</td>
                    <td>${statusHtml}</td>
                    <td>R$ ${produto.price.toFixed(2)}</td>
                </tr>
            `;
            tabelaProdutos.innerHTML += linha;
        });

        // --- ATUALIZA OS CARDS LÁ EM CIMA ---
        kpiTotal.textContent = totalItens;
        kpiBaixo.textContent = itensBaixoEstoque;
        
        // Formata o dinheiro para ficar bonito (R$ 1.000,00)
        kpiValor.textContent = valorTotalEstoque.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    } catch (error) {
        console.error("Erro ao listar produtos:", error);
    }
}