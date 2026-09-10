import { useEffect, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../lib/supabase';
import EmptyState from './EmptyState';
import Badge from './ui/Badge';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
});

const BRASIL_CENTER = [-15.7801, -47.9292];
const BRASIL_ZOOM = 4;

/** @param {Array<{ latitude?: number | null, longitude?: number | null, created_at?: string }>} manejos */
function getManejoMaisRecenteComCoordenadas(manejos) {
  if (!Array.isArray(manejos) || manejos.length === 0) return null;

  return [...manejos]
    .filter((manejo) => manejo.latitude != null && manejo.longitude != null)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0] ?? null;
}

export default function MapaGlobal() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [colmeias, setColmeias] = useState([]);

  useEffect(() => {
    fetchColmeiasAtivas();
  }, []);

  const fetchColmeiasAtivas = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('colmeias')
        .select('id, identificador, status, profiles!empresa_dona_id(nome), manejos(latitude, longitude, created_at)')
        .eq('status', 'ativa');

      if (fetchError) throw fetchError;

      setColmeias(data || []);
    } catch (err) {
      console.error('Erro ao buscar colmeias para o mapa global:', err.message);
      setError(err.message || 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  };

  const colmeiasMapeadas = useMemo(() => {
    return colmeias
      .map((colmeia) => {
        const manejo = getManejoMaisRecenteComCoordenadas(colmeia.manejos);
        if (!manejo) return null;

        return {
          id: colmeia.id,
          identificador: colmeia.identificador,
          empresaNome: colmeia.profiles?.nome || 'Empresa não informada',
          latitude: manejo.latitude,
          longitude: manejo.longitude,
        };
      })
      .filter(Boolean);
  }, [colmeias]);

  if (loading) {
    return (
      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-text">Mapa Operacional</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">Distribuição geográfica das colmeias ativas no sistema.</p>
        </div>
        <div className="animate-pulse space-y-3">
          <div className="h-[380px] rounded-lg border border-border/40 bg-surface-soft sm:h-[520px]" />
          <div className="h-4 w-48 max-w-full rounded bg-surface-soft" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-text">Mapa Operacional</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">Distribuição geográfica das colmeias ativas no sistema.</p>
        </div>
        <div className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger-foreground [overflow-wrap:anywhere]">
          Erro ao carregar mapa: {error}
        </div>
      </section>
    );
  }

  if (colmeiasMapeadas.length === 0) {
    return (
      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-text">Mapa Operacional</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">Distribuição geográfica das colmeias ativas no sistema.</p>
        </div>
        <div className="flex min-h-[380px] items-center justify-center rounded-lg border border-border/40 bg-surface-soft sm:min-h-[520px]">
          <EmptyState
            icon={MapPin}
            title="Nenhuma colmeia mapeada ainda"
            subtitle="Os marcadores aparecerão quando os produtores registrarem os manejos em campo."
          />
        </div>
      </section>
    );
  }

  return (
    <section className="min-w-0">
      <div className="mb-4">
        <h2 className="font-display text-lg font-semibold text-text">Mapa Operacional</h2>
        <p className="mt-2 text-sm leading-6 text-text-muted">Distribuição geográfica das colmeias ativas no sistema.</p>
      </div>

      <div className="z-0 h-[380px] w-full overflow-hidden rounded-lg border border-border/40 bg-surface-soft sm:h-[520px]">
        <MapContainer
          className="meliponi-map"
          center={BRASIL_CENTER}
          zoom={BRASIL_ZOOM}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {colmeiasMapeadas.map((colmeia) => (
            <Marker
              key={colmeia.id}
              position={[colmeia.latitude, colmeia.longitude]}
            >
              <Popup className="meliponi-map-popup">
                <div className="min-w-0 text-sm text-text">
                  <p className="break-words font-semibold text-text">{colmeia.empresaNome}</p>
                  <p className="mt-1 break-words text-text-muted">{colmeia.identificador}</p>
                  <Badge variant="success" className="mt-2">
                    Ativa
                  </Badge>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <p className="mt-4 text-xs text-text-muted">
        {colmeiasMapeadas.length} colmeia(s) ativa(s) com localização registrada
      </p>
    </section>
  );
}
