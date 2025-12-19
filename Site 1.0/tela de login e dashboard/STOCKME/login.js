
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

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

const authForm = document.getElementById('authForm');
const cnpjInput = document.getElementById('cnpj');
const passwordInput = document.getElementById('password');
const companyInput = document.getElementById('companyName');
const companyGroup = document.getElementById('companyGroup');
const submitBtn = document.getElementById('submitBtn');
const formTitle = document.getElementById('formTitle');
const toggleLink = document.getElementById('toggleLink');
const errorMessage = document.getElementById('errorMessage');

let isLoginMode = true;

// Máscara de CNPJ
cnpjInput.addEventListener('input', (e) => {
    let x = e.target.value.replace(/\D/g, '').match(/(\d{0,2})(\d{0,3})(\d{0,3})(\d{0,4})(\d{0,2})/);
    e.target.value = !x[2] ? x[1] : x[1] + '.' + x[2] + '.' + x[3] + '/' + x[4] + (x[5] ? '-' + x[5] : '');
});

// Alternar modos
toggleLink.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    errorMessage.style.display = 'none';
    if (isLoginMode) {
        formTitle.textContent = "Login";
        submitBtn.textContent = "Entrar";
        toggleLink.textContent = "Criar conta";
        companyGroup.style.display = "none";
        companyInput.required = false;
    } else {
        formTitle.textContent = "Criar Conta";
        submitBtn.textContent = "Cadastrar";
        toggleLink.textContent = "Fazer login";
        companyGroup.style.display = "block";
        companyInput.required = true;
    }
});

function gerarEmailDoCnpj(cnpj) {
    const numeros = cnpj.replace(/\D/g, '');
    return `${numeros}@stockme.app`;
}

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cnpj = cnpjInput.value;
    const password = passwordInput.value;
    const companyName = companyInput.value;
    const emailTecnico = gerarEmailDoCnpj(cnpj);
    errorMessage.style.display = 'none';
    submitBtn.textContent = "Processando...";
    try {
        if (isLoginMode) {
            await signInWithEmailAndPassword(auth, emailTecnico, password);
            window.location.href = "dashboard.html";
        } else {
            if (cnpj.length < 14) {
                throw new Error("CNPJ incompleto.");
            }
            const userCredential = await createUserWithEmailAndPassword(auth, emailTecnico, password);
            const user = userCredential.user;
            await setDoc(doc(db, "users", user.uid), {
                cnpj: cnpj,
                company: companyName,
                createdAt: new Date(),
                role: "admin"
            });
            alert(`Conta criada para: ${companyName}`);
            window.location.href = "dashboard.html";
        }
    } catch (error) {
        errorMessage.style.display = 'block';
        if (error.code === 'auth/email-already-in-use') {
            errorMessage.textContent = "Este CNPJ já está cadastrado.";
        } else if (error.code === 'auth/weak-password') {
            errorMessage.textContent = "A senha precisa de 6 caracteres.";
        } else if (error.message === "CNPJ incompleto.") {
            errorMessage.textContent = "Por favor, digite o CNPJ completo.";
        } else {
            errorMessage.textContent = "Dados incorretos ou usuário não encontrado.";
        }
    } finally {
        submitBtn.textContent = isLoginMode ? "Entrar" : "Cadastrar";
    }
});