import Field from './ui/Field';
import { ALIMENTOS_FORNECIDOS, TIPOS_CAIXA } from '../utils/manejoFields';

export default function ManejoFields({ value, onChange, disabled }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const yesNo = (key, label) => <Field as="select" id={`manejo-${key}`} label={label} required value={value[key]} disabled={disabled} onChange={e => set(key, e.target.value)}>
    <option value="">Selecione</option><option value="sim">Sim</option><option value="nao">Não</option>
  </Field>;
  const quantity = (key, label) => <Field id={`manejo-${key}`} label={label} required inputMode="decimal" value={value[key]} disabled={disabled} onChange={e => set(key, e.target.value)} helpText="Quantidade maior que zero; aceita decimais." />;
  return <fieldset disabled={disabled} className="ui-inset space-y-4 p-4">
    <legend className="mb-3 font-semibold">Atos de manejo</legend>
    {yesNo('dividiu', 'Divisão')}
    {value.dividiu === 'sim' && <>
      <Field as="select" id="manejo-metodo_divisao" label="Método de divisão" required value={value.metodo_divisao} onChange={e => set('metodo_divisao', e.target.value)}>
        <option value="">Selecione</option><option>Disco</option><option>Módulo</option>
      </Field>
      <Field as="select" id="manejo-filha_tipo_caixa" label="Tipo da caixa da filha no nascimento" required value={value.filha_tipo_caixa} onChange={e => set('filha_tipo_caixa', e.target.value)}>
        <option value="">Selecione</option>{TIPOS_CAIXA.map(type => <option key={type}>{type}</option>)}
      </Field>
      <p role="status" className="text-sm text-text-muted">Uma filha será criada com este manejo após confirmação do envio. Sem conexão, a divisão fica pendente no dispositivo. A administração define adoção e instalação da filha.</p>
    </>}
    {yesNo('manejo_propolis', 'Manejo de própolis')}
    {value.manejo_propolis === 'sim' && quantity('propolis_gramas', 'Quantidade de própolis (g)')}
    {yesNo('manejo_mel', 'Manejo de mel')}
    {value.manejo_mel === 'sim' && quantity('mel_gramas', 'Quantidade de mel (g)')}
    {yesNo('forneceu_alimento', 'Forneceu alimento')}
    {value.forneceu_alimento === 'sim' && <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">Alimentos fornecidos — selecione um ou mais</legend>
      {ALIMENTOS_FORNECIDOS.map(food => <label key={food} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={value.alimentos_fornecidos.includes(food)} onChange={e => set('alimentos_fornecidos', e.target.checked ? [...value.alimentos_fornecidos, food] : value.alimentos_fornecidos.filter(v => v !== food))} />{food}
      </label>)}
    </fieldset>}
    {yesNo('adicionou_modulo', 'Adicionou módulo')}
    <Field id="manejo-peso_kg" label="Peso total da colmeia (kg) — opcional" inputMode="decimal" value={value.peso_kg} onChange={e => set('peso_kg', e.target.value)} helpText="Aceita decimais e zero. Deixe vazio quando não informado." />
  </fieldset>;
}
