import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, AlertCircle, MapPin, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useOfflineManejos } from '../../hooks/useOfflineManejos';
import { useAuth } from '../../hooks/useAuth';
import { notifySuccess, notifyError, notifyLoading, dismissToast } from '../../utils/toastHandler';
import { extractColmeiaId } from '../../utils/colmeiaId';
import {
  getManejoErrorMessage,
  isPermanentManejoError,
} from '../../utils/offlineManejos';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import ManejoFields from '../../components/ManejoFields';
import { MANEJO_FIELDS_DEFAULT, structuredManejoFields } from '../../utils/manejoFields';
import { enviarManejo } from '../../lib/manejos';
import { protectUpdateRequest } from '../../pwa/protection';
import { useUpdateBlocker } from '../../pwa/useUpdateBlocker';
import { useEditorExit } from '../../hooks/useEditorExit';
import { requestEditorExit } from '../../lib/editorExit';
import QrCodeModal from '../../components/QrCodeModal';
import './ProdutorScanner.css';

const FORM_DEFAULT = { saude: 'Boa', alimento: 'Alto', postura: 'Excelente', observacoes: '', ...MANEJO_FIELDS_DEFAULT };

const COLMEIA_INATIVA_MSG =
  'Esta colmeia está inativa e não aceita novos manejos. Informe a empresa responsável.';

/**
 * @param {{ status?: string } | null | undefined} colmeia
 * @returns {string | null}
 */
function getColmeiaScanBlockReason(colmeia) {
  if (!colmeia) return 'Colmeia não encontrada.';
  if (colmeia.status === 'inativa') return COLMEIA_INATIVA_MSG;
  return null;
}

export default function ProdutorScanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const scannerRef = useRef(null);
  const validationSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const submissionIdentityRef = useRef(null);
  const pendingLocalPayloadRef = useRef(null);
  const attemptPayloadRef = useRef(null);
  const submittingRef = useRef(false);
  const pendingToastsRef = useRef(new Map());

  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState(null);
  const [isValidating, setIsValidating] = useState(false);
  const [colmeiaData, setColmeiaData] = useState(null);
  const [isScanPaused, setIsScanPaused] = useState(false);

  const [location, setLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);

  const [formData, setFormData] = useState(FORM_DEFAULT);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [pendingLocalSave, setPendingLocalSave] = useState(false);
  const [attemptLocked, setAttemptLocked] = useState(false);
  useUpdateBlocker(isValidating || isSubmitting || pendingLocalSave || attemptLocked ? 'Manejo em andamento ou tentativa não resolvida. Preserve e confirme a mesma tentativa antes de atualizar.' : null);
  const [formError, setFormError] = useState('');
  const [submittedId, setSubmittedId] = useState(null);
  const [remoteResult, setRemoteResult] = useState(null);
  const [qrChild, setQrChild] = useState(null);
  const qrContentRef = useRef(null);
  const qrOverlayRef = useRef(null);
  const qrTriggerRef = useRef(null);
  const formErrorRef = useRef(null);
  const { saveManejoOffline, confirmManejoSynced, rejectManejo, terminalManejos, confirmedManejos } = useOfflineManejos();
  const currentTerminal = terminalManejos.some(item => item.payload.id === submittedId);
  const exiting = useEditorExit(Boolean(colmeiaData) && !submitSuccess, isSubmitting,
    pendingLocalSave || (attemptLocked && !currentTerminal), {
      busyMessage: 'Há envio em andamento ou confirmação incerta. Preserve os dados e confirme a mesma tentativa antes de sair.',
      discardMessage: 'Sair sem registrar este preenchimento? Os campos não salvos serão descartados. Registros já preservados no aparelho serão mantidos.',
      updateMessage: 'Confirme a mesma tentativa de manejo antes de atualizar.',
    });
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; validationSeqRef.current += 1; };
  }, []);
  useEffect(() => { if (formError) formErrorRef.current?.focus(); }, [formError]);
  useEffect(() => {
    if (!qrChild) return undefined;
    const dialog = qrOverlayRef.current?.querySelector('[role="dialog"]');
    if (!dialog) return undefined;
    const opener = qrTriggerRef.current;
    const controls = () => [...dialog.querySelectorAll('button:not(:disabled)')];
    controls()[0]?.focus();
    const keyboard = event => {
      if (event.key === 'Escape') { event.preventDefault(); setQrChild(null); }
      if (event.key !== 'Tab') return;
      const items = controls(); const first = items[0]; const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('keydown', keyboard); if (opener?.isConnected) opener.focus(); };
  }, [qrChild]);

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) return;

    scannerRef.current = null;

    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Câmera já parada ou elemento removido do DOM
    }
  }, []);

  const resetToScanner = useCallback(async () => {
    validationSeqRef.current += 1;
    await stopScanner();
    setScanResult(null);
    setColmeiaData(null);
    setError(null);
    setLocation(null);
    setLocationLoading(false);
    setFormData(FORM_DEFAULT);
    submissionIdentityRef.current = null;
    pendingLocalPayloadRef.current = null;
    attemptPayloadRef.current = null;
    setAttemptLocked(false);
    setFormError('');
    setPendingLocalSave(false);
    setIsScanPaused(true);
  }, [stopScanner]);

  const validateColmeia = useCallback(async (uuid) => {
    const seq = ++validationSeqRef.current;
    setIsValidating(true);

    try {
      const { data, error: fetchError } = await supabase
        .from('colmeias')
        .select('id, identificador, status')
        .eq('id', uuid)
        .single();

      if (seq !== validationSeqRef.current) return;

      if (fetchError || !data) {
        throw new Error('Colmeia não encontrada.');
      }

      const blockReason = getColmeiaScanBlockReason(data);
      if (blockReason) {
        throw new Error(blockReason);
      }

      setColmeiaData(data);
      setIsScanPaused(false);

      setLocationLoading(true);
      if (!('geolocation' in navigator)) {
        setLocationLoading(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (seq !== validationSeqRef.current) return;
          setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
          setLocationLoading(false);
        },
        (geoErr) => {
          if (seq !== validationSeqRef.current) return;
          console.error('Erro de GPS:', geoErr);
          setLocationLoading(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } catch (err) {
      if (seq !== validationSeqRef.current) return;
      setError(err.message);
      setScanResult(null);
      setIsScanPaused(true);
    } finally {
      if (seq === validationSeqRef.current) {
        setIsValidating(false);
      }
    }
  }, []);

  const handleScanSuccess = useCallback(
    async (decodedText) => {
      const instance = scannerRef.current;
      if (!instance) return;

      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch (err) {
        console.error('Erro ao parar a câmera:', err);
      } finally {
        scannerRef.current = null;
      }

      if (!mountedRef.current) return;
      setScanResult(decodedText);
      validateColmeia(extractColmeiaId(decodedText));
    },
    [validateColmeia]
  );

  useEffect(() => {
    if (scanResult || submitSuccess || isValidating || colmeiaData || isScanPaused) {
      return undefined;
    }

    let cancelled = false;
    let accepted = false;
    const readerElement = document.getElementById('reader');
    if (!readerElement) return undefined;

    const html5QrCode = new Html5Qrcode('reader');
    scannerRef.current = html5QrCode;

    const startScanner = async () => {
      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (cancelled || accepted) return;
            accepted = true;
            handleScanSuccess(decodedText);
          },
          () => {}
        );
        // start() may resolve after route cleanup; stop this captured instance.
        if (cancelled) {
          if (html5QrCode.isScanning) await html5QrCode.stop();
          html5QrCode.clear();
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Erro ao iniciar câmera:', err);
        setError('Não foi possível acessar a câmera.');
        setIsScanPaused(true);
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [scanResult, submitSuccess, isValidating, colmeiaData, isScanPaused, handleScanSuccess, stopScanner]);

  useEffect(() => {
    for (const [id, toastId] of pendingToastsRef.current) {
      if (remoteResult?.manejo_id === id || confirmedManejos.some(item => item.manejo_id === id) || terminalManejos.some(item => item.payload.id === id)) {
        dismissToast(toastId);
        pendingToastsRef.current.delete(id);
      }
    }
  }, [confirmedManejos, terminalManejos, remoteResult]);

const handleSubmit = async (e) => {
  e.preventDefault();
  if (submittingRef.current) return;

  if (!user) {
    notifyError('Erro de sessão. Usuário não identificado.');
    return;
  }

  if (!colmeiaData?.id) {
    notifyError('Colmeia não identificada. Escaneie novamente.');
    return;
  }

  const blockReason = getColmeiaScanBlockReason(colmeiaData);
  if (blockReason) {
    notifyError(blockReason);
    return;
  }

  let structured;
  try {
    structured = attemptPayloadRef.current || structuredManejoFields(formData);
    setFormError('');
  } catch (err) { setFormError(err.message); return; }

  submittingRef.current = true;
  setIsSubmitting(true);
  setSavedOffline(false);
  let loadingToastId = null;
  let wasSavedOffline = false;

  submissionIdentityRef.current ??= {
    id: crypto.randomUUID(),
    ocorrido_em: new Date().toISOString(),
    ...(structured.dividiu ? { filha_id: crypto.randomUUID() } : {}),
  };

  try {
    loadingToastId = notifyLoading('Processando manejo...');

    const payload = attemptPayloadRef.current || {
      ...submissionIdentityRef.current,
      colmeia_id: colmeiaData.id,
      produtor_id: user.id,
      saude: formData.saude,
      alimento: formData.alimento,
      postura: formData.postura,
      observacoes: formData.observacoes,
      latitude: location?.lat ?? null,
      longitude: location?.lng ?? null,
      ...structured,
    };
    attemptPayloadRef.current = payload;
    setSubmittedId(payload.id);
    setRemoteResult(null);
    setAttemptLocked(true);

    // Persist identity/time/content before a network request can outlive this page.
    try { await saveManejoOffline(payload); }
    catch (localError) {
      pendingLocalPayloadRef.current = payload;
      setPendingLocalSave(true);
      throw localError;
    }
    pendingLocalPayloadRef.current = null;
    setPendingLocalSave(false);

    const savedLocally = message => {
      wasSavedOffline = true;
      dismissToast(loadingToastId);
      pendingToastsRef.current.set(payload.id, notifySuccess(message));
    };

    // Tenta salvar na nuvem se estiver online
    if (navigator.onLine) {
      try {
        const { data, error } = await protectUpdateRequest(payload.id, () => enviarManejo(supabase, payload), isPermanentManejoError);
        if (error) throw error;
        setRemoteResult(data);
        try { await confirmManejoSynced(payload, data); } catch { /* A preserved retry remains idempotent. */ }

        dismissToast(loadingToastId);
        notifySuccess('Manejo salvo na nuvem com sucesso!');
      } catch (apiError) {
        if (!isPermanentManejoError(apiError)) {
          savedLocally('Confirmação pendente. Dados preservados no dispositivo para sincronização.');
        } else {
          await rejectManejo(payload, apiError);
          setFormError(getManejoErrorMessage(apiError));
          dismissToast(loadingToastId);
          throw apiError;
        }
      }
    } else {
      savedLocally('Sem conexão. Manejo salvo no dispositivo; envio pendente.');
    }

    setSavedOffline(wasSavedOffline);
    setSubmitSuccess(true);
    setFormData(FORM_DEFAULT);
    submissionIdentityRef.current = null;
    attemptPayloadRef.current = null;
    setAttemptLocked(false);
  } catch (err) {
    dismissToast(loadingToastId);
    notifyError(
      isPermanentManejoError(err)
        ? getManejoErrorMessage(err)
        : `Erro ao salvar: ${err.message}`
    );
  } finally {
    submittingRef.current = false;
    setIsSubmitting(false);
  }
};

  const handleVoltarParaScanner = () => {
    requestEditorExit(async () => { await resetToScanner(); });
  };

  const handleRetomarScanner = () => {
    setError(null);
    setIsScanPaused(false);
  };

  const receipts = remoteResult && !confirmedManejos.some(r => r.manejo_id === remoteResult.manejo_id)
    ? [...confirmedManejos, remoteResult] : confirmedManejos;
  const locallyPending = savedOffline && !receipts.some(r => r.manejo_id === submittedId);
  const submittedTerminal = terminalManejos.find(item => item.payload.id === submittedId);
  const currentDivision = submitSuccess ? receipts.find(receipt => receipt.manejo_id === submittedId && receipt.filha) : null;
  const qrOverlay = <div ref={qrOverlayRef} className="scanner-qr"><QrCodeModal colmeia={qrChild} onClose={() => setQrChild(null)} /></div>;

  if (submitSuccess) {
    return <><div ref={qrContentRef} inert={qrChild || exiting ? true : undefined} className="mx-auto max-w-md">
      <Card className="mx-auto mt-8 max-w-md p-6 text-center sm:mt-12 sm:p-8" role="status">
        {submittedTerminal ? <AlertCircle className="mx-auto mb-4 h-16 w-16 text-warning" aria-hidden="true" /> : <CheckCircle className="mx-auto mb-4 h-16 w-16 text-success" aria-hidden="true" />}
        <h2 className="mb-2 font-display text-2xl font-semibold text-text">{submittedTerminal ? 'Manejo exige ação' : locallyPending ? 'Manejo salvo no dispositivo' : currentDivision ? 'Divisão confirmada' : 'Manejo confirmado'}</h2>
        <p className="mb-8 text-sm leading-6 text-text-muted">
          {submittedTerminal
            ? 'Registro preservado neste dispositivo. O envio automático foi interrompido; procure a empresa responsável.'
            : locallyPending
            ? 'Salvo no dispositivo. O envio será tentado quando houver internet; confira os avisos de sincronização.'
            : 'Os dados foram enviados para a nuvem com sucesso.'}
        </p>
        {currentDivision && <div className="ui-inset mb-6 p-4 [overflow-wrap:anywhere]">
          <p className="font-semibold">Filha confirmada nesta operação</p><p>{currentDivision.filha.identificador}</p>
          <Button type="button" variant="secondary" aria-label={`Abrir QR da filha ${currentDivision.filha.identificador}, divisão atual`} className="mt-3 min-h-[52px] w-full" onClick={event => { qrTriggerRef.current = event.currentTarget; setQrChild(currentDivision.filha); }}>Abrir QR da filha</Button>
        </div>}
        {terminalManejos.filter(item => item.payload.id === submittedId).map(item => <p key={item.key} role="alert" className="mb-4 text-danger">{item.terminal_error?.message} O registro continua neste dispositivo.</p>)}
        <Button
          type="button"
          onClick={async () => {
            await resetToScanner();
            setSubmitSuccess(false);
            setSavedOffline(false);
            setIsScanPaused(false);
          }}
          className="min-h-[52px] w-full"
        >
          Registrar outro manejo
        </Button>
        <Button type="button" variant="secondary" className="mt-3 min-h-[52px] w-full" onClick={() => navigate('/produtor')}>Voltar ao início</Button>
        {locallyPending && <p className="mt-4 text-sm text-text-muted">A operação continua preservada em Registros neste aparelho. Filha e QR somente após confirmação remota.</p>}
      </Card>
    </div>{qrOverlay}</>;
  }

  return (
    <><div ref={qrContentRef} inert={qrChild || exiting ? true : undefined} className="mx-auto max-w-md pb-24">
      {!colmeiaData && !isValidating && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate('/produtor')}
          aria-label="Voltar ao início"
          className="mb-4 px-2 py-2 text-text-muted hover:text-text"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-medium">Voltar ao início</span>
        </Button>
      )}
      <h1 className="mb-6 text-center font-display text-xl font-semibold tracking-tight text-text md:text-2xl">
        Registrar manejo
      </h1>

      {error && (
        <div
          className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          role="alert"
        >
          <AlertCircle className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {isValidating && (
        <Card className="flex flex-col items-center justify-center p-8" role="status">
          <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <p className="font-medium text-text-muted">Validando Colmeia...</p>
        </Card>
      )}

      {!scanResult && !isValidating && !colmeiaData ? (
        <Card className="overflow-hidden border-2 p-0">
          <div id="reader" className="min-h-[300px] w-full bg-black" />
          {isScanPaused ? (
            <div className="space-y-3 bg-surface-soft p-4 text-center">
              <p className="text-sm leading-6 text-text-muted">
                Afaste o QR Code da câmera e toque abaixo para escanear novamente.
              </p>
              <Button
                type="button"
                onClick={handleRetomarScanner}
                className="min-h-[52px] w-full"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Iniciar escaneamento
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 bg-surface-soft p-4 text-center text-sm text-text-muted">
              <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
              Aponte para o QR Code da Colmeia
            </div>
          )}
        </Card>
      ) : null}

      {colmeiaData && !isValidating && (
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={handleVoltarParaScanner}
            aria-label="Voltar para o scanner"
            className="mb-4 px-2 py-2 text-text-muted hover:text-text"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-medium">Voltar</span>
          </Button>

          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between bg-surface-inset p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                  Colmeia Identificada
                </p>
                <p className="break-all font-semibold text-text">
                  {colmeiaData.identificador || colmeiaData.id.split('-')[0]}
                </p>
              </div>
              {locationLoading ? (
                <Loader2
                  className="h-5 w-5 animate-spin text-text-muted"
                  aria-label="Obtendo localização"
                />
              ) : location ? (
                <MapPin className="h-5 w-5 text-emerald-600" aria-label="Localização obtida" />
              ) : null}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-4">
              {formError && <p ref={formErrorRef} role="alert" tabIndex={-1} className="text-danger">{formError}</p>}
              {attemptLocked && <p role="status" className="text-sm">Tentativa preservada com os mesmos dados e horário. Tente novamente para confirmar o armazenamento e envio.</p>}
              <Field
                as="select"
                id="manejo-saude"
                label="Status de Saúde"
                value={formData.saude}
                disabled={isSubmitting || pendingLocalSave || attemptLocked}
                onChange={(e) => setFormData({ ...formData, saude: e.target.value })}
                controlClassName="text-base"
              >
                <option>Boa</option>
                <option>Regular</option>
                <option>Crítica</option>
              </Field>

              <Field
                as="select"
                id="manejo-alimento"
                label="Nível de Alimento"
                value={formData.alimento}
                disabled={isSubmitting || pendingLocalSave || attemptLocked}
                onChange={(e) => setFormData({ ...formData, alimento: e.target.value })}
                controlClassName="text-base"
              >
                <option>Alto</option>
                <option>Médio</option>
                <option>Baixo</option>
              </Field>

              <Field
                as="select"
                id="manejo-postura"
                label="Padrão de Postura (Rainha)"
                value={formData.postura}
                disabled={isSubmitting || pendingLocalSave || attemptLocked}
                onChange={(e) => setFormData({ ...formData, postura: e.target.value })}
                controlClassName="text-base"
              >
                <option>Excelente</option>
                <option>Falha</option>
                <option>Ausente</option>
              </Field>

              <Field
                as="textarea"
                id="manejo-observacoes"
                label="Observações Adicionais"
                value={formData.observacoes}
                disabled={isSubmitting || pendingLocalSave || attemptLocked}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                controlClassName="text-base"
                rows="3"
                placeholder="Ex: Formigas na tampa, umidade alta..."
              />

              <ManejoFields value={formData} onChange={setFormData} disabled={isSubmitting || pendingLocalSave || attemptLocked} />

              <Button
                type="submit"
                disabled={isSubmitting}
                loading={isSubmitting}
                className="min-h-[52px] w-full"
              >
                Salvar Manejo
              </Button>
            </form>
          </Card>
        </>
      )}
    </div>{qrOverlay}</>
  );
}
