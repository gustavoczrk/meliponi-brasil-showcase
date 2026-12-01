export const TIPOS_CAIXA = ['INPA 10x10', 'INPA 12x12', 'INPA 18x18', 'INPA 20x20', 'INPA 22x22', 'baú'];
export const ALIMENTOS_FORNECIDOS = ['Xarope de açúcar', 'pólen', 'cera'];
export const MANEJO_FIELDS_DEFAULT = {
  dividiu: '', metodo_divisao: '', manejo_propolis: '', propolis_gramas: '', manejo_mel: '', mel_gramas: '',
  forneceu_alimento: '', alimentos_fornecidos: [], adicionou_modulo: '', peso_kg: '', filha_tipo_caixa: '',
};
function answer(value, label) {
  if (!['sim', 'nao'].includes(value)) throw new Error(`Informe Sim ou Não em ${label}.`);
  return value === 'sim';
}
function decimal(value, label, positive) {
  const text = String(value).trim().replace(',', '.');
  const number = text === '' ? NaN : Number(text);
  if (!Number.isFinite(number) || (positive ? number <= 0 : number < 0)) {
    throw new Error(`${label}: informe um número finito ${positive ? 'maior que zero' : 'não negativo'}.`);
  }
  return number;
}
export function structuredManejoFields(form) {
  const dividiu = answer(form.dividiu, 'Divisão');
  const propolis = answer(form.manejo_propolis, 'Manejo de própolis');
  const mel = answer(form.manejo_mel, 'Manejo de mel');
  const alimento = answer(form.forneceu_alimento, 'Forneceu alimento');
  const modulo = answer(form.adicionou_modulo, 'Adicionou módulo');
  if (dividiu && !['Disco', 'Módulo'].includes(form.metodo_divisao)) throw new Error('Informe o método de divisão: Disco ou Módulo.');
  if (dividiu && !TIPOS_CAIXA.includes(form.filha_tipo_caixa)) throw new Error('Informe o tipo da caixa da filha no nascimento.');
  const alimentos = [...new Set(form.alimentos_fornecidos)];
  if (alimento && (!alimentos.length || alimentos.some(v => !ALIMENTOS_FORNECIDOS.includes(v)))) {
    throw new Error('Selecione um ou mais alimentos fornecidos.');
  }
  return {
    form_version: 2, dividiu, metodo_divisao: dividiu ? form.metodo_divisao : null,
    ...(dividiu ? { filha_tipo_caixa: form.filha_tipo_caixa } : {}),
    manejo_propolis: propolis, propolis_gramas: propolis ? decimal(form.propolis_gramas, 'Própolis (g)', true) : null,
    manejo_mel: mel, mel_gramas: mel ? decimal(form.mel_gramas, 'Mel (g)', true) : null,
    forneceu_alimento: alimento, alimentos_fornecidos: alimento ? alimentos : null,
    adicionou_modulo: modulo, peso_kg: String(form.peso_kg).trim() === '' ? null : decimal(form.peso_kg, 'Peso total da colmeia (kg)', false),
  };
}
export function manejoDetails(manejo) {
  const bool = value => value == null ? 'Não informado' : value ? 'Sim' : 'Não';
  return [
    ['Divisão', `${bool(manejo.dividiu)}${manejo.metodo_divisao ? ` — ${manejo.metodo_divisao}` : ''}`],
    ['Manejo de própolis', `${bool(manejo.manejo_propolis)}${manejo.propolis_gramas != null ? ` — ${manejo.propolis_gramas} g` : ''}`],
    ['Manejo de mel', `${bool(manejo.manejo_mel)}${manejo.mel_gramas != null ? ` — ${manejo.mel_gramas} g` : ''}`],
    ['Forneceu alimento', `${bool(manejo.forneceu_alimento)}${manejo.alimentos_fornecidos?.length ? ` — ${manejo.alimentos_fornecidos.join(', ')}` : ''}`],
    ['Adicionou módulo', bool(manejo.adicionou_modulo)],
    ['Peso total da colmeia', manejo.peso_kg == null ? 'Não informado' : `${manejo.peso_kg} kg`],
  ];
}
