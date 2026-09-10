import { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import EmptyState from './EmptyState';
import Card from './ui/Card';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
});

export default function ManejoMapa({ manejos = [] }) {
  const manejosComLocalizacao = useMemo(() => {
    return manejos.filter(
      (manejo) => manejo.latitude != null && manejo.longitude != null
    );
  }, [manejos]);

  const centerMap = useMemo(() => {
    if (manejosComLocalizacao.length === 0) return null;
    return [
      manejosComLocalizacao[0].latitude,
      manejosComLocalizacao[0].longitude,
    ];
  }, [manejosComLocalizacao]);

  if (manejosComLocalizacao.length === 0) {
    return (
      <Card className="bg-surface-soft">
        <EmptyState
          icon={MapPin}
          subtitle="Os manejos precisam de coordenadas GPS para aparecer no mapa."
        />
      </Card>
    );
  }

  return (
    <Card className="min-w-0 max-w-full p-4 sm:p-6">
      <div className="mb-6">
        <h2 className="font-display text-lg font-semibold text-text">Visualização Geoespacial</h2>
        <p className="text-sm text-text-muted">Localização dos manejos registrados.</p>
      </div>

      <div className="z-0 h-96 w-full overflow-hidden rounded-xl border border-border/30 bg-surface-soft">
        <MapContainer
          className="meliponi-map"
          center={centerMap}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {manejosComLocalizacao.map((manejo) => (
            <Marker
              key={manejo.id}
              position={[manejo.latitude, manejo.longitude]}
            >
              <Popup className="meliponi-map-popup">
                <div className="min-w-0 text-sm text-text">
                  <p className="font-semibold text-text">
                    {new Date(manejo.created_at).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <div className="mt-2 space-y-1 break-words text-text-muted">
                    <p>
                      <span className="font-medium">Saúde:</span> {manejo.saude || 'N/A'}
                    </p>
                    <p>
                      <span className="font-medium">Alimento:</span> {manejo.alimento || 'N/A'}
                    </p>
                    <p>
                      <span className="font-medium">Postura:</span> {manejo.postura || 'N/A'}
                    </p>
                    {manejo.observacoes && (
                      <p>
                        <span className="font-medium">Observações:</span> {manejo.observacoes}
                      </p>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="mt-4 text-xs text-text-muted">
        {manejosComLocalizacao.length} localização(ões) registrada(s)
      </div>
    </Card>
  );
}
