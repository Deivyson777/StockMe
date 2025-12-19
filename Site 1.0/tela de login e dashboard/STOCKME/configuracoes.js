import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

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
const inputCompany = document.getElementById('inputCompany');
const inputLowStock = document.getElementById('inputLowStock');
const formPerfil = document.getElementById('formPerfil');
const formPref = document.getElementById('formPreferencias');
const imgPreview = document.getElementById('imgPreview'); // A tag <img>
const inputLogo = document.getElementById('inputLogo');   // O input file

let base64Image = null; // Variável para guardar a foto convertida

onAuthStateChanged(auth, async (user) => {
    if (user) {
        carregarDadosAtuais(user.uid);
        
        // Configura Logout
        document.getElementById('logoutBtn').onclick = () => {
            signOut(auth).then(() => window.location.href = "login.html");
        };
    } else {
        window.location.href = "login.html";
    }
});

// 1. CARREGAR DADOS
async function carregarDadosAtuais(userId) {
    const docSnap = await getDoc(doc(db, "users", userId));
    if (docSnap.exists()) {
        const data = docSnap.data();
        
        // Nome
        document.getElementById('companyNameSide').textContent = data.company;
        inputCompany.value = data.company;
        
        // Limite
        if(data.lowStockLimit) inputLowStock.value = data.lowStockLimit;

        // FOTO (Se existir no banco, mostra ela)
        if (data.logoBase64) {
            imgPreview.src = data.logoBase64;
            
            // Tenta atualizar a foto do menu lateral também
            const avatarSide = document.querySelector('.avatar');
            if(avatarSide) {
                avatarSide.innerHTML = `<img src="${data.logoBase64}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
            }
        }
    }
}

// 2. DETECTAR QUANDO O USUÁRIO ESCOLHE UMA FOTO NOVA
inputLogo.addEventListener('change', function(e) {
    const file = e.target.files[0];
    
    if (file) {
        // Limite de segurança: 500KB (para não pesar o banco)
        if (file.size > 500000) { 
            alert("A imagem é muito grande! Escolha uma menor que 500KB.");
            this.value = ""; // Limpa o input
            return;
        }

        const reader = new FileReader();
        
        reader.onload = function(event) {
            // O resultado é uma string gigante que representa a imagem
            base64Image = event.target.result;
            imgPreview.src = base64Image; // Mostra preview na hora
        };
        
        reader.readAsDataURL(file); // Inicia a leitura
    }
});

// 3. SALVAR TUDO (NOME + FOTO)
formPerfil.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = formPerfil.querySelector('button');
    btn.textContent = "Salvando...";

    try {
        const user = auth.currentUser;
        
        // Prepara os dados para atualizar
        const dadosAtualizacao = {
            company: inputCompany.value
        };

        // Só adiciona a foto se o usuário tiver escolhido uma nova
        if (base64Image) {
            dadosAtualizacao.logoBase64 = base64Image;
        }

        await updateDoc(doc(db, "users", user.uid), dadosAtualizacao);
        
        // Atualiza visualmente o menu lateral
        document.getElementById('companyNameSide').textContent = inputCompany.value;
        if (base64Image) {
             const avatarSide = document.querySelector('.avatar');
             avatarSide.innerHTML = `<img src="${base64Image}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
        }

        alert("Perfil atualizado com sucesso!");

    } catch (error) {
        console.error(error);
        alert("Erro ao salvar.");
    } finally {
        btn.textContent = "Salvar Tudo";
    }
});

// 3. SALVAR PREFERÊNCIAS (LIMITE DE ESTOQUE)
formPref.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = formPref.querySelector('button');
    btn.textContent = "Salvando...";

    try {
        const user = auth.currentUser;
        // Salva um novo campo chamado 'lowStockLimit' no documento do usuário
        await updateDoc(doc(db, "users", user.uid), {
            lowStockLimit: Number(inputLowStock.value)
        });
        
        alert(`Regra atualizada! Produtos abaixo de ${inputLowStock.value} serão alertados.`);
    } catch (error) {
        console.error(error);
        alert("Erro ao salvar.");
    } finally {
        btn.textContent = "Atualizar Regra";
    }
});