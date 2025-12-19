import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, collection, addDoc, getDocs, getDoc, updateDoc, orderBy, query } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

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

// Elementos
const tabela = document.getElementById('tabelaMovimentacoes');
const modal = document.getElementById('moveModal');
const form = document.getElementById('moveForm');
const selectProduto = document.getElementById('moveProduct');

// --- 1. INICIALIZAÇÃO ---
onAuthStateChanged(auth, async (user) => {
    if (user) {
        buscarNomeDaEmpresa(user.uid);
        carregarProdutosNoSelect(user.uid); // Preenche o dropdown
        carregarHistorico(user.uid);        // Preenche a tabela
        setupModal();
    } else {
        window.location.href = "login.html";
    }
});

// --- 2. CARREGAR SELECT DE PRODUTOS ---
async function carregarProdutosNoSelect(userId) {
    selectProduto.innerHTML = '<option value="">Selecione...</option>';
    const q = query(collection(db, "users", userId, "products"), orderBy("name"));
    const snapshot = await getDocs(q);

    snapshot.forEach(doc => {
        const prod = doc.data();
        // O value é o ID, o texto é o Nome
        const option = document.createElement('option');
        option.value = doc.id;
        option.textContent = prod.name;
        selectProduto.appendChild(option);
    });
}

// --- 3. CARREGAR TABELA DE HISTÓRICO ---
async function carregarHistorico(userId) {
    tabela.innerHTML = '';
    // Busca na coleção 'movements', ordenado por data (mais recente primeiro)
    const q = query(collection(db, "users", userId, "movements"), orderBy("date", "desc"));
    const snapshot = await getDocs(q);

    snapshot.forEach(doc => {
        const mov = doc.data();
        const dataFormatada = new Date(mov.date.seconds * 1000).toLocaleString('pt-BR');
        
        // Define a classe CSS (verde ou vermelha)
        const badgeClass = mov.type === 'entrada' ? 'badge entrada' : 'badge saida';
        const tipoTexto = mov.type === 'entrada' ? 'Entrada' : 'Saída';

        const linha = `
            <tr>
                <td>${dataFormatada}</td>
                <td>${mov.productName}</td>
                <td><span class="${badgeClass}">${tipoTexto}</span></td>
                <td>${mov.quantity}</td>
                <td>${mov.obs || '-'}</td>
            </tr>
        `;
        tabela.innerHTML += linha;
    });
}

// --- 4. SALVAR MOVIMENTAÇÃO E ATUALIZAR ESTOQUE ---
form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.textContent = "Processando...";
    btn.disabled = true;

    const user = auth.currentUser;
    const prodId = selectProduto.value;
    const tipo = document.getElementById('moveType').value;
    const qtd = Number(document.getElementById('moveQty').value);
    const obs = document.getElementById('moveObs').value;
    
    // Pega o nome do produto selecionado (texto do option)
    const nomeProduto = selectProduto.options[selectProduto.selectedIndex].text;

    try {
        // PASSO A: Salvar no Histórico (Movements)
        await addDoc(collection(db, "users", user.uid, "movements"), {
            productId: prodId,
            productName: nomeProduto,
            type: tipo,
            quantity: qtd,
            obs: obs,
            date: new Date()
        });

        // PASSO B: Atualizar a Quantidade no Produto (Products)
        // 1. Pega a qtd atual
        const prodRef = doc(db, "users", user.uid, "products", prodId);
        const prodSnap = await getDoc(prodRef);
        const estoqueAtual = prodSnap.data().quantity;

        // 2. Calcula nova qtd
        let novaQtd = estoqueAtual;
        if (tipo === 'entrada') {
            novaQtd += qtd;
        } else {
            novaQtd -= qtd;
        }

        // 3. Salva a nova qtd
        await updateDoc(prodRef, { quantity: novaQtd });

        // Removido alert de sucesso
        // Atualiza a tela
        modal.classList.remove('active');
        form.reset();
        carregarHistorico(user.uid);
        
    } catch (error) {
        // Removido alert de erro
        console.error("Erro:", error);
    } finally {
        btn.textContent = "Registrar";
        btn.disabled = false;
    }
};

// --- FUNÇÕES UTILITÁRIAS ---
function setupModal() {
    document.getElementById('openModalBtn').onclick = () => modal.classList.add('active');
    document.getElementById('closeModal').onclick = () => modal.classList.remove('active');
}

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