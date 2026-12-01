import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Save } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import { supabase } from '../../lib/supabase';
import { loadIndicadores, saveIndicadores } from '../../lib/clienteIndicadores';
import { useAuth } from '../../hooks/useAuth';
import { useEditorExit } from '../../hooks/useEditorExit';
import { INDICADORES, indicadoresForm, parseIndicadores, downloadIndicadoresCsv } from '../../utils/clienteIndicadores';

export default function AdminClienteIndicadores() {
  const { clienteId } = useParams();
  return <IndicadoresEditor key={clienteId} clienteId={clienteId} />;
}

function IndicadoresEditor({ clienteId }) {
  const { profile } = useAuth();
  const [state, setState] = useState({ status: 'loading', cliente: null, record: null, responsible: '' });
  const [form, setForm] = useState(() => indicadoresForm(null));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const formRef = useRef(null);
  const sending = useRef(false);
  const attempt = useRef(null);
  const [uncertain, setUncertain] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(indicadoresForm(state.record));
  const load = useCallback(async () => {
    setState(current => ({ ...current, status: 'loading' }));
    setSubmitError(''); setMessage('');
    try {
      const [{ data: cliente, error }, record] = await Promise.all([
        supabase.from('clientes').select('id,nome,ativo').eq('id', clienteId).maybeSingle(),
        loadIndicadores(clienteId),
      ]);
      if (error) throw error;
      if (!cliente) { setState({ status: 'missing', cliente: null, record: null, responsible: '' }); return; }
      let responsible = '';
      if (record?.atualizado_por) {
        const result = await supabase.from('profiles').select('nome').eq('id', record.atualizado_por).maybeSingle();
        responsible = result.data?.nome ?? 'Administrador registrado';
      }
      setState({ status: 'ready', cliente, record, responsible });
      setForm(indicadoresForm(record)); setErrors({});
    } catch {
      setState(current => ({ ...current, status: 'error' }));
    }
  }, [clienteId]);
  useEffect(() => { load(); }, [load]);
  const exiting = useEditorExit(dirty, busy, uncertain);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const parsed = parseIndicadores(form);
    setErrors(parsed.errors); setSubmitError(''); setMessage('');
    if (Object.keys(parsed.errors).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    sending.current = true;
    setBusy(true);
    const pending = attempt.current || { values: parsed.values, revision: state.record?.atualizado_em };
    attempt.current = pending;
    try {
      const record = await saveIndicadores(clienteId, pending.values, pending.revision);
      if (record?.cliente_id !== clienteId || !record.atualizado_em || Object.entries(pending.values).some(([key, value]) => record[key] !== value)) throw new Error('Resposta não confirmada');
      attempt.current = null; setUncertain(false);
      setState(current => ({ ...current, record, responsible: profile.nome }));
      setForm(indicadoresForm(record));
      setMessage('Indicadores salvos. Os dados estão disponíveis para a organização quando ativa.');
    } catch (error) {
      const definitive = ['PT409', 'PT404', 'PGRST301', 'PGRST302', 'PGRST303'].includes(error.code)
        || /^(22|23|40|42|55)[0-9A-Z]{3}$/.test(error.code ?? '');
      setUncertain(!definitive);
      if (definitive) attempt.current = null;
      setSubmitError(error.code === 'PT409'
        ? 'Outra edição foi salva. Seu formulário foi preservado. Recarregue os dados salvos antes de editar novamente.'
        : 'Não foi possível confirmar a gravação. Seu formulário foi preservado. Confira os dados salvos antes de tentar novamente.');
    } finally { sending.current = false; setBusy(false); }
  }

  return <section inert={exiting || undefined} className="operation-page operation-page--catalog mx-auto min-w-0 space-y-6">
    <PageHeader eyebrow="Meliponi Brasil / Organizações cliente" title="Indicadores do cliente" description={state.cliente?.nome ?? 'Lançamento manual por organização'} />
    <Link to="/admin/clientes" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar para organizações
    </Link>
    {state.status === 'loading' && <p role="status">Carregando indicadores…</p>}
    {state.status === 'error' && <div role="alert"><p>Não foi possível carregar a organização e seus indicadores.</p><Button type="button" variant="secondary" onClick={load}>Tentar novamente</Button></div>}
    {state.status === 'missing' && <p role="alert">Organização não encontrada.</p>}
    {state.status === 'ready' && <form ref={formRef} onSubmit={submit} noValidate className="ui-surface rounded-xl border border-border/30 bg-surface">
      <div className="p-6 pb-0 sm:p-8 sm:pb-0">
        <h2 className="font-display text-lg font-semibold">{state.cliente.nome}</h2>
        <p className="mt-2 text-sm leading-6 text-text-muted">Informe os valores manualmente. Campo em branco significa sem informação; zero é um valor informado. Os números não são calculados a partir das colmeias.</p>
        {!state.cliente.ativo && <p className="mt-2 text-sm text-warning-foreground">Organização inativa: os indicadores ficam indisponíveis para seus usuários.</p>}
      </div>
      <fieldset disabled={busy || uncertain} className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
        <legend className="sr-only">Seis indicadores manuais</legend>
        {INDICADORES.map(({ key, label, money }) => <Field key={key} id={key} label={label + (money ? ' (R$)' : '')}
          type="text" inputMode={money ? 'decimal' : 'numeric'} value={form[key]} error={errors[key]}
          helpText={money ? 'Até duas casas decimais, sem separador de milhar. Ex.: 1234,50.' : 'Inteiro não negativo ou em branco.'}
          onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} />)}
        <Field id="data_referencia" label="Data de referência" type="date" required value={form.data_referencia} error={errors.data_referencia}
          onChange={event => setForm(current => ({ ...current, data_referencia: event.target.value }))} />
        <Field as="textarea" id="observacao" className="sm:col-span-2" label="Observação para o cliente e relatório (opcional)" rows={3} maxLength={2000}
          helpText="Este texto será exibido ao cliente e incluído no CSV. Não inclua notas internas. Até 2000 caracteres."
          value={form.observacao} error={errors.observacao} onChange={event => setForm(current => ({ ...current, observacao: event.target.value }))} />
      </fieldset>
      <div className="space-y-4 border-t border-border/30 p-6 sm:p-8">
        <p className="text-sm text-text-muted">{state.record
          ? `Última atualização: ${new Date(state.record.atualizado_em).toLocaleString('pt-BR')} · Responsável: ${state.responsible}`
          : 'Nenhum lançamento salvo para esta organização.'}</p>
        {message && <p role="status" className="text-sm text-success-foreground">{message}</p>}
        {uncertain && <p role="alert">Confirmação incerta. Os dados e a revisão da tentativa foram preservados. Use Confirmar mesma tentativa antes de sair; nenhuma nova edição será enviada.</p>}
        {submitError && <p role="alert" className="text-sm text-danger-foreground">{submitError}</p>}
        {Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-danger-foreground">Confira os campos indicados antes de salvar.</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}><Save className="h-4 w-4" aria-hidden="true" />{busy ? 'Salvando…' : uncertain ? 'Confirmar mesma tentativa' : 'Salvar indicadores'}</Button>
          <Button type="button" variant="secondary" disabled={busy || uncertain} onClick={() => {
            if (!dirty || window.confirm('Recarregar os dados salvos e descartar suas alterações deste formulário?')) load();
          }}>Recarregar dados salvos</Button>
          <Button type="button" variant="ghost" disabled={busy || !state.record} onClick={() => downloadIndicadoresCsv(state.cliente.nome, state.record)}>
            <Download className="h-4 w-4" aria-hidden="true" /> CSV de indicadores salvos
          </Button>
        </div>
        {dirty && state.record && <p className="text-xs text-text-muted">O CSV usa o último lançamento salvo. Salve para incluir suas alterações.</p>}
      </div>
    </form>}
  </section>;
}
