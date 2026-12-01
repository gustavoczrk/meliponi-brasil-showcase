import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import ConfirmModal from '../../components/ConfirmModal';
import QrCodeModal from '../../components/QrCodeModal';
import {
  fetchContextosOperacionais, fetchOperacao, cadastrarColmeiaAdmin,
  vincularProdutorAdmin, desvincularProdutorAdmin, criarAcessoProdutorAdmin, operacaoError,
  definirTipoCaixaAdmin, alterarEstadoAdmin,
} from '../../lib/adminOperacao';
import { TIPOS_CAIXA } from '../../utils/manejoFields';
import { colmeiaSearch } from '../../utils/colmeiaSearch';
import './AdminOperacao.css';
import { useUpdateBlocker } from '../../pwa/useUpdateBlocker';
import { useAuth } from '../../hooks/useAuth';
import { loadAdminContextPreference, saveAdminContextPreference } from '../../utils/adminContextPreference';
import { adminHiveStatusConfirmation } from '../../utils/adminHiveStatus';

export default function AdminOperacao() {
  const { user } = useAuth();
  return <AdminOperacaoSession key={user?.id || 'no-user'} userId={user?.id} />;
}

function AdminOperacaoSession({ userId }) {
  const [contexts, setContexts] = useState([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState('');
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    let current = true;
    fetchContextosOperacionais().then(data => {
      if (current) {
        const preference = loadAdminContextPreference(userId, data);
        setContexts(data); setError('');
        setSelected(previous => data.some(c => c.id === previous) ? previous : preference.selected);
        setNotice(preference.unavailable ? 'O contexto anterior não está disponível para esta conta. Selecione outro contexto.'
          : preference.storageUnavailable ? 'A preferência de contexto não está disponível neste navegador. Selecione o contexto da operação.' : '');
      }
    }).catch(err => { if (current) setError(operacaoError(err)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [revision, userId]);
  return (
    <div className="operation-page operation-page--catalog mx-auto min-w-0 [overflow-wrap:anywhere]">
      <PageHeader eyebrow="Administração operacional" title="Colmeias e equipe" description="Cadastre colmeias, abra seus QR Codes e organize a equipe sem trocar de conta." />
      <section className="operation-context ui-inset my-6 p-4 sm:p-5" aria-label="Contexto proprietário">
        {loading ? <p role="status">Carregando contextos…</p> : error ? <p role="alert">{error}</p> : contexts.length === 0 ? (
          <p role="status">Nenhum contexto proprietário configurado. A administração precisa estabelecer a referência operacional legítima antes de liberar o cadastro. Nenhuma conta será escolhida automaticamente.</p>
        ) : <Field as="select" id="operacao-contexto" label="Contexto proprietário" value={selected} disabled={locked} onChange={e => {
          const id = e.target.value;
          if (id !== selected && hasDraft && !window.confirm('Descartar o preenchimento não salvo e trocar de contexto?')) return;
          setSelected(contexts.some(c => c.id === id) ? id : '');
          setNotice(id && !saveAdminContextPreference(userId, id, contexts) ? 'Contexto selecionado apenas nesta aba. Não foi possível guardar a preferência para a próxima abertura.' : '');
        }}>
          <option value="">Selecione o contexto da operação</option>
          {contexts.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Field>}
        {notice && <p role="status" className="mt-3 text-sm">{notice}</p>}
        {!locked && <Button type="button" variant="ghost" onClick={() => {
          if (hasDraft && !window.confirm('Descartar o preenchimento não salvo e atualizar os contextos?')) return;
          setLoading(true); setRevision(n => n + 1);
        }}>Atualizar contextos</Button>}
      </section>
      {!loading && !error && contexts.some(c => c.id === selected) && <OperacaoContexto key={selected} contexto={selected} onLock={setLocked} onDraftChange={setHasDraft} />}
    </div>
  );
}

function OperacaoContexto({ contexto, onLock, onDraftChange }) {
  const [tab, setTab] = useState('colmeias');
  const tabRefs = useRef({});
  const [showCreate, setShowCreate] = useState(false);
  const [boxEditors, setBoxEditors] = useState({});
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [boxType, setBoxType] = useState('');
  const [boxDrafts, setBoxDrafts] = useState({});
  const [hiveAttempt, setHiveAttempt] = useState(null);
  const [producer, setProducer] = useState('');
  const [partial, setPartial] = useState(null);
  const [qr, setQr] = useState(null);
  const [remove, setRemove] = useState(null);
  const [accessDraft, setAccessDraft] = useState(false);
  const hasDraft = accessDraft || Boolean(producer) || showCreate || Boolean(identifier || boxType) || Object.values(boxEditors).some(Boolean)
    || Object.entries(boxDrafts).some(([id, value]) => value !== (data?.colmeias.find(hive => hive.id === id)?.tipo_caixa ?? ''));
  useLayoutEffect(() => {
    onDraftChange(hasDraft);
    return () => onDraftChange(false);
  }, [hasDraft, onDraftChange]);
  useUpdateBlocker(busy || hiveAttempt || partial || error ? 'Há operação administrativa ou confirmação pendente. Resolva a mesma tentativa antes de atualizar.' : null);
  const content = useRef(null);
  const overlay = useRef(null);
  const trigger = useRef(null);
  const refresh = useRef(null);
  const running = useRef(false);
  useEffect(() => {
    let current = true;
    fetchOperacao(contexto).then(value => {
      if (current) { setData(value); setLoadError(''); setProducer(''); }
    }).catch(err => { if (current) { setData(null); setLoadError(operacaoError(err)); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [contexto, revision]);
  const reload = () => { setLoading(true); setRevision(n => n + 1); };
  useEffect(() => { onLock(busy || Boolean(partial) || Boolean(hiveAttempt) || Boolean(qr) || Boolean(remove)); }, [busy, partial, hiveAttempt, qr, remove, onLock]);
  useEffect(() => () => onLock(false), [onLock]);
  useEffect(() => {
    if (!qr && !remove) return undefined;
    const dialog = overlay.current?.querySelector('[role="dialog"]');
    if (!dialog) return undefined;
    const background = content.current;
    const opener = trigger.current;
    const fallback = refresh.current;
    const activeTab = tabRefs.current[tab];
    background.inert = true;
    dialog.tabIndex = -1;
    const controls = () => [...dialog.querySelectorAll('button:not([disabled]):not([tabindex="-1"])')];
    (controls()[0] || dialog).focus();
    const keyboard = event => {
      if (event.key === 'Escape' && qr) { event.preventDefault(); setQr(null); }
      if (event.key !== 'Tab') return;
      const items = controls();
      const first = items[0]; const last = items[items.length - 1];
      if (!items.length) { event.preventDefault(); dialog.focus(); }
      else if (event.shiftKey && (document.activeElement === first || !items.includes(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !items.includes(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      background.inert = false;
      document.removeEventListener('keydown', keyboard);
      if (opener?.isConnected && opener.getClientRects().length) opener.focus();
      else (activeTab || fallback)?.focus();
    };
  }, [qr, remove, tab]);
  useEffect(() => {
    if (busy && remove) overlay.current?.querySelector('[role="dialog"]')?.focus();
  }, [busy, remove]);
  const mutate = async action => {
    if (running.current) return;
    running.current = true;
    setBusy(true); setError(''); setMessage('');
    try { await action(); reload(); }
    catch (err) { setError(operacaoError(err)); }
    finally { running.current = false; setBusy(false); }
  };
  const createHive = e => {
    e.preventDefault();
    if (running.current) return;
    const attempt = hiveAttempt || { id: crypto.randomUUID(), identificador: identifier.trim(), tipo_caixa: boxType };
    setHiveAttempt(attempt);
    mutate(async () => {
      try {
        const hive = await cadastrarColmeiaAdmin(contexto, attempt.id, attempt.identificador, attempt.tipo_caixa);
        trigger.current = e.nativeEvent.submitter;
        setHiveAttempt(null); setIdentifier(''); setBoxType(''); setQr(hive); setMessage('Colmeia cadastrada. QR Code disponível.');
      } catch (err) {
        if (['23505', '22023', 'PT409', 'PT404', '42501'].includes(err.code)) setHiveAttempt(null);
        throw err;
      }
    });
  };
  const createAccess = e => {
    e.preventDefault();
    if (running.current) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    mutate(async () => {
      try {
        await criarAcessoProdutorAdmin(contexto, { nome: fields.get('nome'), email: fields.get('email'), password: fields.get('password') });
        form.reset(); setAccessDraft(false); setMessage('Acesso criado e produtor vinculado. A sessão administrativa foi mantida.');
      } catch (err) { if (err.profileId) { setPartial(err.profileId); form.reset(); setAccessDraft(false); } throw err; }
    });
  };
  const search = colmeiaSearch(data?.colmeias ?? [], query, boxEditors, boxDrafts);
  return <>
    <div ref={content}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{data?.contexto.nome || 'Operação selecionada'}</p>
        <Button ref={refresh} type="button" variant="secondary" disabled={busy || loading} onClick={reload}>Atualizar dados</Button>
      </div>
      {loading && <p role="status">Carregando colmeias e equipe…</p>}
      {loadError && <p role="alert" className="mb-4 text-danger">{loadError}</p>}
      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      {message && <p role="status" className="mb-4">{message}</p>}
      {busy && <p role="status" className="mb-4">Processando… Aguarde a confirmação.</p>}
      {hiveAttempt && <p role="status" className="mb-4 text-sm">Cadastro de colmeia pendente na aba Colmeias. A tentativa e seus dados estão preservados.</p>}
      {partial && <p role="status" className="mb-4 text-sm">Vínculo pendente na aba Equipe de campo. Retome o vínculo sem criar outro acesso.</p>}
      <div role="tablist" aria-label="Operação do contexto" className="operation-tabs">
        {[['colmeias', 'Colmeias'], ['equipe', 'Equipe de campo']].map(([key, label], index, tabs) => <button
          key={key} ref={element => { tabRefs.current[key] = element; }} type="button" role="tab"
          id={`op-tab-${key}`} aria-controls={`op-panel-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1}
          onClick={() => setTab(key)} onKeyDown={event => {
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
              : event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : null;
            if (next === null) return;
            event.preventDefault(); setTab(tabs[next][0]); tabRefs.current[tabs[next][0]]?.focus();
          }}>{label}</button>)}
      </div>
      {data && <fieldset disabled={busy || loading} className="min-w-0 border-0 p-0">
        <section id="op-panel-colmeias" role="tabpanel" hidden={tab !== 'colmeias'} className="operation-content ui-surface mt-5 p-5 sm:p-6" aria-labelledby="op-tab-colmeias">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 id="op-colmeias" className="text-lg font-semibold">Colmeias</h2>
            <Button type="button" aria-expanded={showCreate} aria-controls="op-nova-colmeia" onClick={() => {
              setShowCreate(!showCreate);
              if (!showCreate) requestAnimationFrame(() => document.getElementById('op-identificador')?.focus());
            }}>{showCreate ? 'Fechar formulário' : hiveAttempt ? 'Retomar cadastro' : 'Nova colmeia'}</Button>
          </div>
          <div className="ui-inset mb-3 flex min-w-0 items-end gap-3 p-3">
            <Field id="op-busca-colmeia" type="search" label="Buscar colmeia" placeholder="Identificador ou UUID" className="min-w-0 flex-1" value={query} onChange={event => setQuery(event.target.value)} />
            <Button type="button" variant="secondary" disabled={!query} onClick={() => { setQuery(''); document.getElementById('op-busca-colmeia')?.focus(); }}>Limpar</Button>
          </div>
          <p role="status" className="mb-4 text-sm text-text-muted">{search.matches.size} resultado{search.matches.size === 1 ? '' : 's'} em {search.total} colmeia{search.total === 1 ? '' : 's'} do contexto.
            {search.retained.size > 0 && <> {search.retained.size} {search.retained.size === 1 ? 'edição fora da busca permanece visível.' : 'edições fora da busca permanecem visíveis.'}</>}
          </p>
          <div id="op-nova-colmeia" hidden={!showCreate} className="ui-inset mb-6 p-4">
          <form onSubmit={createHive} className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
            <Field id="op-identificador" label="Identificador da nova colmeia" required maxLength={120} value={identifier} disabled={busy || Boolean(hiveAttempt)} onChange={e => setIdentifier(e.target.value)} className="min-w-0 flex-1" />
            <Field as="select" id="op-tipo-caixa" label="Tipo da caixa" controlClassName="operation-box-select" required value={boxType} disabled={busy || Boolean(hiveAttempt)} onChange={e => setBoxType(e.target.value)}>
              <option value="">Selecione</option>{TIPOS_CAIXA.map(type => <option key={type}>{type}</option>)}
            </Field>
            <Button type="submit" disabled={busy} loading={busy}>{hiveAttempt ? 'Confirmar mesma tentativa' : 'Cadastrar colmeia'}</Button>
          </form>
          {hiveAttempt && <p className="mb-4 text-sm">Tentativa preservada. A confirmação reutiliza o mesmo ID e identificador para evitar duplicidade.</p>}
          </div>
          {!data.colmeias.length && <p className="ui-inset px-4 py-6 text-sm text-text-muted">Nenhuma colmeia neste contexto.</p>}
          {search.term && search.matches.size === 0 && <p className="ui-inset my-4 p-4 text-sm">Nenhuma colmeia corresponde à busca neste contexto.</p>}
          {data.colmeias.length > 0 && <div className="operation-hive-columns" aria-hidden="true"><span>Colmeia</span><span>Status</span><span>Caixa</span><span>Ações</span></div>}
          <ul aria-label="Colmeias do contexto" className="m-0 list-none p-0">
          {data.colmeias.map(hive => <li key={hive.id} className="operation-hive-item" hidden={!search.matches.has(hive.id) && !search.retained.has(hive.id)}>
            {search.retained.has(hive.id) && <p className="mb-2 text-sm text-warning-foreground">Edição aberta ou alteração não salva fora da busca. Mantida visível para conferência.</p>}
            <div className="operation-hive-row">
            <div className="operation-hive-identity"><p className="font-semibold">{hive.identificador}</p>
              {hive.mae_colmeia_id && <p className="mt-1 text-xs text-text-muted">Mãe: <Link className="font-medium text-primary underline" to={`/admin/colmeias/${hive.mae_colmeia_id}`}>{data.colmeias.find(mother => mother.id === hive.mae_colmeia_id)?.identificador || 'Consultar mãe'}</Link></p>}
            </div>
            <div><Badge variant={hive.status === 'ativa' ? 'success' : 'neutral'}>{hive.status}</Badge>
              <Field as="select" label={`Estado de ${hive.identificador}`} value={hive.status} disabled={busy || loading} onChange={event => {
                const next = event.target.value;
                if (next === hive.status || !window.confirm(adminHiveStatusConfirmation(hive, next))) return;
                mutate(async () => {
                  const confirmed = await alterarEstadoAdmin(contexto, hive, next);
                  setMessage(`Estado confirmado: ${confirmed.status}.`);
                });
              }}><option value="ativa">Ativa</option><option value="inativa">Inativa</option><option value="manutencao">Manutenção</option></Field>
            </div>
            <p className="text-sm text-text-muted"><span className="sr-only">Caixa: </span>{hive.tipo_caixa || 'Não informada'}</p>
            <div className="operation-hive-actions">
              <Link to={`/admin/colmeias/${hive.id}`} className="inline-flex min-h-11 items-center font-semibold text-primary">Ver detalhes</Link>
              <Button type="button" variant="secondary" aria-label={`Abrir QR de ${hive.identificador}`} onClick={e => { trigger.current = e.currentTarget; setQr(hive); }}>Abrir QR</Button>
              <Button type="button" variant="ghost" aria-label={`${boxEditors[hive.id] ? 'Fechar edição da' : 'Editar'} caixa de ${hive.identificador}`} aria-expanded={Boolean(boxEditors[hive.id])} aria-controls={`op-editor-${hive.id}`} onClick={event => {
                const opener = event.currentTarget;
                setBoxEditors(previous => ({ ...previous, [hive.id]: !previous[hive.id] }));
                if (!boxEditors[hive.id]) requestAnimationFrame(() => document.getElementById(`op-tipo-${hive.id}`)?.focus());
                else requestAnimationFrame(() => { if (!opener.getClientRects().length) document.getElementById('op-busca-colmeia')?.focus(); });
              }}>{boxEditors[hive.id] ? 'Fechar edição' : 'Editar caixa'}</Button>
            </div>
            </div>
            <div id={`op-editor-${hive.id}`} hidden={!boxEditors[hive.id]} className="operation-box-editor">
            <form className="flex w-full flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); mutate(async () => { await definirTipoCaixaAdmin(contexto, hive.id, boxDrafts[hive.id]); setMessage('Tipo da caixa confirmado.'); }); }}>
              <Field as="select" id={`op-tipo-${hive.id}`} label="Tipo da caixa" controlClassName="operation-box-select" aria-label={`Tipo da caixa de ${hive.identificador}`} required value={boxDrafts[hive.id] ?? hive.tipo_caixa ?? ''} disabled={busy} onChange={e => setBoxDrafts({ ...boxDrafts, [hive.id]: e.target.value })}>
                <option value="">Não informado</option>{TIPOS_CAIXA.map(type => <option key={type}>{type}</option>)}
              </Field>
              <Button type="submit" variant="secondary" aria-label={`Salvar tipo da caixa de ${hive.identificador}`} disabled={busy || !boxDrafts[hive.id] || boxDrafts[hive.id] === hive.tipo_caixa}>Salvar tipo da caixa</Button>
            </form>
            </div>
          </li>)}
          </ul>
        </section>
        <section id="op-panel-equipe" role="tabpanel" hidden={tab !== 'equipe'} className="operation-content ui-surface mt-5 p-5 sm:p-6" aria-labelledby="op-tab-equipe">
          <h2 id="op-equipe" className="mb-4 text-lg font-semibold">Equipe de campo</h2>
          <p className="mb-4 text-sm">O vínculo dá acesso às colmeias deste contexto. Desvincular preserva os manejos anteriores.</p>
          <form className="mb-6 grid gap-3 sm:flex sm:flex-wrap sm:items-end" onSubmit={e => { e.preventDefault(); mutate(async () => { await vincularProdutorAdmin(contexto, producer); setMessage('Produtor vinculado.'); }); }}>
            <Field as="select" id="op-produtor" label="Produtor sem equipe" required value={producer} disabled={busy || Boolean(partial)} onChange={e => setProducer(e.target.value)} className="min-w-0 flex-1">
              <option value="">Selecione um produtor</option>
              {data.disponiveis.map(p => <option key={p.id} value={p.id}>{p.nome} — {p.id}</option>)}
            </Field>
            <Button type="submit" disabled={busy || !producer || Boolean(partial)}>Vincular produtor</Button>
          </form>
          {!data.equipe.length && <p className="ui-inset px-4 py-6 text-sm text-text-muted">Nenhum produtor vinculado.</p>}
          {data.equipe.map(p => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border/20 py-4">
            <p className="min-w-0">{p.nome}</p>
            <Button type="button" variant="secondary" aria-label={`Desvincular ${p.nome} (${p.id})`} disabled={busy} onClick={e => { trigger.current = e.currentTarget; setError(''); setRemove(p); }}>Desvincular</Button>
          </div>)}
          {partial ? <div className="mt-6" role="status">
            <p>Vínculo pendente para o acesso {partial}. Não cadastre novamente. Se recarregar a página, procure esse ID na lista de produtores sem equipe.</p>
            <Button type="button" disabled={busy} onClick={() => mutate(async () => { await vincularProdutorAdmin(contexto, partial); setPartial(null); setMessage('Vínculo confirmado.'); })}>Retomar vínculo</Button>
          </div> : <details className="ui-inset mt-6 p-4">
            <summary className="cursor-pointer py-2 font-semibold">Criar acesso de novo produtor</summary>
            <form onSubmit={createAccess} onInputCapture={() => setAccessDraft(true)} onChangeCapture={() => setAccessDraft(true)} className="mt-4 space-y-4">
              <Field id="op-nome" name="nome" label="Nome do produtor" required disabled={busy} />
              <Field id="op-email" name="email" label="E-mail do novo acesso" type="email" required disabled={busy} />
              <Field id="op-senha" name="password" label="Senha inicial" type="password" autoComplete="new-password" required minLength={6} disabled={busy} helpText="Troca voluntária pela opção Esqueci minha senha na tela de login. Combine a entrega do acesso com o produtor." />
              <Button type="submit" disabled={busy}>Criar acesso e vincular</Button>
            </form>
          </details>}
        </section>
      </fieldset>}
    </div>
    <div ref={overlay} className="admin-operation-qr">
      <QrCodeModal colmeia={qr} onClose={() => setQr(null)} />
      <ConfirmModal isOpen={Boolean(remove)} title="Desvincular produtor" message={remove ? (error || `Retirar ${remove.nome} desta equipe? Os manejos anteriores serão preservados.`) : ''} onClose={() => { if (!busy) setRemove(null); }} isLoading={busy}
        onConfirm={() => mutate(async () => { await desvincularProdutorAdmin(contexto, remove.id); setRemove(null); setMessage('Produtor desvinculado. Histórico preservado.'); })} confirmText="Desvincular" />
    </div>
  </>;
}
