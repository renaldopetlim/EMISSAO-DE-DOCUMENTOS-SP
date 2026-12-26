# 📄 Emissão de Documentos · Distribuidora São Paulo

![HTML5](https://img.shields.io/badge/HTML5-%23E34F26.svg?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-%231572B6.svg?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-%23323330.svg?style=for-the-badge&logo=javascript&logoColor=%23F7DF1E)
![jsPDF](https://img.shields.io/badge/jsPDF-2.5.1-success?style=for-the-badge)
![LGPD](https://img.shields.io/badge/LGPD-Conforme-blue?style=for-the-badge)

Aplicação web responsiva da **Distribuidora São Paulo** que reúne, em um só ambiente, a emissão dos documentos assinados pelos clientes:

| Emissor | Finalidade |
|---|---|
| **Termo de Retirada** | Autoriza um representante a retirar a mercadoria de um pedido no CD Alça Viária |
| **Autorização Permanente** | Autoriza até 6 motoristas e 4 veículos a retirar mercadorias por 30 a 180 dias |
| **Cadastro de Endereço** | Registra um local de entrega diferente do endereço fiscal do cliente |

**Acesso:** https://renaldopetlim.github.io/EMISSAO-DE-DOCUMENTOS-SP/

---

## ✨ Principais Recursos

- 📑 **Geração de PDF no Client-Side:** Processamento local através da biblioteca [jsPDF](https://github.com/parallax/jsPDF). Nenhum dado é salvo ou enviado, com uma única exceção: no Cadastro de Endereço, o CEP digitado é consultado no serviço público [ViaCEP](https://viacep.com.br).
- 📐 **Algoritmo Auto-Fit de Paginação:** O PDF ajusta dinamicamente a escala dos elementos gráficos e fontes para garantir que o documento caiba perfeitamente em uma única página A4.
- ✍️ **Assinatura Digital:** Espaço reservado para assinatura via [gov.br](https://assinador.iti.br) (Lei nº 14.063/2020). O Termo de Retirada também aceita confirmação por WhatsApp.
- ⚠️ **Alerta para Vendas À Vista (Termo de Retirada):** Exibição automática de modal informativo destacando o prazo máximo de **7 dias** para a retirada de pedidos pagos à vista.
- 👤 **Responsabilidade do RCA (Cadastro de Endereço):** Janela de identificação e aceite quando o RCA assina o documento.
- 🔒 **Conformidade com a LGPD:** Informes transparentes sobre o tratamento e armazenamento seguro dos dados (Art. 7º, II e V da Lei nº 13.709/2018).
- 🎭 **Validação e Máscaras em Tempo Real:**
  - Validação algorítmica de **CPF** e **CNPJ**, inclusive o CNPJ com letras.
  - Formatação de moeda em Real (**R$**).
  - Máscara para **Placa de Veículo** (padrão antigo e Mercosul) e telefone (**WhatsApp**).
  - Normalização automática para letras maiúsculas em campos de nomes.
- ☀️ **Tema Claro Fixo:** Site e PDF sempre em modo claro, independentemente do tema do sistema operacional ou navegador.

---

## 🛠️ Tecnologias Utilizadas

O projeto utiliza tecnologias web nativas (*Vanilla Web Development*), eliminando a necessidade de gerenciadores de pacotes ou servidores backend:

* **HTML5:** Marcação semântica e acessível.
* **CSS3:** Variáveis de estilo (*Custom Properties*), CSS Grid e Flexbox com design responsivo.
* **JavaScript (ES6+):** Manipulação de DOM, máscaras de entrada, validações matemáticas e fluxo de dados.
* **jsPDF (v2.5.1):** Engine para estruturação, estilização e renderização do PDF.

---

## 📁 Estrutura de Arquivos

```text
.
├── index.html                  # Página inicial com os emissores
├── termo-retirada/
│   ├── index.html
│   └── formulario.js           # Campos, regras e conteúdo do PDF
├── autorizacao-permanente/     # Mesma estrutura
├── cadastro-endereco/          # Mesma estrutura
├── privacidade/index.html      # Política de Privacidade (LGPD)
├── cookies/index.html          # Política de Cookies
├── comum/
│   ├── estilo.css              # Estilos de todas as páginas
│   ├── layout.js               # Menu e rodapé
│   ├── formulario.js           # Máscaras, validações, campos e janelas
│   └── pdf.js                  # Blocos do PDF, ajuste a uma página e download
├── assets/
│   ├── logo.png                # Logo principal (site)
│   ├── logo-mobile.png         # Logo reduzida, em telas de até 560px
│   ├── logo-base64.js          # Logo em Base64, usada nos PDFs
│   ├── og-image.png            # Prévia ao compartilhar o link
│   └── logo-mini.ico           # Favicon
└── README.md
```

> **Ao publicar mudanças em arquivos `.css` ou `.js`:** aumente o número de versão (`?v=1` para `?v=2`, e assim por diante) em todas as páginas. Assim os navegadores baixam os arquivos novos sem precisar de Ctrl+F5.
>
> ```bash
> sed -i 's/?v=1"/?v=2"/' index.html */index.html
> ```

> **Ao trocar a logo:** substitua `assets/logo.png` e atualize a string Base64 em `assets/logo-base64.js`. A versão em Base64 permite gerar o PDF com a logo também ao abrir o `index.html` direto do computador (`file://`).

> **Ao incluir métricas, cookies ou novos serviços externos:** atualize as políticas em `privacidade/` e `cookies/`, que hoje afirmam que o site não grava cookies.

> **Para incluir um novo emissor:** crie a pasta com `index.html` e `formulario.js`, acrescente-o em `EMISSORES` (`comum/layout.js`) e adicione um cartão na página inicial.

---

## 📋 Fluxo de Utilização

1. Escolha o documento na página inicial.
2. Preencha os dados. Campos com `*` são obrigatórios.
3. Clique em **"Gerar PDF"**. O sistema valida os campos e baixa o arquivo:
   - `Termo_Retirada_Pedido_[NUMERO].pdf`
   - `Autorizacao_Permanente_[CLIENTE].pdf`
   - `Cadastro_Entrega_[CODIGO].pdf`
4. Assine o PDF no [gov.br](https://assinador.iti.br) e envie à Distribuidora.

---

## 👨‍💻 Desenvolvedor

Desenvolvido por **Renaldo Petlim**.

[![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/renaldopetlim)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/renaldopetlim/)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/renaldopetlim/)