import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, collection, addDoc, getDocs, deleteDoc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// --- CONFIGURAÇÃO (COLE SUAS CHAVES AQUI) ---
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

// Elementos da Tela
const tabelaProdutos = document.getElementById('tabelaProdutos');
const searchInput = document.getElementById('searchInput');
const modal = document.getElementById('productModal');
const form = document.getElementById('productForm');
const modalTitle = document.querySelector('#productModal h3');
const modalBtn = document.querySelector('#productForm button');

// Variáveis de Controle
let listaOriginal = []; // Guarda os produtos na memória
let editId = null;      // Se for null = Criar novo. Se tiver ID = Editar.

// --- 1. INICIALIZAÇÃO ---
onAuthStateChanged(auth, async (user) => {
    if (user) {
        carregarProdutos(user.uid);
        setupEventos(user.uid);
        buscarNomeDaEmpresa(user.uid);
    } else {
        window.location.href = "login.html";
    }
});

// --- 2. CARREGAR PRODUTOS ---
async function carregarProdutos(userId) {
    tabelaProdutos.innerHTML = '';
    listaOriginal = [];

    const querySnapshot = await getDocs(collection(db, "users", userId, "products"));

    querySnapshot.forEach((docSnap) => {
        const produto = docSnap.data();
        const id = docSnap.id;
        
        listaOriginal.push({ id, ...produto }); // Guarda na memória
        desenharLinha(id, produto);
    });
}

function desenharLinha(id, produto) {
    const linha = document.createElement('tr');
    linha.innerHTML = `
        <td>${produto.name}</td>
        <td>${produto.category}</td>
        <td>${produto.quantity}</td>
        <td>R$ ${produto.price.toFixed(2)}</td>
        <td>
            <button class="action-btn edit-btn" onclick="editarProduto('${id}')">
                <i class="fas fa-edit"></i>
            </button>
            <button class="action-btn delete-btn" onclick="deletarProduto('${id}')">
                <i class="fas fa-trash"></i>
            </button>
        </td>
    `;
    tabelaProdutos.appendChild(linha);
}

// --- 3. FUNÇÕES DE AÇÃO (EDITAR / EXCLUIR) ---

// Função chamada ao clicar no Lápis
window.editarProduto = function(id) {
    // Procura o produto na memória (listaOriginal)
    const produto = listaOriginal.find(p => p.id === id);
    
    if (produto) {
        // Preenche os campos
        document.getElementById('prodName').value = produto.name;
        document.getElementById('prodCategory').value = produto.category;
        document.getElementById('prodQty').value = produto.quantity;
        document.getElementById('prodPrice').value = produto.price;

        // Configura o modo de EDIÇÃO
        editId = id; 
        modalTitle.textContent = "Editar Produto";
        modalBtn.textContent = "Atualizar";
        
        // Abre o modal
        modal.classList.add('active');
    }
}

// Função chamada ao clicar na Lixeira
window.deletarProduto = async function(id) {
    if(confirm("Tem certeza que deseja excluir?")) {
        try {
            const user = auth.currentUser;
            await deleteDoc(doc(db, "users", user.uid, "products", id));
            carregarProdutos(user.uid);
        } catch (error) {
            console.error(error);
        }
    }
}

// --- 4. EVENTOS E MODAL ---
function setupEventos(userId) {
    // Botão "+ Novo Item"
    document.getElementById('openModalBtn').onclick = () => {
        // Limpa tudo para criar um novo
        form.reset();
        editId = null; // Modo criação
        modalTitle.textContent = "Novo Produto";
        modalBtn.textContent = "Salvar";
        modal.classList.add('active');
    };

    // Fechar Modal
    document.getElementById('closeModal').onclick = () => {
        modal.classList.remove('active');
    };

    // --- SALVAR (CRIAR OU ATUALIZAR) ---
    form.onsubmit = async (e) => {
        e.preventDefault();
        modalBtn.textContent = "Processando...";

        const dados = {
            name: document.getElementById('prodName').value,
            category: document.getElementById('prodCategory').value,
            quantity: Number(document.getElementById('prodQty').value),
            price: Number(document.getElementById('prodPrice').value),
            // Se quiser salvar o custo também, adicione aqui
        };

        try {
            if (editId) {
                // --- MODO EDIÇÃO: ATUALIZA O EXISTENTE ---
                await updateDoc(doc(db, "users", userId, "products", editId), dados);
            } else {
                // --- MODO CRIAÇÃO: CRIA UM NOVO ---
                dados.createdAt = new Date(); // Só adiciona data na criação
                await addDoc(collection(db, "users", userId, "products"), dados);
            }

            modal.classList.remove('active');
            carregarProdutos(userId); // Recarrega a tabela

        } catch (error) {
            console.error(error);
        } finally {
            modalBtn.textContent = editId ? "Atualizar" : "Salvar";
        }
    };
}

// --- 5. BUSCA E NOME ---
searchInput.addEventListener('input', (e) => {
    const termo = e.target.value.toLowerCase();
    tabelaProdutos.innerHTML = '';
    const filtrados = listaOriginal.filter(p => 
        p.name.toLowerCase().includes(termo) || 
        p.category.toLowerCase().includes(termo)
    );
    filtrados.forEach(p => desenharLinha(p.id, p));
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