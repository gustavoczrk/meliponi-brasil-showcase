import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, AlertCircle, MapPin, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useOfflineManejos } from '../../hooks/useOfflineManejos';
import { useAuth } from '../../hooks/useAuth';
import { notifySuccess, notifyError, notifyLoading, dismissToast } from '../../utils/toastHandler';
import { extractColmeiaId } from '../../utils/colmeiaId';

const FORM_DEFAULT = { saude: 'Boa', alimento: 'Alto', postura: 'Excelente', observacoes: '' };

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
  const pushedFormHistoryRef = useRef(false);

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
    pushedFormHistoryRef.current = false;
    await stopScanner();
    setScanResult(null);
    setColmeiaData(null);
    setError(null);
    setLocation(null);
    setLocationLoading(false);
    setFormData(FORM_DEFAULT);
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
            if (cancelled) return;
            handleScanSuccess(decodedText);
          },
          () => {}
        );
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
    if (!colmeiaData || pushedFormHistoryRef.current) return undefined;

    window.history.pushState({ scannerForm: true }, '');
    pushedFormHistoryRef.current = true;

    return undefined;
  }, [colmeiaData]);

  useEffect(() => {
    const handlePopState = () => {
      if (colmeiaData) {
        pushedFormHistoryRef.current = false;
        resetToScanner();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [colmeiaData, resetToScanner]);

  const { saveManejoOffline } = useOfflineManejos();

const handleSubmit = async (e) => {
  e.preventDefault();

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

  setIsSubmitting(true);
  setSavedOffline(false);
  let loadingToastId = null;
  let wasSavedOffline = false;

  try {
    loadingToastId = notifyLoading('Processando manejo...');

    const payload = {
      id: crypto.randomUUID(),
      colmeia_id: colmeiaData.id,
      produtor_id: user.id,
      saude: formData.saude,
      alimento: formData.alimento,
      postura: formData.postura,
      observacoes: formData.observacoes,
      latitude: location?.lat || null,
      longitude: location?.lng || null,
      ocorrido_em: new Date().toISOString(),
    };

    // Tenta salvar na nuvem se estiver online
    if (navigator.onLine) {
      try {
        const { error } = await supabase.from('manejos').insert([payload]);
        if (error) throw error;

        dismissToast(loadingToastId);
        notifySuccess('Manejo salvo na nuvem com sucesso!');
      } catch (apiError) {
        const isNetworkError =
          apiError.message?.includes('Failed to fetch') ||
          apiError.message?.includes('NetworkError') ||
          apiError.message?.includes('ERR_NAME_NOT_RESOLVED') ||
          apiError.message?.includes('ENOTFOUND') ||
          apiError.code === 'NETWORK_ERROR' ||
          !navigator.onLine;

        if (isNetworkError) {
          try {
            await saveManejoOffline(payload);
            wasSavedOffline = true;
            dismissToast(loadingToastId);
            notifySuccess('Rede instável. Manejo salvo offline para sincronização.');
          } catch (offlineErr) {
            dismissToast(loadingToastId);
            notifyError(`Não foi possível salvar localmente: ${offlineErr.message}`);
          }
        } else {
          dismissToast(loadingToastId);
          throw apiError;
        }
      }
    } else {
      try {
        await saveManejoOffline(payload);
        wasSavedOffline = true;
        dismissToast(loadingToastId);
        notifySuccess('Sem conexão. Manejo salvo offline.');
      } catch (offlineErr) {
        dismissToast(loadingToastId);
        notifyError(`Não foi possível salvar localmente: ${offlineErr.message}`);
      }
    }

    setSavedOffline(wasSavedOffline);
    setSubmitSuccess(true);
    setFormData(FORM_DEFAULT);
  } catch (err) {
    dismissToast(loadingToastId);
    notifyError(`Erro ao salvar: ${err.message}`);
  } finally {
    setIsSubmitting(false);
  }
};

  const handleVoltarParaScanner = () => {
    if (pushedFormHistoryRef.current) {
      pushedFormHistoryRef.current = false;
      window.history.back();
      return;
    }
    resetToScanner();
  };

  const handleRetomarScanner = () => {
    setError(null);
    setIsScanPaused(false);
  };

  if (submitSuccess) {
    return (
      <div className="p-6 max-w-md mx-auto text-center mt-12">
        <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Manejo Registrado</h2>
        <p className="text-slate-600 mb-8">
          {savedOffline
            ? 'Salvo no dispositivo. Será sincronizado automaticamente quando houver internet.'
            : 'Os dados foram enviados para a nuvem com sucesso.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmitSuccess(false);
            setSavedOffline(false);
            resetToScanner();
          }}
          className="bg-emerald-600 text-white px-6 py-3 rounded-lg font-medium w-full cursor-pointer"
        >
          Novo Escaneamento
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-md mx-auto pb-24">
      {!colmeiaData && !isValidating && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Voltar"
          className="mb-4 flex min-h-[44px] items-center gap-2 p-2 text-slate-600 transition-colors hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="text-sm font-medium">Voltar</span>
        </button>
      )}
      <h1 className="text-xl md:text-2xl font-bold text-slate-800 mb-6 text-center">Módulo de Campo</h1>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {isValidating && (
        <div className="flex flex-col items-center justify-center p-8 bg-white rounded-lg shadow border">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-4" />
          <p className="text-slate-600 font-medium">Validando Colmeia...</p>
        </div>
      )}

      {!scanResult && !isValidating && !colmeiaData ? (
        <div className="overflow-hidden rounded-lg border-2 border-slate-200 bg-white shadow">
          <div id="reader" className="min-h-[300px] w-full bg-black" />
          {isScanPaused ? (
            <div className="space-y-3 bg-slate-50 p-4 text-center">
              <p className="text-sm text-slate-600">
                Afaste o QR Code da câmera e toque abaixo para escanear novamente.
              </p>
              <button
                type="button"
                onClick={handleRetomarScanner}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Iniciar escaneamento
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 bg-slate-50 p-4 text-center text-sm text-slate-500">
              <Camera className="h-4 w-4" />
              Aponte para o QR Code da Colmeia
            </div>
          )}
        </div>
      ) : null}

      {colmeiaData && !isValidating && (
        <>
          <button
            type="button"
            onClick={handleVoltarParaScanner}
            aria-label="Voltar para o scanner"
            className="mb-4 flex min-h-[44px] items-center gap-2 p-2 text-slate-600 transition-colors hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Voltar</span>
          </button>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Colmeia Identificada</p>
              <p className="font-bold text-slate-800">{colmeiaData.identificador || colmeiaData.id.split('-')[0]}</p>
            </div>
            {locationLoading ? <Loader2 className="w-5 h-5 animate-spin text-slate-400" /> : 
             location ? <MapPin className="w-5 h-5 text-emerald-500" /> : null}
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status de Saúde</label>
              <select 
                value={formData.saude} 
                onChange={(e) => setFormData({...formData, saude: e.target.value})}
                className="w-full border border-slate-300 rounded-md p-2 bg-white"
              >
                <option>Boa</option>
                <option>Regular</option>
                <option>Crítica</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nível de Alimento</label>
              <select 
                value={formData.alimento} 
                onChange={(e) => setFormData({...formData, alimento: e.target.value})}
                className="w-full border border-slate-300 rounded-md p-2 bg-white"
              >
                <option>Alto</option>
                <option>Médio</option>
                <option>Baixo</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Padrão de Postura (Rainha)</label>
              <select 
                value={formData.postura} 
                onChange={(e) => setFormData({...formData, postura: e.target.value})}
                className="w-full border border-slate-300 rounded-md p-2 bg-white"
              >
                <option>Excelente</option>
                <option>Falha</option>
                <option>Ausente</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Observações Adicionais</label>
              <textarea 
                value={formData.observacoes} 
                onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
                className="w-full border border-slate-300 rounded-md p-2 bg-white"
                rows="3"
                placeholder="Ex: Formigas na tampa, umidade alta..."
              />
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full bg-emerald-600 text-white py-3 rounded-lg font-medium hover:bg-emerald-700 disabled:opacity-70 flex justify-center items-center gap-2"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Salvar Manejo"}
            </button>
          </form>
          </div>
        </>
      )}
    </div>
  );
}
