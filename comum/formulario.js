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

/**
 * CPF (até 11 dígitos) ou CNPJ: 00.000.000/0000-00.
 * O CNPJ pode ter letras nas 12 primeiras posições (formato da Receita Federal a partir de julho/2026).
 */
const maskDoc = (str) => {
  // Ignora o rótulo quando o documento é colado como "CNPJ: 00.000..."
  const chars = str.toUpperCase().replace(/^\s*(CNPJ|CPF)[\s:]+/, '').replace(/[^A-Z0-9]/g, '');
  if (/^\d{0,11}$/.test(chars)) return maskCPF(chars);
  const doc = chars.slice(0, 12) + onlyDigits(chars.slice(12)).slice(0, 2);
  return doc.replace(/^(.{2})(.{3})(.{3})(.{4})(.{0,2})$/, '$1.$2.$3/$4-$5').replace(/-$/, '');
};

/** Telefone: (00) 0000-0000 ou (00) 00000-0000. Descarta o código do país (55) e zeros à esquerda. */
const maskPhone = (str) => {
  let d = onlyDigits(str).replace(/^0+/, '');
  const international = str.trim().startsWith('+');
  if (international && d.length <= 2) return `+${d}`;
  if (d.startsWith('55') && (international || d.length > 11)) d = d.slice(2).replace(/^0+/, '');
  d = d.slice(0, 11);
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

/**
 * Aplica uma máscara ao campo enquanto o usuário digita, mantendo o cursor no lugar.
 * @param {{ keyboard?: string, fromEnd?: boolean }} [options] - Teclado exibido no celular e, em
 *   valores que crescem da direita para a esquerda, posição do cursor contada a partir do fim.
 */
const applyMask = (id, mask, { keyboard = 'numeric', fromEnd = false } = {}) => {
  const el = $(id);
  const isChar = (c) => /[A-Za-z0-9]/.test(c);
  const countChars = (text) => [...text].filter(isChar).length;
  el.inputMode = keyboard;

  el.addEventListener('input', (e) => {
    const caret = el.selectionStart;
    const atEnd = caret === el.value.length;
    const before = countChars(el.value.slice(0, caret));
    const after = countChars(el.value.slice(caret));

    el.value = mask(el.value);
    if (atEnd || document.activeElement !== el) return;

    let pending = fromEnd ? Math.max(0, countChars(el.value) - after) : before;
    let pos = 0;
    while (pending > 0 && pos < el.value.length) {
      if (isChar(el.value[pos])) pending--;
      pos++;
    }
    // A tecla Delete avança sobre o separador, que a máscara recoloca
    if (e.inputType === 'deleteContentForward') {
      while (pos < el.value.length && !isChar(el.value[pos])) pos++;
    }
    el.setSelectionRange(pos, pos);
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

/** Valida um CNPJ, numérico ou com letras: cada caractere vale o seu código ASCII menos 48 */
function validateCNPJ(str) {
  const s = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{12}\d{2}$/.test(s) || /^(.)\1+$/.test(s)) return false;

  for (let t = 12; t < 14; t++) {
    let r = 0, p = t - 7;
    for (let i = 0; i < t; i++) {
      r += (s.charCodeAt(i) - 48) * p--;
      if (p < 2) p = 9;
    }
    if ((r * 10 % 11) % 10 != s[t]) return false;
  }
  return true;
}

/** Valida um CPF ou CNPJ. Documentos com letras só podem ser CNPJ. */
const validateDoc = (str) => validateCNPJ(str) || (!/[A-Z]/i.test(str) && validateCPF(str));

/** Telefone com DDD: 10 dígitos (fixo) ou 11 dígitos (celular, iniciado por 9) */
const validatePhone = (str) => /^[1-9]{2}(9\d{8}|\d{8})$/.test(onlyDigits(str));

/** Placa no padrão antigo (ABC-1234) ou Mercosul (ABC-1D23) */
const validatePlate = (str) => /^[A-Z]{3}-\d[A-Z0-9]\d{2}$/.test(str);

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

// Remove a marcação de erro assim que o campo é corrigido
document.addEventListener('input', (e) => {
  if (e.target.classList.contains('bad')) clearFieldError(e.target.id);
});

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
  clearErrors();

  required.forEach((id) => {
    if (!getValue(id)) setFieldError(id, 'Campo obrigatório');
  });

  const doc = getValue('doc');
  if (doc && !validateDoc(doc)) setFieldError('doc', 'CPF/CNPJ inválido');

  if (extraRules) extraRules(setFieldError);

  const firstInvalid = document.querySelector('#f .bad');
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

/**
 * Prepara o botão "Limpar": pede confirmação se houver dados preenchidos pelo usuário.
 * @param {() => void} reset - Restaura os valores padrão da página.
 */
function setupClearButton(reset) {
  const readValues = () => [...document.querySelectorAll('#f input, #f select')].map((el) => el.value).join('\n');
  reset();
  let initialValues = readValues();

  $('clr').onclick = () => {
    if (readValues() !== initialValues && !window.confirm('Apagar todos os dados preenchidos?')) return;
    reset();
    initialValues = readValues();
  };
}

/** Converte um texto em nome de arquivo, sem acentos nem caracteres especiais */
const toFileName = (str) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\w-]+/g, '_').slice(0, 30).replace(/^_+|_+$/g, '');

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
