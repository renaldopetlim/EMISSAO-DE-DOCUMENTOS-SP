/* ==========================================================================
   BASE COMUM DOS FORMULÁRIOS
   Helpers de DOM, máscaras, validações, renderização de campos e janelas (modais).
   Estrutura de cada campo: [id, label, tipo, classe_css, opcoes_select]
   ========================================================================== */

/* ---------- Helpers ---------- */

/** Atalho para document.getElementById(id) */
const $ = (id) => document.getElementById(id);

/** Obtém o valor de um campo sem espaços nas extremidades */
const getValue = (id) => ($(id).value || '').trim();

/** Remove todos os caracteres não numéricos */
const onlyDigits = (str) => str.replace(/\D/g, '');

/** Converte AAAA-MM-DD (com ou sem hora) para DD/MM/AAAA */
const formatDate = (str) => {
  if (!str) return '';
  const parts = str.split('T');
  const dateRev = parts[0].split('-').reverse().join('/');
  return parts.length > 1 ? `${dateRev} ${parts[1]}` : dateRev;
};

/** Retorna a data atual no fuso horário local no formato AAAA-MM-DD */
const getToday = () => {
  const tzOffset = new Date().getTimezoneOffset() * 60000;
  return new Date(Date.now() - tzOffset).toISOString().slice(0, 10);
};

/* ---------- Máscaras ----------
   O separador final é sempre removido para não travar a tecla Backspace. */

/** CPF: 000.000.000-00 */
const maskCPF = (str) => onlyDigits(str).slice(0, 11)
  .replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, '$1.$2.$3-$4').replace(/-$/, '');

/** CPF (até 11 dígitos) ou CNPJ: 00.000.000/0000-00 */
const maskDoc = (str) => {
  const d = onlyDigits(str).slice(0, 14);
  if (d.length <= 11) return maskCPF(d);
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})/, '$1.$2.$3/$4-$5').replace(/-$/, '');
};

/** Telefone: (00) 0000-0000 ou (00) 00000-0000 */
const maskPhone = (str) => {
  const d = onlyDigits(str).slice(0, 11);
  if (!d) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  const split = d.length <= 10 ? 6 : 7;
  return `(${d.slice(0, 2)}) ${d.slice(2, split)}-${d.slice(split)}`;
};

/** CEP: 00000-000 */
const maskCEP = (str) => onlyDigits(str).slice(0, 8)
  .replace(/(\d{5})(\d{0,3})/, '$1-$2').replace(/-$/, '');

/** Placa de veículo, padrão antigo e Mercosul: ABC-1234 / ABC-1D23 */
const maskPlate = (str) => {
  const v = str.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  return v.length > 3 ? `${v.slice(0, 3)}-${v.slice(3)}` : v;
};

/** Valor monetário: 1.234,56 */
const maskMoney = (str) => {
  const d = onlyDigits(str);
  if (!d) return '';
  return (parseInt(d, 10) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

/** Aplica uma máscara ao campo enquanto o usuário digita */
const applyMask = (id, mask) => {
  $(id).addEventListener('input', (e) => {
    e.target.value = mask(e.target.value);
  });
};

/** Converte os campos para letras maiúsculas ao sair deles */
const upperOnBlur = (ids) => ids.forEach((id) => {
  $(id).addEventListener('blur', (e) => {
    e.target.value = e.target.value.toUpperCase();
  });
});

/* ---------- Validações ---------- */

/** Valida os dígitos verificadores de um CPF e rejeita sequências repetidas */
function validateCPF(str) {
  const s = onlyDigits(str);
  if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;

  for (let t = 9; t < 11; t++) {
    let r = 0;
    for (let i = 0; i < t; i++) r += s[i] * (t + 1 - i);
    if ((r * 10 % 11) % 10 != s[t]) return false;
  }
  return true;
}

/** Valida os dígitos verificadores de um CNPJ e rejeita sequências repetidas */
function validateCNPJ(str) {
  const s = onlyDigits(str);
  if (s.length !== 14 || /^(\d)\1+$/.test(s)) return false;

  for (let t = 12; t < 14; t++) {
    let r = 0, p = t - 7;
    for (let i = 0; i < t; i++) {
      r += s[i] * p--;
      if (p < 2) p = 9;
    }
    if ((r * 10 % 11) % 10 != s[t]) return false;
  }
  return true;
}

/** Marca um campo como inválido e exibe a mensagem abaixo dele */
const setFieldError = (id, text) => {
  $(id).classList.add('bad');
  $(`m_${id}`).style.color = '';
  $(`m_${id}`).textContent = text;
};

/** Remove a marcação de erro de um campo */
const clearFieldError = (id) => {
  $(id).classList.remove('bad');
  $(`m_${id}`).style.color = '';
  $(`m_${id}`).textContent = '';
};

/** Remove todas as marcações de erro do formulário */
const clearErrors = () => {
  document.querySelectorAll('#f input, #f select').forEach((el) => clearFieldError(el.id));
};

/**
 * Valida o formulário: campos obrigatórios, CPF/CNPJ do campo "doc" e regras próprias da página.
 * Rola a tela até o primeiro campo inválido.
 * @param {string[]} required - IDs dos campos obrigatórios.
 * @param {(setBad: (id: string, text: string) => void) => void} [extraRules] - Regras da página.
 */
function validateForm(required, extraRules) {
  let firstInvalid = null;
  clearErrors();

  const setBad = (id, text) => {
    setFieldError(id, text);
    firstInvalid = firstInvalid || $(id);
  };

  required.forEach((id) => {
    if (!getValue(id)) setBad(id, 'Campo obrigatório');
  });

  const doc = getValue('doc');
  if (doc && !validateCPF(doc) && !validateCNPJ(doc)) setBad('doc', 'CPF/CNPJ inválido');

  if (extraRules) extraRules(setBad);

  if (firstInvalid) firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return !firstInvalid;
}

/* ---------- Renderização ---------- */

/** Gera o HTML de uma lista de campos. Opções de select: 'texto' ou ['valor', 'texto'] */
const renderFields = (fields, required) => fields.map(([id, label, type, cssClass, options]) => {
  const optionsHTML = (options || []).map((opt) => {
    const [value, text] = Array.isArray(opt) ? opt : [opt, opt];
    return `<option value="${value}">${text}</option>`;
  }).join('');

  let control;
  if (type === 'select') {
    control = `<select id="${id}"><option value="">Selecione...</option>${optionsHTML}</select>`;
  } else if (type === 'select-fixo') {
    // Select sem a opção vazia: sempre há um valor escolhido
    control = `<select id="${id}">${optionsHTML}</select>`;
  } else if (type === 'readonly') {
    control = `<input id="${id}" type="text" readonly tabindex="-1" autocomplete="off">`;
  } else {
    control = `<input id="${id}" type="${type || 'text'}" autocomplete="off">`;
  }

  return `
    <div class="${cssClass || ''}">
      <label for="${id}">${label}${required.includes(id) ? ' *' : ''}</label>
      ${control}
      <div class="msg" id="m_${id}"></div>
    </div>`;
}).join('');

/** Gera um grupo de campos com título */
const renderFieldset = (title, innerHTML) => `
  <fieldset>
    <legend>${title}</legend>
    ${innerHTML}
  </fieldset>`;

/** Gera a grade de campos usada dentro dos grupos */
const renderFieldGrid = (fields, required) => `<div class="g">${renderFields(fields, required)}</div>`;

/** Limpa valores, erros e mensagem de status do formulário */
function clearForm() {
  document.querySelectorAll('#f input').forEach((el) => (el.value = ''));
  document.querySelectorAll('#f select').forEach((el) => (el.selectedIndex = 0));
  clearErrors();
  $('st').textContent = '';
}

/** Exibe uma mensagem abaixo dos botões. Tipos: '' (neutro), 'ok' ou 'err' */
function setStatus(text, type = '') {
  $('st').style.color = type ? `var(--${type})` : '';
  $('st').textContent = text;
}

/* ---------- Janelas (modais) ---------- */

/**
 * Controla uma janela: foco inicial, Tab restrito à janela, Esc para fechar e retorno do foco.
 * @param {HTMLElement} overlay - Elemento com a classe "modal-overlay".
 * @param {{ focusId: string, closeOnBackdrop?: boolean }} options
 */
function createModal(overlay, { focusId, closeOnBackdrop = false }) {
  let previousFocus = null;

  const isOpen = () => !overlay.classList.contains('hidden');

  const open = () => {
    previousFocus = document.activeElement;
    overlay.classList.remove('hidden');
    $(focusId).focus();
  };

  const close = () => {
    if (!isOpen()) return;
    overlay.classList.add('hidden');
    // Devolve o foco ao elemento que abriu a janela
    document.activeElement.blur();
    if (previousFocus) previousFocus.focus();
  };

  overlay.addEventListener('click', (e) => {
    if (closeOnBackdrop && e.target === overlay) close();
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab') return;

    const items = [...overlay.querySelectorAll('button, input, select, a[href]')];
    const first = items[0];
    const last = items[items.length - 1];
    if (!overlay.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  return { open, close };
}
